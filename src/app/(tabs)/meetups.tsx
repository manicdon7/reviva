import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { MeetupCard } from '@/components/MeetupCard';
import { Header, Screen } from '@/components/Screen';
import { joinMeetup, leaveMeetup, nearbyMeetups } from '@/lib/api';
import { ACTIVITIES, ACTIVITY_LABEL, type Activity } from '@/lib/activities';
import { errorText, meetupDay, meetupTime } from '@/lib/format';
import { getCoords } from '@/lib/location';
import { cancelMeetupReminder, scheduleMeetupReminder } from '@/lib/notifications';
import type { MeetupSummary } from '@shared/api';
import { space } from '@/theme';

export default function Meetups() {
  const router = useRouter();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [beginner, setBeginner] = useState(false);
  const [women, setWomen] = useState(false);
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
      load();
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
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const shown = (items ?? []).filter((m) => (!beginner || m.beginnerFriendly) && (!women || m.womenOnly));

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      <Header title="Meetups" />
      <View style={styles.filters}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          <Chip selected={!activity} onPress={() => setActivity(null)}>
            All
          </Chip>
          {ACTIVITIES.map((a) => (
            <Chip key={a} selected={activity === a} onPress={() => setActivity(activity === a ? null : a)}>
              {ACTIVITY_LABEL[a]}
            </Chip>
          ))}
        </ScrollView>
        <View style={styles.row}>
          <Chip selected={beginner} onPress={() => setBeginner(!beginner)}>
            Beginner-friendly
          </Chip>
          <Chip selected={women} onPress={() => setWomen(!women)}>
            Women only
          </Chip>
        </View>
      </View>

      <Button block icon="plus" onPress={() => router.push('/meetup/new')}>
        Host a meetup
      </Button>
      {error ? <Notice tone="danger">{error}</Notice> : null}

      {items && shown.length === 0 ? (
        <EmptyState
          icon="users"
          title="No meetups near you yet."
          body="Host one at a public place. People nearby who do the same activity will see it."
        />
      ) : null}

      <View style={styles.list}>
        {shown.map((m) => (
          <MeetupCard
            key={m.id}
            day={meetupDay(m.startsAt)}
            time={meetupTime(m.startsAt)}
            title={m.title}
            place={m.distanceKm != null ? `${m.placeName} · ${m.distanceKm} km` : m.placeName}
            going={m.going}
            max={m.maxPeople}
            joined={m.joined}
            tags={[m.beginnerFriendly && 'Beginner-friendly', m.womenOnly && 'Women only'].filter(Boolean) as string[]}
            onJoin={() => toggleJoin(m)}
            onPress={() => router.push(`/meetup/${m.id}`)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: space[2] },
  row: { flexDirection: 'row', gap: space[2] },
  list: { gap: space[4] },
});
