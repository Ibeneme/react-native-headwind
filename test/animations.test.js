const test = require('node:test');
const assert = require('node:assert');
const babel = require('@babel/core');
const { PRESETS, RING, glow, animationStyle, finishMotion } = require('../src/animations');
const { createResolver } = require('../src/resolve');

const bezier = (...points) => ({ bezier: points });
const table = { 'opacity-50': [0, { opacity: 0.5 }], 'scale-95': [1, { __scaleX: 0.95, __scaleY: 0.95 }], 'rotate-3': [2, { __rotate: '3deg' }] };
const resolver = createResolver(table, animationStyle, (style, env) => finishMotion(style, env, bezier));
const get = (classes, env) => resolver({ os: 'ios', width: 390, ...env })(classes);
const transform = (code) => babel.transformSync(code,
  { babelrc: false, configFile: false, plugins: [require('../src/babel')], parserOpts: { plugins: ['jsx'] } }).code;

test('has every documented preset', () => {
  assert.deepStrictEqual(Object.keys(PRESETS).sort(), ['enter', 'sheet-up', 'modal-in', 'toast-in', 'shimmer', 'card-cascade',
    'like-burst', 'save-pop', 'tab-pill', 'dot-stretch', 'fab-item', 'glow', 'fade-in', 'fade-up', 'fade-down', 'slide-in-left',
    'slide-in-right', 'zoom-in', 'pop', 'flip-in', 'blur-rise', 'shake', 'wiggle', 'tada', 'jelly', 'spin', 'pulse', 'bounce',
    'float', 'heartbeat', 'ping'].sort());
});

test('keyframes keep the same transform functions in the same order', () => {
  const all = { ...Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, p.animationName])), RING, glow: glow('#000000') };
  for (const [name, keyframes] of Object.entries(all)) {
    if (!keyframes) continue; // transition presets
    const shapes = Object.values(keyframes).map((f) => JSON.stringify([Object.keys(f), f.transform?.map((t) => Object.keys(t)[0])]));
    assert.strictEqual(new Set(shapes).size, 1, name);
  }
});

test('entrances and attention presets end at rest', () => {
  const rest = { translateX: 0, translateY: 0, scale: 1, scaleX: 1, scaleY: 1, rotate: '0deg', rotateX: '0deg', perspective: 800 };
  for (const [name, preset] of Object.entries(PRESETS)) {
    if (preset.animationIterationCount !== 1) continue;
    const end = preset.animationName['100%'];
    assert.ok(end.opacity === undefined || end.opacity === 1, name);
    for (const t of end.transform ?? []) for (const [k, v] of Object.entries(t)) assert.ok(v === rest[k] || v === '0%', `${name} ${k}`);
  }
});

test('utilities override presets in any order', () => {
  const extra = ['duration-200', 'delay-[1.5s]', 'ease-linear', 'repeat-infinite'];
  for (const classes of [['animate-fade-up', ...extra], [...extra, 'animate-fade-up']]) {
    const { style } = get(classes.join(' '));
    assert.strictEqual(style.animationName, PRESETS['fade-up'].animationName);
    assert.deepStrictEqual([style.animationDuration, style.animationDelay, style.animationTimingFunction, style.animationIterationCount],
      [200, 1500, 'linear', 'infinite']);
  }
  assert.strictEqual(get('animate-spin repeat-1').style.animationIterationCount, 1);
  for (const ease of ['ease-in', 'ease-out', 'ease-in-out']) assert.strictEqual(get(`animate-spin ${ease}`).style.animationTimingFunction, ease);
  assert.deepStrictEqual(get('animate-enter').style.animationTimingFunction, bezier(0.16, 1, 0.3, 1));
  assert.deepStrictEqual({ ...get('animate-fade-up animate-none').style }, {});
});

test('transition classes choose their properties', () => {
  const props = (c) => get(c).style.transitionProperty;
  assert.deepStrictEqual(props('transition-opacity'), ['opacity']);
  assert.deepStrictEqual(props('transition-transform'), ['transform']);
  assert.deepStrictEqual(props('transition-colors'), ['backgroundColor', 'borderColor', 'color']);
  assert.ok(props('transition').includes('transform') && props('transition').includes('backgroundColor'));
  const { style } = get('duration-300 transition delay-100');
  assert.deepStrictEqual([style.transitionDuration, style.transitionDelay, style.animationDuration], [300, 100, undefined]);
});

