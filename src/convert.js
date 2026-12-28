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
  overflow: ['visible', 'hidden', 'scroll'], 'text-align': ['auto', 'left', 'right', 'center', 'justify'],
};
const LENGTH = /width|height|basis|gap|margin|padding|radius|size|spacing|^(top|right|bottom|left|inset.*)$/;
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
  'pointer-events user-select backface-visibility ' +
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

// Turns "calc(0.25rem * 4)" into 16. rem = 16.
function toNumber(value) {
  const expr = value.replace(/infinity/g, '9999').replace(/calc/g, '')
    .replace(/(-?[\d.]+)rem/g, (_, n) => String(n * 16))
    .replace(/(-?[\d.]+)px/g, '$1');
  if (!/^[\d\s.+\-*/()]+$/.test(expr)) return null;
  try { const n = Function(`return (${expr})`)(); return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null; }
  catch { return null; }
}

function color(value) {
  const mix = value.match(/^color-mix\(in \w+,\s*(.+?)\s+([\d.]+)%,\s*transparent\)$/);
  const c = parse(mix ? mix[1] : value);
  if (!c) return null;
  const rgb = toRgb(c);
  if (mix) rgb.alpha = (rgb.alpha ?? 1) * (Number(mix[2]) / 100);
  return rgb.alpha === undefined || rgb.alpha === 1 ? formatHex(rgb) : formatRgb(rgb);
}

function convertDecl(prop, raw, style) {
  if (prop === 'line-height') return;               // handled below
  if (EXPAND[prop]) return EXPAND[prop].map((p) => convertDecl(p, raw, style)).includes(false) ? false : undefined;
  if (/^border-.+-style$/.test(prop)) return;        // React Native has one borderStyle for all sides
  if (prop === '-webkit-user-select') return;
  if (!ALLOWED.has(prop)) return false;
  let v = raw.trim().replace(/\s+/g, ' ');
  const key = RENAME[prop] ?? camel(prop);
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

// CSS from Tailwind -> { className: [order, styleObject] }
function cssToStyles(css) {
  const root = postcss.parse(css);
  const theme = {};
  root.walkAtRules('property', (at) => {
    at.walkDecls('initial-value', (d) => { theme[at.params] = d.value; });
  });
  root.walkRules((rule) => {
    if (/:root|:host/.test(rule.selector)) rule.walkDecls((d) => { theme[d.prop] = d.value; });
  });
  const out = {}, skipped = new Set();
  let order = 0;
  root.walkRules((rule) => {
    if (!rule.selector.startsWith('.') || rule.parent.type === 'rule') return;
    const name = rule.selector.slice(1).replace(/\\(.)/g, '$1');
    const decls = rule.nodes.filter((n) => n.type === 'decl');   // skips &:hover, @supports
    const vars = { ...theme };
    for (const d of decls) if (d.prop.startsWith('--')) vars[d.prop] = d.value;
    const style = {};
    let ok = decls.length === rule.nodes.length || decls.length > 0;
    for (const d of decls) {
      if (TRANSFORM_VAR.test(d.prop) || d.prop === 'rotate' || (d.prop === 'scale' && !d.value.includes('var(--tw-scale-x'))) {
        if (convertTransform(d.prop, resolveVars(d.value, vars), style) === false) ok = false;
        continue;
      }
      if (d.prop.startsWith('--')) continue;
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
  return { styles: out, skipped: [...skipped] };
}
module.exports = { cssToStyles };
