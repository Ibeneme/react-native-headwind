const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 };
// Splits "dark:ios:p-4" at every ":" outside [brackets]. One pass, because a regex gets very slow on long text.
function splitToken(token) {
  const parts = [];
  let end = token.length, inside = false;
  for (let i = end - 1; i >= 0; i--) {
    if (token[i] === ']') inside = true;
    else if (token[i] === '[') inside = false;
    else if (token[i] === ':' && !inside) { parts.push(token.slice(i + 1, end)); end = i; }
  }
  parts.push(token.slice(0, end));
  return parts.reverse();
}
// A class named "constructor" must not find what every object inherits.
const get = (object, key) => (object && Object.prototype.hasOwnProperty.call(object, key) ? object[key] : undefined);
const MAX_CACHED = 5000; // class names can come from data, so the caches must not grow forever
const TRANSFORMS = ['translateX', 'translateY', 'rotate', 'rotateX', 'rotateY', 'skewX', 'skewY', 'scaleX', 'scaleY'];

// Shared with the Babel plugin. MOTION needs Reanimated; SMART needs state or props from the component.
const MOTION = /(^|[\s:])(animate-|exit-|transition(?![^\s-])|press(-lift|-zoom)?(?!\S))/;
const SMART = /(^|[\s:])((disabled|enabled|focus|hover|(group|peer)-(active|focus|hover|disabled)(\/[\w-]+)?|first|last|odd|even|only|before|after|\*|@[^\s:]+):|(group|peer)(\/[\w-]+)?(?!\S)|@container|grid(?!\S)|grid-cols-|col-span-|truncate|text-ellipsis|line-clamp-|divide-|placeholder-|-?([pm][trblxyse]?|inset(-[xy])?|top|right|bottom|left|start|end)-safe(?!\S))/;
const FAMILY = /(^|[\s:])((first|last|odd|even|only|peer-[^\s:]+):|peer(\/[\w-]+)?(?!\S))/;
const STATE = /^(disabled|enabled|focus|hover|first|last|odd|even|only|@.*|(group|peer)-.*)$/;
// Container sizes of Tailwind, in pixels.
const CONTAINERS = { '3xs': 256, '2xs': 288, xs: 320, sm: 384, md: 448, lg: 512, xl: 576, '2xl': 672, '3xl': 768, '4xl': 896, '5xl': 1024, '6xl': 1152, '7xl': 1280 };
const flags = (s) => (s ? (s.pressed ? 1 : 0) + (s.focused ? 2 : 0) + (s.hovered ? 4 : 0) + (s.disabled ? 8 : 0) : 0);
const flagsOf = (named) => { let out = ''; for (const name in named) out += `${name}${flags(named[name])},`; return out; };
// Everything smart elements depend on, as text for the cache.
const smartKey = ({ hovered, groups, peers, place }) =>
  `s${hovered ? 1 : 0} ${flagsOf(groups)} ${flagsOf(peers)} ${place ? `${place.index === 0}${place.index === place.count - 1}${place.index % 2}` : ''}`;

