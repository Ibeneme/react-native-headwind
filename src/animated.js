// Only imported by files that use an animation class, so Reanimated stays optional.
import { createElement, forwardRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import table from 'headwind-styles';
import { RING, animationStyle, finishMotion, glow } from './animations';
import { createResolver } from './resolve';
import { useEnv } from './runtime';

const forEnv = createResolver(table, animationStyle, (style, env) => finishMotion(style, env, cubicBezier));

// Reanimated only knows the setting from when the app started, so listen for changes too.
let reducedNow;
const listeners = new Set();
AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
  reducedNow = value;
  listeners.forEach((fn) => fn());
});
const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
function useReduced() {
  const atStart = useReducedMotion();
  return useSyncExternalStore(subscribe, () => reducedNow) ?? atStart;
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
const made = new Map();

// Returns a version of Component that understands animation classes. Made once per component.
export function animate(Component) {
  if (made.has(Component)) return made.get(Component);
  const already = Object.values(Animated).includes(Component);
  const Base = already ? Component : READY.get(Component) ?? Animated.createAnimatedComponent(Component);
  const canPress = Component === Pressable;
  const canNest = canPress || Component === View || Component === Animated.View; // may hold extra children

  const Headwind = forwardRef(function Headwind({ className = '', style, children, ...props }, ref) {
    const screen = useEnv();
    const reduced = useReduced();
    const [pressed, setPressed] = useState(false);
    const { style: own, motion, effect } = forEnv({ ...screen, reduced, pressed })(className ?? '');
    const all = [own, !canNest && motion, typeof style === 'function' ? style({ pressed }) : style];

    if (canPress) {
      const { onPressIn, onPressOut } = props;
      props.onPressIn = (event) => { setPressed(true); onPressIn?.(event); };
      props.onPressOut = (event) => { setPressed(false); onPressOut?.(event); };
    }
    if (effect === 'glow') {
      const { backgroundColor } = StyleSheet.flatten(all); // glow in the element's own color
      if (/^#[\da-f]{6}$/i.test(backgroundColor)) all.push({ animationName: glow(backgroundColor) });
    }
    const element = { ...props, ref, style: all };
    if (!canNest || !motion) return createElement(Base, element, ...(children === undefined ? [] : [children]));
    const content = typeof children === 'function' ? children({ pressed }) : children;
    if (effect === 'shimmer') return createElement(Base, element, content, shimmer(motion, screen.dark));
    return createElement(Base, element,
      createElement(Animated.View, { pointerEvents: 'none', style: [ringStyle, motion, { animationName: RING }] }),
      createElement(Animated.View, { style: [center, motion] }, content));
  });
  made.set(Component, Headwind);
  return Headwind;
}
