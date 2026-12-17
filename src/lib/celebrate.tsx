import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, Dimensions, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { XPBar } from '@/components/Gamify';
import { Gradient } from '@/components/Gradient';
import { Icon } from '@/components/Icon';
import { Stamp } from '@/components/Stamp';
import { FadeIn, Pop, useCountUp, useReduceMotion } from '@/components/motion';
import { T } from '@/components/Text';
import { radius, space, useTheme } from '@/theme';
import { levelFor } from './gamify';
import { success } from './haptics';

export type Celebration = {
  title: string;
  /** Sessions done and needed, shown as dots. */
  progress: { done: number; target: number };
  streak: number;
  completed: boolean;
  /** The quest's activity: a finished quest gets its passport stamp. */
  activity?: string;
  /** XP this quest gave (when it was finished). */
  xp?: number;
  /** Lifetime XP including this quest, when known: drives the level bar and level-up. */
  totalXp?: number;
};

const Ctx = createContext<(c: Celebration) => void>(() => {});
export const useCelebrate = () => useContext(Ctx);

/**
 * The moment after posting proof. Stamp-colour confetti falls, the flame pops, the streak is the
 * biggest number on screen, and a finished quest counts its XP into the level bar. Crossing a level
 * says so. With Reduce Motion it is a simple fade.
 */
export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<Celebration | null>(null);
  const show = useCallback((c: Celebration) => {
    success();
    setItem(c);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <Modal visible={!!item} transparent animationType="fade" onRequestClose={() => setItem(null)}>
        {item ? <Card item={item} onClose={() => setItem(null)} /> : null}
      </Modal>
    </Ctx.Provider>
  );
}

function Card({ item, onClose }: { item: Celebration; onClose: () => void }) {
  const { c, shadow } = useTheme();
  const reduce = useReduceMotion();
  const [ring] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.timing(ring, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [ring, reduce]);

  const gained = item.completed ? (item.xp ?? 0) : 0;
  const total = item.totalXp;
  const before = total != null ? levelFor(Math.max(0, total - gained)) : null;
  const after = total != null ? levelFor(total) : null;
  const levelledUp = !!before && !!after && after.level > before.level;
  const shownXp = useCountUp(gained, { delay: 450, duration: 900 });

  useEffect(() => {
    if (levelledUp) {
      const t = setTimeout(success, 1300);
      return () => clearTimeout(t);
    }
  }, [levelledUp]);

  const days = item.streak === 1 ? 'day' : 'days';
  return (
    <View style={styles.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      {!reduce ? <Confetti /> : null}
      <FadeIn distance={30} style={[styles.card, shadow.sheet, { backgroundColor: c.surfaceRaised }]}>
        <View accessibilityViewIsModal accessibilityLiveRegion="polite" style={styles.inner}>
          <View style={styles.burst}>
            {!reduce ? (
              <Animated.View
                style={[
                  styles.ring,
                  {
                    borderColor: c.coral,
                    opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                    transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }],
                  },
                ]}
              />
            ) : null}
            {item.completed && item.activity ? (
              // The stamp moment: it lands big and settles at a tilt, like a real passport stamp.
              <Pop from={1.8}>
                <Stamp activity={item.activity} size={104} tilt={-6} label={`${item.title} stamp`} />
              </Pop>
            ) : (
              <Pop from={0.2}>
                <Gradient style={styles.flame}>
                  <Icon name={item.completed ? 'trophy' : 'flame'} size={44} color="onGradient" weight="fill" />
                </Gradient>
              </Pop>
            )}
          </View>

          <T v="micro" color="accentText" style={styles.center}>
            {item.completed ? (item.activity ? 'New stamp in your passport' : 'Quest done!') : 'Proof posted'}
          </T>
          <T v="xp-numeral" style={styles.center}>
            {String(item.streak)}
          </T>
          <T v="display-serif" style={[styles.center, styles.serifSm]}>{`${days} streak`}</T>
          <T v="body" color="inkMuted" style={styles.center}>
            {item.title}
          </T>

          {item.progress.target > 1 ? (
            <View
              style={styles.dots}
              accessibilityLabel={`${item.progress.done} of ${item.progress.target} sessions done`}
            >
              {Array.from({ length: Math.min(item.progress.target, 14) }, (_, i) => (
                <Pop key={i} delay={250 + i * 70} from={0}>
                  <View style={[styles.dot, { backgroundColor: i < item.progress.done ? c.ink : c.line }]} />
                </Pop>
              ))}
            </View>
          ) : null}

          {gained > 0 ? (
            <View style={[styles.xpBox, { backgroundColor: c.goldTint }]}>
              <View style={styles.xpRow}>
                <Icon name="zap" size={18} color="xpText" />
                <T v="display-md" color="xpText" accessibilityLabel={`${gained} XP earned`}>
                  {`+${shownXp} XP`}
                </T>
              </View>
              {before && after ? (
                <>
                  <XPBar
                    progress={levelledUp ? 1 : after.progress}
                    from={before.progress}
                    delay={500}
                    style={{ backgroundColor: c.surfaceRaised }}
                  />
                  <T v="caption" style={styles.center}>
                    {levelledUp
                      ? `Level up! You're level ${after.level}, ${after.title}.`
                      : `Level ${after.level} · ${after.toNext} XP to level ${after.level + 1}`}
                  </T>
                </>
              ) : null}
            </View>
          ) : null}

          <Button block onPress={onClose}>
            Keep going
          </Button>
        </View>
      </FadeIn>
    </View>
  );
}

const PIECES = 36;

/** Brand-colour confetti that bursts from the top and falls past the card. Plays once. */
function Confetti() {
  const { c } = useTheme();
  // Stamp colours: sun, lilac, gold, mint, sky, and a little ink.
  const colors = [c.coral, c.coralBold, c.xpGold, c.mintInk, c.skyInk, c.ink];
  const [{ width, height }] = useState(() => Dimensions.get('window'));
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => ({
      v: new Animated.Value(0),
      x: Math.random() * width,
      drift: (Math.random() - 0.5) * 160,
      spin: (Math.random() - 0.5) * 900,
      delay: Math.random() * 350,
      duration: 1700 + Math.random() * 1100,
      size: 7 + Math.random() * 7,
      round: i % 3 === 0,
      color: colors[i % colors.length]!,
    })),
  );
  useEffect(() => {
    const anims = pieces.map((p) =>
      Animated.timing(p.v, {
        toValue: 1,
        duration: p.duration,
        delay: p.delay,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    );
    Animated.parallel(anims).start();
    return () => anims.forEach((a) => a.stop());
  }, [pieces]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.x,
            top: -20,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            borderRadius: p.round ? p.size / 2 : 2,
            backgroundColor: p.color,
            opacity: p.v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
              { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(28,27,34,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[5],
  },
  card: { width: '100%', maxWidth: 360, borderRadius: radius.xl },
  inner: { padding: space[5], gap: space[2], alignItems: 'stretch' },
  burst: { height: 112, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 88, height: 88, borderRadius: 44, borderWidth: 3 },
  flame: {
    width: 88,
    height: 88,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  center: { textAlign: 'center' },
  serifSm: { fontSize: 28, lineHeight: 32 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginVertical: space[2] },
  dot: { width: 18, height: 8, borderRadius: radius.pill },
  xpBox: { borderRadius: radius.md, padding: space[3], gap: space[2], marginVertical: space[2] },
  xpRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
});