const SAFE = /-safe(?!\S)/; // needs react-native-safe-area-context
const FIXED = new Set(['ios', 'android', 'web', 'native']); // prefixes that never change while the app runs
const SCREEN = /-(screen|[dsl]v[wh]|\[-?[\d.]+[dsl]?v[wh]\])$/;
const canChange = (text) => text.split(/\s+/).some((token) => {
  const parts = splitToken(token);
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
const ONLY_ANDROID = /blur|contrast|grayscale|hue-rotate|invert|saturate|sepia/;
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
  const parts = { content: style.__content, grid: style.__grid, columns: style.__columns, span: style.__span, lines: style.__lines, placeholder: style.__placeholder,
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

  // Returns how strongly the prefix counts, or 0 when it does not apply. Order: group/peer, position, hover, focus,
  // active, disabled, then screen sizes.
  function prefix(name, env) {
    if (!env.smart && STATE.test(name)) { warn(`"${name}:" needs the "smart" prop on this element`); return 0; }
    if (get(breakpoints, name)) return env.width >= breakpoints[name] && 1 + breakpoints[name] / 10000;
    if (name.startsWith('max-') && get(breakpoints, name.slice(4))) {
      const width = breakpoints[name.slice(4)];
      return env.width < width && 1 + (1 - width / 10000) / 10; // smaller limits win
    }
    switch (name) {
      case 'dark': return env.dark && 1;
      case 'ios': case 'android': case 'web': return env.os === name && 1;
      case 'native': return env.os !== 'web' && 1;
      case 'landscape': return env.width > env.height && 1;
      case 'portrait': return env.width <= env.height && 1;
      case 'active': return env.pressed && 1.006;
      case 'focus': return env.focused && 1.005;
      case 'disabled': return env.disabled && 1.008;
      case 'enabled': return !env.disabled && 1.007;
      case 'hover': return env.hovered && 1.004;
      case 'first': return env.place?.index === 0 && 1.002;
      case 'last': return env.place && env.place.index === env.place.count - 1 && 1.002;
      case 'only': return env.place?.count === 1 && 1.002;
      case 'odd': return env.place && env.place.index % 2 === 0 && 1.003; // counted from 1, as in CSS
      case 'even': return env.place && env.place.index % 2 === 1 && 1.003;
    }
    const other = name.match(/^(group|peer)-(active|focus|hover|disabled)(?:\/(.+))?$/);
    if (other) {
      const from = (other[1] === 'group' ? env.groups : env.peers)?.[other[3] ?? ''];
      return from?.[{ active: 'pressed', focus: 'focused', hover: 'hovered', disabled: 'disabled' }[other[2]]] && 1.001;
    }
    // @md: @max-md: @[400px]: @md/name:
    const box = name.match(/^@(max-|min-)?(?:\[([\d.]+)(px|rem)\]|(\w+))(?:\/(.+))?$/);
    if (box) {
      const size = box[4] ? CONTAINERS[box[4]] : box[2] * (box[3] === 'rem' ? 16 : 1);
      const width = env.boxes?.[box[5] ?? ''];
      if (size === undefined || width === undefined) return 0;
      return box[1] === 'max-' ? width < size && 1 + (1 - size / 10000) / 10 : width >= size && 1 + size / 10000;
    }
    warn(`"${name}:" is not a supported prefix`);
    return 0;
  }

  function build(className, env) {
    const matches = [];
    for (const token of className.split(/\s+/)) {
      if (!token) continue;
      const parts = splitToken(token);
      const name = parts.pop();
      if (/^(group|peer|@container)(\/|$)/.test(name)) continue; // smart.js reads these
      const more = extra?.(name, env);
      const entry = more ? [1e9, more] : get(env.own, name) ?? get(get(themes, env.theme), name) ?? (name === '$' ? undefined : get(table, name));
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
    let exact = !!env.boxes && className.includes('@');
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
    if (env.os === 'ios' && ONLY_ANDROID.test(style.filter)) warn(`iOS does not show "${style.filter}"`);
    if (finish) return [finish(style, env), exact];
    for (const key in style) if (key.startsWith('__')) delete style[key];
    return [Object.freeze(style), exact];
  }

  const exactStyles = new Map();
  let own;
  // Pick the cache once per render, then each lookup is a single Map.get.
  return function forEnv(env) {
    if (env.own !== own) { caches.clear(); exactStyles.clear(); own = env.own; } // setVars was called
    let id = (level(env.width, widths) * 64 + themeIds.indexOf(env.theme) + 1) * 4096 +
      (env.os === 'ios' ? 1 : env.os === 'web' ? 2 : 0) + (env.dark ? 4 : 0) + (env.pressed ? 8 : 0) + (env.reduced ? 16 : 0) +
      (env.width > env.height ? 32 : 0) + (env.focused ? 64 : 0) + (env.disabled ? 128 : 0);
    if (env.smart) id += smartKey(env);
    let cache = caches.get(id);
    if (!cache) caches.set(id, (cache = new Map()));
    return (className) => {
      const known = cache.get(className);
      if (known !== undefined && known !== LIVE) return known;
      const { insets: i } = env;
      const key = known === LIVE ? `${env.width} ${env.height} ${i?.top} ${i?.right} ${i?.bottom} ${i?.left} ${JSON.stringify(env.boxes)} ${id} ${className}` : '';
      const found = key && exactStyles.get(key);
      if (found) return found;
      const [style, exact] = build(className, env);
      if (cache.size >= MAX_CACHED) cache.clear();
      cache.set(className, exact ? LIVE : style);
      if (exactStyles.size > 500) exactStyles.clear(); // sizes change constantly while a window is dragged
      if (key) exactStyles.set(key, style);
      return style;
    };
  };
}
module.exports = { createResolver, splitToken, MAX_CACHED, level, widthsOf, canChange, takeParts, MOTION, SMART, SAFE, FAMILY };
