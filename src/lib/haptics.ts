import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Small physical feedback: a tap for light actions, a pulse for wins. Silent on web, never throws.
const run = (fn: () => Promise<void>) => {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
};

/** A light tick: Respect, selecting, toggling. */
export const tap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** A firmer press: opening a menu, long press. */
export const press = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
/** Something good happened: a post went up, a quest was finished. */
export const success = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
/** Something was undone or went wrong. */
export const warn = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
