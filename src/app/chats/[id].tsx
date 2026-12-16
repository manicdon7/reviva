import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionSheet, type SheetAction } from '@/components/ActionSheet';
import { Button } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Header, IconButton } from '@/components/Screen';
import { T } from '@/components/Text';
import { deleteMessage, editMessage, getConversation, getMessages, markRead, sendMessage } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { press, tap, warn } from '@/lib/haptics';
import { useMe } from '@/lib/auth';
import { errorText, timeAgo } from '@/lib/format';
import { useServerEvents } from '@/lib/realtime';
import { useUnread } from '@/lib/unread';
import type { Message, ServerEvent } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

export default function Thread() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const { c } = useTheme();
  const { refresh: refreshUnread } = useUnread();
  const [peer, setPeer] = useState<{ id: string; name: string } | null>(null);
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
      .then((cv) => setPeer({ id: cv.peer.id, name: cv.peer.name || 'Reviva member' }))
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
        if (e.type !== 'message' || e.message.conversationId !== id) return;
        append(e.message);
        markRead(id)
          .then(refreshUnread)
          .catch(() => {});
      },
      [id, append, refreshUnread],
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

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.fill, { backgroundColor: c.surface }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View>
          <Header
            title={peer?.name ?? ''}
            back
            right={
              <>
                {peer ? (
                  <IconButton icon="user" label="View profile" onPress={() => router.push(`/user/${peer.id}`)} />
                ) : null}
                {peer ? (
                  <IconButton
                    icon="flag"
                    label="Report or block"
                    onPress={() => setSafety({ type: 'user', id: peer.id, userId: peer.id, userName: peer.name })}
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
          renderItem={({ item: m }) => {
            const mine = m.senderId === me;
            return (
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
            );
          }}
        />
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
              onChangeText={setDraft}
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
      </KeyboardAvoidingView>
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
  bubble: { maxWidth: '80%', borderRadius: radius.lg, paddingHorizontal: space[3], paddingVertical: space[2], gap: 2 },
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
