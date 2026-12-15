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
import { Icon, type IconName } from './Icon';
import { T } from './Text';

/**
 * One column, 480 px max, on white. `padded` (default) adds the 16 px gutter and 24 px between
 * sections; list screens turn it off and let each row pad itself, edge to edge like the kit.
 */
export function Screen({
  children,
  scroll = true,
  padded = true,
  refreshing,
  onRefresh,
  edges = ['top'],
  header,
  contentStyle,
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ('top' | 'bottom')[];
  /** Stays put above the scrolling content. */
  header?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
}) {
  const { c } = useTheme();
  const column = [styles.column, padded ? styles.padded : null];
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
      <View style={column}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill, contentStyle]}>
      <View style={[column, styles.fill]}>{children}</View>
    </View>
  );
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: c.surface }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {header ? <View style={styles.headerWrap}>{header}</View> : null}
        {body}
        {footer ? (
          <View style={[styles.footer, { borderTopColor: c.line, backgroundColor: c.surface }]}>
            <View style={styles.footerColumn}>{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * A 48 px bar: the screen's name on the left (Archivo 24), icon buttons on the right.
 * With `back`, a chevron and a smaller title.
 */
export function Header({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      {back ? (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.iconBtn}
        >
          <Icon name="chevron-left" size={28} />
        </Pressable>
      ) : null}
      {title ? (
        <T v={back ? 'display-md' : 'display-lg'} style={styles.flex} numberOfLines={1} accessibilityRole="header">
          {title}
        </T>
      ) : (
        <View style={styles.flex} />
      )}
      {right ? <View style={styles.actions}>{right}</View> : null}
    </View>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  badge,
  color,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: boolean;
  color?: 'ink' | 'inkMuted' | 'accentText' | 'danger';
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.iconBtn}
    >
      <Icon name={icon} size={24} color={color ?? 'ink'} />
      {badge ? <View style={[styles.dot, { backgroundColor: c.brand, borderColor: c.surface }]} /> : null}
    </Pressable>
  );
}

/** A titled block. In unpadded screens pass `inset` to keep the 16 px gutter on the title. */
export function Section({
  title,
  children,
  action,
  inset,
}: {
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  inset?: boolean;
}) {
  return (
    <View style={styles.section}>
      {title ? (
        <View style={[styles.sectionHead, inset && styles.inset]}>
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

/** A hairline between rows. */
export function Divider() {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: c.line }} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingBottom: space[5], alignItems: 'center' },
  column: { width: '100%', maxWidth: 480 },
  padded: { paddingHorizontal: space[4], gap: space[5] },
  headerWrap: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingLeft: space[4],
    paddingRight: space[2],
    gap: space[1],
  },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  section: { gap: space[3] },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  inset: { paddingHorizontal: space[4] },
  footer: { paddingHorizontal: space[4], paddingVertical: space[3], borderTopWidth: 1, alignItems: 'center' },
  footerColumn: { width: '100%', maxWidth: 480, gap: space[2] },
});
