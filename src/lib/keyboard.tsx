import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Keyboard, Platform, ScrollView, TextInput } from 'react-native';

export type ScrollInstance = ComponentRef<typeof ScrollView>;
export type InputInstance = ComponentRef<typeof TextInput>;

/**
 * How tall the on-screen keyboard is right now (0 when hidden). Android draws behind the system bars and
 * does not resize the window for the keyboard, so every screen has to make room itself; this is the one
 * place that listens.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow', (e) =>
      setHeight(Math.max(0, e.endCoordinates.height)),
    );
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setHeight(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** Lets a text field ask its screen's scroll view to bring it above the keyboard. */
export const ScrollParent = createContext<RefObject<ScrollInstance | null> | null>(null);

/**
 * Keeps the focused field visible: when it gains focus, and again when the keyboard finishes opening,
 * scroll its screen so the field sits in the upper part of the visible area.
 */
export function useScrollIntoView(input: RefObject<InputInstance | null>, focused: boolean) {
  const scroll = useContext(ScrollParent);
  const keyboard = useKeyboardHeight();
  const last = useRef(0);
  useEffect(() => {
    if (!focused || !scroll?.current || !input.current) return;
    // Wait a beat so the keyboard and the layout have settled before measuring.
    const timer = setTimeout(() => {
      const view = scroll.current;
      const inner = view?.getInnerViewRef();
      if (!view || !inner || !input.current) return;
      input.current.measureLayout(
        inner as never,
        (_x, y, _w, h) => {
          const target = Math.max(0, y - 96 + Math.min(h, 120) / 2);
          if (Math.abs(target - last.current) > 4) {
            last.current = target;
            view.scrollTo({ y: target, animated: true });
          }
        },
        () => {},
      );
    }, 160);
    return () => clearTimeout(timer);
  }, [focused, keyboard, scroll, input]);
}
