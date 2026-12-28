const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const babel = require('@babel/core');
const { createGenerator } = require('../src/generate');
const { createResolver } = require('../src/resolve');

test('compiles and resolves classes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hw-'));
  fs.writeFileSync(path.join(dir, 'App.js'), 'x="p-4 px-2 bg-white bg-black w-1/2 text-lg leading-6"');
  const { styles } = (await createGenerator(dir))();
  const forEnv = createResolver(styles);
  const style = forEnv({ os: 'ios', dark: true, width: 390 })('p-4 px-2 bg-white dark:bg-black w-1/2 text-lg leading-6');
  assert.deepStrictEqual({ ...style }, {
    padding: 16, paddingHorizontal: 8, backgroundColor: '#000000', width: '50%', fontSize: 18, lineHeight: 24,
  });
});

test('hoists static classes and keeps a hook for dynamic ones', () => {
  const out = babel.transformSync(
    `import { View } from 'react-native';
     const A = () => <View className="p-4"><View className="dark:p-4" /></View>;`,
    { babelrc: false, configFile: false, plugins: [require('../src/babel')], parserOpts: { plugins: ['jsx'] } },
  ).code;
  assert.match(out, /const _hw\d* = _s\d*\("p-4"\)/);
  assert.match(out, /_tw\d*\("dark:p-4"/);
});

async function resolve(classes, css, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hw-'));
  fs.writeFileSync(path.join(dir, 'App.js'), `x="${classes}"`);
  if (css) fs.writeFileSync(path.join(dir, 'global.css'), css);
  const { styles } = (await createGenerator(dir))();
  return { ...createResolver(styles)({ os: 'ios', width: 390, ...env })(classes) };
}

test('combines transforms from several classes', async () => {
  assert.deepStrictEqual(await resolve('-rotate-12 scale-95 scale-x-50 translate-x-2 -translate-y-1/2 skew-x-6'), {
    transform: [{ translateX: 8 }, { translateY: '-50%' }, { rotate: '-12deg' }, { skewX: '6deg' }, { scaleX: 0.5 }, { scaleY: 0.95 }],
  });
  assert.deepStrictEqual(await resolve('scale-[1.2] rotate-[17deg]'), {
    transform: [{ rotate: '17deg' }, { scaleX: 1.2 }, { scaleY: 1.2 }],
  });
});

test('supports insets, single-side borders, start/end spacing and flex shorthands', async () => {
  assert.deepStrictEqual(await resolve('inset-0 top-2'), { top: 8, right: 0, bottom: 0, left: 0 });
  assert.deepStrictEqual(await resolve('border-t border-x-red-500'),
    { borderTopWidth: 1, borderLeftColor: '#fb2c36', borderRightColor: '#fb2c36' });
  assert.deepStrictEqual(await resolve('ps-2 me-4 start-1'), { paddingStart: 8, marginEnd: 16, start: 4 });
  assert.deepStrictEqual(await resolve('flex-none'), { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' });
});

test('reads custom fonts and colors from global.css', async () => {
  assert.deepStrictEqual(
    await resolve('font-display bg-brand', '@theme { --font-display: "Inter_700Bold"; --color-brand: #ff0000; }'),
    { fontFamily: 'Inter_700Bold', backgroundColor: '#ff0000' });
});

test('never emits values React Native rejects', async () => {
  assert.deepStrictEqual(await resolve('opacity-50'), { opacity: 0.5 });
  assert.deepStrictEqual(await resolve('w-screen h-fit block fixed border-current font-sans w-[calc(100%-20px)]'), {});
});

test('supports the 2xl breakpoint', async () => {
  const { styles } = await (async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hw-'));
    fs.writeFileSync(path.join(dir, 'App.js'), 'x="2xl:p-4"');
    return (await createGenerator(dir))();
  })();
  const at = (width) => ({ ...createResolver(styles)({ os: 'ios', width })('2xl:p-4') });
  assert.deepStrictEqual([at(1300), at(1600)], [{}, { padding: 16 }]);
});

test('transforms contentContainerClassName, Animated, aliases and SafeAreaView', () => {
  const out = babel.transformSync(
    `import { ScrollView, Animated, View as V } from 'react-native';
     import { SafeAreaView } from 'react-native-safe-area-context';
     import { View as Other } from './other';
     const A = () => <SafeAreaView className="p-1"><ScrollView className="p-2" contentContainerClassName="dark:p-3" />
       <Animated.View className="p-4" /><V className="p-5" /><Other className="keep" /></SafeAreaView>;`,
    { babelrc: false, configFile: false, plugins: [require('../src/babel')], parserOpts: { plugins: ['jsx'] } },
  ).code;
  assert.match(out, /contentContainerStyle=\{_tw\d*\("dark:p-3"/);
  for (const c of ['p-1', 'p-2', 'p-4', 'p-5']) assert.match(out, new RegExp(`_s\\d*\\("${c}"\\)`));
  assert.deepStrictEqual(out.match(/\w*[cC]lassName="[^"]*"/g), ['className="keep"']);
});

test('writes shadow colors in a format Reanimated accepts', async () => {
  const { boxShadow } = await resolve('shadow-lg');
  assert.strictEqual(boxShadow, '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)');
  assert.deepStrictEqual(await resolve('shadow-none'), { boxShadow: 'none' });
});
