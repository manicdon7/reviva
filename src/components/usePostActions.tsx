import type { FeedPost } from '@shared/api';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Share } from 'react-native';
import { deletePost, setReaction, setSaved } from '@/lib/api';
import { activityLabel } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { confirm, notify } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import type { PostActions } from './PostCard';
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
  const { me } = useAuth();
  const [safety, setSafety] = useState<SafetyTarget | null>(null);

  const respect = useCallback(
    async (p: FeedPost) => {
      const on = !p.myReactions.includes('respect');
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
      message: `${p.author.name} just did "${quest}" on Reviva. Set a goal. Finish it. Meet the people doing the same.`,
    }).catch(() => {});
  }, []);

  const more = useCallback(
    async (p: FeedPost) => {
      if (p.author.id !== me?.id) {
        setSafety({ type: 'post', id: p.id, userId: p.author.id, userName: p.author.name || 'this person' });
        return;
      }
      const yes = await confirm({
        title: 'Delete this post?',
        message: 'The photo and its comments are removed. Your quest progress stays.',
        confirmLabel: 'Delete',
        destructive: true,
      });
      if (!yes) return;
      try {
        await deletePost(p.id);
        onRemoved?.(p.id);
      } catch (e) {
        notify('Could not delete the post', errorText(e));
      }
    },
    [me, onRemoved],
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

  const sheet = <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={onBlocked} />;
  return { actionsFor, sheet };
}
