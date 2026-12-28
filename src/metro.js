const fs = require('fs');
const path = require('path');
const { createGenerator, IGNORE, SOURCE, OUTPUT } = require('./generate');

async function withHeadwind(config, root = config.projectRoot) {
  let generate = await createGenerator(root);
  generate();

  // Let the library import the file generated inside your project.
  const previous = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    if (name === 'headwind-styles') return { type: 'sourceFile', filePath: path.join(root, OUTPUT) };
    return (previous ?? context.resolveRequest)(context, name, platform);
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
          generate = await createGenerator(root); // reload global.css without a restart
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
