import type { PersonCard } from '@shared/api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { Loading } from '@/components/Loader';
import { PersonRow } from '@/components/PersonRow';
import { Header, Screen } from '@/components/Screen';
import { getFollowers, getFollowing, getFriends } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { space } from '@/theme';

type Tab = 'followers' | 'following' | 'friends';

/** Who follows someone, who they follow, and (for you) your friend circle: people who follow each other. */
export default function People() {
  const { id, tab: initial } = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const me = useMe();
  const router = useRouter();
  const mine = id === me;
  const [tab, setTab] = useState<Tab>(initial === 'following' || initial === 'friends' ? initial : 'followers');
  const [data, setData] = useState<{ key: string; rows: PersonCard[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = `${tab}:${id}`;

  useEffect(() => {
    let live = true;
    const call = tab === 'friends' ? getFriends() : tab === 'following' ? getFollowing(id) : getFollowers(id);
    call
      .then((rows) => {
        if (!live) return;
        setData({ key, rows });
        setError(null);
      })
      .catch((e) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [tab, id, key]);
  const rows = data?.key === key ? data.rows : null;

  const title = tab === 'friends' ? 'Friend circle' : tab === 'following' ? 'Following' : 'Followers';
  return (
    <Screen padded={false} header={<Header title={title} back />}>
      <View style={{ flexDirection: 'row', gap: space[2], paddingHorizontal: space[4], paddingBottom: space[3] }}>
        <Chip selected={tab === 'followers'} onPress={() => setTab('followers')}>
          Followers
        </Chip>
        <Chip selected={tab === 'following'} onPress={() => setTab('following')}>
          Following
        </Chip>
        {mine ? (
          <Chip icon="users" selected={tab === 'friends'} onPress={() => setTab('friends')}>
            Friends
          </Chip>
        ) : null}
      </View>
      {error ? (
        <View style={{ padding: space[4] }}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}
      {!rows && !error ? <Loading /> : null}
      {rows && rows.length === 0 ? (
        <EmptyState
          icon="users"
          title={
            tab === 'friends'
              ? 'No friends yet.'
              : tab === 'following'
                ? 'Not following anyone yet.'
                : 'No followers yet.'
          }
          body={
            tab === 'friends'
              ? 'When you and someone else follow each other, you are friends. You can challenge friends and see their bucket lists.'
              : 'Find people from Explore.'
          }
        />
      ) : null}
      {(rows ?? []).map((p) => (
        <PersonRow key={p.id} person={p} showFollow={p.id !== me} onPress={() => router.push(`/user/${p.id}`)} />
      ))}
    </Screen>
  );
}
