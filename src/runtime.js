import { useSyncExternalStore } from 'react';
import { Appearance, Dimensions, Platform, processColor } from 'react-native';
import table from 'headwind-styles';
import { createResolver, level, widthsOf } from './resolve';

const forEnv = createResolver(table);
const widths = widthsOf(table);
const themes = table.$?.themes ?? {};
// Follow every size change only when a class such as h-screen or w-[50vw] needs it.
const exact = /"v[wh]":/.test(JSON.stringify(table));
const listeners = new Set();
let theme = null;
let vars = {};
let own; // classes changed by setVars: name -> [order, style]
const read = () => {
  const { width, height } = Dimensions.get('window');
  const dark = Appearance.getColorScheme() === 'dark';
  const size = exact ? `${width}x${height}` : `${level(width, widths)}${width > height}`;
  return { os: Platform.OS, dark, width, height, theme, own, key: `${dark} ${size} ${theme}` };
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
  if (next.key === current.key && next.own === current.own) return;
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
  if (__DEV__) checkFixed(themes[name]);
  update();
}

// setVars({ '--color-brand': '#0f766e' }) changes your own @theme colors while the app runs. setVars(null) goes back.
export function setVars(values) {
  vars = values ? { ...vars, ...values } : {};
  const next = {};
  for (const [name, value] of Object.entries(vars)) {
    const templates = table.$?.vars?.[name];
    const number = processColor(value);
    if (!templates || typeof number !== 'number') {
      if (__DEV__) console.warn(`[headwind] setVars: ${templates ? `"${value}" is not a color` : `no class uses "${name}" from @theme`}`);
      continue;
    }
    const n = number >>> 0;
    const rgb = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
    const alpha = (n >>> 24) / 255;
    for (const key in templates) {
      next[key] = JSON.parse(JSON.stringify(templates[key])
        .replace(/\u00a7([\d.]+)\u00a7/g, (_, a) => `rgba(${rgb}, ${Math.round(alpha * a * 1000) / 1000})`));
    }
  }
  own = Object.keys(next).length ? next : undefined;
  if (__DEV__) checkFixed(own);
  update();
}
export const useTheme = () => useStore(() => theme);

// For classes that can never change while the app runs.
const fixed = new Set();
export const s = (className) => {
  if (__DEV__) fixed.add(className);
  return tw(className);
};
// Babel learns which classes can change when Metro starts, so the first theme needs a restart.
function checkFixed(changes) {
  if (!changes) return;
  const stuck = [...fixed].find((className) => className.split(/\s+/).some((c) => c in changes));
  if (stuck) console.warn(`[headwind] "${stuck}" cannot change yet. Restart Metro to pick up the new theme.`);
}
