import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { T } from '@/components/Text';
import { radius, space, useTheme } from '@/theme';
import { success } from './haptics';

export type Celebration = {
  title: string;
  /** Sessions done and needed, shown as dots. */
  progress: { done: number; target: number };
  streak: number;
  completed: boolean;
};

const Ctx = createContext<(c: Celebration) => void>(() => {});
export const useCelebrate = () => useContext(Ctx);

/**
 * The moment after posting proof. The flame pops, rings pulse outward, the phone taps back, and the
 * streak is the biggest thing on screen: the one number this app wants you to care about.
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
  const [pop] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (!live) return;
      setReduce(r);
      if (r) {
        pop.setValue(1);
        return;
      }
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
      Animated.loop(
        Animated.timing(ring, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ).start();
    });
    return () => {
      live = false;
      ring.stopAnimation();
    };
  }, [pop, ring]);

  const days = item.streak === 1 ? 'day' : 'days';
  return (
    <View style={styles.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <View
        style={[styles.card, shadow.sheet, { backgroundColor: c.surfaceRaised }]}
        accessibilityViewIsModal
        accessibilityLiveRegion="polite"
      >
        <View style={styles.burst}>
          {!reduce ? (
            <Animated.View
              style={[
                styles.ring,
                {
                  borderColor: c.brand,
                  opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
                  transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }],
                },
              ]}
            />
          ) : null}
          <Animated.View
            style={[
              styles.flame,
              {
                backgroundColor: c.brandTint,
                transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }],
              },
            ]}
          >
            <Icon name="flame" size={44} color="accentText" />
          </Animated.View>
        </View>
        <T v="display-xl" style={styles.center}>
          {String(item.streak)}
        </T>
        <T v="title" style={styles.center}>{`${days} streak`}</T>
        <T v="body" color="inkMuted" style={styles.center}>
          {item.completed ? `Quest done: ${item.title}` : item.title}
        </T>
        <View style={styles.dots} accessibilityLabel={`${item.progress.done} of ${item.progress.target} sessions done`}>
          {Array.from({ length: Math.min(item.progress.target, 14) }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i < item.progress.done ? c.brand : c.line }]} />
          ))}
        </View>
        <Button block onPress={onClose}>
          Keep going
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[5],
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: radius.xl,
    padding: space[5],
    gap: space[2],
    alignItems: 'stretch',
  },
  burst: { height: 110, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 84, height: 84, borderRadius: 42, borderWidth: 3 },
  flame: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginVertical: space[2] },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
