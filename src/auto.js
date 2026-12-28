// For className values that cannot be read at build time, such as className={props.className}.
// metro.js points headwind-optional/* at animated.js and safe.js, or at none.js when the package is not installed.
import { createElement, forwardRef, useState } from 'react';
import { animate } from 'headwind-optional/animated';
import { useInsets } from 'headwind-optional/safe';
import { MOTION } from './resolve';
import { once, smart } from './smart';

export { useInsets };
export const auto = once((Component) => {
  const Still = smart(Component, useInsets);
  return forwardRef(function Headwind(props, ref) {
    const moves = MOTION.test(props.className || '');
    // Stays on the animated version once it was needed, so the element is not created again every time.
    const [moved, setMoved] = useState(moves);
    if (moves && !moved) setMoved(true);
    if (__DEV__ && moves && !animate) console.warn(`[headwind] "${props.className}" needs react-native-reanimated 4`);
    return createElement(animate && (moves || moved) ? animate(Component, useInsets) : Still, { ...props, ref });
  });
});
