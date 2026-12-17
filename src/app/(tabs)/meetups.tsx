import type { MeetupSummary } from '@shared/api';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityFilter } from '@/components/ActivityFilter';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Notice, SearchField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { MeetupCard } from '@/components/MeetupCard';
import { FadeIn } from '@/components/motion';
import { Header, IconButton, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { joinMeetup, leaveMeetup, nearbyMeetups } from '@/lib/api';
import { activityLabel } from '@/lib/activities';
import { useMe } from '@/lib/auth';
import { errorText, meetupDay, meetupTime } from '@/lib/format';
import { getCoords } from '@/lib/location';
import { cancelMeetupReminder, scheduleMeetupReminder } from '@/lib/notifications';
import { radius, space, useTheme } from '@/theme';

export default function Meetups() {
  const { c } = useTheme();
  const router = useRouter();
  const me = useMe();
  const [activity, setActivity] = useState<string | null>(null);
  const [beginner, setBeginner] = useState(false);
  const [women, setWomen] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<MeetupSummary[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      await getCoords().catch(() => null);
      setItems(await nearbyMeetups(activity));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [activity]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const toggleJoin = async (m: MeetupSummary) => {
    try {
      if (m.joined) {
        await leaveMeetup(m.id);
        await cancelMeetupReminder(m.id);
      } else {
        await joinMeetup(m.id);
        await scheduleMeetupReminder(m.id, m.title, m.placeName, new Date(m.startsAt));
      }
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter(
      (m) =>
        (!beginner || m.beginnerFriendly) &&
        (!women || m.womenOnly) &&
        (!q || `${m.title} ${m.placeName} ${m.activity}`.toLowerCase().includes(q)),
    );
  }, [items, beginner, women, query]);

  return (
    <Screen
      padded={false}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
      header={
        <Header
          title="Meetups"
          right={<IconButton icon="plus-box" label="Host a meetup" onPress={() => router.push('/meetup/new')} />}
        />
      }
    >
      <View style={styles.pad}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search meetups" />
      </View>
      <ActivityFilter
        value={activity}
        onChange={setActivity}
        extra={
          <>
            <Chip selected={beginner} onPress={() => setBeginner(!beginner)}>
              Beginner-friendly
            </Chip>
            <Chip selected={women} onPress={() => setWomen(!women)}>
              Women only
            </Chip>
          </>
        }
      />
      <View style={[styles.safety, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
        <Icon name="shield-check" size={18} color="success" />
        <T v="caption" style={styles.flex}>
          Public places only. Report anything that feels wrong.
        </T>
      </View>
      {error ? (
        <View style={styles.pad}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}

      {items && shown.length === 0 ? (
        <EmptyState
          icon="users"
          scene="map"
          title={query || activity ? 'No meetups match.' : 'No meetups near you yet.'}
          body="Host one at a public place. People nearby who do the same activity will see it."
          action={
            <Button onPress={() => router.push('/meetup/new')} icon="plus">
              Host a meetup
            </Button>
          }
        />
      ) : null}

      <View style={styles.list}>
        {shown.map((m, i) => (
          <FadeIn key={m.id} index={i}>
            <MeetupCard
              day={meetupDay(m.startsAt)}
              time={meetupTime(m.startsAt)}
              title={m.title}
              place={m.distanceKm != null ? `${m.placeName} · ${m.distanceKm} km` : m.placeName}
              going={m.going}
              max={m.maxPeople}
              joined={m.joined}
              note={[
                m.host.id === me ? 'You are hosting' : activityLabel(m.activity),
                m.beginnerFriendly && 'Beginner-friendly',
                m.womenOnly && 'Women only',
              ]
                .filter(Boolean)
                .join(' · ')}
              onJoin={m.host.id === me ? undefined : () => toggleJoin(m)}
              onPress={() => router.push(`/meetup/${m.id}`)}
            />
          </FadeIn>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: space[4], paddingTop: space[1], paddingBottom: space[3] },
  safety: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginHorizontal: space[4],
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    marginTop: space[3],
    marginBottom: space[3],
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  list: { paddingTop: space[1] },
});
