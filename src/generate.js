const fs = require('fs');
const path = require('path');
const { compile } = require('tailwindcss');
const { cssToStyles } = require('./convert');

const SOURCE = /\.(jsx?|tsx?)$/;
const OUTPUT = 'headwind.generated.js';
const IGNORE = new Set(['node_modules', '.git', '.expo', 'dist', 'android', 'ios']);

function walk(dir, files = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, files);
    else if (SOURCE.test(e.name) && e.name !== OUTPUT) files.push(full);
  }
  return files;
}

// Split the whole file into tokens; Tailwind ignores the ones that are not classes.
// "dark:ios:p-4" -> "p-4"
function candidates(code) {
  const found = new Set();
  for (const token of code.split(/[\s"'`{}<>;=]+/)) {
    const base = token.split(/:(?![^[]*\])/).pop();
    if (base) found.add(base);
  }
  return found;
}

async function createGenerator(root) {
  const userCss = path.join(root, 'global.css');
  const input = '@import "tailwindcss/theme.css";\n@import "tailwindcss/utilities.css";\n' +
    (fs.existsSync(userCss) ? fs.readFileSync(userCss, 'utf8') : '');
  const compiler = await compile(input, {
    base: root,
    loadStylesheet: async (id, base) => {
      const file = require.resolve(id, { paths: [root, __dirname] });
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') };
    },
  });
  const cache = new Map(); // file -> { mtime, set }
  const outFile = path.join(root, OUTPUT);
  const seen = new Set();
  let last;

  // Pass the changed files to skip walking the whole project.
  return function generate(changed) {
    let fresh = !last;
    for (const file of changed ?? walk(root)) {
      let mtime;
      try { mtime = fs.statSync(file).mtimeMs; } catch { continue; } // deleted
      if (cache.get(file) === mtime) continue;
      cache.set(file, mtime);
      for (const c of candidates(fs.readFileSync(file, 'utf8'))) {
        if (!seen.has(c)) { seen.add(c); fresh = true; }
      }
    }
    if (!fresh) return last; // nothing new: skip the compiler completely
    const { styles, skipped } = cssToStyles(compiler.build([...seen]));
    const next = `module.exports = ${JSON.stringify(styles)};\n`;
    const prev = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
    if (next !== prev) fs.writeFileSync(outFile, next); // avoid needless reloads
    return (last = { styles, skipped });
  };
}
module.exports = { createGenerator, candidates, IGNORE, SOURCE, OUTPUT };
