import { useSyncExternalStore } from 'react';
import { Appearance, Dimensions, Platform } from 'react-native';
import table from 'headwind-styles';
import { createResolver, level } from './resolve';

const forEnv = createResolver(table);
const listeners = new Set();
const read = () => {
  const { width } = Dimensions.get('window');
  return { os: Platform.OS, dark: Appearance.getColorScheme() === 'dark', width, key: `${Appearance.getColorScheme()}${level(width)}` };
};
let current = read();
let tw = make(current);

function make({ os, dark, width }) {
  const env = { os, dark, width };
  const up = forEnv(env);
  const down = forEnv({ ...env, pressed: true });
  return (className = '', style) => {
    if (typeof style === 'function' || className.includes('active:')) {
      return ({ pressed }) => [
        (pressed ? down : up)(className),
        typeof style === 'function' ? style({ pressed }) : style,
      ];
    }
    return style ? [up(className), style] : up(className);
  };
}

// Re-render only when dark mode or the breakpoint changes, not on every resize.
function update() {
  const next = read();
  if (next.key === current.key) return;
  current = next;
  tw = make(next);
  listeners.forEach((fn) => fn());
}
Appearance.addChangeListener(update);
Dimensions.addEventListener('change', update);

const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const useHeadwind = () => useSyncExternalStore(subscribe, () => tw);
export const useEnv = () => useSyncExternalStore(subscribe, () => current);
// For classes that can never change while the app runs.
export const s = (className) => tw(className);
