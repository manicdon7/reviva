import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { initials } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, useTheme } from '@/theme';
import { T } from './Text';

/**
 * A round photo, or initials on a warm wash. `ring`: coral means something new (a quest finished
 * recently), `hairline` is the quiet border; the ring adds 4 px around the size given.
 */
export function Avatar({
  name,
  uri,
  size = 40,
  ring,
}: {
  name: string;
  uri?: string | null;
  size?: number;
  ring?: 'active' | 'hairline';
}) {
  const { c } = useTheme();
  const box = { width: size, height: size, borderRadius: radius.pill, backgroundColor: c.avatar };
  const fontSize = Math.max(11, Math.round(size * 0.3));
  const face = uri ? (
    <Image source={mediaSource(uri)} style={box} accessibilityIgnoresInvertColors />
  ) : (
    <View style={[styles.center, box]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <T v="name" style={{ fontSize, lineHeight: fontSize + 4 }}>
        {initials(name || '?')}
      </T>
    </View>
  );
  if (!ring) return face;
  const outer = size + 8;
  return (
    <View
      style={[
        styles.center,
        {
          width: outer,
          height: outer,
          borderRadius: radius.pill,
          borderWidth: ring === 'active' ? 2.5 : 1,
          borderColor: ring === 'active' ? c.coral : c.line,
        },
      ]}
    >
      {face}
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
