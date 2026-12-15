import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

/** Say the result, then the next step. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.wrap}>
      <Icon name={icon} size={32} color="inkMuted" />
      <T v="title" style={styles.center}>
        {title}
      </T>
      {body ? (
        <T v="body-sm" color="inkMuted" style={styles.center}>
          {body}
        </T>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space[2], paddingVertical: space[7], paddingHorizontal: space[5] },
  action: { marginTop: space[2] },
  center: { textAlign: 'center' },
});
