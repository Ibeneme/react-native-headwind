const fs = require('fs');
const path = require('path');
const { createGenerator, IGNORE, SOURCE, OUTPUT } = require('./generate');

const installed = (name, root) => {
  try { return parseInt(require(require.resolve(`${name}/package.json`, { paths: [root] })).version, 10); } catch { return null; }
};

async function withHeadwind(config, root = config.projectRoot) {
  // Shared packages of a monorepo. Expo lists them itself; other apps add them to watchFolders.
  const shared = (config.watchFolders ?? []).filter((dir) =>
    !dir.includes('node_modules') && path.relative(dir, root).startsWith('..') && path.relative(root, dir).startsWith('..'));
  let generate = await createGenerator(root, shared);
  const { live } = generate();
  // Babel runs in other processes that inherit this. The cache must not mix files built with other values.
  process.env.HEADWIND_LIVE = live.join(' ');
  if (live.length) config.cacheVersion = `${config.cacheVersion ?? ''} headwind ${live.join(' ')}`;

  const optional = {
    animated: installed('react-native-reanimated', root) >= 4 ? 'animated.js' : 'none.js',
    safe: installed('react-native-safe-area-context', root) !== null ? 'safe.js' : 'none.js',
  };

  // Let the library import the file generated inside your project.
  const previous = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    if (name === 'headwind-styles') return { type: 'sourceFile', filePath: path.join(root, OUTPUT) };
    if (name.startsWith('headwind-optional/')) return { type: 'sourceFile', filePath: path.join(__dirname, optional[name.slice(18)]) };
    // Shared packages use the app's copy, so there is only one.
    const from = name.startsWith('react-native-headwind') ? { ...context, originModulePath: path.join(root, 'package.json') } : context;
    return (previous ?? context.resolveRequest)(from, name, platform);
  };

  if (process.env.NODE_ENV !== 'production' && !process.env.CI) {
    const changed = new Set();
    let timer;
    let themeChanged = false;
    const flush = async () => {
      try {
        if (themeChanged) {
          themeChanged = false;
          changed.clear();
          generate = await createGenerator(root, shared); // reload global.css without a restart
          generate();
        } else {
          generate([...changed]);
          changed.clear();
        }
      } catch (e) { console.warn('[headwind]', e.message); }
    };
    const queue = (file) => {
      if (path.basename(file) === 'global.css') themeChanged = true;
      else if (SOURCE.test(file)) changed.add(file);
      else return;
      clearTimeout(timer);
      timer = setTimeout(flush, 30);
    };
    for (const dir of [...shared, ...generate.sources]) {
      fs.watch(dir, { recursive: true, persistent: false }, (_, file) => file && !file.includes('node_modules') && queue(path.join(dir, file)));
    }
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      const { name } = entry;
      const isDir = entry.isDirectory();
      if (IGNORE.has(name) || name.startsWith('.') || name === OUTPUT) continue;
      if (!isDir && name !== 'global.css' && !SOURCE.test(name)) continue;
      const target = path.join(root, name);
      fs.watch(target, { recursive: isDir, persistent: false },
        (_, file) => file && queue(isDir ? path.join(target, file) : target));
    }
  }
  return config;
}
module.exports = { withHeadwind };
