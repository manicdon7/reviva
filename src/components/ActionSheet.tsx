import { StyleSheet, View } from 'react-native';
import { tap } from '@/lib/haptics';
import { radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Squish } from './motion';
import { Sheet } from './Sheet';
import { T } from './Text';

export type SheetAction = {
  label: string;
  icon?: IconName;
  /** A one-line explanation under the label (the create menu). */
  hint?: string;
  destructive?: boolean;
  onPress: () => void;
};

/**
 * A bottom sheet of choices: the create menu and the "more" menus (edit, delete, report). Each choice is
 * a full-width row with its icon on a soft tile, like a native menu. Closes before it acts.
 */
export function ActionSheet({
  title,
  actions,
  onClose,
}: {
  title?: string;
  /** Null hides the sheet. */
  actions: SheetAction[] | null;
  onClose: () => void;
}) {
  const { c } = useTheme();
  return (
    <Sheet visible={!!actions} onClose={onClose} closeLabel="Close menu">
      <View style={styles.body}>
        {title ? (
          <T v="title" style={styles.title} accessibilityRole="header">
            {title}
          </T>
        ) : null}
        <View style={[styles.group, { backgroundColor: c.surfaceSunk }]}>
          {actions?.map((a, i) => (
            <Squish
              key={a.label}
              onPress={() => {
                tap();
                onClose();
                a.onPress();
              }}
              accessibilityRole="button"
              accessibilityLabel={a.hint ? `${a.label}. ${a.hint}` : a.label}
              scaleTo={0.98}
              style={[styles.row, i > 0 && { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth }]}
            >
              {a.icon ? (
                <View style={[styles.tile, { backgroundColor: a.destructive ? c.surface : c.brandTint }]}>
                  <Icon name={a.icon} size={20} color={a.destructive ? 'danger' : 'accentText'} />
                </View>
              ) : null}
              <View style={styles.flex}>
                <T v="body-strong" color={a.destructive ? 'danger' : 'ink'}>
                  {a.label}
                </T>
                {a.hint ? (
                  <T v="body-sm" color="inkMuted">
                    {a.hint}
                  </T>
                ) : null}
              </View>
              {a.hint ? <Icon name="chevron-right" size={18} color="inkMuted" /> : null}
            </Squish>
          ))}
        </View>
        <Button block variant="secondary" onPress={onClose}>
          Cancel
        </Button>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { padding: space[4], paddingTop: space[2], gap: space[3] },
  title: { paddingHorizontal: space[1] },
  group: { borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], minHeight: 60 },
  tile: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, paddingVertical: space[3], gap: 1 },
});
