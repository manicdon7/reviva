import type { PersonCard } from '@shared/api';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice, SearchField } from '@/components/Field';
import { Loading } from '@/components/Loader';
import { PersonRow } from '@/components/PersonRow';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { createGroup, getFriends, getFollowing, search } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { MAX_GROUP_MEMBERS } from '@shared/api';
import { space } from '@/theme';

/** Make a group chat: a name and the people to put in it (friends first, or search for anyone). */
export default function NewGroup() {
  const router = useRouter();
  const me = useMe();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<PersonCard[]>([]);
  const [friends, setFriends] = useState<PersonCard[] | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<PersonCard[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Friends first; if there are none yet, people you follow.
    getFriends()
      .then(async (f) => setFriends(f.length ? f : me ? await getFollowing(me) : []))
      .catch(() => setFriends([]));
  }, [me]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setFound([]);
    const timer = setTimeout(() => {
      search(q)
        .then((r) => setFound(r.people.map((p) => ({ ...p, following: false, followsYou: false }))))
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const isPicked = (id: string) => picked.some((p) => p.id === id);
  const toggle = (p: PersonCard) =>
    setPicked((cur) =>
      isPicked(p.id) ? cur.filter((x) => x.id !== p.id) : cur.length < MAX_GROUP_MEMBERS - 1 ? [...cur, p] : cur,
    );

  const list = useMemo(
    () => (query.trim().length >= 2 ? found : (friends ?? [])).filter((p) => p.id !== me),
    [query, found, friends, me],
  );

  const create = async () => {
    if (name.trim().length < 2) return setError('Give the group a name.');
    if (picked.length === 0) return setError('Pick at least one person.');
    setBusy(true);
    setError(null);
    try {
      const id = await createGroup(
        name.trim(),
        picked.map((p) => p.id),
      );
      router.replace(`/chats/${id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={<Header title="New group" back />}
      footer={
        <Button block onPress={create} loading={busy} disabled={!name.trim() || picked.length === 0}>
          {picked.length ? `Create group with ${picked.length}` : 'Create group'}
        </Button>
      }
    >
      <Field
        label="Group name"
        placeholder="Sunday swimmers"
        value={name}
        onChangeText={setName}
        maxLength={40}
        returnKeyType="done"
      />
      {picked.length ? (
        <View style={styles.row}>
          {picked.map((p) => (
            <Chip key={p.id} icon="x" onPress={() => toggle(p)}>
              {p.name.split(' ')[0] ?? p.name}
            </Chip>
          ))}
        </View>
      ) : null}
      <SearchField value={query} onChangeText={setQuery} placeholder="Search people to add" />
      <Section title={query.trim().length >= 2 ? 'Results' : 'Your friends'}>
        {!friends && query.trim().length < 2 ? <Loading /> : null}
        {list.length === 0 && friends ? (
          <T v="body-sm" color="inkMuted">
            {query.trim().length >= 2
              ? 'No one found.'
              : 'You have no friends yet. Follow people (and have them follow you back), or search above.'}
          </T>
        ) : null}
        {list.map((p) => (
          <PersonRow
            key={p.id}
            person={p}
            onPress={() => toggle(p)}
            right={
              <Chip selected={isPicked(p.id)} icon={isPicked(p.id) ? 'check' : 'plus'} onPress={() => toggle(p)}>
                {isPicked(p.id) ? 'Added' : 'Add'}
              </Chip>
            }
          />
        ))}
      </Section>
      {error ? <Notice tone="danger">{error}</Notice> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] } });
