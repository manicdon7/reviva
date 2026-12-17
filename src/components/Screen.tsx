import { useRouter } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollParent, type ScrollInstance } from '@/lib/keyboard';
import { KeyboardAvoid } from './KeyboardAvoid';
import { radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Wordmark } from './Logo';
import { FadeIn, Squish } from './motion';
import { T } from './Text';

/**
 * One column, 480 px max, on the warm cream surface. Content rises in softly when the screen opens. `padded` (default) adds the 16 px gutter and 24 px between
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
  const scrollRef = useRef<ScrollInstance>(null);
  const column = [styles.column, padded ? styles.padded : null];
  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={c.coral}
            colors={[c.brand, c.coral, c.xpGold]}
            progressBackgroundColor={c.surfaceRaised}
          />
        ) : undefined
      }
    >
      <FadeIn style={column}>{children}</FadeIn>
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.fill, contentStyle]}>
      <FadeIn style={[column, styles.fill]}>{children}</FadeIn>
    </View>
  );
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: c.surface }]}>
      <ScrollParent.Provider value={scrollRef}>
        <KeyboardAvoid reservesBottomInset={edges.includes('bottom')}>
          {header ? <View style={styles.headerWrap}>{header}</View> : null}
          {body}
          {footer ? (
            <View style={[styles.footer, { borderTopColor: c.line, backgroundColor: c.surface }]}>
              <View style={styles.footerColumn}>{footer}</View>
            </View>
          ) : null}
        </KeyboardAvoid>
      </ScrollParent.Provider>
    </SafeAreaView>
  );
}

/**
 * A 56 px bar: the screen's name on the left in the rounded display face, icon buttons on the right.
 * With `back`, a round chevron button and a smaller title. With `brand`, the Reviva wordmark.
 */
export function Header({
  title,
  back,
  right,
  brand,
}: {
  title: string;
  back?: boolean;
  right?: ReactNode;
  brand?: boolean;
}) {
  const router = useRouter();
  const { c } = useTheme();
  return (
    <View style={styles.header}>
      {back ? (
        <Squish
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          scaleTo={0.9}
          style={[styles.round, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}
        >
          <Icon name="chevron-left" size={26} />
        </Squish>
      ) : null}
      {brand ? (
        <View style={styles.flex}>
          <Wordmark size={26} />
        </View>
      ) : title ? (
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
    <Squish
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      scaleTo={0.88}
      style={styles.iconBtn}
    >
      <Icon name={icon} size={24} color={color ?? 'ink'} />
      {badge ? <View style={[styles.dot, { backgroundColor: c.coral, borderColor: c.surface }]} /> : null}
    </Squish>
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

/** A rounded white card on the cream surface, with the brand's one shadow. */
export function Card({
  children,
  style,
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const { c, shadow } = useTheme();
  return (
    <View
      style={[
        styles.card,
        shadow.card,
        { backgroundColor: c.surfaceRaised, borderColor: c.line },
        padded && styles.cardPad,
        style,
      ]}
    >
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
    minHeight: 56,
    paddingLeft: space[4],
    paddingRight: space[2],
    gap: space[2],
  },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  round: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -space[1],
  },
  dot: { position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  section: { gap: space[3] },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2 },
  cardPad: { padding: space[4], gap: space[3] },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  inset: { paddingHorizontal: space[4] },
  footer: { paddingHorizontal: space[4], paddingVertical: space[3], borderTopWidth: 1, alignItems: 'center' },
  footerColumn: { width: '100%', maxWidth: 480, gap: space[2] },
});
