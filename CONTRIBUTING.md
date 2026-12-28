# Help improve Headwind

You don't have to write code to help.

## Without code

- **Something is broken?** [Open an issue](https://github.com/Ibeneme/react-native-headwind/issues). Say what you did, what you expected and what happened. Add the error message, your phone (iPhone or Android), and a small piece of code if you can.
- **Something is hard to understand?** Tell us which sentence. That is a mistake in the docs, not in you.

## With code

1. Press **Fork** on GitHub to get your own copy, and download it.
2. In its folder, run `npm install`, then `npm test`. Every test should pass before you start.
3. Make your change, and add a test for it.
4. Run `npm test` again, then open a pull request.

### Rules for bigger changes

- For speed changes, include numbers from before and after. [benchmark/Bench.js](benchmark/Bench.js) can measure them.
- Test on a real device before changing the runtime or an animation.
- Keyframes of one animation must list the same transform functions in the same order.
- `npm run test:app` builds a new Expo app with your copy for iOS, Android and web. `SDK=54 npm run test:app` does the same with an older Expo version.
- New animation, exit or spring names also go in `editor.css`. A test checks this.
