# Changelog

## 0.3.3

Security fixes:

- Needs `postcss` 8.5.35 or newer. Older versions could read files they should not.
- `calc()` values are worked out without running them as code.
- A theme, animation or class named like a built-in (`__proto__`, `constructor`) no longer changes built-in objects, stops the build or mixes up the order of styles.
- Very long class names no longer freeze the app or the build.
- Remembered class names are limited, so class names that come from data cannot fill the memory.

## 0.3.2

- The README links to the new [installation page](docs/installation.md). No code changes.

## 0.3.1

- Complete package details: author, homepage, link for reporting problems, and search words. No code changes.

## 0.3.0

First version on npm.

- More than 40 animation classes, with exits, springs, and components for counting, scrolling and swiping.
- `focus:`, `hover:`, `disabled:`, `group`, `peer`, `first:`, `last:`, `odd:`, `even:`, `before:`, `after:` and container queries.
- `grid`, gradients, safe areas, `truncate`, `line-clamp-*` and dividers.
- Color themes with `setTheme`, and colors that change while the app runs with `setVars`.
- Setup with one command: `npx react-native-headwind init`.
- Works in monorepos, and with icons and `expo-image`.
- A guide for beginners.

## 0.1.0

- First version on GitHub: Tailwind v4 classes in React Native and Expo Go.
