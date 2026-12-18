import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import type { BucketItem } from '@shared/api';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { activityLabel } from '@/lib/activities';
import { errorText } from '@/lib/format';
import { space } from '@/theme';
import { ActivityPicker } from './ActivityPicker';
import { Button } from './Button';
import { Chip } from './Chip';
import { Field, Notice } from './Field';
import { Sheet } from './Sheet';
import { T } from './Text';

export type BucketDraft = { title: string; activity: string | null; targetDate: string | null; notes: string | null };

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s: string) => new Date(`${s}T12:00:00`);
const pretty = (s: string) =>
  fromIso(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Add a bucket-list item or edit one: a title, an optional activity, an optional target date, and notes. */
export function BucketItemSheet({
  year,
  item,
  initial,
  visible,
  onClose,
  onSave,
}: {
  year: number;
  /** The item being edited; null for a new one. */
  item: BucketItem | null;
  /** Starting values for a new item (from an idea). */
  initial?: { title?: string; activity?: string | null };
  visible: boolean;
  onClose: () => void;
  onSave: (draft: BucketDraft) => Promise<void>;
}) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      {visible ? (
        <Form
          key={item?.id ?? initial?.title ?? 'new'}
          year={year}
          item={item}
          initial={initial}
          onClose={onClose}
          onSave={onSave}
        />
      ) : null}
    </Sheet>
  );
}

function Form({
  year,
  item,
  initial,
  onClose,
  onSave,
}: {
  year: number;
  item: BucketItem | null;
  initial?: { title?: string; activity?: string | null };
  onClose: () => void;
  onSave: (draft: BucketDraft) => Promise<void>;
}) {
  const [title, setTitle] = useState(item?.title ?? initial?.title ?? '');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [activity, setActivity] = useState<string | null>(item?.activity ?? initial?.activity ?? null);
  const [date, setDate] = useState<string | null>(item?.targetDate ?? null);
  const [picking, setPicking] = useState(false);
  const [choosingActivity, setChoosingActivity] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const min = new Date(year, 0, 1);
  const max = new Date(year, 11, 31);
  const onPick = (e: DateTimePickerEvent, d?: Date) => {
    setPicking(false);
    if (e.type === 'set' && d) setDate(toIso(d));
  };
  const openPicker = () => {
    const value = date ? fromIso(date) : new Date(Math.min(Math.max(Date.now(), min.getTime()), max.getTime()));
    if (Platform.OS === 'android')
      DateTimePickerAndroid.open({ value, mode: 'date', minimumDate: min, maximumDate: max, onChange: onPick });
    else setPicking((v) => !v);
  };

  const save = async () => {
    if (title.trim().length < 3) return setError('Say what you want to do, in a few words.');
    setBusy(true);
    setError(null);
    try {
      await onSave({ title: title.trim(), activity, targetDate: date, notes: notes.trim() || null });
      onClose();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
      <T v="display-md">{item ? 'Edit bucket list item' : `Add to your ${year} list`}</T>
      <Field
        label="What do you want to do?"
        placeholder="Watch the sunrise from Nandi Hills"
        value={title}
        onChangeText={setTitle}
        maxLength={120}
        autoFocus={!item}
        error={error}
      />

      <View style={styles.block}>
        <T v="label">By when? (optional)</T>
        <View style={styles.row}>
          <Chip icon="calendar" selected={!!date} onPress={openPicker}>
            {date ? pretty(date) : 'Pick a date'}
          </Chip>
          {date ? (
            <Chip icon="x" onPress={() => setDate(null)}>
              No date
            </Chip>
          ) : null}
        </View>
        {Platform.OS === 'ios' && picking ? (
          <DateTimePicker
            value={date ? fromIso(date) : min}
            mode="date"
            display="inline"
            minimumDate={min}
            maximumDate={max}
            onChange={onPick}
          />
        ) : null}
        <T v="caption" color="inkMuted">
          Leave it empty if there is no deadline.
        </T>
      </View>

      <View style={styles.block}>
        <T v="label">Activity (optional)</T>
        <View style={styles.row}>
          <Chip icon={activity ? 'check' : 'plus'} selected={!!activity} onPress={() => setChoosingActivity((v) => !v)}>
            {activity ? activityLabel(activity) : 'Link an activity'}
          </Chip>
          {activity ? (
            <Chip icon="x" onPress={() => setActivity(null)}>
              Remove
            </Chip>
          ) : null}
        </View>
        {choosingActivity ? (
          <ActivityPicker
            selected={activity ? [activity] : []}
            limit={12}
            onToggle={(a) => {
              setActivity(a);
              setChoosingActivity(false);
            }}
          />
        ) : null}
      </View>

      <Field
        label="Notes (optional)"
        placeholder="Who with, what to bring…"
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={300}
      />
      {error && !title ? <Notice tone="danger">{error}</Notice> : null}
      <Button block onPress={save} loading={busy}>
        {item ? 'Save changes' : 'Add to my list'}
      </Button>
      <Button block variant="ghost" onPress={onClose} disabled={busy}>
        Cancel
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space[4], paddingTop: space[2], paddingBottom: space[6], gap: space[3] },
  block: { gap: space[2] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
