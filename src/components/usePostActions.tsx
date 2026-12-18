import type { FeedPost } from '@shared/api';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Share } from 'react-native';
import { deletePost, setReaction, setSaved } from '@/lib/api';
import { press, tap, warn } from '@/lib/haptics';
import { activityLabel } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { confirm, notify } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import { ActionSheet, type SheetAction } from './ActionSheet';
import { EditPostSheet } from './EditPostSheet';
import type { PostActions } from './PostCard';
import { postLink } from '@/lib/links';
import { SafetySheet, type SafetyTarget } from './SafetySheet';

/**
 * Everything you can do to a post, shared by Home, Explore and the post screen. Changes show
 * straight away and roll back if the server says no.
 */
export function usePostActions({
  update,
  onRemoved,
  onBlocked,
}: {
  /** Apply a change to the post with this id in the screen's own state. */
  update: (id: string, change: (p: FeedPost) => FeedPost) => void;
  onRemoved?: (id: string) => void;
  onBlocked?: () => void;
}) {
  const router = useRouter();
  const { me, refreshMe } = useAuth();
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const [menu, setMenu] = useState<{ post: FeedPost; actions: SheetAction[] } | null>(null);
  const [editing, setEditing] = useState<FeedPost | null>(null);

  const respect = useCallback(
    async (p: FeedPost) => {
      const on = !p.myReactions.includes('respect');
      tap();
      const flip = (x: FeedPost, add: boolean): FeedPost => ({
        ...x,
        reactions: { ...x.reactions, respect: Math.max(0, x.reactions.respect + (add ? 1 : -1)) },
        myReactions: add ? [...x.myReactions, 'respect'] : x.myReactions.filter((r) => r !== 'respect'),
        respectBy: add ? (me?.name ?? x.respectBy) : x.respectBy,
      });
      update(p.id, (x) => flip(x, on));
      try {
        await setReaction(p.id, 'respect', on);
      } catch (e) {
        update(p.id, (x) => flip(x, !on));
        notify('Could not save that', errorText(e));
      }
    },
    [update, me],
  );

  const save = useCallback(
    async (p: FeedPost) => {
      const on = !p.saved;
      update(p.id, (x) => ({ ...x, saved: on }));
      try {
        await setSaved(p.id, on);
      } catch (e) {
        update(p.id, (x) => ({ ...x, saved: !on }));
        notify('Could not save that', errorText(e));
      }
    },
    [update],
  );

  const share = useCallback((p: FeedPost) => {
    const quest = p.questTitle ?? activityLabel(p.activity);
    Share.share({
      message: `${p.author.name} just did "${quest}" on Reviva. ${postLink(p.id)}`,
    }).catch(() => {});
  }, []);

  const remove = useCallback(
    async (p: FeedPost) => {
      const yes = await confirm({
        title: 'Delete this post?',
        message: 'The photo and its comments go. The streak day and quest progress it added are taken back too.',
        confirmLabel: 'Delete',
        destructive: true,
      });
      if (!yes) return;
      try {
        await deletePost(p.id);
        warn();
        onRemoved?.(p.id);
        void refreshMe(); // streak and counts on your profile update straight away
      } catch (e) {
        notify('Could not delete the post', errorText(e));
      }
    },
    [onRemoved, refreshMe],
  );

  const more = useCallback(
    async (p: FeedPost) => {
      if (p.author.id !== me?.id) {
        setSafety({ type: 'post', id: p.id, userId: p.author.id, userName: p.author.name || 'this person' });
        return;
      }
      press();
      setMenu({
        post: p,
        actions: [
          { label: 'Edit post', icon: 'edit', onPress: () => setEditing(p) },
          { label: 'Delete post', icon: 'trash', destructive: true, onPress: () => void remove(p) },
        ],
      });
    },
    [me, remove],
  );

  const actionsFor = useCallback(
    (p: FeedPost): PostActions => ({
      onAuthor: () => router.push(`/user/${p.author.id}`),
      onOpen: () => router.push(`/post/${p.id}`),
      onComments: () => router.push(`/post/${p.id}`),
      onRespect: () => respect(p),
      onSave: () => save(p),
      onShare: () => share(p),
      onMore: () => more(p),
    }),
    [router, respect, save, share, more],
  );

  const sheet = (
    <>
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={onBlocked} />
      <ActionSheet title="Your post" actions={menu?.actions ?? null} onClose={() => setMenu(null)} />
      <EditPostSheet
        post={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved) => update(saved.id, (x) => ({ ...x, ...saved }))}
      />
    </>
  );
  return { actionsFor, sheet };
}
