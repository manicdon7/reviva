import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { motion } from '@/theme';

/** Pressed controls scale to 98%, except with reduced motion. */
export function usePressScale() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return (pressed: boolean) => (pressed && !reduce ? { transform: [{ scale: motion.pressScale }] } : null);
}
