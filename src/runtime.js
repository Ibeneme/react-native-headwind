import { useSyncExternalStore } from 'react';
import { Appearance, Dimensions, Platform } from 'react-native';
import table from 'headwind-styles';
import { createResolver, level, widthsOf } from './resolve';

const forEnv = createResolver(table);
const widths = widthsOf(table);
const themes = table.$?.themes ?? {};
// Follow every size change only when a class such as h-screen or w-[50vw] needs it.
const exact = /"v[wh]":/.test(JSON.stringify(table));
const listeners = new Set();
let theme = null;
const read = () => {
  const { width, height } = Dimensions.get('window');
  const dark = Appearance.getColorScheme() === 'dark';
  const size = exact ? `${width}x${height}` : `${level(width, widths)}${width > height}`;
  return { os: Platform.OS, dark, width, height, theme, key: `${dark} ${size} ${theme}` };
};
let current = read();
let tw = make(current);

function make(env) {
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

// Re-render only when something a class can depend on changes, not on every resize.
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
// The third argument lets Expo Router render web pages ahead of time.
const useStore = (get) => useSyncExternalStore(subscribe, get, get);
export const useHeadwind = () => useStore(() => tw);
export const useEnv = () => useStore(() => current);

// Themes are the .theme-* blocks in global.css. null goes back to the normal colors.
export function setTheme(name) {
  if (__DEV__ && name && !themes[name]) console.warn(`[headwind] no ".theme-${name}" in global.css`);
  theme = name ?? null;
  update();
}
export const useTheme = () => useStore(() => theme);

let warned = !Object.keys(themes).length;
// For classes that can never change while the app runs.
export const s = (className) => {
  if (__DEV__ && !warned) {
    warned = true;
    console.warn('[headwind] global.css has themes. Turn them on in babel.config.js: ["react-native-headwind/babel", { themes: true }]');
  }
  return tw(className);
};
