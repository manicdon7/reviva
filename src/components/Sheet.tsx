import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme } from '@/theme';
import { useReduceMotion } from './motion';

/**
 * A bottom sheet: the scrim fades in, the sheet springs up from the bottom with a grab handle on top.
 * `children` render only while it is open.
 */
export function Sheet({
  visible,
  onClose,
  children,
  style,
  closeLabel = 'Close',
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  closeLabel?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel={closeLabel} />
        {visible ? <Body style={style}>{children}</Body> : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Body({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [y] = useState(() => new Animated.Value(reduce ? 0 : 420));
  useEffect(() => {
    if (reduce) return y.setValue(0);
    Animated.spring(y, { toValue: 0, damping: 22, stiffness: 220, mass: 0.9, useNativeDriver: true }).start();
  }, [y, reduce]);
  return (
    <Animated.View
      style={[
        styles.sheet,
        shadow.sheet,
        { backgroundColor: c.surfaceRaised, paddingBottom: Math.max(insets.bottom, space[4]) },
        { transform: [{ translateY: y }] },
        style,
      ]}
    >
      <View style={[styles.handle, { backgroundColor: c.line }]} />
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(28,27,34,0.45)' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginTop: space[2], marginBottom: space[1] },
});
