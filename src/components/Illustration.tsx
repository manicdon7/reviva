import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Rect, Stop, Circle } from 'react-native-svg';
import { useTheme, type Colors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Float } from './motion';
import { stampPath } from './Stamp';

// Small scenes for empty states and welcomes: three passport stamps fanned on a soft sun glow, the
// front one carrying the subject icon, so each scene says what it is about. The front stamp floats
// gently, except with Reduce Motion.

export type Scene = 'trail' | 'camera' | 'friends' | 'map' | 'trophy' | 'chat' | 'bookmark' | 'bell' | 'search';

const SUBJECT: Record<Scene, IconName> = {
  trail: 'compass',
  camera: 'camera',
  friends: 'users',
  map: 'map-pin',
  trophy: 'trophy',
  chat: 'message-circle',
  bookmark: 'save',
  bell: 'bell',
  search: 'search',
};

const EDGE = stampPath(3, 3, 61, 61, 2.4, 7);

function StampShape({ size, tint, tilt }: { size: number; tint: keyof Colors; tilt: number }) {
  const { c, scheme } = useTheme();
  return (
    <View style={{ width: size, height: size, transform: [{ rotate: `${tilt}deg` }] }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path d={EDGE} fill={scheme === 'dark' ? c.surfaceSunk : '#FFFFFF'} stroke={c.line} strokeWidth={0.6} />
        <Rect x={8} y={8} width={48} height={48} rx={3} fill={c[tint]} />
      </Svg>
    </View>
  );
}

export function Illustration({ scene = 'trail', size = 168 }: { scene?: Scene; size?: number }) {
  const { c, scheme } = useTheme();
  const h = size * 0.82;
  const back = size * 0.4;
  const front = size * 0.54;
  return (
    <View
      style={{ width: size, height: h }}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="55%" r="50%">
            <Stop offset="0" stopColor={c.coral} stopOpacity={scheme === 'dark' ? 0.3 : 0.16} />
            <Stop offset="1" stopColor={c.coral} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={h * 0.55} r={size * 0.46} fill="url(#glow)" />
      </Svg>
      <View style={[styles.abs, { left: size * 0.1, top: h * 0.3 }]}>
        <StampShape size={back} tint="sky" tilt={-14} />
      </View>
      <View style={[styles.abs, { right: size * 0.1, top: h * 0.26 }]}>
        <StampShape size={back} tint="peach" tilt={12} />
      </View>
      <View style={[styles.abs, { left: (size - front) / 2, top: h * 0.12 }]}>
        <Float distance={4}>
          <View>
            <StampShape size={front} tint="lilac" tilt={-4} />
            <View style={styles.icon}>
              <Icon name={SUBJECT[scene]} size={Math.round(front * 0.4)} color="lilacInk" weight="duotone" />
            </View>
          </View>
        </Float>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  icon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
