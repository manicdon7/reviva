import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityPicker } from '@/components/ActivityPicker';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice } from '@/components/Field';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { createMeetup, getMeetup, suggestVenues, updateMeetup } from '@/lib/api';
import { activityLabel, type Activity } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { CHENNAI, getCoords, type Coords } from '@/lib/location';
import { scheduleMeetupReminder } from '@/lib/notifications';
import type { Venue } from '@shared/api';
import { space } from '@/theme';

const HOURS = [6, 7, 8, 9, 17, 18, 19, 20];

function istDate(dayOffset: number, hour: number) {
  // Build the time in India time (UTC+5:30) regardless of the phone's timezone.
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const y = ist.getUTCFullYear(),
    m = ist.getUTCMonth(),
    d = ist.getUTCDate() + dayOffset;
  return new Date(Date.UTC(y, m, d, hour, 0) - 5.5 * 3600_000);
}

function dayLabel(offset: number) {
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  return istDate(offset, 12).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
  });
}

function hourLabel(h: number) {
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
}

export default function NewMeetup() {
  const { edit: editId } = useLocalSearchParams<{ edit?: string }>();
  const editing = !!editId;
  const router = useRouter();
  const { me } = useAuth();
  const [activity, setActivity] = useState<Activity>(me?.goal?.category ?? me?.interests[0]?.activity ?? 'badminton');
  const [title, setTitle] = useState('');
  const [coords, setCoords] = useState<Coords>(CHENNAI);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [venue, setVenue] = useState<Venue | null>(null);
  const [customPlace, setCustomPlace] = useState('');
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(7);
  const [max, setMax] = useState(6);
  const [notes, setNotes] = useState('');
  const [beginner, setBeginner] = useState(true);
  const [women, setWomen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const [timeTouched, setTimeTouched] = useState(false);
  const [placeTouched, setPlaceTouched] = useState(false);
  const [going, setGoing] = useState(0);

  // Editing: start from what the meetup says now. Time and place are only sent if they are changed.
  useEffect(() => {
    if (!editId) return;
    getMeetup(editId)
      .then((m) => {
        setActivity(m.activity);
        setTitle(m.title);
        setCustomPlace(m.placeName);
        setMax(m.maxPeople);
        setNotes(m.notes ?? '');
        setBeginner(m.beginnerFriendly);
        setWomen(m.womenOnly);
        setGoing(m.going);
        const ist = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000);
        const startsAt = ist(new Date(m.startsAt));
        const today = ist(new Date());
        const days = Math.round(
          (Date.UTC(startsAt.getUTCFullYear(), startsAt.getUTCMonth(), startsAt.getUTCDate()) -
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) /
            86_400_000,
        );
        setDay(Math.max(0, Math.min(6, days)));
        setHour(startsAt.getUTCHours());
      })
      .catch((e) => setError(errorText(e)));
  }, [editId]);

  useEffect(() => {
    getCoords(false)
      .then((c) => c && setCoords(c))
      .catch(() => {});
  }, []);
  useEffect(() => {
    suggestVenues(activity, coords)
      .then(setVenues)
      .catch(() => setVenues([]));
  }, [activity, coords]);

  const startsAt = useMemo(() => istDate(day, hour), [day, hour]);
  const past = startsAt.getTime() < now;

  const save = async () => {
    const place = venue?.name ?? customPlace.trim();
    if (title.trim().length < 3) return setError('Add a title, like "Doubles at Nehru Stadium".');
    if (!place) return setError('Pick a public place or type one.');
    if (past && (!editing || timeTouched)) return setError('Pick a time in the future.');
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await updateMeetup(editId!, {
          title: title.trim(),
          maxPeople: max,
          notes: notes.trim() || null,
          beginnerFriendly: beginner,
          womenOnly: women,
          ...(timeTouched ? { startsAt: startsAt.toISOString() } : {}),
          ...(placeTouched ? { placeName: place, location: venue?.location ?? coords } : {}),
        });
        if (timeTouched) await scheduleMeetupReminder(editId!, title.trim(), place, startsAt).catch(() => {});
        router.back();
        return;
      }
      const id = await createMeetup({
        activity,
        title: title.trim(),
        placeName: place,
        location: venue?.location ?? coords,
        startsAt: startsAt.toISOString(),
        maxPeople: max,
        notes: notes.trim() || null,
        beginnerFriendly: beginner,
        womenOnly: women,
      });
      await scheduleMeetupReminder(id, title.trim(), place, startsAt).catch(() => {});
      router.replace(`/meetup/${id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <Button block onPress={save} loading={busy}>
          {editing ? 'Save changes' : 'Create meetup'}
        </Button>
      }
      header={<Header title={editing ? 'Edit meetup' : 'Host a meetup'} back />}
    >
      {editing ? null : (
        <Section title="Activity">
          <ActivityPicker
            selected={[activity]}
            onToggle={(a) => {
              setActivity(a);
              setVenue(null);
            }}
          />
        </Section>
      )}

      <Field
        label="Title"
        placeholder="Doubles at Nehru Stadium"
        value={title}
        onChangeText={setTitle}
        maxLength={80}
      />

      <Section title="Public place">
        <T v="body-sm" color="inkMuted">
          Meetups happen in public places only. Never use a home address.
        </T>
        {venues.length === 0 ? (
          <T
            v="body-sm"
            color="inkMuted"
          >{`No suggested places for ${activityLabel(activity)} yet. Type a public place below.`}</T>
        ) : null}
        <View style={styles.row}>
          {venues.map((v) => (
            <Chip
              key={v.id}
              icon="map-pin"
              selected={venue?.id === v.id}
              onPress={() => {
                setVenue(v);
                setCustomPlace('');
                setPlaceTouched(true);
              }}
            >
              {`${v.name} · ${v.distanceKm} km`}
            </Chip>
          ))}
        </View>
        <Field
          placeholder="Or type a public place"
          value={customPlace}
          onChangeText={(t) => {
            setCustomPlace(t);
            setPlaceTouched(true);
            if (t) setVenue(null);
          }}
          maxLength={80}
          hint={customPlace ? 'We use your current area for the map position.' : undefined}
        />
      </Section>

      <Section title="When">
        <View style={styles.row}>
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <Chip
              key={d}
              selected={day === d}
              onPress={() => {
                setDay(d);
                setTimeTouched(true);
              }}
            >
              {dayLabel(d)}
            </Chip>
          ))}
        </View>
        <View style={styles.row}>
          {(HOURS.includes(hour) ? HOURS : [...HOURS, hour].sort((a, b) => a - b)).map((h) => (
            <Chip
              key={h}
              selected={hour === h}
              onPress={() => {
                setHour(h);
                setTimeTouched(true);
              }}
            >
              {hourLabel(h)}
            </Chip>
          ))}
        </View>
        {past ? <Notice tone="danger">That time has passed. Pick a later one.</Notice> : null}
      </Section>

      <Section title="How many people, including you">
        <View style={styles.row}>
          {[2, 4, 6, 8, 12]
            .filter((n) => n >= going)
            .map((n) => (
              <Chip key={n} selected={max === n} onPress={() => setMax(n)}>
                {String(n)}
              </Chip>
            ))}
        </View>
      </Section>

      <Section title="Who it is for">
        <View style={styles.row}>
          <Chip selected={beginner} onPress={() => setBeginner(!beginner)}>
            Beginner-friendly
          </Chip>
          <Chip selected={women} onPress={() => setWomen(!women)}>
            Women only
          </Chip>
        </View>
      </Section>

      <Field
        label="Notes"
        placeholder="Bring your own racquet. We split the court fee."
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={300}
      />
      {error ? <Notice tone="danger">{error}</Notice> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] } });
