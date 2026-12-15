import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Header, IconButton } from '@/components/Screen';
import { T } from '@/components/Text';
import { getConversation, getMessages, markRead, sendMessage } from '@/lib/api';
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
      append(await sendMessage(id, body));
      setDraft('');
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.fill, { backgroundColor: c.surface }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.pad}>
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
              Meet in public places. Never share your home address. Report anything that feels wrong.
            </T>
          }
          renderItem={({ item: m }) => {
            const mine = m.senderId === me;
            return (
              <View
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
                  {timeAgo(m.sentAt)}
                </T>
              </View>
            );
          }}
        />
        {error ? (
          <View style={styles.pad}>
            <Notice tone="danger">{error}</Notice>
          </View>
        ) : null}
        <View style={[styles.composer, { borderTopColor: c.line }]}>
          <View style={styles.flex}>
            <Field
              placeholder="Message"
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
            icon="send"
            onPress={send}
            loading={busy}
            disabled={!draft.trim()}
            accessibilityLabel="Send"
          >
            Send
          </Button>
        </View>
      </KeyboardAvoidingView>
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
  composer: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[3], borderTopWidth: 1 },
});
