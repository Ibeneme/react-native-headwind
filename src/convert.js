const postcss = require('postcss');
const { parse, converter, formatHex, formatRgb } = require('culori');
const toRgb = converter('rgb');

const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const RENAME = {
  'padding-inline': 'paddingHorizontal', 'padding-block': 'paddingVertical',
  'margin-inline': 'marginHorizontal', 'margin-block': 'marginVertical',
  'padding-inline-start': 'paddingStart', 'padding-inline-end': 'paddingEnd',
  'margin-inline-start': 'marginStart', 'margin-inline-end': 'marginEnd',
  'inset-inline-start': 'start', 'inset-inline-end': 'end',
  'border-inline-start-width': 'borderStartWidth', 'border-inline-end-width': 'borderEndWidth',
  'border-inline-start-color': 'borderStartColor', 'border-inline-end-color': 'borderEndColor',
  'border-start-start-radius': 'borderTopStartRadius', 'border-start-end-radius': 'borderTopEndRadius',
  'border-end-start-radius': 'borderBottomStartRadius', 'border-end-end-radius': 'borderBottomEndRadius',
};
// One CSS property that React Native needs as several.
const EXPAND = {
  __proto__: null,
  inset: ['top', 'right', 'bottom', 'left'], 'inset-inline': ['left', 'right'], 'inset-block': ['top', 'bottom'],
  'border-inline-width': ['border-left-width', 'border-right-width'],
  'border-block-width': ['border-top-width', 'border-bottom-width'],
  'border-inline-color': ['border-left-color', 'border-right-color'],
  'border-block-color': ['border-top-color', 'border-bottom-color'],
};
const FLEX = {
  none: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  auto: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  '0 auto': { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' },
};
// The only keywords React Native accepts for these.
const KEYWORDS = {
  display: ['none', 'flex', 'contents'], position: ['absolute', 'relative', 'static'],
  'vertical-align': ['auto', 'top', 'bottom', 'middle'], 'box-sizing': ['border-box', 'content-box'],
  'outline-style': ['solid', 'dotted', 'dashed'],
  overflow: ['visible', 'hidden', 'scroll'], 'text-align': ['auto', 'left', 'right', 'center', 'justify'],
};
const LENGTH = /offset|width|height|basis|gap|margin|padding|radius|size|spacing|^(top|right|bottom|left|inset.*)$/;
const TRANSFORM_VAR = /^--tw-(translate|scale|rotate|skew)-([xy])$/;
const ALLOWED = new Set(('width height min-width min-height max-width max-height ' +
  'padding padding-top padding-right padding-bottom padding-left padding-inline padding-block ' +
  'margin margin-top margin-right margin-bottom margin-left margin-inline margin-block ' +
  'flex flex-direction flex-wrap flex-grow flex-shrink flex-basis align-items align-self align-content ' +
  'justify-content gap row-gap column-gap position top right bottom left z-index overflow display opacity ' +
  'background-color color border-color border-width border-style border-radius ' +
  'border-top-width border-right-width border-bottom-width border-left-width ' +
  'border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius ' +
  'font-size font-weight font-style letter-spacing line-height text-align text-transform ' +
  'text-decoration-line text-decoration-color aspect-ratio box-shadow font-family object-fit ' +
  'pointer-events user-select backface-visibility outline-width outline-style outline-color outline-offset ' +
  'mix-blend-mode isolation box-sizing vertical-align tint-color ' +
  'border-top-color border-right-color border-bottom-color border-left-color ' +
  Object.keys(RENAME).join(' ')).split(' '));

// Replace var(--x, fallback) until none are left.
function resolveVars(value, vars, depth = 0) {
  const start = value.indexOf('var(');
  if (start === -1 || depth > 20) return value;
  let level = 0, end = start + 3, comma = -1;
  for (; end < value.length; end++) {
    const ch = value[end];
    if (ch === '(') level++;
    else if (ch === ')' && --level === 0) break;
    else if (ch === ',' && level === 1 && comma === -1) comma = end;
  }
  const name = value.slice(start + 4, comma === -1 ? end : comma).trim();
  const fallback = comma === -1 ? '' : value.slice(comma + 1, end).trim();
  const next = value.slice(0, start) + (vars[name] ?? fallback) + value.slice(end + 1);
  return resolveVars(next, vars, depth + 1);
}

// "calc(1 / 2 * 100%)" -> "50%". Mixed units such as "100% - 1rem" cannot be expressed.
function toPercent(value) {
  const n = /rem|px/.test(value) ? null : toNumber(value.replace(/%/g, ''));
  return n === null ? null : `${n}%`;
}

const toAngle = (value) => `${toNumber(value.replace(/^\w+\((.*)\)$/, (all, x) => (all.startsWith('calc') ? all : x)).replace(/deg/g, '')) ?? 0}deg`;
const toScale = (value) => (value.includes('%') ? toNumber(value.replace(/%/g, '')) / 100 : toNumber(value) ?? 1);

// Kept as separate __ keys so "rotate-45 scale-95" combine; resolve.js builds the transform array.
function convertTransform(prop, value, style) {
  const [, kind, axis] = prop.match(TRANSFORM_VAR) ?? [null, prop];
  if (kind === 'translate' && axis) {
    const v = value.includes('%') ? toPercent(value) : toNumber(value);
    if (v === null) return false;
    style[`__translate${axis.toUpperCase()}`] = v;
  } else if (kind === 'scale') {
    for (const a of axis ? [axis] : ['x', 'y']) style[`__scale${a.toUpperCase()}`] = toScale(value);
  } else if (kind === 'rotate') style[`__rotate${axis?.toUpperCase() ?? ''}`] = toAngle(value);
  else if (kind === 'skew') style[`__skew${axis.toUpperCase()}`] = toAngle(value);
  else return false;
}

// Works out "(4 * 4) - 1" without running it as code. NaN when it is not a sum.
function calculate(expr) {
  const tokens = expr.match(/\d+\.?\d*|\.\d+|[+\-*/()]/g) ?? [];
  let i = 0;
  const factor = () => {
    const token = tokens[i++];
    if (token === '-') return -factor();
    if (token === '+') return factor();
    if (token !== '(') return Number(token);
    const n = sum();
    return tokens[i++] === ')' ? n : NaN;
  };
  const product = () => {
    let n = factor();
    while (tokens[i] === '*' || tokens[i] === '/') n = tokens[i++] === '*' ? n * factor() : n / factor();
    return n;
  };
  const sum = () => {
    let n = product();
    while (tokens[i] === '+' || tokens[i] === '-') n = tokens[i++] === '+' ? n + product() : n - product();
    return n;
  };
  const result = sum();
  return i === tokens.length ? result : NaN;
}

// Turns "calc(0.25rem * 4)" into 16. rem = 16.
function toNumber(value) {
  const expr = value.replace(/infinity/g, '9999').replace(/calc/g, '')
    .replace(/(-?[\d.]+)rem/g, (_, n) => String(n * 16))
    .replace(/(-?[\d.]+)px/g, '$1');
  if (!/^[\d\s.+\-*/()]+$/.test(expr)) return null;
  const n = calculate(expr);
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null;
}

function color(value) {
  const mix = value.match(/^color-mix\(in \w+,\s*(.+?)\s+([\d.]+)%,\s*transparent\)$/);
  const c = parse(mix ? mix[1] : value);
  if (!c) return null;
  const rgb = toRgb(c);
  if (mix) rgb.alpha = (rgb.alpha ?? 1) * (Number(mix[2]) / 100);
  return rgb.alpha === undefined || rgb.alpha === 1 ? formatHex(rgb) : formatRgb(rgb);
}

// Values that need the live screen: { vw: 100 }, { vh: 50 } or { safe: 'top' }. resolve.js fills them in.
function toLive(value) {
  const screen = value.match(/^(-?[\d.]+)[dsl]?(vw|vh)$/);
  if (screen) return { [screen[2]]: Number(screen[1]) };
  const safe = value.match(/^(calc\()?env\(safe-area-inset-(\w+)\)( \* -1\))?$/);
  return safe ? { safe: safe[2], ...(safe[3] && { negative: true }) } : null;
}

const ORIGIN = { __proto__: null, left: 0, top: 0, center: '50%', right: '100%', bottom: '100%' };
function toOrigin(value) {
  const parts = value.split(' ');
  if (parts.length === 1) parts.push('center');
  if (/top|bottom/.test(parts[0]) || /left|right/.test(parts[1])) parts.reverse(); // "top left" -> x first
  const out = parts.slice(0, 2).map((p) => ORIGIN[p] ?? (p.includes('%') ? toPercent(p) : toNumber(p)));
  return out.includes(null) ? null : [...out, 0];
}

const FILTER_VAR = /^--tw-(blur|brightness|contrast|grayscale|hue-rotate|invert|saturate|sepia)$/;
const NUMERIC_VAR = /^--tw-(ordinal|slashed-zero|numeric-figure|numeric-spacing|numeric-fraction)$/;
const GRADIENT_VAR = /^--tw-gradient-(from|via|to)(-position)?$/;
const HANDLED = /^(content|filter|font-variant-numeric|white-space|-webkit-box-orient)$/; // read from variables, or not needed

// Parts that several classes build together, kept as __ keys until resolve.js joins them.
// Returns true when the declaration was used here.
function convertPart(prop, value, style) {
  const filter = prop.match(FILTER_VAR);
  if (filter) {
    const inner = value.slice(value.indexOf('(') + 1, -1);
    style[`__filter_${filter[1]}`] = `${filter[1]}(${toNumber(inner) !== null && /px|rem/.test(inner) ? `${toNumber(inner)}px` : inner})`;
  } else if (NUMERIC_VAR.test(prop)) style[`__number_${prop}`] = value;
  else if (prop === '--tw-gradient-position') style.__gradientAt = value.replace(/ ?in \w+$/, '');
  else if (GRADIENT_VAR.test(prop)) {
    const [, stop, position] = prop.match(GRADIENT_VAR);
    if (position) style[`__${stop}At`] = value;
    else if (color(value)) style[`__${stop}`] = color(value);
  } else if (prop === '--tw-shadow-color') {
    if (color(value)) style.__shadowColor = color(value);
  } else if (prop === 'background-image' && /^(linear|radial)-gradient|^none$/.test(value)) style.__gradient = value.split('-')[0];
  else if (prop === '--tw-content') style.__content = value.replace(/^(['"])(.*)\1$/, '$2');
  else if (prop === 'grid-template-columns') {
    const columns = value.match(/^repeat\((\d+), minmax\(0, 1fr\)\)$/);
    if (!columns) return false;
    style.__columns = Number(columns[1]);
  } else if (prop === 'grid-column') {
    const span = value.match(/^span (\d+)/);
    if (!span && value !== '1 / -1') return false;
    style.__span = span ? Number(span[1]) : 999; // the whole row
  } else if (prop === 'display' && value === 'grid') style.__grid = true;
  else if (prop === 'text-overflow') style.__lines = value === 'ellipsis' ? 1 : 0;
  else if (prop === '-webkit-line-clamp') style.__lines = Number(value) || 0;
  else return HANDLED.test(prop) || value === '-webkit-box';
  return true;
}

const EASING = /^(linear|ease|ease-in|ease-out|ease-in-out)$/;
// "--animate-wobble: wobble 1s ease-in-out infinite" with its @keyframes.
function convertAnimation(value, keyframes, vars) {
  const style = { animationDuration: 0, animationIterationCount: 1 };
  let times = 0;
  for (const word of value.match(/[^\s(]+(\([^)]*\))?/g) ?? []) {
    if (keyframes[word]) {
      style.animationName = {};
      for (const [at, decls] of keyframes[word]) {
        const frame = {}, transform = [];
        for (const [prop, raw] of decls) {
          const v = resolveVars(raw, vars);
          if (prop === 'transform') transform.push(...toTransform(v));
          else if (/^(rotate|scale|translate)$/.test(prop)) transform.push(...toTransform(`${prop}(${v.replace(/ /g, ', ')})`));
          else if (prop === 'animation-timing-function') { if (EASING.test(v)) frame.animationTimingFunction = v; }
          else convertDecl(prop, v, frame);
        }
        if (transform.length) frame.transform = transform;
        style.animationName[at] = frame;
      }
    } else if (/^-?[\d.]+m?s$/.test(word)) {
      style[times++ ? 'animationDelay' : 'animationDuration'] = parseFloat(word) * (word.endsWith('ms') ? 1 : 1000);
    } else if (EASING.test(word)) style.animationTimingFunction = word;
    else if (word.startsWith('cubic-bezier(')) style.animationTimingFunction = word.slice(13, -1).split(',').map(Number);
    else if (word === 'infinite' || /^[\d.]+$/.test(word)) style.animationIterationCount = word === 'infinite' ? word : Number(word);
    else if (/^(normal|reverse|alternate|alternate-reverse)$/.test(word)) style.animationDirection = word;
    else if (/^(forwards|backwards|both)$/.test(word)) style.animationFillMode = word;
  }
  return style.animationName ? style : null;
}

// "rotate(3deg) translate(4px, 50%)" -> [{ rotate: '3deg' }, { translateX: 4 }, { translateY: '50%' }]
function toTransform(value) {
  const out = [];
  for (const [, name, args] of value.matchAll(/(\w+)\(((?:[^()]|\([^()]*\))*)\)/g)) {
    const values = args.split(',').map((a) => a.trim());
    if (name === 'translate') out.push({ translateX: toLength(values[0]) }, { translateY: toLength(values[1] ?? '0') });
    else if (name.startsWith('translate')) out.push({ [name]: toLength(values[0]) });
    else if (name === 'scale' && values[1]) out.push({ scaleX: toScale(values[0]) }, { scaleY: toScale(values[1]) });
    else if (name.startsWith('scale')) out.push({ [name]: toScale(values[0]) });
    else if (/^(rotate|skew)[XYZ]?$/.test(name)) out.push({ [name]: values[0] });
    else if (name === 'perspective') out.push({ perspective: toNumber(values[0]) });
  }
  return out;
}
const toLength = (v) => (v.includes('%') ? toPercent(v) : toNumber(v)) ?? 0;

function convertDecl(prop, raw, style) {
  if (prop === 'line-height') return;               // handled below
  if (EXPAND[prop]) return EXPAND[prop].map((p) => convertDecl(p, raw, style)).includes(false) ? false : undefined;
  if (/^border-.+-style$/.test(prop)) return;        // React Native has one borderStyle for all sides
  if (prop === '-webkit-user-select') return;
  if (!ALLOWED.has(prop) && prop !== 'transform-origin') return false;
  let v = raw.trim().replace(/\s+/g, ' ');
  const key = RENAME[prop] ?? camel(prop);
  if (prop === 'transform-origin') {
    style.transformOrigin = toOrigin(v);
    return style.transformOrigin ? undefined : false;
  }
  const live = toLive(v);
  if (live) {
    if (!LENGTH.test(prop)) return false;
    style[key] = live;
    return;
  }
  if (prop === 'box-shadow') {
    const parts = v.split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => s && s !== '0 0 #0000');
    // Reanimated rejects "rgb(0 0 0 / 0.1)", so write colors as rgba(0, 0, 0, 0.1).
    style.boxShadow = parts.join(', ').replace(/[a-z-]+\((?:[^()]|\([^()]*\))*\)/g, (c) => color(c) ?? c) || 'none';
  } else if (/color/.test(prop)) {
    const c = color(v);
    if (c === null) return false;
    style[key] = c;
  } else if (prop === 'font-family') {
    const font = v.split(',')[0].replace(/["']/g, '');
    if (/^(ui-|system-|-apple-)/.test(font)) return false;   // web-only font stacks
    style[key] = font;
  } else if (KEYWORDS[prop]) {
    if (!KEYWORDS[prop].includes(v)) return false;
    style[key] = v;
  } else if (prop === 'opacity') style[key] = toScale(v);
  else if (prop === 'flex' && FLEX[v]) Object.assign(style, FLEX[v]);
  else if (prop === 'font-weight') style[key] = String(v);
  else if (prop === 'letter-spacing' && v.endsWith('em')) style.__tracking = parseFloat(v);
  else if (prop === 'aspect-ratio') style[key] = toNumber(v) ?? v;
  else {
    const n = v.includes('%') ? toPercent(v) : toNumber(v);
    if (n === null && (LENGTH.test(prop) ? v !== 'auto' : !/^[a-z-]+$/.test(v))) return false; // vw, vh, fit-content...
    style[key] = n ?? v;
  }
}

const unescape = (selector) => selector.replace(/\\(.)/g, '$1');

// CSS from Tailwind -> { className: [order, styleObject] }. themeVars replaces @theme values.
function cssToStyles(css, themeVars) {
  const root = postcss.parse(css);
  const theme = {};
  root.walkAtRules('property', (at) => {
    at.walkDecls('initial-value', (d) => { theme[at.params] = d.value; });
  });
  root.walkRules((rule) => {
    if (/:root|:host/.test(rule.selector)) rule.walkDecls((d) => { theme[d.prop] = d.value; });
  });
  // Names come from the CSS, so "__proto__" or "constructor" must be ordinary keys.
  const themes = Object.create(null);
  root.walkRules(/^\.theme-/, (rule) => {
    const vars = (themes[rule.selector.slice(7)] ??= {});
    rule.walkDecls(/^--/, (d) => { vars[d.prop] = d.value; });
  });
  Object.assign(theme, themeVars);
  const keyframes = Object.create(null);
  root.walkAtRules('keyframes', (at) => {
    keyframes[at.params] = at.nodes.filter((n) => n.type === 'rule').map((r) => [
      r.selector.replace(/\bfrom\b/, '0%').replace(/\bto\b/, '100%').replace(/\s/g, ''),
      r.nodes.filter((n) => n.type === 'decl').map((d) => [d.prop, d.value]),
    ]);
  });
  const out = {}, skipped = new Set();
  let order = 0;
  root.walkRules((rule) => {
    // space-* and divide-* style the children, so they are handled apart.
    const between = rule.selector.match(/^:where\(\.(.+) > :not\(:last-child\)\)$/);
    const placeholder = rule.selector.match(/^\.(.+)::placeholder$/);
    if (between || placeholder) {
      const name = unescape((between ?? placeholder)[1]);
      const style = {};
      rule.each((d) => {
        if (d.type !== 'decl' || d.prop.startsWith('--')) return;
        const v = resolveVars(d.value, { ...theme, '--tw-space-x-reverse': '0', '--tw-space-y-reverse': '0', '--tw-divide-x-reverse': '0', '--tw-divide-y-reverse': '0' });
        if (placeholder) { if (d.prop === 'color') style.__placeholder = color(v); }
        else if (d.prop === 'margin-block-end' && toNumber(v) >= 0) style.rowGap = toNumber(v);
        else if (d.prop === 'margin-inline-end' && toNumber(v) >= 0) style.columnGap = toNumber(v);
        else if (d.prop === 'border-bottom-width') style.__divideY = toNumber(v);
        else if (d.prop === 'border-inline-end-width') style.__divideX = toNumber(v);
        else if (d.prop === 'border-color') style.__divideColor = color(v);
      });
      if (Object.keys(style).length) out[name] = [order++, style];
      else skipped.add(name);
      return;
    }
    if (!rule.selector.startsWith('.') || rule.selector.startsWith('.theme-') || rule.parent.type === 'rule') return;
    const name = unescape(rule.selector.slice(1));
    const decls = rule.nodes.filter((n) => n.type === 'decl');   // skips &:hover
    // Tailwind bakes theme colors with opacity into the plain value; the @supports copy still has the variable.
    if (themeVars) rule.walkAtRules('supports', (at) => at.walkDecls((d) => {
      const i = decls.findIndex((x) => x.prop === d.prop);
      if (i >= 0 && d.prop !== '--tw-shadow-color' && /^color-mix/.test(d.value)) decls[i] = d;
    }));
    const vars = { ...theme };
    for (const d of decls) if (d.prop.startsWith('--')) vars[d.prop] = d.value;
    const style = {};
    let ok = decls.length === rule.nodes.length || decls.length > 0;
    for (const d of decls) {
      if (TRANSFORM_VAR.test(d.prop) || d.prop === 'rotate' || (d.prop === 'scale' && !d.value.includes('var(--tw-scale-x'))) {
        if (convertTransform(d.prop, resolveVars(d.value, vars), style) === false) ok = false;
        continue;
      }
      if (convertPart(d.prop, resolveVars(d.value, vars), style)) continue;
      if (d.prop.startsWith('--')) continue;
      if (d.prop === 'animation') {
        const own = convertAnimation(resolveVars(d.value, vars), keyframes, vars);
        if (own) Object.assign(style, own);
        else ok = false;
        continue;
      }
      if (/^(translate|scale|transform)$/.test(d.prop) && d.value.includes('var(--tw-')) continue; // read from the variables
      if (convertDecl(d.prop, resolveVars(d.value, vars), style) === false) ok = false;
    }
    const lh = decls.find((d) => d.prop === 'line-height');
    if (lh) {
      const isLeading = decls.some((d) => d.prop === '--tw-leading');
      const value = resolveVars(lh.value, vars);
      const n = toNumber(value);
      if (n !== null) style[isLeading ? '__leading' : '__lh'] = /rem|px/.test(value) ? { px: n } : { x: n };
    }
    if (ok && Object.keys(style).length) out[name] = [order++, style];
    else skipped.add(name);
  });
  return { styles: out, skipped: [...skipped], themes };
}
module.exports = { cssToStyles, toNumber };
