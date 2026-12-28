# Installation

Everything about installing Headwind, step by step. Never made an app before? The [README](../README.md#make-your-first-app) goes slower and explains every word.

**Find your situation**

- [Before you start](#before-you-start)
- [New Expo app](#new-expo-app)
- [Expo app you already have](#expo-app-you-already-have)
- [React Native without Expo](#react-native-without-expo)
- [Check that it works](#check-that-it-works)
- [Extra parts you can add](#extra-parts-you-can-add): animations, safe areas, TypeScript, autocomplete, dark mode, your own colors
- [What the setup command does](#what-the-setup-command-does)
- [Set up by hand](#set-up-by-hand)
- [Monorepos](#monorepos)
- [Update](#update)
- [Remove](#remove)
- [Something went wrong](#something-went-wrong)

## Before you start

| You need | How to check | Notes |
| --- | --- | --- |
| Node.js 20 or newer | `node --version` | Get the **LTS** version from [nodejs.org](https://nodejs.org) |
| React Native 0.76 or newer | Look for `"react-native"` in `package.json` | |
| Expo SDK 52 or newer | Look for `"expo"` in `package.json` | Only if you use Expo |
| Expo Go | On your phone, from the App Store or Google Play | Only if you use Expo Go |

You do **not** need to install Tailwind yourself. Headwind brings its own copy.

Run every command in the folder of your app: the folder that has `package.json` in it.

## New Expo app

**1. Create the app and go into its folder.**

```bash
npx create-expo-app@latest my-app --template blank
cd my-app
```

For TypeScript, use `--template blank-typescript`.

**2. Install Headwind.**

```bash
npm install react-native-headwind
npx expo install babel-preset-expo
```

`babel-preset-expo` turns your code into something the phone understands. Expo needs it as soon as an app has its own Babel settings.

**3. Set it up.**

```bash
npx react-native-headwind init
```

You should see:

```
created  babel.config.js
created  metro.config.js
created  global.css
created  .vscode/settings.json
updated  .gitignore
```

[What each file is for](#what-the-setup-command-does).

**4. Start the app with an empty cache.**

```bash
npx expo start --clear
```

Scan the QR code with the Camera app on iPhone, or with Expo Go on Android. Then [check that it works](#check-that-it-works).

## Expo app you already have

Save your work first, for example with a Git commit, so you can always go back.

```bash
npm install react-native-headwind
npx expo install babel-preset-expo
npx react-native-headwind init
npx expo start --clear
```

Read what `init` prints:

| Line starts with | Meaning |
| --- | --- |
| `created` | It made a new file |
| `updated` | It added Headwind to a file |
| `ready` | Headwind was already in that file |
| `CHANGE` | You changed this file yourself before, so `init` left it alone. Make the change written on that line, or see [Set up by hand](#set-up-by-hand) |

Your old styles keep working. You can use `style` and `className` next to each other, and move over one screen at a time.

## React Native without Expo

**1. Create the app.** Skip this if you already have one.

```bash
npx @react-native-community/cli@latest init MyApp
cd MyApp
```

You also need Xcode for iPhone or Android Studio for Android. React Native's [environment guide](https://reactnative.dev/docs/set-up-your-environment) explains how to install them.

**2. Install Headwind and set it up.**

```bash
npm install react-native-headwind
npx react-native-headwind init
```

Headwind has no native code, so there are no pods to install and nothing to link.

**3. Start with an empty cache.**

```bash
npx react-native start --reset-cache
```

**4. Run the app.** Open a second terminal in the same folder and run one of these:

```bash
npx react-native run-ios
```

```bash
npx react-native run-android
```

## Check that it works

Replace everything in `App.js` (or `App.tsx`) with this:

```jsx
import { Text, View } from 'react-native';

export default function App() {
  return (
    <View className="flex-1 items-center justify-center bg-green-500">
      <Text className="text-3xl font-bold text-white">It works!</Text>
    </View>
  );
}
```

- **Green screen with big white words in the middle:** Headwind works.
- **White screen with small black words in the corner:** the settings are not used yet. See [Something went wrong](#something-went-wrong).

## Extra parts you can add

None of these are needed to start.

### Animations

For classes such as `animate-enter` and `press`.

**Expo**

```bash
npx expo install react-native-reanimated react-native-worklets
npx expo start --clear
```

**Without Expo**

```bash
npm install react-native-reanimated react-native-worklets
```

1. Add `'react-native-worklets/plugin'` as the **last** plugin in `babel.config.js`:

   ```js
   plugins: ['react-native-headwind/babel', 'react-native-worklets/plugin'],
   ```

2. For iPhone, run `npx pod-install`.
3. Build the app again with `run-ios` or `run-android`.

You need Reanimated 4 or newer, and React Native's New Architecture. See [all animation classes](guide.md#animations).

### Safe areas

For classes such as `pt-safe`, which keep content away from the notch and the home bar.

```bash
npx expo install react-native-safe-area-context
```

Without Expo, use `npm install react-native-safe-area-context`, then `npx pod-install`, and build the app again.

Put `SafeAreaProvider` around your app once. Expo Router already does this for you.

```jsx
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function App() {
  return (
    <SafeAreaProvider>
      <Home />
    </SafeAreaProvider>
  );
}
```

### TypeScript

`init` creates `headwind-env.d.ts` when your app has a `tsconfig.json`. By hand, put this line in any `.ts` file, or on the first line of `App.tsx`:

```ts
/// <reference types="react-native-headwind" />
```

Now TypeScript accepts `className`.

### Autocomplete in VS Code

Install the extension **Tailwind CSS IntelliSense**. `init` already created its settings. It suggests classes while you type and shows their colors. By hand: [Editor autocomplete](guide.md#editor-autocomplete).

### Dark mode

In Expo, open `app.json` and set this inside `"expo"`:

```json
"userInterfaceStyle": "automatic"
```

Then restart the app and use classes such as `dark:bg-black`. Without Expo you don't have to change anything.

### Your own colors

Add them to `global.css`:

```css
@theme {
  --color-brand: #7c3aed;
}
```

Now `bg-brand`, `text-brand` and `border-brand` work. You don't import `global.css` anywhere.

## What the setup command does

`npx react-native-headwind init` never overwrites a file you changed.

| File | What it is for | Save it in Git? |
| --- | --- | --- |
| `babel.config.js` | Turns `className` into styles | Yes |
| `metro.config.js` | Finds the classes in your code and builds the styles | Yes |
| `global.css` | Your own colors, sizes and animations | Yes |
| `.vscode/settings.json` | Autocomplete in VS Code | Yes |
| `headwind-env.d.ts` | Tells TypeScript about `className` | Yes |
| `headwind.generated.js` | The finished styles. Headwind makes it when you start the app. Never edit it | No, `init` adds it to `.gitignore` |

## Set up by hand

Do this if you don't want to use `init`, or if it printed `CHANGE`.

**1. `babel.config.js`**, next to `package.json`. If you already have one, only add the `plugins` line.

Expo:

```js
module.exports = (api) => {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: ['react-native-headwind/babel'],
  };
};
```

Without Expo:

```js
module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: ['react-native-headwind/babel'],
};
```

**2. `metro.config.js`**, in the same folder.

Expo:

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withHeadwind } = require('react-native-headwind/metro');

module.exports = withHeadwind(getDefaultConfig(__dirname));
```

Without Expo:

```js
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withHeadwind } = require('react-native-headwind/metro');

const config = {};

module.exports = withHeadwind(mergeConfig(getDefaultConfig(__dirname), config));
```

Do you already have your own settings in this file? Keep them, and put `withHeadwind( )` around what you export.

**3. `.gitignore`.** Add this line:

```
headwind.generated.js
```

**4. Start with an empty cache:** `npx expo start --clear`, or `npx react-native start --reset-cache`.

## Monorepos

Install Headwind in the app, not in the main folder, and run `init` in the folder of the app.

- **Expo:** classes in your workspace packages are found by themselves.
- **Without Expo:** add the shared folders to `watchFolders` in `metro.config.js`.
- **Any other folder:** name it in `global.css`, for example `@source "../../packages/ui";`

## Update

```bash
npm install react-native-headwind@latest
```

Then start with an empty cache. See [what changed](../CHANGELOG.md).

To see which version you have:

```bash
npm ls react-native-headwind
```

## Remove

1. Take `'react-native-headwind/babel'` out of `babel.config.js`.
2. Take `withHeadwind( )` out of `metro.config.js`.
3. Delete `headwind.generated.js` and, if you have it, `headwind-env.d.ts`.
4. Run `npm uninstall react-native-headwind`.
5. Start with an empty cache.

Every `className` in your code stops working after this, so change those to `style` first.

## Something went wrong

Try this first. It fixes most problems, because the phone may still use old settings:

```bash
npx expo start --clear
```

Without Expo: `npx react-native start --reset-cache`.

| What you see | What to do |
| --- | --- |
| `npx` is not found | Install [Node.js](https://nodejs.org), then open a new terminal |
| `Run this in your app folder (no package.json here)` | Go to the folder of your app first, for example `cd my-app` |
| No styles at all | Check that both `babel.config.js` and `metro.config.js` mention `react-native-headwind`, then start with an empty cache |
| `Cannot find module 'babel-preset-expo'` | `npx expo install babel-preset-expo` |
| `Unable to resolve "headwind-styles"` | `withHeadwind( )` is missing in `metro.config.js` |
| `Unable to resolve "react-native-reanimated"` | Do the [animations](#animations) step |
| `Unable to resolve "react-native-safe-area-context"` | Do the [safe areas](#safe-areas) step |
| TypeScript says `className` does not exist | Do the [TypeScript](#typescript) step |
| `dark:` does nothing in Expo | Do the [dark mode](#dark-mode) step |
| `[headwind] no style for "..."` | That class doesn't exist. Check the spelling |
| Expo Go says the project is incompatible | Update Expo Go on your phone |
| npm says `404` right after a new version came out | Wait a few minutes and try again |
| npm advises `npm audit fix --force` | Don't run it. It can install versions that break your app |

Still stuck? [Open an issue](https://github.com/Ibeneme/react-native-headwind/issues) with the full error message, the output of `npm ls expo react-native react-native-headwind`, and whether you use iPhone or Android.