test('press classes change only while held and combine with others', () => {
  assert.strictEqual(get('press').style.transform, undefined);
  const held = get('press rotate-3 transition-colors', { pressed: true }).style;
  assert.deepStrictEqual(held.transform, [{ rotate: '3deg' }, { scaleX: 0.96 }, { scaleY: 0.96 }]);
  assert.strictEqual(held.opacity, 0.9);
  assert.deepStrictEqual(held.transitionProperty, ['backgroundColor', 'borderColor', 'color', 'transform', 'opacity']);
  assert.strictEqual(held.transitionDuration, 120);
  assert.deepStrictEqual(get('press-lift', { pressed: true }).style.transform, [{ translateY: -2 }]);
  assert.deepStrictEqual(get('press-zoom', { pressed: true }).style.transform, [{ scaleX: 0.97 }, { scaleY: 0.97 }]);
  assert.deepStrictEqual(get('transition active:scale-95', { pressed: true }).style.transform, [{ scaleX: 0.95 }, { scaleY: 0.95 }]);
});

test('a finished entrance lets go so press can move the element', () => {
  assert.strictEqual(get('animate-enter').style.animationFillMode, 'both');
  assert.strictEqual(get('animate-enter press').style.animationFillMode, 'backwards');
});

test('shimmer and like-burst play on an inner view', () => {
  const { style, motion, effect } = get('animate-shimmer duration-900 opacity-50');
  assert.deepStrictEqual({ ...style }, { overflow: 'hidden', opacity: 0.5 });
  assert.strictEqual(motion.animationDuration, 900);
  assert.strictEqual(effect, 'shimmer');
});

test('reduce motion shows the final state with no movement', () => {
  for (const name of Object.keys(PRESETS)) {
    const { style, motion, effect } = get(`animate-${name}`, { reduced: true });
    assert.deepStrictEqual([Object.keys(style).filter((k) => k !== 'overflow'), motion, effect], [[], undefined, undefined], name);
  }
  assert.deepStrictEqual({ ...get('press', { reduced: true, pressed: true }).style }, { opacity: 0.9 });
  assert.deepStrictEqual({ ...get('opacity-50 transition').style }.opacity, 0.5);
});

test('Babel swaps elements that can receive an animation class', () => {
  const out = transform(`import { View, Text, Image, Pressable, View as Box } from 'react-native';
    const shared = 'p-4 animate-pop';
    const A = ({ on, size }) => <View className="animate-enter"><Text className={on ? 'animate-shake' : ''}>a</Text>
      <Image className={\`p-\${size} animate-fade-in\`} /><Pressable className="press" /><Pressable className="transition active:p-1" />
      <Box className={shared} /></View>;`);
  for (const c of ['View', 'Text', 'Image', 'Pressable', 'Box']) {
    assert.strictEqual(out.match(new RegExp(`const _Hw${c} = _animate\\(${c}\\)`, 'g'))?.length, 1, c);
  }
  assert.match(out, /<\/_HwView>/);
  assert.match(out, /<_HwView className="animate-enter">/);
  assert.match(out, /from "react-native-headwind\/animated"/);
});

test('the animated prop opts in when className cannot be read', () => {
  const out = transform(`import { View } from 'react-native';
    const A = (props) => <View animated {...props} className={props.className} />;`);
  assert.match(out, /<_HwView \{\.\.\.props\} className=\{props\.className\} \/>/);
});

test('works with Reanimated components and leaves React Native Animated alone', () => {
  assert.match(transform(`import Animated from 'react-native-reanimated';
    const A = () => <Animated.View className="animate-spin" />;`), /_animate\(Animated\.View\)/);
  assert.doesNotMatch(transform(`import { Animated } from 'react-native';
    const A = () => <Animated.View className="animate-spin" />;`), /headwind\/animated/);
});

test('files without animation classes never import Reanimated', () => {
  const out = transform(`import { View, Pressable } from 'react-native';
    const A = () => <View className="p-4 opacity-50"><Pressable className="active:scale-95 express-lane" /></View>;`);
  assert.doesNotMatch(out, /animate/);
  for (const file of ['runtime', 'resolve']) {
    const source = require('fs').readFileSync(`${__dirname}/../src/${file}.js`, 'utf8');
    assert.doesNotMatch(source, /(from|require\().*(reanimated|animat)/, file);
  }
});
