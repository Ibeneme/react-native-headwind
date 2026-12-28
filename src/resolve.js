const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 };
const SPLIT = /:(?![^[]*\])/;
const TRANSFORMS = ['translateX', 'translateY', 'rotate', 'rotateX', 'rotateY', 'skewX', 'skewY', 'scaleX', 'scaleY'];

// Shared with the Babel plugin. MOTION needs Reanimated; SMART needs state or props from the component.
const MOTION = /(^|[\s:])(animate-|exit-|transition(?![^\s-])|press(-lift|-zoom)?(?!\S))/;
const SMART = /(^|[\s:])((disabled|enabled|focus|group-(active|focus|disabled)):|group(?!\S)|truncate|text-ellipsis|line-clamp-|divide-|placeholder-|-?([pm][trblxyse]?|inset(-[xy])?|top|right|bottom|left|start|end)-safe(?!\S))/;
const STATE = /^(disabled|enabled|focus|group-(active|focus|disabled))$/;
const SAFE = /-safe(?!\S)/; // needs react-native-safe-area-context
const FIXED = new Set(['ios', 'android', 'web', 'native']); // prefixes that never change while the app runs
const SCREEN = /-(screen|[dsl]v[wh]|\[-?[\d.]+[dsl]?v[wh]\])$/;
const canChange = (text) => text.split(/\s+/).some((token) => {
  const parts = token.split(SPLIT);
  return SCREEN.test(parts.pop()) || parts.some((prefix) => !FIXED.has(prefix));
});

const widthsOf = (table) => Object.values({ ...BREAKPOINTS, ...table.$?.breakpoints }).sort((a, b) => a - b);
const level = (width, widths) => { let n = 0; for (const w of widths) if (width >= w) n++; return n; };

// { vw: 50 } -> pixels
function live(value, env) {
  if (value.vw !== undefined) return (value.vw / 100) * env.width;
  if (value.vh !== undefined) return (value.vh / 100) * env.height;
  return (env.insets?.[value.safe] ?? 0) * (value.negative ? -1 : 1);
}
const isLive = (value) => value !== null && typeof value === 'object' &&
  (value.vw !== undefined || value.vh !== undefined || value.safe !== undefined);

const takeAll = (style, prefix) => {
  const out = [];
  for (const key of Object.keys(style)) if (key.startsWith(prefix)) { out.push(style[key]); delete style[key]; }
  return out;
};

// Joins the __ parts that belong to one React Native style.
function joinParts(style, os) {
  const { __gradient: kind, __gradientAt: at, __from, __via, __to, __fromAt, __viaAt, __toAt, __shadowColor } = style;
  if (kind === 'linear' || kind === 'radial') {
    const none = 'rgba(0, 0, 0, 0)';
    const stops = [[__from ?? none, __fromAt ?? '0%'], __via && [__via, __viaAt ?? '50%'], [__to ?? none, __toAt ?? '100%']];
    const image = `${kind}-gradient(${[at, ...stops.filter(Boolean).map((s) => s.join(' '))].filter(Boolean).join(', ')})`;
    style.backgroundImage = image;
    if (os !== 'web') style.experimental_backgroundImage = image; // the name before React Native made it stable
  }
  if (__shadowColor && style.boxShadow) style.boxShadow = style.boxShadow.replace(/rgba?\([^)]*\)|#[\da-f]+/gi, __shadowColor);
  const filters = takeAll(style, '__filter_');
  if (filters.length) style.filter = filters.join(' ');
  const numbers = takeAll(style, '__number_');
  if (numbers.length) style.fontVariant = numbers;
  if (os === 'web' && style.transformOrigin) {
    style.transformOrigin = style.transformOrigin.map((v) => (typeof v === 'number' ? `${v}px` : v)).join(' ');
  }
}

// Takes the parts that are props or extra views, not styles, and drops every other helper key.
function takeParts(style) {
  const parts = { lines: style.__lines, placeholder: style.__placeholder,
    divideX: style.__divideX, divideY: style.__divideY, divideColor: style.__divideColor };
  for (const key in style) if (key.startsWith('__')) delete style[key];
  return parts;
}

