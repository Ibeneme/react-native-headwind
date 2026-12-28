// For className values that cannot be read at build time, such as className={props.className}.
// metro.js points headwind-optional/* at animated.js and safe.js, or at none.js when the package is not installed.
import { createElement, forwardRef, useState } from 'react';
import { animate } from 'headwind-optional/animated';
import { useInsets } from 'headwind-optional/safe';
import { MOTION } from './resolve';
import { create, forEnv, once, useElement } from './smart';

export { useInsets };
export const auto = once((Component) => forwardRef(function Headwind(input, ref) {
  const moves = MOTION.test(input.className || '');
  // Stays on the animated version once it was needed, so the element is not created again every time.
  const [moved, setMoved] = useState(moves);
  if (moves && !moved) setMoved(true);
  if (__DEV__ && moves && !animate) console.warn(`[headwind] "${input.className}" needs react-native-reanimated 4`);
  const motion = animate && (moves || moved);
  // Not a second component around smart(): an extra layer on every element is slow.
  const { found, props, content, style, wrap } = useElement(Component, motion ? {} : input, forEnv, useInsets);
  if (motion) return createElement(animate(Component, useInsets), { ...input, ref });
  return wrap(create(Component, { ...props, ref, style: style ? [found.style, style] : found.style }, content));
}));
