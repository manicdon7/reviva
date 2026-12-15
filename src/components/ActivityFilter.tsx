import { useMemo } from 'react';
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
}: {
  value: string | null;
  onChange: (activity: string | null) => void;
}) {
  const { me } = useAuth();
  const popular = useActivities();
  const options = useMemo(() => {
    const mine = me?.interests.map((i) => i.activity) ?? [];
    return [...new Set([...mine, ...(value ? [value] : []), ...popular])];
  }, [me, popular, value]);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Chip selected={!value} onPress={() => onChange(null)}>
        All
      </Chip>
      {options.map((a) => (
        <Chip key={a} icon={activityIcon(a)} selected={value === a} onPress={() => onChange(value === a ? null : a)}>
          {activityLabel(a)}
        </Chip>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: space[2], flexWrap: 'nowrap' } });
