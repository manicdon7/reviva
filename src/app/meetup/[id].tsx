import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Notice } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Header, IconButton, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { cancelMeetup, getMeetup, joinMeetup, leaveMeetup, startConversation } from '@/lib/api';
import { activityIcon, activityLabel } from '@/lib/activities';
import { useMe } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { errorText, meetupFull } from '@/lib/format';
import { shareMeetup, shareMeetupPlan } from '@/lib/share';
import { cancelMeetupReminder, scheduleMeetupReminder } from '@/lib/notifications';
import type { MeetupDetail as Meetup } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

export default function MeetupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const { c } = useTheme();
  const [m, setM] = useState<Meetup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const [now] = useState(() => Date.now());

  const load = useCallback(() => {
    getMeetup(id)
      .then(setM)
      .catch((e) => setError(errorText(e)));
  }, [id]);
  useFocusEffect(load);

  if (!m)
    return <Screen header={<Header title="" back />}>{error ? <Notice tone="danger">{error}</Notice> : null}</Screen>;

  const host = m.host.id === me;
  const joined = m.joined;
  const full = m.going >= m.maxPeople;
  const past = new Date(m.startsAt).getTime() < now;

  const toggle = async () => {
    setBusy(true);
    try {
      if (joined) {
        await leaveMeetup(m.id);
        await cancelMeetupReminder(m.id);
      } else {
        await joinMeetup(m.id);
        await scheduleMeetupReminder(m.id, m.title, m.placeName, new Date(m.startsAt));
      }
      load();
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  // Safety: send the plan to someone you trust.
  const shareWithContact = () =>
    shareMeetupPlan({
      id: m.id,
      title: m.title,
      when: meetupFull(m.startsAt),
      place: m.placeName,
      host: m.host.name || 'Reviva member',
    });

  // Invite people: the link opens this meetup in the app (or a page to get the app).
  const invite = () =>
    shareMeetup({
      id: m.id,
      title: m.title,
      when: meetupFull(m.startsAt),
      place: m.placeName,
      host: m.host.name || 'Reviva member',
    });

  const cancel = async () => {
    const yes = await confirm({
      title: 'Cancel this meetup?',
      message: 'Everyone who joined sees that it is cancelled.',
      confirmLabel: 'Cancel meetup',
      destructive: true,
    });
    if (!yes) return;
    try {
      await cancelMeetup(m.id);
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        m.cancelled || past ? null : (
          <View style={styles.footer}>
            {host ? (
              <>
                <Button
                  block
                  icon="edit"
                  onPress={() => router.push({ pathname: '/meetup/new', params: { edit: m.id } })}
                >
                  Edit meetup
                </Button>
                <Button block variant="danger" icon="x" onPress={cancel}>
                  Cancel meetup
                </Button>
              </>
            ) : (
              <Button
                block
                variant={joined ? 'outline' : 'primary'}
                onPress={toggle}
                loading={busy}
                disabled={full && !joined}
              >
                {joined ? 'Leave' : full ? 'Full' : 'Join'}
              </Button>
            )}
            {joined || host ? (
              <Button block variant="ghost" icon="shield-check" onPress={shareWithContact}>
                Share with a trusted contact
              </Button>
            ) : null}
          </View>
        )
      }
      header={
        <Header
          title=""
          back
          right={
            <View style={styles.headerActions}>
              {m.cancelled ? null : <IconButton icon="share" label="Invite people" onPress={invite} />}
              {!host ? (
                <IconButton
                  icon="flag"
                  label="Report or block"
                  onPress={() =>
                    setSafety({ type: 'meetup', id: m.id, userId: m.host.id, userName: m.host.name || 'the host' })
                  }
                />
              ) : null}
            </View>
          }
        />
      }
    >
      <View style={styles.titleBlock}>
        <Chip tone="tag" icon={activityIcon(m.activity)}>
          {activityLabel(m.activity)}
        </Chip>
        <T v="display-lg" accessibilityRole="header">
          {m.title}
        </T>
        {m.cancelled ? <Notice tone="danger">This meetup is cancelled.</Notice> : null}
      </View>

      <View style={[styles.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
        <Row icon="calendar" text={meetupFull(m.startsAt)} />
        <Row icon="map-pin" text={m.placeName} />
        <Row icon="users" text={`${m.going} of ${m.maxPeople} going`} />
        <View style={styles.tags}>
          {m.beginnerFriendly ? <Chip tone="tag">Beginner-friendly</Chip> : null}
          {m.womenOnly ? <Chip tone="tag">Women only</Chip> : null}
        </View>
      </View>

      {m.notes ? (
        <Section title="Notes">
          <T v="body">{m.notes}</T>
        </Section>
      ) : null}

      <Section title="Going">
        {m.attendees.map((a) => (
          <Pressable
            key={a.id}
            style={[styles.person, { borderBottomColor: c.line }]}
            onPress={() => router.push(`/user/${a.id}`)}
            accessibilityRole="button"
          >
            <Avatar name={a.name} uri={a.avatarUrl} size={36} />
            <T v="body" style={styles.flex}>
              {a.name || 'Reviva member'}
            </T>
            {a.id === m.host.id ? <Chip tone="tag">Host</Chip> : null}
          </Pressable>
        ))}
      </Section>

      {!host ? (
        <Button
          variant="outline"
          icon="message-circle"
          onPress={async () => {
            try {
              router.push(`/chats/${await startConversation(m.host.id)}`);
            } catch (e) {
              setError(errorText(e));
            }
          }}
        >
          Message the host
        </Button>
      ) : null}

      <Notice>Meet at the place listed, in daylight where you can. Tell someone where you are going.</Notice>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={() => router.back()} />
    </Screen>
  );
}

function Row({ icon, text }: { icon: 'calendar' | 'map-pin' | 'users'; text: string }) {
  return (
    <View style={styles.row}>
      <Icon name={icon} size={18} color="inkMuted" />
      <T v="body" style={styles.flex}>
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  footer: { gap: space[2] },
  titleBlock: { gap: space[2] },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space[4], gap: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  tags: { flexDirection: 'row', gap: space[2], flexWrap: 'wrap' },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[2],
    borderBottomWidth: 1,
  },
  flex: { flex: 1 },
});
