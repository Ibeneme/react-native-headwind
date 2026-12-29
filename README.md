# Headwind

[![npm version](https://img.shields.io/npm/v/react-native-headwind)](https://www.npmjs.com/package/react-native-headwind)
[![tests](https://github.com/Ibeneme/react-native-headwind/actions/workflows/test.yml/badge.svg)](https://github.com/Ibeneme/react-native-headwind/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Style your phone app with short, simple words.**

You write this:

```jsx
<Text className="text-2xl font-bold text-blue-500">Hello</Text>
```

and your app shows a **big**, **bold**, **blue** "Hello". That's all Headwind does: it turns words like `font-bold` into the look of your app.

The words come from [Tailwind CSS](https://tailwindcss.com), a popular way to style websites. Headwind makes them work in phone apps built with [React Native](https://reactnative.dev).

**Which part is for you?**

- **I have never made an app:** start at [Make your first app](#make-your-first-app). Nothing is assumed.
- **I already have an app:** go to [Add it to an app you already have](#add-it-to-an-app-you-already-have).
- **I know Tailwind and want every detail:** read the [documentation](docs/README.md).

## Words you will see

| Word | What it means |
| --- | --- |
| **React Native** | A tool for making iPhone and Android apps with one set of code |
| **Expo** | A helper that makes React Native much easier to start with |
| **Expo Go** | A free phone app that shows your own app on your phone while you build it |
| **Terminal** | A window on your computer where you type commands instead of clicking |
| **Class** | One of the style words, such as `font-bold` |
| **Install** | Download something so your app can use it |

## Make your first app

You need a computer, a phone, and both on the **same Wi-Fi**.

### Step 1: Get three free things

1. **Node.js** on your computer. It runs the commands below. Download the version marked **LTS** from [nodejs.org](https://nodejs.org) and install it like any other program.
2. **A code editor** on your computer, to change your app's files. [Visual Studio Code](https://code.visualstudio.com) is a good choice.
3. **Expo Go** on your phone, from the App Store or Google Play.

### Step 2: Open the terminal

- **Mac:** press `Cmd` + `Space`, type `Terminal`, press Enter.
- **Windows:** press the Windows key, type `Command Prompt`, press Enter.

To run a command, copy it, paste it into the terminal, and press Enter. Wait until it finishes before you run the next one. If it asks `Ok to proceed? (y)`, type `y` and press Enter.

### Step 3: Create your app

This makes a new folder called `my-app` with a small, empty app in it:

```bash
npx create-expo-app@latest my-app --template blank
```

Now go into that folder. Every command after this must be run from there:

```bash
cd my-app
```

### Step 4: Add Headwind

Run these three commands, one at a time.

Install Headwind:

```bash
npm install react-native-headwind
```

Install a small part that Expo needs for it:

```bash
npx expo install babel-preset-expo
```

Let Headwind set itself up:

```bash
npx react-native-headwind init
```

The last one creates a few settings files. You don't have to open them.

You may see yellow warnings, or advice to run `npm audit fix --force`. You can ignore both. Don't run that command: it can break your app.

### Step 5: Write something

Open the `my-app` folder in your code editor (in Visual Studio Code: **File → Open Folder**). Open the file **`App.js`**, delete everything in it, paste this, and save:

```jsx
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-white p-6">
      <Text className="text-3xl font-bold text-blue-600">My first app</Text>
      <Text className="text-lg text-gray-500">Taps: {count}</Text>

      <Pressable
        className="rounded-full bg-blue-600 px-8 py-4 active:bg-blue-800"
        onPress={() => setCount(count + 1)}
      >
        <Text className="text-lg font-bold text-white">Tap me</Text>
      </Pressable>
    </View>
  );
}
```

### Step 6: See it on your phone

```bash
npx expo start --clear
```

A square code (a QR code) appears in the terminal.

- **iPhone:** open the **Camera** app, point it at the code, and tap the link.
- **Android:** open **Expo Go** and tap **Scan QR code**.

The first time, Expo Go may show a menu over your app. Close it with the **X**.

You should see this (here after one tap):

<img src="https://raw.githubusercontent.com/Ibeneme/react-native-headwind/main/docs/first-app.png" alt="A white screen with the blue title My first app, the text Taps: 1, and a round blue button that says Tap me" width="320">

**You made an app.** Now change `text-blue-600` to `text-red-600` in `App.js` and save. Your phone updates by itself.

To stop, press `Ctrl` + `C` in the terminal. To start again another day, open the terminal, run `cd my-app`, then `npx expo start`.

## How to read the code

Your app is made of building blocks. These are the main ones:

| Block | What it is |
| --- | --- |
| `<View>` | A box that holds other things |
| `<Text>` | Words on the screen. All words must be inside one |
| `<Pressable>` | Something you can tap, such as a button |
| `<Image>` | A picture |
| `<TextInput>` | A field to type in |

You style a block by writing classes in its `className`, with a space between them:

```jsx
<View className="rounded-xl bg-yellow-200 p-4">
```

Read it as: a box with **round corners**, a **light yellow background**, and some **space inside**.

## Style words to try

You don't have to learn them by heart. Come back here and copy what you need.

**Text**

| Write | Result |
| --- | --- |
| `text-sm` `text-lg` `text-3xl` | small, large, very large |
| `font-bold` | thick letters |
| `text-center` | in the middle |
| `text-red-500` | red letters |

**Colors.** Use `text-` for letters, `bg-` for the background and `border-` for the edge. Then a color, then a number from `50` (very light) to `950` (very dark): `bg-green-100`, `bg-green-500`, `bg-green-900`. You can use `red` `orange` `yellow` `green` `blue` `purple` `pink` `gray` and more, plus `black` and `white` without a number.

**Space and size.** A bigger number means more. One step is 4 points, so `p-4` is 16.

| Write | Result |
| --- | --- |
| `p-4` | space **inside** the box, on all sides |
| `m-4` | space **outside** the box, on all sides |
| `px-4` `py-4` | only left and right, or only top and bottom |
| `w-20` `h-20` | how wide, how tall |
| `w-full` | as wide as possible |

**Shape**

| Write | Result |
| --- | --- |
| `rounded-lg` `rounded-full` | round corners, completely round |
| `border` | a thin line around it |
| `shadow-lg` | a shadow under it |
| `opacity-50` | half see-through |

**Placing things**

| Write | Result |
| --- | --- |
| `flex-row` | next to each other instead of below each other |
| `gap-4` | space between them |
| `items-center` `justify-center` | in the middle |
| `flex-1` | fills the space that is left |

## Make it react

Put a word and a `:` in front of a class to say **when** it should count:

| Write | Works when |
| --- | --- |
| `active:bg-blue-800` | your finger is on the button |
| `dark:bg-black` | the phone is in dark mode |
| `ios:pt-4` `android:pt-2` | the app runs on an iPhone, or on Android |

For dark mode, open the file `app.json`, change `"userInterfaceStyle": "light"` to `"userInterfaceStyle": "automatic"`, and start the app again.

## Make it move

Animations need two more parts. Install them once:

```bash
npx expo install react-native-reanimated react-native-worklets
```

Then start with `npx expo start --clear`, and add one of these to any `className`:

| Write | What happens |
| --- | --- |
| `animate-enter` | it fades in and rises softly |
| `animate-pop` | it pops in |
| `animate-shake` | it shakes, for example after a wrong password |
| `animate-pulse` | it slowly blinks, for "loading" |
| `press` | a `<Pressable>` gets a little smaller while you hold it |

```jsx
<Text className="animate-enter text-3xl font-bold text-blue-600">My first app</Text>
```

There are more than 40 of them in the [full guide](docs/guide.md#animations).

## Something went wrong?

Try this first, because it fixes most problems: press `Ctrl` + `C` in the terminal, then run

```bash
npx expo start --clear
```

| What you see | What to do |
| --- | --- |
| `command not found: npx`, or `'npx' is not recognized` | Install [Node.js](https://nodejs.org), then close the terminal and open it again |
| `no package.json here` | You are in the wrong folder. Run `cd my-app` first |
| The phone can't connect | Put the phone and the computer on the same Wi-Fi. If that doesn't help, run `npx expo start --tunnel` |
| Expo Go says the project is incompatible | Update Expo Go in the App Store or Google Play |
| The app shows, but without any style | Run `npx react-native-headwind init` again, then the command above |
| One class does nothing | Check the spelling. The terminal prints `[headwind] no style for "..."` for words it doesn't know |
| `Text strings must be rendered within a <Text> component` | Put those words inside `<Text>` and `</Text>` |

More fixes are on the [installation page](docs/installation.md#something-went-wrong). Still stuck? [Ask a question](https://github.com/Ibeneme/react-native-headwind/issues). Copy the error message into it, and say whether you have an iPhone or Android phone.

## Add it to an app you already have

**Expo**

```bash
npm install react-native-headwind
npx expo install babel-preset-expo
npx react-native-headwind init
npx expo start --clear
```

**React Native without Expo**

```bash
npm install react-native-headwind
npx react-native-headwind init
npx react-native start --reset-cache
```

`init` never overwrites a file you changed. If it prints a line that starts with `CHANGE`, do what that line says.

You need React Native 0.76 or newer (Expo SDK 52 or newer) and Node 20 or newer. The [installation page](docs/installation.md) has every detail: setting up by hand, TypeScript, monorepos, updating and removing.

## Learn more

- [Installation](docs/installation.md): every way to install, update and fix it
- [Full guide](docs/guide.md): every class, themes, animations, grid and limits
- [Example screens](example) you can copy from
- [How fast it is](docs/guide.md#speed) next to NativeWind and Uniwind
- [What changed in each version](CHANGELOG.md)
- [Help improve Headwind](CONTRIBUTING.md)

Headwind is new, so you may find mistakes. Please [report them](https://github.com/Ibeneme/react-native-headwind/issues).

## Made by

[Ibeneme](https://github.com/Ibeneme) at [Boring Thinkers](https://www.boringthinkers.com), a software engineering studio.

## License

[MIT](LICENSE): free to use, also in apps you sell.
