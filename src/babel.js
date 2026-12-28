// Static:  <View className="p-4" />     ->  const _hw = s("p-4");  <View style={_hw} />
// Dynamic: <View className="dark:p-4" /> ->  <View style={_tw("dark:p-4", undefined)} />
// Animated: <View className="animate-enter" /> -> const _HwView = animate(View);  <_HwView className="animate-enter" />
// State:    <View className="pt-safe" />  -> const _HwView = smart(View, useInsets);  <_HwView className="pt-safe" />
const { MOTION, SMART, SAFE, FAMILY, canChange } = require('./resolve');
const SUPPORTED = new Set(['View', 'Text', 'TextInput', 'Pressable', 'ScrollView', 'Image',
  'ImageBackground', 'KeyboardAvoidingView', 'TouchableOpacity', 'FlatList', 'SectionList']);
// Other libraries: '*' means every component. wrap names the helper in smart.js that maps styles to props.
const LIBRARIES = {
  'react-native-safe-area-context': { names: ['SafeAreaView'] },
  'react-native-gesture-handler': { names: ['ScrollView', 'FlatList', 'TextInput', 'Pressable'] },
  '@shopify/flash-list': { names: ['FlashList'] },
  'react-native-headwind/motion': { names: '*' },
  'expo-image': { names: ['Image'], wrap: 'image' },
  '@expo/vector-icons': { names: '*', wrap: 'icon' },
  'react-native-vector-icons': { names: '*', wrap: 'icon' },
  'lucide-react-native': { names: '*', wrap: 'icon' },
};
const PROPS = { className: 'style', contentContainerClassName: 'contentContainerStyle' };

