import { useId, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';

/**
 * The dusk gradient from the logo, lilac to sun (gradA → gradB → gradC), drawn behind children. Only for
 * a few moments: the level badge, the profile banner, story rings and celebrations. The gradient is drawn
 * at the measured size of the view, so it always fills it edge to edge, whatever sizes the view.
 */
export function Gradient({
  children,
  style,
  angle = 'diagonal',
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  angle?: 'diagonal' | 'horizontal';
}) {
  const { c } = useTheme();
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  return (
    <View
      style={[styles.clip, { backgroundColor: c.gradB }, style]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (!box || box.w !== w || box.h !== h) setBox({ w, h });
      }}
    >
      {box ? (
        <Svg style={StyleSheet.absoluteFill} width={box.w} height={box.h} pointerEvents="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1={angle === 'diagonal' ? '1' : '0'} x2="1" y2="0">
              <Stop offset="0" stopColor={c.gradA} />
              <Stop offset="0.5" stopColor={c.gradB} />
              <Stop offset="1" stopColor={c.gradC} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={box.w} height={box.h} fill={`url(#${id})`} />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
