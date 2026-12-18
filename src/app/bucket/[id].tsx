import type { BucketItem, BucketList, BucketVisibility } from '@shared/api';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActionSheet, type SheetAction } from '@/components/ActionSheet';
import { BucketItemSheet, type BucketDraft } from '@/components/BucketItemSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Loading } from '@/components/Loader';
import { Card, Header, IconButton, Screen, Section } from '@/components/Screen';
import { Squish } from '@/components/motion';
import { T } from '@/components/Text';
import {
  addBucketItem,
  deleteBucketItem,
  getBucket,
  getUserBucket,
  setBucketVisibility,
  updateBucketItem,
} from '@/lib/api';
import { activityLabel } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { BUCKET_IDEAS } from '@/lib/bucketIdeas';
import { confirm } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import { success, tap, warn } from '@/lib/haptics';
import { shareBucket } from '@/lib/share';
import { radius, space, useTheme } from '@/theme';

const VISIBILITY: { id: BucketVisibility; label: string }[] = [
  { id: 'private', label: 'Only me' },
  { id: 'friends', label: 'Friends' },
  { id: 'public', label: 'Everyone' },
];

const today = () => new Date().toISOString().slice(0, 10);
const when = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** A yearly bucket list: things to do this year, each with an optional target date. Yours is editable; a friend's is not. */
export default function Bucket() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, setMe } = useAuth();
  const { c } = useTheme();
  const mine = id === me?.id;
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [list, setList] = useState<BucketList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<BucketItem | null>(null);
  const [adding, setAdding] = useState<{ title?: string; activity?: string | null } | boolean>(false);
  const [menu, setMenu] = useState<SheetAction[] | null>(null);

  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    (mine ? getBucket(year) : getUserBucket(id, year))
      .then((l) => {
        if (!live) return;
        setList(l);
        setError(null);
      })
      .catch((e) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [id, mine, year, tick]);

  const items = useMemo(() => list?.items ?? [], [list]);
  const done = items.filter((i) => i.done).length;
  const owner = mine ? (me?.name ?? '') : 'Their';

  const toggle = async (item: BucketItem) => {
    const next = !item.done;
    setList((l) => (l ? { ...l, items: l.items.map((i) => (i.id === item.id ? { ...i, done: next } : i)) } : l));
    if (next) success();
    else tap();
    try {
      const saved = await updateBucketItem(item.id, { done: next });
      setList((l) => (l ? { ...l, items: l.items.map((i) => (i.id === item.id ? saved : i)) } : l));
    } catch (e) {
      setError(errorText(e));
      load();
    }
  };

  const create = async (draft: BucketDraft) => {
    const created = await addBucketItem({ year, ...draft });
    setList((l) => (l ? { ...l, items: [...l.items, created] } : l));
    load();
  };
  const save = async (draft: BucketDraft) => {
    if (!editing) return;
    const saved = await updateBucketItem(editing.id, draft);
    setList((l) => (l ? { ...l, items: l.items.map((i) => (i.id === saved.id ? saved : i)) } : l));
    load();
  };
  const remove = async (item: BucketItem) => {
    if (
      !(await confirm({
        title: 'Remove this from your list?',
        message: item.title,
        confirmLabel: 'Remove',
        destructive: true,
      }))
    )
      return;
    try {
      await deleteBucketItem(item.id);
      warn();
      setList((l) => (l ? { ...l, items: l.items.filter((i) => i.id !== item.id) } : l));
    } catch (e) {
      setError(errorText(e));
    }
  };

  const setVisibility = async (v: BucketVisibility) => {
    setList((l) => (l ? { ...l, visibility: v } : l));
    try {
      setMe(await setBucketVisibility(v));
    } catch (e) {
      setError(errorText(e));
      load();
    }
  };

  const openMenu = (item: BucketItem) => {
    tap();
    setMenu([
      { label: 'Edit', icon: 'edit', onPress: () => setEditing(item) },
      { label: 'Remove', icon: 'trash', destructive: true, onPress: () => void remove(item) },
    ]);
  };

  const ideas = useMemo(
    () => BUCKET_IDEAS.filter((i) => !items.some((x) => x.title.toLowerCase() === i.title.toLowerCase())).slice(0, 6),
    [items],
  );

  return (
    <Screen
      header={
        <Header
          title={mine ? 'My bucket list' : `${owner} bucket list`}
          back
          right={
            <>
              {mine ? (
                <IconButton icon="share" label="Share my bucket list" onPress={() => me && shareBucket(me, year)} />
              ) : null}
              {mine ? <IconButton icon="plus" label="Add an item" onPress={() => setAdding(true)} /> : null}
            </>
          }
        />
      }
    >
      <View style={styles.years}>
        <IconButton icon="chevron-left" label={`${year - 1}`} onPress={() => setYear((y) => y - 1)} />
        <T v="display-md">{String(year)}</T>
        <IconButton icon="chevron-right" label={`${year + 1}`} onPress={() => setYear((y) => y + 1)} />
      </View>

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {!list && !error ? <Loading /> : null}

      {list ? (
        <Card>
          <View style={styles.progressRow}>
            <T v="title">{items.length ? `${done} of ${items.length} done` : 'Nothing here yet'}</T>
            {items.length ? <T v="body-sm" color="inkMuted">{`${Math.round((done / items.length) * 100)}%`}</T> : null}
          </View>
          <View
            style={[styles.track, { backgroundColor: c.line }]}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: items.length, now: done }}
          >
            <View
              style={[
                styles.fill,
                { backgroundColor: c.coral, width: `${items.length ? (done / items.length) * 100 : 0}%` },
              ]}
            />
          </View>
        </Card>
      ) : null}

      {mine && list ? (
        <Section title="Who can see it">
          <View style={styles.chips}>
            {VISIBILITY.map((v) => (
              <Chip key={v.id} selected={list.visibility === v.id} onPress={() => setVisibility(v.id)}>
                {v.label}
              </Chip>
            ))}
          </View>
          <T v="caption" color="inkMuted">
            Friends are people who follow each other. They are told when you tick something off, unless the list is only
            yours.
          </T>
        </Section>
      ) : null}

      {list && items.length === 0 ? (
        mine ? (
          <>
            <EmptyState
              icon="bucket"
              title={`What do you want to do in ${year}?`}
              body="Add the things you keep saying you will do. A date is optional."
              action={<Button onPress={() => setAdding(true)}>Add the first one</Button>}
            />
            <Section title="Ideas">
              <View style={styles.chips}>
                {ideas.map((i) => (
                  <Chip key={i.title} icon="plus" onPress={() => setAdding({ title: i.title, activity: i.activity })}>
                    {i.title}
                  </Chip>
                ))}
              </View>
            </Section>
          </>
        ) : (
          <EmptyState icon="bucket" title="Nothing on this list for this year." />
        )
      ) : null}

      {items.map((item) => {
        const overdue = !item.done && item.targetDate !== null && item.targetDate < today();
        return (
          <View key={item.id} style={[styles.item, { borderColor: c.line, backgroundColor: c.surfaceRaised }]}>
            <Squish
              onPress={mine ? () => void toggle(item) : undefined}
              disabled={!mine}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.done }}
              accessibilityLabel={item.title}
              style={[
                styles.check,
                {
                  borderColor: item.done ? c.coral : c.lineStrong,
                  backgroundColor: item.done ? c.coral : 'transparent',
                },
              ]}
              scaleTo={0.85}
            >
              {item.done ? <Icon name="check" size={18} color="onCoral" weight="bold" /> : null}
            </Squish>
            <Squish
              onPress={mine ? () => setEditing(item) : undefined}
              onLongPress={mine ? () => openMenu(item) : undefined}
              disabled={!mine}
              style={styles.text}
              scaleTo={0.99}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${item.title}`}
            >
              <T v="body" style={item.done ? styles.done : undefined}>
                {item.title}
              </T>
              <View style={styles.meta}>
                {item.activity ? (
                  <T v="caption" color="inkMuted">
                    {activityLabel(item.activity)}
                  </T>
                ) : null}
                {item.targetDate ? (
                  <T v="caption" color={overdue ? 'danger' : 'inkMuted'}>
                    {item.done
                      ? `Done ${item.doneAt ? new Date(item.doneAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}`
                      : `${overdue ? 'Was due' : 'By'} ${when(item.targetDate)}`}
                  </T>
                ) : item.done && item.doneAt ? (
                  <T
                    v="caption"
                    color="inkMuted"
                  >{`Done ${new Date(item.doneAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}</T>
                ) : null}
              </View>
              {item.notes ? (
                <T v="body-sm" color="inkMuted">
                  {item.notes}
                </T>
              ) : null}
            </Squish>
          </View>
        );
      })}

      <BucketItemSheet
        year={year}
        item={editing}
        initial={typeof adding === 'object' ? adding : undefined}
        visible={!!editing || !!adding}
        onClose={() => {
          setEditing(null);
          setAdding(false);
        }}
        onSave={editing ? save : create}
      />
      <ActionSheet title="Bucket list item" actions={menu} onClose={() => setMenu(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  years: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[4] },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden', marginTop: space[2] },
  fill: { height: '100%', borderRadius: radius.pill },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
    padding: space[3],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  text: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', gap: space[3], flexWrap: 'wrap' },
  done: { textDecorationLine: 'line-through', opacity: 0.6 },
});
