import { href } from '@/lib/nav';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { AppearancePicker } from '@/components/AppearancePicker';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ActivitiesEditor, GoalEditor } from '@/components/ProfileEditors';
import { Field, Notice, SwitchRow } from '@/components/Field';
import { UsernameField, type UsernameState } from '@/components/UsernameField';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { deleteAccount, myBlocks, saveNotificationSettings, unblock, updateMe } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import { compressAndUpload, pickPhoto } from '@/lib/media';
import { shareApp } from '@/lib/share';
import type { BlockedUser } from '@shared/api';
import { space, useTheme } from '@/theme';

const NOTIFICATION_ROWS = [
  { key: 'messages', label: 'Messages', hint: 'Chats and group messages' },
  { key: 'calls', label: 'Calls', hint: 'Incoming and missed voice and video calls' },
  { key: 'quests', label: 'Quests', hint: 'New weekly quests and a streak reminder in the evening' },
  { key: 'social', label: 'Activity', hint: 'Follows, Respect, comments, replies and mentions' },
  { key: 'friends', label: 'Friends', hint: 'Challenges, what friends finish, bucket list wins' },
] as const;

const GUIDELINES = [
  'Post real proof from today. No stock photos.',
  'Meet only in public places. Never share a home address.',
  'Respect beginners. Everyone starts somewhere.',
  'No harassment, hate or unwanted contact. One report is enough for us to review.',
  'Women-only meetups are for women. Hosts can remove anyone who ignores this.',
];

