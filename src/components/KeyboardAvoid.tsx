import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '@/lib/keyboard';

/**
 * Wraps a screen so the keyboard never covers what the person is typing into. iOS pads by the keyboard.
 * Android does it by hand (the window does not resize there), and takes off the part of the keyboard
 * that is already the navigation bar's space when the screen reserves it.
 */
export function KeyboardAvoid({
  children,
  style,
  reservesBottomInset = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** True when an ancestor already pads for the bottom system bar (a SafeAreaView with the bottom edge). */
  reservesBottomInset?: boolean;
}) {
  const keyboard = useKeyboardHeight();
  const insets = useSafeAreaInsets();
  if (Platform.OS === 'ios') {
    return (
      <KeyboardAvoidingView style={[styles.fill, style]} behavior="padding">
        {children}
      </KeyboardAvoidingView>
    );
  }
  const lift = Math.max(0, keyboard - (reservesBottomInset ? insets.bottom : 0));
  return <View style={[styles.fill, { paddingBottom: lift }, style]}>{children}</View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
