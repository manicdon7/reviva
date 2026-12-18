import type { ConversationDetail } from '@shared/api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice, SwitchRow } from '@/components/Field';
import { Loading } from '@/components/Loader';
import { PersonRow } from '@/components/PersonRow';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import {
  addGroupMembers,
  getConversation,
  getFriends,
  getGroupInvite,
  muteConversation,
  removeGroupMember,
  renameGroup,
  resetGroupInvite,
} from '@/lib/api';
import { useMe } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import { shareGroupInvite } from '@/lib/share';
import { MAX_GROUP_MEMBERS, type PersonCard } from '@shared/api';
import { space } from '@/theme';

/** A group's people and settings: members, rename, invite link, mute, add people, leave. */
export default function GroupInfo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const [group, setGroup] = useState<ConversationDetail | null>(null);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState<PersonCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getConversation(id)
      .then((g) => {
        setGroup(g);
        setName(g.name ?? '');
      })
      .catch((e) => setError(errorText(e)));
  }, [id]);
  useFocusEffect(load);

  const admin = !!group?.members.find((m) => m.id === me)?.admin;
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      after ? after() : load();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const leave = async () => {
    if (
      !(await confirm({
        title: 'Leave this group?',
        message: 'You will stop getting its messages.',
        confirmLabel: 'Leave',
        destructive: true,
      }))
    )
      return;
    await run(
      () => removeGroupMember(id, me!),
      () => router.dismissTo('/chats'),
    );
  };

  const showAdd = async () => {
    const friends = await getFriends().catch(() => []);
    setAdding(friends.filter((f) => !group?.members.some((m) => m.id === f.id)));
  };

  if (!group)
    return (
      <Screen header={<Header title="Group" back />}>
        {error ? <Notice tone="danger">{error}</Notice> : <Loading />}
      </Screen>
    );

  return (
    <Screen header={<Header title="Group info" back />}>
      {admin ? (
        <Section title="Name">
          <Field value={name} onChangeText={setName} maxLength={40} accessibilityLabel="Group name" />
          {name.trim() !== group.name && name.trim().length >= 2 ? (
            <Button size="sm" onPress={() => run(() => renameGroup(id, name.trim()))} loading={busy}>
              Save name
            </Button>
          ) : null}
        </Section>
      ) : (
        <T v="display-md">{group.name}</T>
      )}

      <SwitchRow
        label="Mute notifications"
        hint="You still get the messages, just without a buzz."
        value={group.muted}
        onValueChange={(v) => void run(() => muteConversation(id, v))}
      />

      {admin ? (
        <Section title="Invite link">
          <T v="body-sm" color="inkMuted">
            Anyone with the link can join, up to {MAX_GROUP_MEMBERS} people. Reset it to stop an old link from working.
          </T>
          <View style={styles.row}>
            <Button
              size="sm"
              icon="share"
              onPress={() =>
                run(
                  async () => shareGroupInvite(group.name ?? 'Group', await getGroupInvite(id)),
                  () => {},
                )
              }
            >
              Share invite link
            </Button>
            <Button
              size="sm"
              variant="outline"
              onPress={() =>
                run(
                  () => resetGroupInvite(id),
                  () => {},
                )
              }
            >
              Reset link
            </Button>
          </View>
        </Section>
      ) : null}

      <Section
        title={`${group.members.length} ${group.members.length === 1 ? 'person' : 'people'}`}
        action={
          admin && group.members.length < MAX_GROUP_MEMBERS ? (
            <Chip icon="plus" onPress={showAdd}>
              Add
            </Chip>
          ) : undefined
        }
      >
        {group.members.map((m) => (
          <PersonRow
            key={m.id}
            person={{ ...m, city: m.admin ? 'Admin' : '', following: false, followsYou: false }}
            showFollow={false}
            onPress={() => (m.id === me ? undefined : router.push(`/user/${m.id}`))}
            right={
              admin && m.id !== me ? (
                <Chip
                  icon="x"
                  onPress={async () => {
                    if (await confirm({ title: `Remove ${m.name}?`, confirmLabel: 'Remove', destructive: true }))
                      void run(() => removeGroupMember(id, m.id));
                  }}
                >
                  Remove
                </Chip>
              ) : undefined
            }
          />
        ))}
      </Section>

      {adding ? (
        <Section title="Add from your friends">
          {adding.length === 0 ? (
            <T v="body-sm" color="inkMuted">
              All your friends are already here.
            </T>
          ) : null}
          {adding.map((p) => (
            <PersonRow
              key={p.id}
              person={p}
              showFollow={false}
              right={
                <Chip
                  icon="plus"
                  onPress={() =>
                    void run(
                      () => addGroupMembers(id, [p.id]),
                      () => {
                        setAdding((a) => a?.filter((x) => x.id !== p.id) ?? null);
                        load();
                      },
                    )
                  }
                >
                  Add
                </Chip>
              }
            />
          ))}
        </Section>
      ) : null}

      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button variant="danger" icon="log-out" onPress={leave} disabled={busy}>
        Leave group
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space[2], flexWrap: 'wrap' } });
