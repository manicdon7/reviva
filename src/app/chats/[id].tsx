import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionSheet, type SheetAction } from '@/components/ActionSheet';
import { Button } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { KeyboardAvoid } from '@/components/KeyboardAvoid';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Avatar } from '@/components/Avatar';
import { Header, IconButton } from '@/components/Screen';
import { T } from '@/components/Text';
import { deleteMessage, editMessage, getConversation, getMessages, markRead, sendMessage, startCall } from '@/lib/api';
import { useCalls } from '@/lib/calls';
import { confirm } from '@/lib/confirm';
import { press, tap, warn } from '@/lib/haptics';
import { useMe } from '@/lib/auth';
import { errorText, timeAgo } from '@/lib/format';
import { sendEvent, useServerEvents } from '@/lib/realtime';
import { useUnread } from '@/lib/unread';
import type { ConversationDetail, Message, ServerEvent } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

export default function Thread() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const { c } = useTheme();
  const { refresh: refreshUnread } = useUnread();
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [peerReadAt, setPeerReadAt] = useState<string | null>(null);
  const { startOutgoing } = useCalls();
  const lastTypingSent = useRef(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<Message | null>(null);
  const [menu, setMenu] = useState<SheetAction[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const list = useRef<FlatList<Message>>(null);

  useEffect(() => {
    getConversation(id)
      .then((cv) => {
        setDetail(cv);
        setPeerReadAt(cv.peerReadAt);
      })
      .catch(() => {});
    getMessages(id)
      .then(setMessages)
      .catch((e) => setError(errorText(e)));
    markRead(id)
      .then(refreshUnread)
      .catch(() => {});
  }, [id, refreshUnread]);

  const append = useCallback((m: Message) => {
    setMessages((ms) => (ms.some((x) => x.id === m.id) ? ms : [...ms, m]));
  }, []);

  // New messages arrive over the socket; our own also come back from the POST, so de-duplicate by id.
  useServerEvents(
    useCallback(
      (e: ServerEvent) => {
        if (e.type === 'message_updated' && e.message.conversationId === id) {
          setMessages((ms) => ms.map((x) => (x.id === e.message.id ? e.message : x)));
          return;
        }
        if (e.type === 'message_deleted' && e.conversationId === id) {
          setMessages((ms) => ms.filter((x) => x.id !== e.messageId));
          setEditing((cur) => (cur?.id === e.messageId ? null : cur));
          return;
        }
        if (e.type === 'typing' && e.conversationId === id && e.userId !== me) {
          setTyping((t) => ({ ...t, [e.userId]: Date.now() }));
          return;
        }
        if (e.type === 'read' && e.conversationId === id && e.userId !== me) {
          setPeerReadAt(e.at);
          return;
        }
        if (e.type !== 'message' || e.message.conversationId !== id) return;
        setTyping((t) => {
          const { [e.message.senderId]: _gone, ...rest } = t;
          return rest;
        });
        append(e.message);
        markRead(id)
          .then(refreshUnread)
          .catch(() => {});
      },
      [id, me, append, refreshUnread],
    ),
  );

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setBusy(true);
    try {
      if (editing) {
        const saved = await editMessage(editing.id, body);
        setMessages((ms) => ms.map((x) => (x.id === saved.id ? saved : x)));
        setEditing(null);
      } else {
        append(await sendMessage(id, body));
      }
      tap();
      setDraft('');
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const openMenu = (m: Message) => {
    press();
    setMenu([
      {
        label: 'Edit message',
        icon: 'edit',
        onPress: () => {
          setEditing(m);
          setDraft(m.body);
        },
      },
      { label: 'Unsend', icon: 'trash', destructive: true, onPress: () => void unsend(m) },
    ]);
  };

  const unsend = async (m: Message) => {
    if (
      !(await confirm({
        title: 'Unsend this message?',
        message: 'It disappears for both of you.',
        confirmLabel: 'Unsend',
        destructive: true,
      }))
    )
      return;
    try {
      await deleteMessage(m.id);
      warn();
      setMessages((ms) => ms.filter((x) => x.id !== m.id));
      if (editing?.id === m.id) {
        setEditing(null);
        setDraft('');
      }
    } catch (e) {
      setError(errorText(e));
    }
  };

  const group = detail?.kind === 'group';
  const title = group ? (detail?.name ?? 'Group') : detail?.peer.name || 'Reviva member';
  const typers = Object.entries(typing)
    .filter(([, at]) => Date.now() - at < 4000)
    .map(([uid]) => detail?.members.find((m) => m.id === uid)?.name.split(' ')[0] ?? 'Someone');
  // A typing line fades after a few seconds without another event.
  useEffect(() => {
    if (Object.keys(typing).length === 0) return;
    const timer = setTimeout(
      () => setTyping((t) => Object.fromEntries(Object.entries(t).filter(([, at]) => Date.now() - at < 4000))),
      4200,
    );
    return () => clearTimeout(timer);
  }, [typing]);

  const call = async (mode: 'voice' | 'video') => {
    if (!detail) return;
    try {
      const started = await startCall(id, mode);
      startOutgoing({ callId: started.callId, conversationId: id, mode, ice: started.iceServers, peer: detail.peer });
    } catch (e) {
      setError(errorText(e));
    }
  };

  const onDraft = (t: string) => {
    setDraft(t);
    // Tell the others we are typing, at most every 3 seconds.
    if (t && Date.now() - lastTypingSent.current > 3000) {
      lastTypingSent.current = Date.now();
      sendEvent({ type: 'typing', conversationId: id });
    }
  };

  // The last message I sent that the other person has opened (direct chats), for "Seen".
  const lastSeenId = (() => {
    if (!peerReadAt || group) return null;
    const mineSeen = messages.filter((m) => m.senderId === me && m.kind === 'text' && m.sentAt <= peerReadAt);
    return mineSeen[mineSeen.length - 1]?.id ?? null;
  })();

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.fill, { backgroundColor: c.surface }]}>
      <KeyboardAvoid reservesBottomInset>
        <View>
          <Header
            title={title}
            back
            right={
              <>
                {detail && detail.kind === 'direct' ? (
                  <>
                    <IconButton icon="phone" label="Voice call" onPress={() => void call('voice')} />
                    <IconButton icon="video" label="Video call" onPress={() => void call('video')} />
                  </>
                ) : null}
                {detail ? (
                  <IconButton
                    icon={detail.kind === 'group' ? 'users' : 'user'}
                    label={detail.kind === 'group' ? 'Group info' : 'View profile'}
                    onPress={() =>
                      router.push(detail.kind === 'group' ? `/chats/info/${id}` : `/user/${detail.peer.id}`)
                    }
                  />
                ) : null}
                {detail && detail.kind === 'direct' ? (
                  <IconButton
                    icon="flag"
                    label="Report or block"
                    onPress={() =>
                      setSafety({
                        type: 'user',
                        id: detail.peer.id,
                        userId: detail.peer.id,
                        userName: detail.peer.name,
                      })
                    }
                  />
                ) : null}
              </>
            }
          />
        </View>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <T v="caption" color="inkMuted" style={styles.tip}>
              Meet in public places. Never share your home address. Press and hold a message you sent to edit or unsend
              it.
            </T>
          }
          renderItem={({ item: m, index }) => {
            if (m.kind === 'system') {
              return (
                <T v="caption" color="inkMuted" style={styles.system}>
                  {m.body}
                </T>
              );
            }
            const mine = m.senderId === me;
            const prev = messages[index - 1];
            const showSender = group && !mine && (!prev || prev.senderId !== m.senderId || prev.kind === 'system');
            const person = group && !mine ? detail?.members.find((x) => x.id === m.senderId) : null;
            return (
              <View style={[styles.line, mine ? styles.lineMine : styles.lineTheirs]}>
                {group && !mine ? (
                  showSender ? (
                    <Avatar name={person?.name ?? m.sender?.name ?? ''} uri={person?.avatarUrl} size={28} />
                  ) : (
                    <View style={styles.avatarSpace} />
                  )
                ) : null}
                <View style={styles.stack}>
                  {showSender ? (
                    <T v="caption" color="inkMuted" style={styles.sender}>
                      {m.sender?.name ?? person?.name ?? 'Member'}
                    </T>
                  ) : null}
                  <Pressable
                    onLongPress={mine ? () => openMenu(m) : undefined}
                    delayLongPress={350}
                    accessibilityHint={mine ? 'Press and hold to edit or unsend' : undefined}
                    style={[
                      styles.bubble,
                      mine
                        ? [styles.mine, { backgroundColor: c.deep }]
                        : [styles.theirs, { backgroundColor: c.surfaceRaised, borderColor: c.line }],
                    ]}
                  >
                    <T v="body" color={mine ? 'onDeep' : 'ink'}>
                      {m.body}
                    </T>
                    <T v="caption" color={mine ? 'onDeep' : 'inkMuted'}>
                      {m.editedAt ? `${timeAgo(m.sentAt)} · edited` : timeAgo(m.sentAt)}
                    </T>
                  </Pressable>
                  {m.id === lastSeenId ? (
                    <T v="caption" color="inkMuted" style={styles.seen}>
                      Seen
                    </T>
                  ) : null}
                </View>
              </View>
            );
          }}
        />
        {typers.length ? (
          <T v="caption" color="inkMuted" style={styles.typing} accessibilityLiveRegion="polite">
            {typers.length === 1 ? `${typers[0]} is typing…` : `${typers.join(' and ')} are typing…`}
          </T>
        ) : null}
        {error ? (
          <View style={styles.pad}>
            <Notice tone="danger">{error}</Notice>
          </View>
        ) : null}
        {editing ? (
          <View style={[styles.editing, { borderTopColor: c.line }]}>
            <T v="caption" color="inkMuted" style={styles.flex} numberOfLines={1}>
              {`Editing: ${editing.body}`}
            </T>
            <Pressable
              onPress={() => {
                setEditing(null);
                setDraft('');
              }}
              accessibilityRole="button"
              hitSlop={10}
            >
              <T v="caption" color="accentText">
                Cancel
              </T>
            </Pressable>
          </View>
        ) : null}
        <View style={[styles.composer, { borderTopColor: c.line }, editing && styles.composerEditing]}>
          <View style={styles.flex}>
            <Field
              placeholder={editing ? 'Edit your message' : 'Message'}
              value={draft}
              onChangeText={onDraft}
              maxLength={2000}
              multiline={false}
              onSubmitEditing={send}
              returnKeyType="send"
            />
          </View>
          <Button
            size="sm"
            icon={editing ? 'check' : 'send'}
            onPress={send}
            loading={busy}
            disabled={!draft.trim()}
            accessibilityLabel={editing ? 'Save' : 'Send'}
          >
            {editing ? 'Save' : 'Send'}
          </Button>
        </View>
      </KeyboardAvoid>
      <ActionSheet title="Your message" actions={menu} onClose={() => setMenu(null)} />
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  pad: { paddingHorizontal: space[4] },
  list: { padding: space[4], gap: space[2] },
  tip: { textAlign: 'center', marginBottom: space[3] },
  system: { textAlign: 'center', marginVertical: space[2] },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: space[2] },
  lineMine: { justifyContent: 'flex-end' },
  lineTheirs: { justifyContent: 'flex-start' },
  stack: { maxWidth: '80%' },
  sender: { marginLeft: space[2], marginBottom: 2 },
  avatarSpace: { width: 28 },
  seen: { alignSelf: 'flex-end', marginTop: 2 },
  typing: { paddingHorizontal: space[4], paddingBottom: space[1] },
  bubble: { borderRadius: radius.lg, paddingHorizontal: space[3], paddingVertical: space[2], gap: 2 },
  mine: { alignSelf: 'flex-end' },
  theirs: { alignSelf: 'flex-start', borderWidth: 1 },
  editing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[3],
    paddingTop: space[2],
    borderTopWidth: 1,
  },
  composerEditing: { borderTopWidth: 0 },
  composer: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[3], borderTopWidth: 1 },
});
