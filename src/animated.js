// Only imported by files that use an animation class, so Reanimated stays optional.
import { createElement, forwardRef, useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeOut, FadeOutDown, FadeOutUp, SlideOutDown, SlideOutLeft, SlideOutRight, ZoomOut, cubicBezier, linear, useReducedMotion,
} from 'react-native-reanimated';
import table from 'headwind-styles';
import { RING, animationStyle, finishMotion, glow } from './animations';
import { createResolver } from './resolve';
import { create, once, useElement } from './smart';

const forEnv = createResolver(table, animationStyle, (style, env) => finishMotion(style, env, cubicBezier, linear));

// Reanimated only knows the setting from when the app started, so listen for changes too.
let reducedNow;
const listeners = new Set();
AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
  reducedNow = value;
  listeners.forEach((fn) => fn());
});
const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export function useReduced() {
  const atStart = useReducedMotion();
  return useSyncExternalStore(subscribe, () => reducedNow, () => reducedNow) ?? atStart;
}

const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 };
const center = { alignItems: 'center', justifyContent: 'center' };
const ringStyle = [fill, { borderRadius: 9999, borderWidth: 2, borderColor: '#f43f5e' }];

function shimmer(motion, dark) {
  const light = `rgba(255, 255, 255, ${dark ? 0.14 : 0.6})`;
  // A thin line with a wide soft shadow looks like a gradient without needing a gradient library.
  const line = { width: 12, height: '100%', backgroundColor: light, boxShadow: `0px 0px 24px 16px ${light}` };
  return createElement(Animated.View, { pointerEvents: 'none', style: [fill, { alignItems: 'center' }, motion] },
    createElement(View, { style: line }));
}

const READY = new Map([[View, Animated.View], [Text, Animated.Text], [Image, Animated.Image],
  [ScrollView, Animated.ScrollView], [FlatList, Animated.FlatList]]);
const EXIT = { FadeOut, FadeOutUp, FadeOutDown, ZoomOut, SlideOutLeft, SlideOutRight, SlideOutDown };
const leaving = {}; // "FadeOut200" -> builder
const leave = ([name, ms]) => (leaving[name + ms] ??= EXIT[name].duration(ms));

// Returns a version of Component that understands animation classes. Made once per component.
export const animate = once((Component, useInsets) => {
  const already = Object.values(Animated).includes(Component);
  const Base = already ? Component : READY.get(Component) ?? Animated.createAnimatedComponent(Component);
  const canNest = Component === Pressable || Component === View || Component === Animated.View; // may hold extra children

  return forwardRef(function Headwind(input, ref) {
    const reduced = useReduced();
    const { env, found, props, content: children, style, wrap } = useElement(Component, input, forEnv, useInsets, { reduced });
    const { style: own, motion, effect, exit } = found;
    const all = [own, !canNest && motion, style];
    if (exit) props.exiting ??= leave(exit);
    // Reanimated shows elements with an exit for one frame before their entrance starts, so begin at its first frame.
    const [started, setStarted] = useState(false);
    useEffect(() => {
      if (!exit) return undefined;
      const timer = setTimeout(() => setStarted(true), 100);
      return () => clearTimeout(timer);
    }, []);
    if (exit && !started && own.animationFillMode) all.push(own.animationName?.['0%']);
    if (effect === 'glow') {
      const { backgroundColor } = StyleSheet.flatten(all); // glow in the element's own color
      if (/^#[\da-f]{6}$/i.test(backgroundColor)) all.push({ animationName: glow(backgroundColor) });
    }
    const element = { ...props, ref, style: all };
    if (!canNest || !motion) return wrap(create(Base, element, children));
    const content = typeof children === 'function' ? children({ pressed: env.pressed }) : children;
    if (effect === 'shimmer') return wrap(createElement(Base, element, content, shimmer(motion, env.dark)));
    return wrap(createElement(Base, element,
      createElement(Animated.View, { pointerEvents: 'none', style: [ringStyle, motion, { animationName: RING }] }),
      createElement(Animated.View, { style: [center, motion] }, content)));
  });
});
