const fs = require('fs');
const path = require('path');
const { compile } = require('tailwindcss');
const postcss = require('postcss');
const { cssToStyles, toNumber } = require('./convert');
const { splitToken } = require('./resolve');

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
  const found = new Set(code.match(/content-\[(['"])[^\s]{0,1000}?\1\]/g));
  for (const token of code.split(/[\s"'`{}<>;=]+/)) {
    const base = splitToken(token).pop();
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

// Names in class names that .theme-* blocks or setVars() can change: ['brand'], or ['*'] when it can be any class.
function liveNames(css, vars) {
  const names = vars.map((name) => (name.startsWith('--color-') ? name.slice(8) : '*'));
  const elsewhere = css.replace(/@theme[^{]*{[^}]*}/g, '').replace(/\.theme-[^{]*{[^}]*}/g, '');
  return names.length && (/var\(--/.test(elsewhere) || names.includes('*')) ? ['*'] : [...new Set(names)];
}

// One unlikely color per variable, so the classes that use it can be found.
const marker = (i) => [161, 178, i];
const hex = (rgb) => `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`;

// { '--color-brand': { 'bg-brand': { backgroundColor: '\u00a71\u00a7' } } }: the number is the opacity.
function varTemplates(css, names) {
  const styles = cssToStyles(css, Object.fromEntries(names.map((name, i) => [name, hex(marker(i))]))).styles;
  const out = {};
  for (const [className, [order, style]] of Object.entries(styles)) {
    const text = JSON.stringify(style);
    names.forEach((name, i) => {
      const found = text.replaceAll(hex(marker(i)), '\u00a71\u00a7')
        .replace(new RegExp(`rgba\\(${marker(i).join(', ')}, ([\\d.]+)\\)`, 'g'), '\u00a7$1\u00a7');
      if (found !== text) (out[name] ??= {})[className] = [order, JSON.parse(found)];
    });
  }
  return out;
}

async function createGenerator(root, shared = []) {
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
  // @source "../packages/ui" in global.css. Globs are cut at the first star.
  const sources = compiler.sources.filter((s) => !s.negated)
    .map((s) => path.resolve(s.base, s.pattern.split('*')[0])).filter((dir) => fs.existsSync(dir) && fs.statSync(dir).isDirectory());
  const themeVars = [...new Set([...userCss.matchAll(/\.theme-[^{]*{([^}]*)}/g)].flatMap((m) => m[1].match(/--[\w-]+(?=\s*:)/g) ?? []))];
  const ownColors = [...new Set(userCss.match(/--color-[\w-]+(?=\s*:)/g) ?? [])];
  let usesVars = false;
  const cache = new Map(); // file -> { mtime, set }
  const outFile = path.join(root, OUTPUT);
  const seen = new Set();
  let last;

  // Pass the changed files to skip walking the whole project.
  function generate(changed) {
    let fresh = !last;
    for (const file of changed ?? [root, ...shared, ...sources].flatMap((dir) => walk(dir))) {
      let mtime;
      try { mtime = fs.statSync(file).mtimeMs; } catch { continue; } // deleted
      if (cache.get(file) === mtime) continue;
      cache.set(file, mtime);
      const code = fs.readFileSync(file, 'utf8');
      if (!usesVars && /\bsetVars\s*\(/.test(code)) usesVars = fresh = true;
      for (const c of candidates(code)) {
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
    const vars = usesVars ? varTemplates(css, ownColors) : {};
    const extra = {
      ...(Object.keys(vars).length && { vars }),
      ...(Object.keys(breakpoints).length && { breakpoints }),
      ...(Object.keys(changes).length && { themes: changes }),
    };
    if (Object.keys(extra).length) styles.$ = extra;
    const next = `module.exports = ${JSON.stringify(styles)};\n`;
    const prev = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : '';
    if (next !== prev) fs.writeFileSync(outFile, next); // avoid needless reloads
    const live = liveNames(userCss, [...themeVars, ...(usesVars ? ownColors : [])]);
    return (last = { styles, skipped, live });
  }
  return Object.assign(generate, { sources });
}
module.exports = { createGenerator, candidates, IGNORE, SOURCE, OUTPUT };
