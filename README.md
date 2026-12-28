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
- [What works and what doesn't](#what-works-and-what-doesnt)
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

Your editor will now accept `className`. It accepts it on every component, including ones Headwind doesn't style.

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
| `active:` | the button is being pressed (`Pressable` only) |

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

**Your own colors and fonts.** Create `global.css` next to `package.json`. You don't import it anywhere, and it doesn't need `@import "tailwindcss"`.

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

### When `className` comes from somewhere else

Headwind finds animation classes in text, ternaries, template strings, function calls such as `cn('animate-pop')`, and constants in the same file. It can't see into props or other files. Add `animated` there:

```tsx
const Card = ({ className }) => <View animated className={className} />;
```

### Good to know

- **Reduce motion:** when the phone has it on, animations and transitions are skipped, loops don't run, and `press` only dims.
- One element plays one `animate-*` class at a time. The last one wins.
- While it plays, an animation that moves an element replaces its own `rotate-*`, `scale-*` or `translate-*`. Put those on a parent.
- React Native's own `Animated.View` can't play these. Use a plain `View`.

## What works and what doesn't

**Components**

- From `react-native`: `View`, `Text`, `TextInput`, `Pressable`, `ScrollView`, `Image`, `ImageBackground`, `KeyboardAvoidingView`, `TouchableOpacity`, `FlatList`, `SectionList`
- `Animated.View` and the other `Animated.` versions of those, from `react-native` or `react-native-reanimated`
- `SafeAreaView` from `react-native-safe-area-context`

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
| Other | `object-cover` `aspect-video` `pointer-events-none` `select-none` |

**Not supported**

| Instead of | Use |
| --- | --- |
| `space-x-*`, `space-y-*` | `gap-*` |
| `w-screen`, `h-screen` | `w-full`, `h-full` or `flex-1` |
| `truncate` | `numberOfLines={1}` on `Text` |
| `hover:` | `active:` on `Pressable` |
| gradients, `grid`, `group-*`, `divide-*`, colored shadows | a dedicated library, or `style` |

In development, a class Headwind doesn't know prints `[headwind] no style for "..."` in the console.

## Something isn't working

| Problem | Fix |
| --- | --- |
| No styles at all | Check both config files, then restart with `npx expo start --clear` or `npx react-native start --reset-cache` |
| `Cannot find module 'babel-preset-expo'` | Run `npx expo install babel-preset-expo` |
| `Unable to resolve "headwind-styles"` | `metro.config.js` is missing `withHeadwind(...)` |
| `dark:` does nothing in Expo | Set `"userInterfaceStyle": "automatic"` in `app.json` |
| An animation class does nothing | Add the [`animated` prop](#when-classname-comes-from-somewhere-else), and check that Reanimated is installed |
| `Unable to resolve "react-native-reanimated"` | Do the [animation install step](#animations) |
| TypeScript says `className` does not exist | Do the [TypeScript step](#typescript) |
| `dynamic className must be inside a component` | Classes with `dark:`, `active:` or a screen size must be used inside a component function |
| A class in a brand-new top-level folder is ignored | Restart the dev server |

## How it works

1. **Metro** scans your code for class names. Tailwind compiles them and Headwind saves them as React Native styles in `headwind.generated.js`.
2. **Babel** rewrites `className="p-4"` to `style={...}`. Classes that never change are looked up once, when the file loads.
3. **At runtime**, classes such as `dark:p-4` update only when dark mode or the screen size group changes.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