export default function Settings() {
  const { me: profile, setMe, signOut } = useAuth();
  const { c } = useTheme();
  const [name, setName] = useState(profile?.name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [usernameState, setUsernameState] = useState<UsernameState>('empty');
  const [city, setCity] = useState(profile?.city ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [blocks, setBlocks] = useState<BlockedUser[]>([]);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  const [msg, setMsg] = useState<{ text: string; danger?: boolean } | null>(null);

  useFocusEffect(
    useCallback(() => {
      myBlocks()
        .then(setBlocks)
        .catch(() => {});
    }, []),
  );

  const save = async () => {
    if (name.trim().length < 2) return setMsg({ text: 'Add your name.', danger: true });
    if (usernameState === 'taken' || usernameState === 'invalid' || usernameState === 'empty')
      return setMsg({ text: 'Choose a username that is free.', danger: true });
    if (city.trim().length < 2) return setMsg({ text: 'Add your city.', danger: true });
    setBusy(true);
    try {
      setMe(await updateMe({ name: name.trim(), username, city: city.trim(), bio: bio.trim() || null }));
      setMsg({ text: 'Saved.' });
    } catch (e) {
      setMsg({ text: errorText(e), danger: true });
    }
    setBusy(false);
  };

  const changePhoto = async () => {
    if (!profile) return;
    try {
      const uri = await pickPhoto('library', 'avatar');
      if (!uri) return;
      setMsg(null);
      setPhotoBusy(true);
      setMe(await updateMe({ avatarMediaId: await compressAndUpload(uri, 'avatar') }));
      setMsg({ text: 'Profile photo updated.' });
    } catch (e) {
      setMsg({ text: errorText(e), danger: true });
    } finally {
      setPhotoBusy(false);
    }
  };

  const removeAccount = async () => {
    const first = await confirm({
      title: 'Delete your account?',
      message:
        'This removes your profile, posts, photos, comments, messages and meetups for good. It cannot be undone.',
      confirmLabel: 'Continue',
      destructive: true,
    });
    if (!first) return;
    const second = await confirm({
      title: 'Are you sure?',
      message: 'Everything will be deleted now.',
      confirmLabel: 'Delete my account',
      destructive: true,
    });
    if (!second) return;
    setDeleting(true);
    try {
      await deleteAccount();
      await signOut(); // clears the saved sign-in and returns to the first screen
    } catch (e) {
      setMsg({ text: errorText(e), danger: true });
      setDeleting(false);
    }
  };

  const doUnblock = async (id: string) => {
    try {
      await unblock(id);
      setBlocks(blocks.filter((b) => b.id !== id));
    } catch (e) {
      setMsg({ text: errorText(e), danger: true });
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<Header title="Settings" back />}>
      <Section title="Profile">
        <View style={styles.row}>
          <Avatar name={profile?.name ?? ''} uri={profile?.avatarUrl} size={64} />
          <Button
            variant="outline"
            size="sm"
            icon="camera"
            onPress={changePhoto}
            loading={photoBusy}
            style={styles.center}
          >
            Change photo
          </Button>
        </View>
        <Field label="Name" value={name} onChangeText={setName} maxLength={40} />
        <UsernameField
          value={username}
          onChangeText={setUsername}
          onState={setUsernameState}
          current={profile?.username}
        />
        <Field label="City" value={city} onChangeText={setCity} maxLength={40} />
        <Field
          label="About you"
          placeholder="Morning swimmer, learning badminton."
          value={bio}
          onChangeText={setBio}
          maxLength={160}
          multiline
        />
        {msg ? <Notice tone={msg.danger ? 'danger' : 'info'}>{msg.text}</Notice> : null}
        <Button block onPress={save} loading={busy}>
          Save profile
        </Button>
      </Section>

      <ActivitiesEditor />
      <GoalEditor />

      <Section title="Your circle">
        <Button
          variant="secondary"
          icon="users"
          onPress={() => profile && router.push(href(`/people/${profile.id}?tab=friends`))}
        >
          {`Friends and followers · ${profile?.followerCount ?? 0} followers`}
        </Button>
        <Button variant="secondary" icon="bucket" onPress={() => profile && router.push(href(`/bucket/${profile.id}`))}>
          My bucket list
        </Button>
        <Button variant="outline" icon="share" onPress={() => shareApp(profile?.name)}>
          Invite friends to Reviva
        </Button>
      </Section>

      <Section title="Notifications">
        <T v="body-sm" color="inkMuted">
          Choose what can buzz your phone. You still see everything inside the app.
        </T>
        {NOTIFICATION_ROWS.map((row) => (
          <SwitchRow
            key={row.key}
            label={row.label}
            hint={row.hint}
            value={profile?.notificationSettings[row.key] ?? true}
            onValueChange={async (on) => {
              if (!profile) return;
              setMe({ ...profile, notificationSettings: { ...profile.notificationSettings, [row.key]: on } });
              try {
                await saveNotificationSettings({ [row.key]: on });
              } catch (e) {
                setMe(profile);
                setMsg({ text: errorText(e), danger: true });
              }
            }}
          />
        ))}
      </Section>

      <Section title="Blocked people">
        {blocks.length === 0 ? (
          <T v="body-sm" color="inkMuted">
            You have not blocked anyone.
          </T>
        ) : null}
        {blocks.map((b) => (
          <View key={b.id} style={[styles.blockRow, { borderBottomColor: c.line }]}>
            <T v="body" style={styles.flex}>
              {b.name || 'Blocked person'}
            </T>
            <Button size="sm" variant="outline" onPress={() => doUnblock(b.id)}>
              Unblock
            </Button>
          </View>
        ))}
      </Section>

      <Section title="Appearance">
        <AppearancePicker />
        <T v="caption" color="inkMuted">
          System matches your phone and switches with it.
        </T>
      </Section>

      <Section title="Safety centre">
        <T v="body-sm">
          If you or someone near you is in danger, call 112 first. Challenges are never worth an injury: stop and get
          help if something feels wrong.
        </T>
        <T v="body-sm" color="inkMuted">
          Tell someone where you are going before a meetup or an outdoor challenge, and meet in public places. You can
          report or block anyone from their profile, a post, a chat or a meetup.
        </T>
        <Button variant="outline" icon="circle-alert" onPress={() => void Linking.openURL('tel:112')}>
          Call 112 (emergency)
        </Button>
      </Section>

      <Section title="Community guidelines">
        {GUIDELINES.map((g) => (
          <T key={g} v="body-sm">{`· ${g}`}</T>
        ))}
      </Section>

      <Section title="Privacy">
        <Button variant="secondary" icon="shield-check" onPress={() => router.push('/privacy')}>
          Privacy and terms
        </Button>
      </Section>

      <Section title="Account">
        <T v="body-sm" color="inkMuted">
          {profile?.phone ? `Signed in as +${profile.phone.replace(/^\+/, '')}` : 'Signed in'}
        </T>
        <Button
          variant="outline"
          icon="log-out"
          onPress={async () => {
            if (await confirm({ title: 'Sign out?', confirmLabel: 'Sign out' })) await signOut();
          }}
        >
          Sign out
        </Button>
        <Button variant="danger" icon="trash" onPress={removeAccount} loading={deleting}>
          Delete account
        </Button>
        <T v="caption" color="inkMuted">
          Deleting removes your profile, posts, photos, comments, messages and meetups for good.
        </T>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[2],
    borderBottomWidth: 1,
  },
  flex: { flex: 1 },
});
