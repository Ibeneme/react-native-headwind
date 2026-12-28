const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const babel = require('@babel/core');
const { createGenerator } = require('../src/generate');
const { createResolver, takeParts, widthsOf, level } = require('../src/resolve');
const { PRESETS, EXITS, EASES, animationStyle, finishMotion } = require('../src/animations');
const { init } = require('../src/cli');

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'hw-'));
async function build(classes, css = '') {
  const dir = temp();
  fs.writeFileSync(path.join(dir, 'App.js'), `x="${classes}"`);
  if (css) fs.writeFileSync(path.join(dir, 'global.css'), css);
  return (await createGenerator(dir))();
}
const phone = { os: 'ios', width: 400, height: 800 };
async function get(classes, env, css) {
  const { styles } = await build(classes, css);
  return { ...createResolver(styles)({ ...phone, ...env })(classes) };
}
const transform = (code, options) => babel.transformSync(code, { babelrc: false, configFile: false,
  plugins: [[require('../src/babel'), options ?? {}]], parserOpts: { plugins: ['jsx'] } }).code;

test('screen sizes and safe areas follow the device', async () => {
  const { styles } = await build('w-screen h-screen w-[50vw] min-h-dvh pt-safe');
  const forEnv = createResolver(styles);
  const at = (env, c) => ({ ...forEnv({ ...phone, ...env })(c) });
  assert.deepStrictEqual(at({}, 'w-screen h-screen'), { width: 400, height: 800 });
  assert.deepStrictEqual(at({ width: 500 }, 'w-screen h-screen'), { width: 500, height: 800 }); // same breakpoint
  assert.deepStrictEqual(at({}, 'w-[50vw] min-h-dvh'), { width: 200, minHeight: 800 });
  assert.deepStrictEqual(at({ insets: { top: 59 } }, 'pt-safe'), { paddingTop: 59 });
  assert.deepStrictEqual(at({ insets: { top: 20 } }, 'pt-safe'), { paddingTop: 20 });
  assert.deepStrictEqual(at({}, 'pt-safe'), { paddingTop: 0 });
});