module.exports = function headwindBabel({ types: t }, options = {}) {
  // Set by metro.js: the parts of class names that setTheme or setVars can change. '*' means any class.
  const live = options.themes ? ['*'] : (process.env.HEADWIND_LIVE ?? '').split(' ').filter(Boolean);
  const isLive = (text) => live.some((name) => name === '*' || text.includes(name));
  const libraries = { ...LIBRARIES };
  for (const [source, names] of Object.entries(options.components ?? {})) libraries[source] = { names };

  // <View>, <V> (import { View as V }), <Animated.View> and <SafeAreaView>.
  function componentName(path) {
    const node = path.node.name;
    const member = t.isJSXMemberExpression(node);
    const local = member ? node.object.name : node.name;
    const binding = local && path.scope.getBinding(local);
    const source = binding?.path.parentPath?.node.source?.value;
    const imported = binding?.path.node.imported?.name;
    if (member) {
      const animated = (source === 'react-native' && imported === 'Animated') || source === 'react-native-reanimated';
      return animated && SUPPORTED.has(node.property.name) ? node.property.name : null;
    }
    if (source === 'react-native') return SUPPORTED.has(imported) ? imported : null;
    const library = libraryOf(source);
    return library && (library.names === '*' || library.names.includes(imported)) ? imported ?? local : null;
  }

  // Also finds deep imports such as '@expo/vector-icons/Ionicons'.
  function libraryOf(source) {
    return libraries[source] ?? libraries[Object.keys(libraries).find((name) => source?.startsWith(`${name}/`))];
  }

  function importName(program, state, name, from = 'runtime') {
    state.imports ??= {};
    const names = (state.imports[from] ??= {});
    names[name] ??= program.scope.generateUidIdentifier(name);
    return t.cloneNode(names[name]);
  }

  // Looks for matching classes in every string of the expression: ternaries, templates, cn(...) calls
  // and constants declared in the same file.
  function uses(pattern, node, scope, seen = new Set()) {
    let found = false;
    t.traverseFast(node, (n) => {
      if (found) return;
      if (t.isStringLiteral(n)) found = pattern.test(n.value);
      else if (t.isTemplateElement(n)) found = pattern.test(n.value.cooked ?? '');
      else if (t.isIdentifier(n)) {
        const binding = scope.getBinding(n.name);
        const declared = binding?.path.node;
        if (!declared || seen.has(declared) || !t.isVariableDeclarator(declared) || !t.isIdentifier(declared.id)) return;
        seen.add(declared);
        found = !!declared.init && uses(pattern, declared.init, binding.path.scope, seen);
      }
    });
    return found;
  }

  // True when the value may hold classes that are not written in this file.
  function isUnknown(node, scope, seen = new Set()) {
    const check = (n) => isUnknown(n, scope, seen);
    if (!node || t.isLiteral(node) && !t.isTemplateLiteral(node)) return false;
    if (t.isJSXExpressionContainer(node) || t.isTSAsExpression(node) || t.isTSNonNullExpression(node)) return check(node.expression);
    if (t.isTemplateLiteral(node)) {
      // `p-${size}` only fills in a piece of a class; `${className} p-4` can add any class.
      return node.expressions.some((e, i) => /(^|\s)$/.test(node.quasis[i].value.raw) && /^(\s|$)/.test(node.quasis[i + 1].value.raw) && check(e));
    }
    if (t.isConditionalExpression(node)) return check(node.consequent) || check(node.alternate);
    if (t.isLogicalExpression(node)) return (node.operator !== '&&' && check(node.left)) || check(node.right);
    if (t.isBinaryExpression(node)) return node.operator === '+' && (check(node.left) || check(node.right));
    if (t.isArrayExpression(node)) return node.elements.some(check);
    if (t.isObjectExpression(node)) return node.properties.some((p) => t.isSpreadElement(p) || (p.computed && check(p.key)));
    if (t.isIdentifier(node) && node.name === 'undefined') return false;
    if (t.isMemberExpression(node)) return check(node.object); // sizes[size], when sizes is in this file
    if (t.isCallExpression(node)) {
      const joins = t.isIdentifier(node.callee) && /^(cn|cx|clsx|classNames|classnames|twMerge|twJoin)$/.test(node.callee.name);
      const joinsList = t.isMemberExpression(node.callee) && ['join', 'filter', 'trim'].includes(node.callee.property.name);
      return joins ? node.arguments.some(check) : joinsList ? check(node.callee.object) : true;
    }
    if (!t.isIdentifier(node)) return true;
    const binding = scope.getBinding(node.name);
    const declared = binding?.path.node;
    if (seen.has(declared)) return false;
    if (!binding?.constant || !t.isVariableDeclarator(declared) || !t.isIdentifier(declared.id)) return true;
    seen.add(declared);
    // Objects used for lookups: their values must be known too.
    if (t.isObjectExpression(declared.init)) {
      return declared.init.properties.some((p) => t.isSpreadElement(p) || isUnknown(p.value, binding.path.scope, seen));
    }
    return isUnknown(declared.init, binding.path.scope, seen);
  }

  // React Native's own Animated cannot play these, so it is left alone.
  function isOldAnimated(path) {
    const node = path.node.name;
    return t.isJSXMemberExpression(node) &&
      path.scope.getBinding(node.object.name).path.parentPath.node.source.value === 'react-native';
  }

  function hookId(path, program, state) {
    let fn = path.getFunctionParent();
    while (fn?.getFunctionParent()) fn = fn.getFunctionParent();
    if (!fn) throw path.buildCodeFrameError('[headwind] dynamic className must be inside a component');
    let id = fn.getData('hwId');
    if (!id) {
      id = fn.scope.generateUidIdentifier('tw');
      if (!t.isBlockStatement(fn.node.body)) {
        fn.get('body').replaceWith(t.blockStatement([t.returnStatement(fn.node.body)]));
      }
      fn.get('body').unshiftContainer('body', t.variableDeclaration('const', [
        t.variableDeclarator(id, t.callExpression(importName(program, state, 'useHeadwind'), [])),
      ]));
      fn.setData('hwId', id);
    }
    return t.cloneNode(id);
  }

  return {
    name: 'headwind',
    visitor: {
      Program(program, state) {
        const hoisted = new Map(); // className -> identifier
        const swapped = new Map(); // component source text -> { id, component }
        program.traverse({
          JSXOpeningElement(path) {
            family(path);
            const name = componentName(path);
            if (!name) return warnIgnored(path);
            if (swap(path)) return; // the wrapper reads the class names itself
            for (const [from, to] of Object.entries(PROPS)) convert(path, name, from, to);
          },
        });

        // TypeScript accepts className everywhere, so say when a library's component will not use it.
        function warnIgnored(path) {
          if (process.env.NODE_ENV === 'production' || !path.node.attributes.some((a) => a.name?.name === 'className')) return;
          const name = path.node.name.name ?? path.node.name.object?.name;
          const source = name && path.scope.getBinding(name)?.path.parentPath?.node.source?.value;
          if (!source || !state.filename || state.filename.includes('node_modules')) return;
          let file;
          try { file = require.resolve(source, { paths: [state.filename] }); } catch { return; }
          if (!file.includes('node_modules')) return; // your own code, or a shared package
          console.warn(`[headwind] <${name}> from "${source}" may ignore className (${state.filename}:${path.node.loc?.start.line}). ` +
            `If it accepts style, add it to babel.config.js: components: { '${source}': ['${name}'] }`);
        }

        // first:, last: and peer need to know their brothers, so the children of their parent get a <Family>.
        // This also works through items.map(...), conditions and your own components.
        function family(path) {
          const cls = path.node.attributes.find((a) => a.name?.name === 'className');
          if (!cls || !uses(FAMILY, cls.value, path.scope)) return;
          let parent = path.parentPath.parentPath;
          while (parent && !parent.isJSXElement() && !parent.isJSXFragment()) {
            const inMap = parent.isFunction() && parent.parentPath.isCallExpression() &&
              /^(map|flatMap)$/.test(parent.parent.callee.property?.name);
            if (parent.isJSXAttribute() || (parent.isFunction() && !inMap)) return;
            parent = parent.parentPath;
          }
          if (!parent || parent.node.hwFamily) return;
          parent.node.hwFamily = true;
          const id = t.jsxIdentifier(importName(program, state, 'Family', 'smart').name);
          const wrapper = t.jsxElement(t.jsxOpeningElement(id, []), t.jsxClosingElement(t.cloneNode(id)), parent.node.children);
          wrapper.hwFamily = true;
          parent.node.children = [wrapper];
          parent.requeue();
        }

        // Returns true when the element was replaced by its animated or smart version.
        function swap(path) {
          const attrs = path.get('attributes');
          const optIn = (prop) => attrs.find((a) => a.node?.name?.name === prop);
          const values = attrs.filter((a) => PROPS[a.node.name?.name]).map((a) => a.node.value);
          const has = (pattern) => values.some((value) => uses(pattern, value, path.scope));
          const { name } = path.node;
          const member = t.isJSXMemberExpression(name);
          const source = path.scope.getBinding(member ? name.object.name : name.name).path.parentPath.node.source.value;
          const wrap = values.length ? libraryOf(source)?.wrap : undefined;
          const old = isOldAnimated(path);
          const unknown = !old && values.some((value) => isUnknown(value, path.scope));
          const kind = wrap ?? (!old && (optIn('animated') || has(MOTION)) ? 'animate' : unknown ? 'auto'
            : optIn('smart') || has(SMART) ? 'smart' : null);
          if (!kind) return false;
          if (!old) optIn('animated')?.remove();
          optIn('smart')?.remove();
          const safe = kind === 'auto' ? null : unknown ? 'auto' : has(SAFE) ? 'safe' : null;
          const key = `${kind} ${safe} ${member ? `${name.object.name}.${name.property.name}` : name.name}`;
          if (!swapped.has(key)) {
            swapped.set(key, {
              kind, safe,
              id: program.scope.generateUidIdentifier(`Hw${member ? name.property.name : name.name}`),
              component: member
                ? t.memberExpression(t.identifier(name.object.name), t.identifier(name.property.name))
                : t.identifier(name.name),
            });
          }
          const tag = swapped.get(key).id.name;
          path.node.name = t.jsxIdentifier(tag);
          if (path.parent.closingElement) path.parent.closingElement.name = t.jsxIdentifier(tag);
          return true;
        }

        function convert(path, name, from, to) {
          const attrs = path.get('attributes');
          const find = (n) => attrs.find((a) => a.node.name?.name === n);
          const cls = find(from);
          if (!cls) return;
          const style = find(to);
          const value = (a) => t.isJSXExpressionContainer(a.node.value) ? a.node.value.expression : a.node.value;
          const classes = value(cls);
          const isStatic = t.isStringLiteral(classes) && !canChange(classes.value) && !isLive(classes.value) &&
            !(style && name === 'Pressable');
          let result;
          if (isStatic) {
            let id = hoisted.get(classes.value);
            if (!id) hoisted.set(classes.value, (id = program.scope.generateUidIdentifier('hw')));
            result = style ? t.arrayExpression([t.cloneNode(id), value(style)]) : t.cloneNode(id);
          } else {
            result = t.callExpression(hookId(path, program, state),
              [classes, style ? value(style) : t.identifier('undefined')]);
          }
          cls.replaceWith(t.jsxAttribute(t.jsxIdentifier(to), t.jsxExpressionContainer(result)));
          style?.remove();
        }

        // Hoisted constants go right after the imports.
        if (hoisted.size || swapped.size) {
          const declare = (id, name, from, ...args) => t.variableDeclaration('const', [
            t.variableDeclarator(id, t.callExpression(importName(program, state, name, from), args)),
          ]);
          const decls = [
            ...[...hoisted].map(([text, id]) => declare(id, 's', 'runtime', t.stringLiteral(text))),
            ...[...swapped.values()].map(({ id, component, kind, safe }) => declare(id, kind, { animate: 'animated', auto: 'auto' }[kind] ?? 'smart', component,
              ...(safe ? [importName(program, state, 'useInsets', safe)] : []))),
          ];
          const imports = program.get('body').filter((p) => p.isImportDeclaration());
          imports[imports.length - 1].insertAfter(decls);
        }
        for (const [from, names] of Object.entries(state.imports ?? {})) {
          program.unshiftContainer('body', t.importDeclaration(
            Object.entries(names).map(([name, id]) => t.importSpecifier(t.cloneNode(id), t.identifier(name))),
            t.stringLiteral(`react-native-headwind/${from}`),
          ));
        }
      },
    },
  };
};