// extra and finish are only passed by smart.js and animated.js.
function createResolver(table, extra, finish) {
  const breakpoints = { ...BREAKPOINTS, ...table.$?.breakpoints };
  const widths = widthsOf(table);
  const themes = table.$?.themes ?? {};
  const themeIds = Object.keys(themes);
  const caches = new Map(); // context number -> Map(className -> style)
  const LIVE = {}; // marks a class whose style depends on the exact screen size
  const warn = (text) => { if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn(`[headwind] ${text}`); };

  // Returns how strongly the prefix counts, or 0 when it does not apply.
  function prefix(name, env) {
    if (!env.smart && STATE.test(name)) { warn(`"${name}:" needs the "smart" prop on this element`); return 0; }
    if (name in breakpoints) return env.width >= breakpoints[name] && 1 + breakpoints[name] / 10000;
    if (name.startsWith('max-') && name.slice(4) in breakpoints) {
      const width = breakpoints[name.slice(4)];
      return env.width < width && 1 + (1 - width / 10000) / 10; // smaller limits win
    }
    switch (name) {
      case 'dark': return env.dark && 1;
      case 'ios': case 'android': case 'web': return env.os === name && 1;
      case 'native': return env.os !== 'web' && 1;
      case 'landscape': return env.width > env.height && 1;
      case 'portrait': return env.width <= env.height && 1;
      case 'active': return env.pressed && 1;
      case 'focus': return env.focused && 1;
      case 'disabled': return env.disabled && 1;
      case 'enabled': return !env.disabled && 1;
      case 'group-active': return env.group?.pressed && 1;
      case 'group-focus': return env.group?.focused && 1;
      case 'group-disabled': return env.group?.disabled && 1;
      default: warn(`"${name}:" is not a supported prefix`); return 0;
    }
  }

  function build(className, env) {
    const matches = [];
    for (const token of className.split(/\s+/)) {
      if (!token) continue;
      const parts = token.split(SPLIT);
      const name = parts.pop();
      if (name === 'group') continue; // smart.js reads it
      const more = extra?.(name, env);
      const entry = more ? [1e9, more] : themes[env.theme]?.[name] ?? (name === '$' ? undefined : table[name]);
      if (!entry) {
        warn(`no style for "${token}"${MOTION.test(token) ? '. Add the "animated" prop to this element'
          : SMART.test(token) ? '. Add the "smart" prop to this element' : ''}`);
        continue;
      }
      let weight = 0;
      const active = parts.every((v) => {
        const n = prefix(v, env);
        weight += n || 0;
        return n;
      });
      if (active) matches.push([weight, entry[0], entry[1]]);
    }
    matches.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged = {};
    for (const m of matches) Object.assign(merged, m[2]);
    const { __lh, __leading, __tracking, ...style } = merged;
    let exact = false;
    for (const key in style) if (isLive(style[key])) { exact = true; style[key] = live(style[key], env); }
    const size = style.fontSize ?? 14;
    const line = __leading ?? __lh;
    if (line) style.lineHeight = line.px ?? Math.round(line.x * size * 100) / 100;
    if (__tracking !== undefined) style.letterSpacing = __tracking * size;
    joinParts(style, env.os);
    const transform = [];
    for (const name of TRANSFORMS) {
      const value = style[`__${name}`];
      if (value === undefined) continue;
      transform.push({ [name]: value });
      delete style[`__${name}`];
    }
    if (transform.length) style.transform = transform;
    if (finish) return [finish(style, env), exact];
    for (const key in style) if (key.startsWith('__')) delete style[key];
    return [Object.freeze(style), exact];
  }

  const exactStyles = new Map();
  let exactKey;
  // Pick the cache once per render, then each lookup is a single Map.get.
  return function forEnv(env) {
    const { group } = env;
    const id = (level(env.width, widths) * 64 + themeIds.indexOf(env.theme) + 1) * 4096 +
      (env.os === 'ios' ? 1 : env.os === 'web' ? 2 : 0) + (env.dark ? 4 : 0) + (env.pressed ? 8 : 0) + (env.reduced ? 16 : 0) +
      (env.width > env.height ? 32 : 0) + (env.focused ? 64 : 0) + (env.disabled ? 128 : 0) +
      (group?.pressed ? 256 : 0) + (group?.focused ? 512 : 0) + (group?.disabled ? 1024 : 0);
    let cache = caches.get(id);
    if (!cache) caches.set(id, (cache = new Map()));
    return (className) => {
      const known = cache.get(className);
      if (known !== undefined && known !== LIVE) return known;
      const { insets: i } = env;
      const key = known === LIVE ? `${env.width} ${env.height} ${i?.top} ${i?.right} ${i?.bottom} ${i?.left}` : '';
      if (key && key !== exactKey) { exactStyles.clear(); exactKey = key; }
      const found = key && exactStyles.get(`${id} ${className}`);
      if (found) return found;
      const [style, exact] = build(className, env);
      cache.set(className, exact ? LIVE : style);
      if (key) exactStyles.set(`${id} ${className}`, style);
      return style;
    };
  };
}
module.exports = { createResolver, level, widthsOf, canChange, takeParts, MOTION, SMART, SAFE };
