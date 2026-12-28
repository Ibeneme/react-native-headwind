# Contributing
1. Fork, then run `npm install` and `npm test`.
2. Add a test for every utility or fix.
3. For speed changes, include before and after numbers.
4. Test on a real device before changing the runtime or an animation.
5. Keyframes of one animation must list the same transform functions in the same order.
6. `npm run test:app` builds a new Expo app with your copy for iOS, Android and web.
7. New animation, exit or spring names also go in `editor.css`. A test checks this.
8. `SDK=54 npm run test:app` does the same with an older Expo version.
