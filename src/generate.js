const fs = require('fs');
const path = require('path');
const { compile } = require('tailwindcss');
const postcss = require('postcss');
const { cssToStyles, toNumber } = require('./convert');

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

// These are always added below; editors want them in global.css too.
const KNOWN_IMPORT = /@import\s+["'](tailwindcss|react-native-headwind)[^;]*;/g;

// { tablet: 700 } from "@theme { --breakpoint-tablet: 700px }"
function ownBreakpoints(css) {
  const out = {};
  postcss.parse(css).walkAtRules('theme', (at) => at.walkDecls(/^--breakpoint-/, (d) => {
    const width = toNumber(d.value);
    if (width !== null) out[d.prop.slice(13)] = width;
  }));
  return out;
}

async function createGenerator(root) {
  const userFile = path.join(root, 'global.css');
  const userCss = (fs.existsSync(userFile) ? fs.readFileSync(userFile, 'utf8') : '').replace(KNOWN_IMPORT, '');
  const breakpoints = ownBreakpoints(userCss);
  const input = '@import "tailwindcss/theme.css";\n@import "tailwindcss/utilities.css";\n' +
    fs.readFileSync(path.join(__dirname, '../headwind.css'), 'utf8') + userCss;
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
    const css = compiler.build([...seen]);
    const { styles, skipped, themes } = cssToStyles(css);
    // Keep only what each theme changes.
    const changes = {};
    for (const [name, vars] of Object.entries(themes)) {
      const themed = cssToStyles(css, vars).styles;
      changes[name] = Object.fromEntries(Object.entries(themed)
        .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(styles[key])));
    }
    const extra = {
      ...(Object.keys(breakpoints).length && { breakpoints }),
      ...(Object.keys(changes).length && { themes: changes }),
    };
    if (Object.keys(extra).length) styles.$ = extra;
    const next = `module.exports = ${JSON.stringify(styles)};\n`;
    const prev = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
    if (next !== prev) fs.writeFileSync(outFile, next); // avoid needless reloads
    return (last = { styles, skipped });
  };
}
module.exports = { createGenerator, candidates, IGNORE, SOURCE, OUTPUT };
