import { StyleSheet, View } from 'react-native';
import { space } from '@/theme';
import { Button } from './Button';
import { Sheet } from './Sheet';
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
  return (
    <Sheet visible={!!actions} onClose={onClose} closeLabel="Close menu">
      <View style={styles.body}>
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
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { padding: space[4], paddingTop: space[2], gap: space[2] },
});
