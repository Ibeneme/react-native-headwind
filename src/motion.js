// Ready-made moving components. Needs react-native-reanimated.
import { createContext, createElement, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Text, useWindowDimensions } from 'react-native';
import Animated, {
  interpolate, useAnimatedRef, useAnimatedStyle, useScrollOffset, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useReduced } from './animated';

// Counts from one number to another. Screen readers get the final value.
export function CountUp({ to, from = 0, duration = 1200, format = (n) => String(Math.round(n)), ...props }) {
  const reduced = useReduced();
  const [value, setValue] = useState(from);
  const shown = useRef(from);
  useEffect(() => {
    const begin = shown.current;
    const show = (n) => { shown.current = n; setValue(n); };
    if (reduced || duration <= 0) return show(to);
    let frame, start;
    const step = (now) => {
      start ??= now;
      const t = Math.min((now - start) / duration, 1);
      show(t === 1 ? to : begin + (to - begin) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, duration, reduced]);
  return createElement(Text, { accessibilityLabel: format(to), ...props }, format(value));
}

const Scroll = createContext(null);
export function MotionScroll({ children, ...props }) {
  const ref = useAnimatedRef();
  const offset = useScrollOffset(ref);
  return createElement(Animated.ScrollView, { scrollEventThrottle: 16, ...props, ref },
    createElement(Scroll.Provider, { value: offset }, children));
}

// effect: parallax | fade | shrink | reveal. Must be a direct child of MotionScroll.
export function ScrollEffect({ effect = 'reveal', style, onLayout, ...props }) {
  const offset = useContext(Scroll);
  if (!offset) throw new Error('[headwind] ScrollEffect must be inside MotionScroll');
  const reduced = useReduced();
  const { height: screen } = useWindowDimensions();
  const box = useSharedValue({ y: 0, height: 0 });
  const moving = useAnimatedStyle(() => {
    const { y, height } = box.get();
    if (reduced || !height) return {};
    const past = offset.get() - y; // how far the top of this element went above the screen
    if (effect === 'parallax') return { transform: [{ translateY: past * 0.5 }] };
    if (effect === 'fade') return { opacity: interpolate(past, [0, height], [1, 0], 'clamp') };
    if (effect === 'shrink') return { transform: [{ scale: interpolate(past, [0, height], [1, 0.85], 'clamp') }] };
    const seen = interpolate(past + screen, [0, Math.min(height, 200)], [0, 1], 'clamp');
    return { opacity: seen, transform: [{ translateY: (1 - seen) * 40 }] };
  });
  return createElement(Animated.View, {
    ...props,
    onLayout: (event) => { const { y, height } = event.nativeEvent.layout; box.set({ y, height }); onLayout?.(event); },
    style: [style, moving],
  });
}

const AWAY = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
// Drag to dismiss. onSwipe gets the direction after the element has left the screen.
export function Swipe({ directions = ['left', 'right'], onSwipe, distance = 100, style, ...props }) {
  const reduced = useReduced();
  const { width, height } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const latest = useRef();
  latest.current = { directions, onSwipe, distance, width, height, reduced };
  const pan = useMemo(() => {
    // The allowed direction this drag points to, if any.
    const pointing = ({ dx, dy }) => {
      const name = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      return latest.current.directions.includes(name) ? name : null;
    };
    const back = () => { x.set(withSpring(0)); y.set(withSpring(0)); };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.max(Math.abs(g.dx), Math.abs(g.dy)) > 8 && !!pointing(g),
      onPanResponderMove: (_, g) => {
        const name = pointing(g);
        x.set(name && AWAY[name][0] ? g.dx : 0);
        y.set(name && AWAY[name][1] ? g.dy : 0);
      },
      onPanResponderRelease: (_, g) => {
        const now = latest.current;
        const name = pointing(g);
        const [ax, ay] = AWAY[name] ?? [0, 0];
        const far = ax ? Math.abs(g.dx) : Math.abs(g.dy);
        const speed = ax ? Math.abs(g.vx) : Math.abs(g.vy);
        if (!name || (far < now.distance && speed < 0.8)) return back();
        const done = () => latest.current.onSwipe?.(name);
        if (now.reduced) return done();
        (ax ? x : y).set(withTiming((ax || ay) * (ax ? now.width : now.height), { duration: 200 }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(done);
        }));
      },
      onPanResponderTerminate: back,
    });
  }, []);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  return createElement(Animated.View, { ...props, ...pan.panHandlers, style: [style, moving] });
}
