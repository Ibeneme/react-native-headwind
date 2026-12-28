const BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 };
const SPLIT = /:(?![^[]*\])/;
const level = (width) => (width >= 1536 ? 5 : width >= 1280 ? 4 : width >= 1024 ? 3 : width >= 768 ? 2 : width >= 640 ? 1 : 0);

const TRANSFORMS = ['translateX', 'translateY', 'rotate', 'rotateX', 'rotateY', 'skewX', 'skewY', 'scaleX', 'scaleY'];

// Classes that need Reanimated. Shared with the Babel plugin.
const MOTION = /(^|[\s:])(animate-|transition(?![^\s-])|press(-lift|-zoom)?(?!\S))/;

// extra and finish are only passed by animated.js.
function createResolver(table, extra, finish) {
  const caches = new Map(); // context number -> Map(className -> style)

  function build(className, env) {
    const matches = [];
    for (const token of className.split(/\s+/)) {
      const parts = token.split(SPLIT);
      const name = parts.pop();
      const more = extra?.(name, env);
      const entry = more ? [1e9, more] : table[name];
      if (!entry) {
        if (token && typeof __DEV__ !== 'undefined' && __DEV__) console.warn(`[headwind] no style for "${token}"${MOTION.test(token) ? '. Add the "animated" prop to this element' : ''}`);
        continue;
      }
      let weight = 0;
      const active = parts.every((v) => {
        weight += 1;
        if (v === 'dark') return env.dark;
        if (v === 'ios' || v === 'android') return env.os === v;
        if (v === 'active') return env.pressed;
        if (v in BREAKPOINTS) {
          weight += BREAKPOINTS[v] / 10000;
          return env.width >= BREAKPOINTS[v];
        }
        return false;
      });
      if (active) matches.push([weight, entry[0], entry[1]]);
    }
    matches.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged = {};
    for (const m of matches) Object.assign(merged, m[2]);
    const { __lh, __leading, __tracking, ...style } = merged;
    const size = style.fontSize ?? 14;
    const line = __leading ?? __lh;
    if (line) style.lineHeight = line.px ?? Math.round(line.x * size * 100) / 100;
    if (__tracking !== undefined) style.letterSpacing = __tracking * size;
    const transform = [];
    for (const name of TRANSFORMS) {
      const value = style[`__${name}`];
      if (value === undefined) continue;
      transform.push({ [name]: value });
      delete style[`__${name}`];
    }
    if (transform.length) style.transform = transform;
    return finish ? finish(style, env) : Object.freeze(style);
  }

  // Pick the cache once per render, then each lookup is a single Map.get.
  return function forEnv(env) {
    const id = level(env.width) * 8 + (env.os === 'ios' ? 4 : 0) + (env.dark ? 2 : 0) + (env.pressed ? 1 : 0) + (env.reduced ? 64 : 0);
    let cache = caches.get(id);
    if (!cache) caches.set(id, (cache = new Map()));
    return (className) => {
      let style = cache.get(className);
      if (style === undefined) cache.set(className, (style = build(className, env)));
      return style;
    };
  };
}
module.exports = { createResolver, level, MOTION };
