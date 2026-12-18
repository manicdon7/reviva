import type { PersonCard } from '@shared/api';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { follow } from '@/lib/api';
import { tap } from '@/lib/haptics';
import { notify } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import { space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Squish } from './motion';
import { T } from './Text';

/** Follow, Following or Follow back, with the change shown at once and undone if the server says no. */
export function FollowButton({
  userId,
  following,
  followsYou,
  size = 'sm',
  onChange,
}: {
  userId: string;
  following: boolean;
  followsYou?: boolean;
  size?: 'sm' | 'md';
  onChange?: (following: boolean) => void;
}) {
  const [on, setOn] = useState(following);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    const next = !on;
    setOn(next);
    setBusy(true);
    tap();
    try {
      await follow(userId, next);
      onChange?.(next);
    } catch (e) {
      setOn(!next);
      notify('Could not update that', errorText(e));
    }
    setBusy(false);
  };
  return (
    <Button
      size={size}
      variant={on ? 'outline' : 'primary'}
      icon={on ? 'user-check' : 'user-plus'}
      onPress={toggle}
      disabled={busy}
    >
      {on ? 'Following' : followsYou ? 'Follow back' : 'Follow'}
    </Button>
  );
}

/** A person in a list: photo, name, @username and why they are shown, with something on the right. */
export function PersonRow({
  person,
  right,
  onPress,
  showFollow = true,
}: {
  person: PersonCard;
  right?: ReactNode;
  onPress?: () => void;
  showFollow?: boolean;
}) {
  const router = useRouter();
  const { c } = useTheme();
  const detail =
    person.reason ?? [person.username ? `@${person.username}` : null, person.city].filter(Boolean).join(' · ');
  return (
    <View style={styles.row}>
      <Squish
        onPress={onPress ?? (() => router.push(`/user/${person.id}`))}
        accessibilityRole="button"
        accessibilityLabel={`${person.name}, open profile`}
        style={styles.who}
        scaleTo={0.99}
      >
        <Avatar name={person.name} uri={person.avatarUrl} size={46} />
        <View style={styles.text}>
          <T v="name" numberOfLines={1}>
            {person.name || 'Reviva member'}
          </T>
          {detail ? (
            <T v="body-sm" color="inkMuted" numberOfLines={1}>
              {detail}
            </T>
          ) : null}
        </View>
      </Squish>
      {right ??
        (showFollow ? (
          <FollowButton userId={person.id} following={person.following} followsYou={person.followsYou} />
        ) : null)}
      <View style={[styles.line, { backgroundColor: c.line }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3] },
  text: { flex: 1 },
  line: { position: 'absolute', left: space[4], right: space[4], bottom: 0, height: StyleSheet.hairlineWidth * 2 },
});
