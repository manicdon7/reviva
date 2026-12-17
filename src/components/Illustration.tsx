import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Float } from './motion';

// Small scenes for empty states and welcomes, built from the brand's blocks (a coral slab, a gold
// disc, a mint field, an epic pill) with a dotted trail winding up to the logo's quest marker. One subject icon
// sits on the slab so each scene says what it is about. They float gently, except with Reduce Motion.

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
  search: 'compass',
};

export function Illustration({ scene = 'trail', size = 168 }: { scene?: Scene; size?: number }) {
  const { c } = useTheme();
  const k = size / 168;
  return (
    <View
      style={{ width: size, height: size * 0.82 }}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size * 0.82} viewBox="0 0 168 138" style={StyleSheet.absoluteFill}>
        {/* mint field */}
        <Rect x={8} y={96} width={152} height={36} rx={18} fill={c.mint} />
        {/* the trail, dotted in ink, from the start dot to the flag */}
        <Path
          d="M22 112C62 118 30 84 70 80C110 76 92 48 128 46"
          fill="none"
          stroke={c.ink}
          strokeOpacity={0.55}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray="0.1 9"
        />
        <Circle cx={22} cy={112} r={6} fill={c.coral} />
      </Svg>
      {/* gold sun */}
      <Float distance={4 * k} duration={3200} style={[styles.abs, { left: 8 * k, top: 4 * k }]}>
        <View style={{ width: 40 * k, height: 40 * k, borderRadius: 20 * k, backgroundColor: c.xpGold }} />
      </Float>
      {/* epic pill */}
      <Float distance={3 * k} duration={2800} delay={400} style={[styles.abs, { left: 148 * k, top: 58 * k }]}>
        <View style={{ width: 16 * k, height: 36 * k, borderRadius: 8 * k, backgroundColor: c.epic }} />
      </Float>
      {/* the quest marker hovering over the end of the trail, like a game's side-quest "!" */}
      <Float distance={5 * k} duration={1800} style={[styles.abs, { left: 120 * k, top: 6 * k }]}>
        <Svg width={22 * k} height={34 * k} viewBox="14 4 36 56">
          <Path
            d="M31 11H42L36 40H28Z"
            fill={c.coralBold}
            stroke={c.coralBold}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <Circle cx={29.5} cy={51} r={6} fill={c.xpGold} />
        </Svg>
      </Float>
      {/* coral slab with the subject */}
      <Float distance={6 * k} style={[styles.abs, { left: 48 * k, top: 22 * k }]}>
        <View
          style={[
            styles.slab,
            { width: 64 * k, height: 64 * k, borderRadius: 20 * k, backgroundColor: c.coral, borderColor: c.surface },
          ]}
        >
          <Icon name={SUBJECT[scene]} size={30 * k} color="onCoral" />
        </View>
      </Float>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  slab: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, transform: [{ rotate: '-6deg' }] },
});
