#!/usr/bin/env node
// npx react-native-headwind init: adds the config files. Existing files are only edited when they are the untouched template.
const fs = require('fs');
const path = require('path');

const babel = (preset) => `module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['${preset}'],
    plugins: ['react-native-headwind/babel'],
  };
};
`;
const METRO = {
  expo: `const { getDefaultConfig } = require('expo/metro-config');
const { withHeadwind } = require('react-native-headwind/metro');

module.exports = withHeadwind(getDefaultConfig(__dirname));
`,
  bare: `const { getDefaultConfig } = require('@react-native/metro-config');
const { withHeadwind } = require('react-native-headwind/metro');

module.exports = withHeadwind(getDefaultConfig(__dirname));
`,
};
const CSS = `@import "tailwindcss";
@import "react-native-headwind/editor.css";

/* Your own colors, sizes and animations go here:
@theme {
  --color-brand: #7c3aed;
}
*/
`;
const VSCODE = {
  'tailwindCSS.experimental.configFile': 'global.css',
  'tailwindCSS.classAttributes': ['className', 'contentContainerClassName'],
};

function init(root, log = console.log) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const expo = !!pkg.dependencies?.expo;
  const at = (name) => path.join(root, name);

  // edit: [exact text from the untouched template, replacement]
  function add(names, content, done, help, edit) {
    const name = names.find((n) => fs.existsSync(at(n)));
    if (!name) {
      fs.mkdirSync(path.dirname(at(names[0])), { recursive: true });
      fs.writeFileSync(at(names[0]), content);
      log(`created  ${names[0]}`);
      return;
    }
    const text = fs.readFileSync(at(name), 'utf8');
    if (done(text)) log(`ready    ${name}`);
    else if (edit && text.includes(edit[0]) && !text.includes('plugins')) {
      fs.writeFileSync(at(name), text.replace(edit[0], () => edit[1]));
      log(`updated  ${name}`);
    } else log(`CHANGE   ${name} already exists. ${help}`);
  }
  const hasHeadwind = (text) => text.includes('react-native-headwind');

  add(['babel.config.js', 'babel.config.cjs', '.babelrc', '.babelrc.js'],
    babel(expo ? 'babel-preset-expo' : 'module:@react-native/babel-preset'), hasHeadwind,
    "Add 'react-native-headwind/babel' to plugins.",
    ["presets: ['module:@react-native/babel-preset'],", "presets: ['module:@react-native/babel-preset'],\n  plugins: ['react-native-headwind/babel'],"]);
  add(['metro.config.js', 'metro.config.cjs', 'metro.config.ts'], METRO[expo ? 'expo' : 'bare'], hasHeadwind,
    "Wrap the export: module.exports = require('react-native-headwind/metro').withHeadwind(config);",
    ['module.exports = mergeConfig(getDefaultConfig(__dirname), config);',
      "module.exports = require('react-native-headwind/metro').withHeadwind(\n  mergeConfig(getDefaultConfig(__dirname), config),\n);"]);
  add(['global.css'], CSS, hasHeadwind, 'For autocomplete, add at the top: @import "tailwindcss"; @import "react-native-headwind/editor.css";');
  add(['.vscode/settings.json'], `${JSON.stringify(VSCODE, null, 2)}\n`, (text) => text.includes('tailwindCSS.experimental.configFile'),
    `For autocomplete, add: ${JSON.stringify(VSCODE)}`);

  if (fs.existsSync(at('tsconfig.json'))) {
    add(['headwind-env.d.ts'], '/// <reference types="react-native-headwind" />\n', hasHeadwind, '');
  }
  const ignore = fs.existsSync(at('.gitignore')) ? fs.readFileSync(at('.gitignore'), 'utf8') : '';
  if (!ignore.includes('headwind.generated.js')) {
    fs.writeFileSync(at('.gitignore'), `${ignore}${ignore && !ignore.endsWith('\n') ? '\n' : ''}headwind.generated.js\n`);
    log('updated  .gitignore');
  }
  log(`\nDone. Start with an empty cache once: npx ${expo ? 'expo start -c' : 'react-native start --reset-cache'}`);
}

module.exports = { init };
if (require.main === module) {
  if (process.argv[2] !== 'init') {
    console.log('Usage: npx react-native-headwind init');
    process.exitCode = 1;
  } else if (!fs.existsSync('package.json')) {
    console.error('Run this in your app folder (no package.json here).');
    process.exitCode = 1;
  } else init(process.cwd());
}