test('gradients join their stops', async () => {
  const image = async (c) => (await get(c)).backgroundImage;
  assert.match(await image('bg-linear-to-r from-red-500 to-blue-500'), /^linear-gradient\(to right, #\w{6} 0%, #\w{6} 100%\)$/);
  assert.match(await image('to-black from-white via-red-500 from-10% bg-linear-45'), /^linear-gradient\(45deg, #ffffff 10%, #\w{6} 50%, #000000 100%\)$/);
  assert.match(await image('bg-radial from-white to-black'), /^radial-gradient\(#ffffff 0%, #000000 100%\)$/);
});

test('new styling classes', async () => {
  assert.deepStrictEqual(await get('space-y-2 space-x-4'), { rowGap: 8, columnGap: 16 });
  assert.match((await get('shadow-lg shadow-red-500/50')).boxShadow, /^0 10px 15px -3px rgba\(\d+, \d+, \d+, 0\.5\)/);
  const outline = await get('outline-2 outline-dashed outline-offset-2 outline-black');
  assert.deepStrictEqual(outline, { outlineWidth: 2, outlineStyle: 'dashed', outlineOffset: 2, outlineColor: '#000000' });
  assert.deepStrictEqual(await get('origin-top-left'), { transformOrigin: [0, 0, 0] });
  assert.deepStrictEqual(await get('origin-bottom'), { transformOrigin: ['50%', '100%', 0] });
  assert.deepStrictEqual(await get('origin-top', { os: 'web' }), { transformOrigin: '50% 0px 0px' });
  assert.deepStrictEqual(await get('blur-sm brightness-50'), { filter: 'blur(8px) brightness(50%)' });
  assert.deepStrictEqual(await get('mix-blend-multiply isolate'), { mixBlendMode: 'multiply', isolation: 'isolate' });
  assert.deepStrictEqual(await get('tabular-nums'), { fontVariant: ['tabular-nums'] });
  assert.deepStrictEqual(await get('tint-black'), { tintColor: '#000000' });
});

test('new prefixes', async () => {
  const has = async (c, env) => 'padding' in await get(c, { smart: true, ...env });
  for (const [c, on, off] of [
    ['landscape:p-4', { width: 800, height: 400 }, {}], ['portrait:p-4', {}, { width: 800, height: 400 }],
    ['max-md:p-4', { width: 700 }, { width: 768 }], ['web:p-4', { os: 'web' }, {}], ['native:p-4', {}, { os: 'web' }],
    ['focus:p-4', { focused: true }, {}], ['disabled:p-4', { disabled: true }, {}], ['enabled:p-4', {}, { disabled: true }],
    ['group-active:p-4', { group: { pressed: true } }, {}], ['group-focus:p-4', { group: { focused: true } }, {}],
    ['group-disabled:p-4', { group: { disabled: true } }, { group: {} }],
  ]) assert.deepStrictEqual([await has(c, on), await has(c, off)], [true, false], c);
});

test('state classes give props, not styles', async () => {
  const { styles } = await build('truncate line-clamp-3 divide-y divide-black placeholder-black p-1');
  const resolve = createResolver(styles, undefined, (style) => ({ parts: takeParts(style), style }))(phone);
  assert.strictEqual(resolve('truncate').parts.lines, 1);
  const { parts, style } = resolve('line-clamp-3 divide-y divide-black placeholder-black p-1');
  assert.deepStrictEqual([parts.lines, parts.divideY, parts.divideColor, parts.placeholder], [3, 1, '#000000', '#000000']);
  assert.deepStrictEqual(style, { overflow: 'hidden', padding: 4 });
});

test('themes, own breakpoints and own keyframes from global.css', async () => {
  const css = `@theme { --color-brand: #ff0000; --breakpoint-tablet: 700px; --animate-wob: wob 1s ease-in-out infinite;
    @keyframes wob { from { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } to { transform: rotate(-3deg); } } }
    .theme-ocean { --color-brand: #0000ff; }`;
  const classes = 'bg-brand border-brand/50 tablet:p-4 animate-wob';
  const { styles } = await build(classes, css);
  const at = (c, env) => createResolver(styles)({ ...phone, ...env })(c);
  assert.strictEqual(at('bg-brand').backgroundColor, '#ff0000');
  assert.strictEqual(at('bg-brand', { theme: 'ocean' }).backgroundColor, '#0000ff');
  assert.notStrictEqual(at('border-brand/50').borderColor, at('border-brand/50', { theme: 'ocean' }).borderColor);
  assert.deepStrictEqual([at('tablet:p-4').padding, at('tablet:p-4', { width: 700 }).padding], [undefined, 16]);
  assert.strictEqual(level(700, widthsOf(styles)) - level(699, widthsOf(styles)), 1);
  assert.deepStrictEqual({ ...at('animate-wob') }, { animationDuration: 1000, animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out', animationName: { '0%': { transform: [{ rotate: '-3deg' }] },
      '50%': { transform: [{ rotate: '3deg' }] }, '100%': { transform: [{ rotate: '-3deg' }] } } });
});

test('exits and springs', () => {
  const resolve = (c, env) => createResolver({}, animationStyle,
    (style, e) => finishMotion(style, e, () => 'bezier', (...points) => points))({ ...phone, ...env })(c);
  assert.deepStrictEqual(resolve('exit-fade').exit, ['FadeOut', 200]);
  assert.deepStrictEqual(resolve('exit-sheet-down duration-500').exit, ['SlideOutDown', 500]);
  assert.strictEqual(resolve('exit-fade', { reduced: true }).exit, undefined);
  const points = resolve('animate-fade-up ease-spring-bouncy').style.animationTimingFunction;
  assert.deepStrictEqual([points[0], points.at(-1)], [0, 1]);
  assert.ok(Math.max(...points) > 1.2);
});

test('Babel uses the smart version only where it is needed', () => {
  const wrap = (jsx, extra = '', options) => transform(`import { View, Text, Animated } from 'react-native'; ${extra}
    const A = () => ${jsx};`, options);
  for (const c of ['disabled:p-1', 'group', 'group-active:p-1', 'truncate', 'line-clamp-2', 'divide-y', 'pt-safe']) {
    assert.match(wrap(`<View className="${c}" />`), /_smart\(View/, c);
  }
  for (const c of ['p-1', 'dark:p-1', 'space-y-2', 'bg-linear-to-r', 'web:p-1']) assert.doesNotMatch(wrap(`<View className="${c}" />`), /smart/, c);
  assert.match(wrap('<View smart className={a} />'), /_smart\(View\)/);
  assert.match(wrap('<View className="pt-safe" />'), /_smart\(View, _useInsets\)/);
  assert.match(wrap('<View contentContainerClassName="pb-safe" />'), /contentContainerClassName="pb-safe"/);
  assert.match(wrap('<View className="animate-enter truncate" />'), /_animate\(View\)/);
  assert.doesNotMatch(wrap('<View className="pt-safe" />'), /headwind\/animated/);
  assert.match(wrap('<View className="h-screen" />'), /_tw\("h-screen"/); // not fixed at start
  assert.match(wrap('<View className="web:p-1" />'), /_s\("web:p-1"/);
  assert.match(wrap('<View className="p-1" />', '', { themes: true }), /_tw\("p-1"/);
  assert.match(wrap('<Image className="size-6" />', "import { Image } from 'expo-image';"), /_image\(Image\)/);
  assert.match(wrap('<Ionicons className="size-6" />', "import Ionicons from '@expo/vector-icons/Ionicons';"), /_icon\(Ionicons\)/);
  assert.match(wrap('<Card className="p-1" />', "import { Card } from 'ui';", { components: { ui: ['Card'] } }), /<Card style=/);
  assert.match(wrap('<Card className="p-1" />', "import { Card } from 'ui';"), /<Card className=/);
});

test('editor.css names every JavaScript class', () => {
  const css = fs.readFileSync(path.join(__dirname, '../editor.css'), 'utf8');
  const names = [...Object.keys(PRESETS).map((n) => `animate-${n}`), ...Object.keys(EXITS).map((n) => `exit-${n}`), ...Object.keys(EASES).filter((n) => n.includes('spring'))];
  for (const name of names) assert.ok(css.includes(`@utility ${name} {`), name);
});

test('the lines init puts in global.css do not break the build', async () => {
  const styles = await get('p-4', {}, '@import "tailwindcss";\n@import "react-native-headwind/editor.css";\n');
  assert.deepStrictEqual(styles, { padding: 16 });
});

test('init creates missing files and never overwrites', () => {
  const dir = temp();
  const file = (name) => path.join(dir, name);
  fs.writeFileSync(file('package.json'), '{"dependencies":{"expo":"1"}}');
  fs.writeFileSync(file('metro.config.js'), 'mine');
  fs.writeFileSync(file('.gitignore'), 'dist');
  const lines = [];
  init(dir, (line) => lines.push(line));
  assert.strictEqual(fs.readFileSync(file('metro.config.js'), 'utf8'), 'mine');
  assert.ok(lines.some((l) => l.startsWith('CHANGE   metro.config.js')));
  assert.match(fs.readFileSync(file('babel.config.js'), 'utf8'), /babel-preset-expo[^]*headwind\/babel/);
  assert.strictEqual(fs.readFileSync(file('.gitignore'), 'utf8'), 'dist\nheadwind.generated.js\n');
  const before = fs.readFileSync(file('babel.config.js'), 'utf8');
  init(dir, () => {});
  assert.strictEqual(fs.readFileSync(file('babel.config.js'), 'utf8'), before);

  const bare = temp();
  fs.writeFileSync(path.join(bare, 'package.json'), '{}');
  fs.writeFileSync(path.join(bare, 'metro.config.js'), 'module.exports = mergeConfig(getDefaultConfig(__dirname), config);\n');
  init(bare, () => {});
  assert.match(fs.readFileSync(path.join(bare, 'metro.config.js'), 'utf8'), /withHeadwind\(\n  mergeConfig/);
});
