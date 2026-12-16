import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { T } from './Text';
import type { IconName } from './Icon';

export type SheetAction = {
  label: string;
  icon?: IconName;
  destructive?: boolean;
  onPress: () => void;
};

/** A bottom sheet of choices, used for the "more" menus: edit, delete, report. Closes before it acts. */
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
  const { c, shadow } = useTheme();
  return (
    <Modal visible={!!actions} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={[styles.sheet, shadow.sheet, { backgroundColor: c.surfaceRaised }]}>
        {title ? (
          <T v="caption" color="inkMuted" numberOfLines={1}>
            {title}
          </T>
        ) : null}
        {actions?.map((a) => (
          <Button
            key={a.label}
            block
            variant={a.destructive ? 'danger' : 'secondary'}
            icon={a.icon}
            onPress={() => {
              onClose();
              a.onPress();
            }}
          >
            {a.label}
          </Button>
        ))}
        <Button block variant="ghost" onPress={onClose}>
          Cancel
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space[4],
    paddingBottom: space[6],
    gap: space[2],
  },
});
