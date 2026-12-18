import type { UserQuest } from '@shared/api';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { challengeFriend, getThisWeek } from '@/lib/api';
import { notify } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import { activityIcon } from '@/lib/activities';
import { space } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Sheet } from './Sheet';
import { T } from './Text';

/** Dare a friend: pick one of your own quests this week and send it to them as a challenge. */
export function ChallengeSheet({
  friend,
  onClose,
}: {
  friend: { id: string; name: string } | null;
  onClose: () => void;
}) {
  return (
    <Sheet visible={!!friend} onClose={onClose}>
      {friend ? <Body friend={friend} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Body({ friend, onClose }: { friend: { id: string; name: string }; onClose: () => void }) {
  const [quests, setQuests] = useState<UserQuest[] | null>(null);
  const [picked, setPicked] = useState<UserQuest | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getThisWeek()
      .then((q) => setQuests(q.filter((x) => !x.quest.custom)))
      .catch(() => setQuests([]));
  }, []);

  const send = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      await challengeFriend(friend.id, picked.quest.id);
      onClose();
      notify('Challenge sent', `${friend.name} can accept it from their notifications.`);
    } catch (e) {
      notify('Could not send it', errorText(e));
    }
    setBusy(false);
  };

  return (
    <View style={styles.body}>
      <T v="display-md">{`Challenge ${friend.name}`}</T>
      <T v="body-sm" color="inkMuted">
        Pick one of this week&rsquo;s quests. They get a notification and can add it to their own week.
      </T>
      <View style={styles.chips}>
        {(quests ?? []).map((q) => (
          <Chip
            key={q.id}
            icon={activityIcon(q.quest.activity)}
            selected={picked?.id === q.id}
            onPress={() => setPicked(q)}
          >
            {q.quest.title}
          </Chip>
        ))}
        {quests && quests.length === 0 ? (
          <T v="body-sm" color="inkMuted">
            You have no library quests this week to share yet.
          </T>
        ) : null}
      </View>
      <Button block onPress={send} loading={busy} disabled={!picked}>
        Send challenge
      </Button>
      <Button block variant="ghost" onPress={onClose} disabled={busy}>
        Cancel
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: space[4], paddingTop: space[2], gap: space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
