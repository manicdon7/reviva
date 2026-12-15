import { Alert, Platform } from 'react-native';

/** Ask a yes/no question. Native dialog on phones, the browser's on web (React Native's Alert does nothing there). */
export function confirm(opts: {
  title: string;
  message?: string;
  confirmLabel: string;
  destructive?: boolean;
}): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.([opts.title, opts.message].filter(Boolean).join('\n\n')) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      opts.title,
      opts.message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Tell the person something. */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') globalThis.alert?.([title, message].filter(Boolean).join('\n\n'));
  else Alert.alert(title, message);
}
