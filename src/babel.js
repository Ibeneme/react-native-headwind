// Static:  <View className="p-4" />     ->  const _hw = s("p-4");  <View style={_hw} />
// Dynamic: <View className="dark:p-4" /> ->  <View style={_tw("dark:p-4", undefined)} />
// Animated: <View className="animate-enter" /> -> const _HwView = animate(View);  <_HwView className="animate-enter" />
// State:    <View className="pt-safe" />  -> const _HwView = smart(View, useInsets);  <_HwView className="pt-safe" />
const { MOTION, SMART, SAFE, canChange } = require('./resolve');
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
            const name = componentName(path);
            if (!name) return;
            if (swap(path)) return; // the wrapper reads the class names itself
            for (const [from, to] of Object.entries(PROPS)) convert(path, name, from, to);
          },
        });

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
          const kind = wrap ?? (!old && (optIn('animated') || has(MOTION)) ? 'animate' : optIn('smart') || has(SMART) ? 'smart' : null);
          if (!kind) return false;
          if (!old) optIn('animated')?.remove();
          optIn('smart')?.remove();
          const safe = has(SAFE);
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
          const isStatic = t.isStringLiteral(classes) && !canChange(classes.value) && !options.themes &&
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
            ...[...swapped.values()].map(({ id, component, kind, safe }) => declare(id, kind, kind === 'animate' ? 'animated' : 'smart', component,
              ...(safe ? [importName(program, state, 'useInsets', 'safe')] : []))),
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
