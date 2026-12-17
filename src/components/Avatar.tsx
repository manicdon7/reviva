import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { initials } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, useTheme } from '@/theme';
import { T } from './Text';

/**
 * A round photo, or initials on a lilac wash. `ring`: `active` is a sun ring (a quest finished
 * recently, like a new story), `selected` is a solid ink ring (the Passport tab), `hairline` the quiet
 * border. A ring adds 8 px around the size given.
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
  ring?: 'active' | 'hairline' | 'selected';
}) {
  const { c } = useTheme();
  const box = { width: size, height: size, borderRadius: radius.pill, backgroundColor: c.avatar };
  const fontSize = Math.max(10, Math.round(size * 0.34));
  const face = uri ? (
    <Image source={mediaSource(uri)} style={box} accessibilityIgnoresInvertColors transition={150} />
  ) : (
    <View style={[styles.center, box]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <T v="name" color="ink" style={{ fontSize, lineHeight: Math.round(fontSize * 1.25) }}>
        {initials(name || '?')}
      </T>
    </View>
  );
  if (!ring) return face;
  const outer = size + 8;
  const round = { width: outer, height: outer, borderRadius: outer / 2 };
  if (ring === 'active') {
    // A sun ring with a paper gap, like a new story.
    return (
      <View style={[styles.center, round, { borderWidth: 2.5, borderColor: c.coral }]}>
        <View
          style={[
            styles.center,
            { width: size + 3, height: size + 3, borderRadius: (size + 3) / 2, backgroundColor: c.surface },
          ]}
        >
          {face}
        </View>
      </View>
    );
  }
  return (
    <View
      style={[
        styles.center,
        round,
        ring === 'selected'
          ? { borderWidth: 2, borderColor: c.ink }
          : { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line },
      ]}
    >
      {face}
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
