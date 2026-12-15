import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';
import { Icon } from './Icon';
import { T } from './Text';

/** One column, 480px max, space-4 gutter, on `surface`. */
export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  edges = ['top'],
  contentStyle,
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ('top' | 'bottom')[];
  contentStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
}) {
  const { c } = useTheme();
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.inkMuted} />
        ) : undefined
      }
    >
      <View style={styles.column}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill, contentStyle]}>
      <View style={[styles.column, styles.fill]}>{children}</View>
    </View>
  );
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: c.surface }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {body}
        {footer ? (
          <View style={[styles.footer, { borderTopColor: c.line, backgroundColor: c.surface }]}>
            <View style={styles.column}>{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Screen title in display-lg with optional back button and right-side actions. */
export function Header({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      {back ? (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.back}
        >
          <Icon name="chevron-left" size={28} />
        </Pressable>
      ) : null}
      {title ? (
        <T v={back ? 'display-md' : 'display-lg'} style={styles.flex} accessibilityRole="header">
          {title}
        </T>
      ) : (
        <View style={styles.flex} />
      )}
      {right}
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  badge,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  onPress: () => void;
  badge?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.iconBtn}
    >
      <Icon name={icon} size={24} />
      {badge ? <View style={[styles.dot, { backgroundColor: c.brand }]} /> : null}
    </Pressable>
  );
}

export function Section({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? (
        <View style={styles.sectionHead}>
          <T v="title" accessibilityRole="header" aria-level={2} style={styles.flex}>
            {title}
          </T>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: space[4], paddingBottom: space[5], alignItems: 'center' },
  column: { width: '100%', maxWidth: 480, gap: space[5] },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingTop: space[6] },
  back: { marginLeft: -space[2] },
  iconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5 },
  section: { gap: space[3] },
  sectionHead: { flexDirection: 'row', alignItems: 'center' },
  footer: { paddingHorizontal: space[4], paddingVertical: space[3], borderTopWidth: 1, alignItems: 'center' },
});
