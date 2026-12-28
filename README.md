# Headwind

Use Tailwind v4 classes in React Native. Works in **Expo Go** and in **plain React Native** apps, with no native code to install.

```tsx
<View className="flex-1 items-center justify-center bg-white dark:bg-black">
  <Text className="text-2xl font-bold text-blue-500">Hello</Text>
</View>
```

- [Install with Expo / Expo Go](#install-with-expo--expo-go)
- [Install with plain React Native](#install-with-plain-react-native)
- [TypeScript](#typescript)
- [How to use it](#how-to-use-it)
- [Animations](#animations)
- [States, themes and more](#states-themes-and-more)
- [Selectors, grid and containers](#selectors-grid-and-containers)
- [What works and what doesn't](#what-works-and-what-doesnt)
- [Speed](#speed)
- [Something isn't working](#something-isnt-working)
- [How it works](#how-it-works)

> Early release. Needs React Native 0.76 or newer (Expo SDK 52 or newer) and Node 20 or newer.

## Install with Expo / Expo Go

**1. Create an app.** Skip this if you already have one.

```bash
npx create-expo-app@latest my-app --template blank-typescript
cd my-app
```

**2. Install Headwind.**

```bash
npm install react-native-headwind
npx expo install babel-preset-expo
```

**Quick setup.** This does the config steps below for you. It never overwrites a file you changed; it prints what to add instead.

```bash
npx react-native-headwind init
```

Then go to step 5, or do it by hand:

**3. Create `babel.config.js`** in the main folder of your app, next to `package.json`. If you already have one, just add the `plugins` line.

```js
module.exports = (api) => {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-headwind/babel'],
  };
};
```

**4. Create `metro.config.js`** in the same folder.

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withHeadwind } = require('react-native-headwind/metro');

module.exports = withHeadwind(getDefaultConfig(__dirname));
```

**5. Turn on dark mode** (optional). In `app.json`, inside `"expo"`, set:

```json
"userInterfaceStyle": "automatic"
```

**6. Ignore the generated file.** Add this line to `.gitignore`:

```
headwind.generated.js
```

**7. Start the app** and scan the QR code with Expo Go.

```bash
npx expo start --clear
```

Now [try your first component](#how-to-use-it). Using TypeScript? Do the [TypeScript step](#typescript) too.

## Install with plain React Native

**1. Create an app.** Skip this if you already have one.

```bash
npx @react-native-community/cli@latest init MyApp
cd MyApp
```

**2. Install Headwind.** There are no pods to install and nothing to link.

```bash
npm install react-native-headwind
```

**Quick setup.** This does the config steps below for you. It never overwrites a file you changed; it prints what to add instead.

```bash
npx react-native-headwind init
```

Then go to step 6, or do it by hand:

**3. Add the plugin to `babel.config.js`.**

```js
module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: ['react-native-headwind/babel'],
};
```

**4. Wrap your config in `metro.config.js`.**

```js
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withHeadwind } = require('react-native-headwind/metro');

const config = {};

module.exports = withHeadwind(mergeConfig(getDefaultConfig(__dirname), config));
```

**5. Ignore the generated file.** Add `headwind.generated.js` to `.gitignore`.

**6. Start the app.** Clear the cache the first time.

```bash
npx react-native start --reset-cache
```

Then, in a second terminal, run one of these:

```bash
npx react-native run-ios
npx react-native run-android
```

## TypeScript

Put this on the first line of `App.tsx`, or in any `.ts` file in your project:

```ts
/// <reference types="react-native-headwind" />
```

Your editor will now accept `className`. It accepts it on every component, including ones Headwind doesn't style. When a component from a library may ignore `className`, Metro prints a warning.

## How to use it

**A first component**

```tsx
import { Text, View } from 'react-native';

export default function App() {
  return (
    <View className="flex-1 items-center justify-center bg-white dark:bg-black">
      <Text className="text-2xl font-bold text-blue-500">It works!</Text>
    </View>
  );
}
```

**Dark mode, platform and screen size.** Put a prefix before the class. Prefixes can be combined, as in `dark:md:p-8`.

| Prefix | Applies when |
| --- | --- |
| `dark:` | the phone is in dark mode |
| `ios:` `android:` | the app runs on that platform |
| `sm:` `md:` `lg:` `xl:` `2xl:` | the screen is at least 640, 768, 1024, 1280 or 1536 wide |
| `web:` `native:` | the app runs in a browser, or on a phone |
| `max-sm:` … `max-2xl:` | the screen is narrower than that size |
| `landscape:` `portrait:` | the screen is wide or tall |
| `active:` | the button is being pressed (`Pressable` only) |
| `focus:` | the input or button has focus |
| `disabled:` `enabled:` | the element has `disabled` (or `editable={false}`), or not |
| `hover:` | a mouse or trackpad is over the element |
| `group-active:` `group-focus:` `group-hover:` `group-disabled:` | the nearest parent with the class `group` is in that state |

More are in [Selectors, grid and containers](#selectors-grid-and-containers).

```tsx
<Pressable className="rounded-lg bg-blue-500 p-4 active:scale-95 active:bg-blue-700">
  <Text className="text-center font-bold text-white">Press me</Text>
</Pressable>
```

**Classes that change.** Always write the full class name.

```tsx
<Text className={error ? 'text-red-500' : 'text-green-500'} />  // works
<Text className={`text-${color}-500`} />                        // does not work
```

**Mixing with `style`.** You can use both. `style` wins.

```tsx
<View className="p-4" style={{ marginTop: insets.top }} />
```

**Lists and scroll views.** Use `contentContainerClassName` for the inner container.

```tsx
<ScrollView className="flex-1" contentContainerClassName="gap-4 p-4" />
```

**Your own colors and fonts.** Create `global.css` next to `package.json`. You don't import it anywhere, and `@import "tailwindcss"` is only there for [editor autocomplete](#editor-autocomplete).

```css
@theme {
  --color-brand: #7c3aed;
  --font-display: "Inter_700Bold";
}
```

Then use `bg-brand`, `text-brand/50` or `font-display`. Load the font in your app first, for example with `expo-font`.

## Animations

```tsx
<View className="animate-fade-up delay-200" />
<Pressable className="press rounded-full bg-blue-500 px-6 py-3" />
```

Animations are optional and run on [Reanimated 4](https://docs.swmansion.com/react-native-reanimated/). If your app uses no animation classes, you don't need it.

**Expo / Expo Go**

```bash
npx expo install react-native-reanimated react-native-worklets
```

**Plain React Native**

```bash
npm install react-native-reanimated react-native-worklets
```

Then add `'react-native-worklets/plugin'` as the **last** plugin in `babel.config.js`, run `npx pod-install`, and rebuild the app. Reanimated 4 needs React Native's New Architecture. Expo does all of this for you.

Restart with a cleared cache after installing.

### Main classes

| Class | What it does | Time |
| --- | --- | --- |
| `animate-enter` | Fades in, rises a little and settles. The best default | 450ms |
| `animate-sheet-up` | Bottom sheet slides up by its own height | 420ms |
| `animate-modal-in` | Dialog fades and scales in | 280ms |
| `animate-toast-in` | Small message drops in from the top | 350ms |
| `animate-shimmer` | Soft light crosses a loading placeholder (`View` or `Pressable`) | 1400ms, loops |
| `press` | Shrinks and dims slightly while held (`Pressable`) | 120ms |
| `press-lift` | Rises with a deeper shadow while held (`Pressable`) | 140ms |

### Feed and card classes

| Class | What it does | Time |
| --- | --- | --- |
| `animate-card-cascade` | Card rises, fades and scales in. Add a delay per card | 550ms |
| `press-zoom` | Photo card shrinks while held, then releases softly (`Pressable`) | 120ms |
| `animate-like-burst` | Icon pops with a ring behind it (`View` or `Pressable` around the icon) | 480ms |
| `animate-save-pop` | Button squashes, then springs back | 420ms |
| `animate-tab-pill` | Slides when its `transform`, `left` or `width` changes | 320ms |
| `animate-dot-stretch` | Page dot stretches when its width changes, for example `w-2` to `w-6` | 260ms |
| `animate-fab-item` | Floating menu button rises in. Add a delay per button | 320ms |
| `animate-glow` | Shadow pulses in the element's own background color | 2400ms, loops |

### More presets

| Group | Classes |
| --- | --- |
| Entrances, 500ms, play once | `animate-fade-in` `animate-fade-up` `animate-fade-down` `animate-slide-in-left` `animate-slide-in-right` `animate-zoom-in` `animate-pop` `animate-flip-in` `animate-blur-rise` (no real blur) |
| Attention, play once | `animate-shake` `animate-wiggle` `animate-tada` `animate-jelly` |
| Loops | `animate-spin` `animate-pulse` `animate-bounce` `animate-float` `animate-heartbeat` `animate-ping` |
| Off | `animate-none` |

### Change the timing

These win over a preset in whatever order you write them.

| Class | Example |
| --- | --- |
| `duration-*` | `duration-300` `duration-[1.5s]` |
| `delay-*` | `delay-200` `delay-[50ms]` |
| `ease-*` | `ease-linear` `ease-in` `ease-out` `ease-in-out` |
| `repeat-*` | `repeat-1` `repeat-3` `repeat-infinite` |

### Animate changes

A transition class animates a style when it changes, instead of jumping.

| Class | Animates |
| --- | --- |
| `transition` | colors, opacity, shadow and transform |
| `transition-colors` `transition-opacity` `transition-shadow` `transition-transform` | only that |
| `transition-all` `transition-none` | everything, or nothing |

```tsx
<Pressable className="transition active:scale-95 active:bg-blue-700" />
<View className={`transition-transform duration-300 ${open ? 'rotate-45' : 'rotate-0'}`} />
```

### Recipes

**Staggered list.** Each row waits 60ms longer, and rows after the eighth don't wait any longer.

```tsx
{items.map((item, index) => (
  <View key={item.id} className="animate-enter" style={{ animationDelay: Math.min(index, 7) * 60 }} />
))}
```

**Loading placeholder**

```tsx
<View className="animate-shimmer h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
```

**Like button.** The burst plays each time the class is added.

```tsx
<Pressable className={liked ? 'animate-like-burst' : ''} onPress={() => setLiked(!liked)}>
  <Text className="text-2xl text-rose-500">♥</Text>
</Pressable>
```

**Sliding tab pill.** Put it before the tabs so it sits behind them.

```tsx
<View className="animate-tab-pill absolute h-10 rounded-full bg-black"
  style={{ width: tabWidth, transform: [{ translateX: active * tabWidth }] }} />
```

**Play an entrance again.** Change the element's `key`.

There are two full screens to copy from: [AnimationsDemo.js](example/AnimationsDemo.js) and [FeedDemo.js](example/FeedDemo.js).

### When `className` comes from a prop

This works by itself, also for state classes such as `focus:` and `truncate`:

```tsx
const Card = ({ className }) => <View className={className} />;

<Card className="animate-enter p-4" />
```

An element that gets its first animation class later is created again once, so its own state starts over.

### Good to know

- **Reduce motion:** when the phone has it on, animations and transitions are skipped, loops don't run, and `press` only dims.
- One element plays one `animate-*` class at a time. The last one wins.
- While it plays, an animation that moves an element replaces its own `rotate-*`, `scale-*` or `translate-*`. Put those on a parent.
- React Native's own `Animated.View` can't play these. Use a plain `View`.

## States, themes and more

[example/MoreDemo.js](example/MoreDemo.js) shows everything in this section.

### Style a child when its parent is pressed

```tsx
<Pressable disabled={busy} className="group rounded-full bg-blue-500 p-4 disabled:bg-gray-300">
  <Text className="text-white group-active:text-yellow-200 group-disabled:text-gray-500">Save</Text>
</Pressable>
```

### Cut long text

`truncate` keeps one line. `line-clamp-3` keeps three.

### Screen sizes and safe areas

`w-screen`, `h-screen`, `h-[40vh]` and `w-[50vw]` follow rotation and window size.

`pt-safe`, `pb-safe`, `px-safe`, `p-safe`, `mt-safe`, `top-safe`, `bottom-safe` and the others keep content clear of the notch and home bar. They need one more package, and `<SafeAreaProvider>` around your app (Expo Router already has it):

```bash
npx expo install react-native-safe-area-context
```

### Gradients

```tsx
<View className="bg-linear-to-r from-violet-600 via-fuchsia-500 to-orange-400" />
<View className="bg-radial from-yellow-200 to-rose-500" />
```

`bg-linear-45` sets an angle, and `from-10%` moves a color. Gradients need the New Architecture, which Expo Go uses. React Native still calls them experimental in older versions.

### Several color themes

Add blocks named `.theme-` to `global.css`:

```css
@theme { --color-brand: #7c3aed; }
.theme-ocean { --color-brand: #0284c7; }
```

Restart Metro after you add the first theme. Now `bg-brand` changes when you switch:

```tsx
import { setTheme, useTheme } from 'react-native-headwind';

setTheme('ocean'); // setTheme(null) goes back
```

Headwind does not remember the choice when the app closes. Save it yourself and call `setTheme` at start. A colored shadow with opacity, such as `shadow-brand/50`, keeps its first color.

### Change a color while the app runs

For colors you only know later, such as a customer's brand color:

```tsx
import { setVars } from 'react-native-headwind';

setVars({ '--color-brand': '#0f766e' }); // setVars(null) goes back
```

It works for colors in your own `@theme`, and changes them in the whole app. Restart Metro after you use `setVars` for the first time.

### Your own breakpoints and animations

```css
@theme {
  --breakpoint-tablet: 700px;
  --animate-wobble: wobble 1s ease-in-out infinite;
  @keyframes wobble { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
}
```

Use them as `tablet:p-8`, `max-tablet:hidden` and `animate-wobble`. In a keyframe, always list the same transforms in the same order.

### Leave with an animation

These play when the element is removed. They need [Reanimated](#animations). `duration-*` changes their speed.

`exit-fade` `exit-fade-up` `exit-fade-down` `exit-zoom` `exit-slide-left` `exit-slide-right` `exit-sheet-down`

```tsx
{open && <View className="animate-sheet-up exit-sheet-down" />}
```

The element itself must be removed. If a parent such as `Modal` disappears, there is no time to animate.

### Springs

Add `ease-spring`, `ease-spring-snappy` (less bounce) or `ease-spring-bouncy` (more) to any animation or transition.

### Counting, scrolling and swiping

```tsx
import { CountUp, MotionScroll, ScrollEffect, Swipe } from 'react-native-headwind/motion';

<CountUp to={1250} format={(n) => `$${Math.round(n)}`} className="text-4xl font-bold" />

<MotionScroll>
  <ScrollEffect effect="parallax"><Header /></ScrollEffect>
  <ScrollEffect effect="reveal"><Card /></ScrollEffect>
</MotionScroll>

<Swipe directions={['left', 'right']} onSwipe={() => remove(id)} className="rounded-xl bg-white p-4" />
```

| Component | Props |
| --- | --- |
| `CountUp` | `to`, `from`, `duration`, `format` |
| `ScrollEffect` | `effect`: `parallax`, `fade`, `shrink` or `reveal`. Must be directly inside `MotionScroll`. Give what comes after a `parallax` header a background, such as `bg-white`, so it covers the header |
| `Swipe` | `directions` (`left` `right` `up` `down`), `onSwipe(direction)`, `distance`. Give people a button too: not everyone can swipe |

They need [Reanimated](#animations), and follow the phone's reduce motion setting.

### Icons, images and other libraries

`className` works on icons from `@expo/vector-icons`, `react-native-vector-icons` and `lucide-react-native` (`text-red-500` sets the color, `size-6` the size), on `Image` from `expo-image`, on `FlashList`, and on the lists and inputs from `react-native-gesture-handler`.

For any other component that accepts `style`, name it in `babel.config.js`:

```js
plugins: [['react-native-headwind/babel', { components: { 'some-library': ['Card'] } }]],
```

### Monorepos

Classes in your workspace packages are found by themselves. For another folder, name it in `global.css`:

```css
@source "../../packages/ui";
```

### Editor autocomplete

Install the **Tailwind CSS IntelliSense** extension in VS Code. `init` sets it up. By hand, put this at the top of `global.css`:

```css
@import "tailwindcss";
@import "react-native-headwind/editor.css";
```

and this in `.vscode/settings.json`:

```json
{
  "tailwindCSS.experimental.configFile": "global.css",
  "tailwindCSS.classAttributes": ["className", "contentContainerClassName"]
}
```

## Selectors, grid and containers

[example/SelectorsDemo.js](example/SelectorsDemo.js) shows everything in this section.

```tsx
{/* first, last, odd, even, only */}
{names.map((name) => <Text key={name} className="p-3 odd:bg-slate-100 last:rounded-b-xl">{name}</Text>)}

{/* a label that follows the input before it */}
<TextInput className="peer border focus:border-blue-500" />
<Text className="text-slate-400 peer-focus:text-blue-500">Name</Text>

{/* named groups, for a group inside a group */}
<Pressable className="group/card"><Text className="group-active/card:text-blue-500">Open</Text></Pressable>

{/* grid with equal columns */}
<View className="grid grid-cols-3 gap-4"><Card className="col-span-2" /><Card /></View>

{/* follows the width of the parent, not of the screen */}
<View className="@container"><Text className="text-sm @md:text-lg">Hello</Text></View>

{/* extra views, and all children */}
<View className="before:size-2 before:rounded-full before:bg-red-500 after:content-['new']" />
<View className="flex-row gap-2 *:rounded-full *:p-2" />
```

| Class | Limits |
| --- | --- |
| `first:` `last:` `odd:` `even:` `only:` `peer-*` | The elements must be written next to each other in the same file. Not inside `FlatList`, where you have `index` |
| `peer-active:` `peer-focus:` `peer-hover:` `peer-disabled:` | Unlike on the web, the peer may also come after the element |
| `grid` | Only `grid-cols-*`, `col-span-*` and `gap-*`. No rows, and no columns of different sizes |
| `@container` | Its children get their style after the first layout |

When two states set the same thing, the later one wins: `group-*` and `peer-*`, `first:` and others, `odd:` and `even:`, `hover:`, `focus:`, `active:`, `disabled:`, then screen sizes.

## What works and what doesn't

**Components**

- From `react-native`: `View`, `Text`, `TextInput`, `Pressable`, `ScrollView`, `Image`, `ImageBackground`, `KeyboardAvoidingView`, `TouchableOpacity`, `FlatList`, `SectionList`
- `Animated.View` and the other `Animated.` versions of those, from `react-native` or `react-native-reanimated`
- `SafeAreaView` from `react-native-safe-area-context`

- `Image` from `expo-image`, icons, and [other libraries](#icons-images-and-other-libraries)
- iOS, Android and web (with `react-native-web`)

On your own components, `className` is passed through as a normal prop.

**Classes**

| Group | Examples |
| --- | --- |
| Layout | `flex-1` `flex-row` `items-center` `justify-between` `gap-4` `hidden` `absolute` `inset-0` `z-10` |
| Size and spacing | `w-full` `h-12` `size-10` `max-w-md` `p-4` `mx-auto` `ps-2` `-mt-2` `w-1/2` `w-[50%]` |
| Text | `text-lg` `font-bold` `italic` `underline` `uppercase` `text-center` `leading-6` `tracking-wide` |
| Color | `bg-blue-500` `text-white/70` `bg-[#123456]` `opacity-50` |
| Borders and shadows | `border` `border-t` `border-l-red-500` `border-dashed` `rounded-xl` `rounded-t-lg` `shadow-md` |
| Transforms | `rotate-45` `scale-95` `translate-x-2` `-translate-y-1/2` `skew-x-6` |
| Between children | `space-y-4` `space-x-2` `divide-y` `divide-gray-200` |
| Effects | `bg-linear-to-r` `shadow-red-500/50` `outline-2` `blur-sm` `brightness-50` `mix-blend-multiply` |
| Numbers and inputs | `tabular-nums` `placeholder-gray-400` `tint-red-500` `origin-top-left` |
| Other | `object-cover` `aspect-video` `pointer-events-none` `select-none` |

**Not supported**

| Instead of | Use |
| --- | --- |
| `[&>text]:p-4` and other free selectors | `*:p-4`, or a class on the child |
| `grid-rows-*` `row-span-*` `grid-cols-[1fr_2fr]` | `flex-row` with `flex-1` and `flex-2` |
| negative `space-x-*` | negative margins |

`space-*` works like `gap-*`, so use one or the other. Filters depend on the phone. iOS shows only `brightness-*`, and Headwind warns about the others while you develop. `blur-*` needs Android 12 or newer.

In development, a class Headwind doesn't know prints `[headwind] no style for "..."` in the console.

## Something isn't working

| Problem | Fix |
| --- | --- |
| No styles at all | Check both config files, then restart with `npx expo start --clear` or `npx react-native start --reset-cache` |
| `Cannot find module 'babel-preset-expo'` | Run `npx expo install babel-preset-expo` |
| `Unable to resolve "headwind-styles"` | `metro.config.js` is missing `withHeadwind(...)` |
| `dark:` does nothing in Expo | Set `"userInterfaceStyle": "automatic"` in `app.json` |
| `setTheme` or `setVars` changes only some colors | Restart Metro with an empty cache |
| `pt-safe` does nothing, or `Unable to resolve "react-native-safe-area-context"` | Do the [safe area step](#screen-sizes-and-safe-areas) |
| An animation class does nothing | Check that [Reanimated 4](#animations) is installed, then restart Metro |
| `Unable to resolve "react-native-reanimated"` | Do the [animation install step](#animations) |
| TypeScript says `className` does not exist | Do the [TypeScript step](#typescript) |
| `dynamic className must be inside a component` | Classes with `dark:`, `active:` or a screen size must be used inside a component function |
| A class in a brand-new top-level folder is ignored | Restart the dev server |

## Speed

Time to show a list of 400 rows (2,000 elements), in milliseconds. Lower is better.

| Classes | Headwind | Uniwind 1.14.1 | NativeWind 4.2.7 |
| --- | --- | --- | --- |
| Written on the element | 103 | 164 | 277 |
| With `dark:` | 112 | 171 | 274 |
| Passed in as a prop | 184 | 165 | 293 |
| Plain `StyleSheet`, same app | 105 | 162 | 221 |

Uniwind is a little faster when classes come from a prop. The middle of 3 runs per library with [benchmark/Bench.js](benchmark/Bench.js), measured on an Android emulator with Expo SDK 54, React Native 0.81 and a production bundle in Expo Go. Real phones give other numbers. Uniwind Pro was not tested.

## How it works

1. **Metro** scans your code for class names. Tailwind compiles them and Headwind saves them as React Native styles in `headwind.generated.js`.
2. **Babel** rewrites `className="p-4"` to `style={...}`. Classes that never change are looked up once, when the file loads.
3. **At runtime**, classes such as `dark:p-4` update only when dark mode or the screen size group changes.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
