import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { activityIcon, activityLabel } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { useActivities } from '@/lib/useActivities';
import { space } from '@/theme';
import { Chip } from './Chip';

/** "All" plus every activity worth filtering by: the person's own first, then the popular ones. */
export function ActivityFilter({
  value,
  onChange,
  extra,
}: {
  value: string | null;
  onChange: (activity: string | null) => void;
  /** Chips shown right after "All", such as a Nearby toggle. */
  extra?: ReactNode;
}) {
  const { me } = useAuth();
  const popular = useActivities();
  const options = useMemo(() => {
    const mine = me?.interests.map((i) => i.activity) ?? [];
    return [...new Set([...mine, ...(value ? [value] : []), ...popular.slice(0, 14)])];
  }, [me, popular, value]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      <Chip selected={!value} onPress={() => onChange(null)}>
        All
      </Chip>
      {extra}
      {options.map((a) => (
        <Chip key={a} icon={activityIcon(a)} selected={value === a} onPress={() => onChange(value === a ? null : a)}>
          {activityLabel(a)}
        </Chip>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[4] },
  scroll: { flexGrow: 0, width: '100%', alignSelf: 'stretch' },
});
