import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { initials } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, useTheme } from '@/theme';
import { T } from './Text';

export function Avatar({ name, uri, size = 40 }: { name: string; uri?: string | null; size?: number }) {
  const { c } = useTheme();
  const box = { width: size, height: size, borderRadius: radius.pill, backgroundColor: c.deep };
  if (uri) return <Image source={mediaSource(uri)} style={box} accessibilityIgnoresInvertColors />;
  return (
    <View style={[styles.center, box]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <T v={size >= 64 ? 'display-md' : 'label'} color="onDeep">
        {initials(name || '?')}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
