// Static:  <View className="p-4" />     ->  const _hw = s("p-4");  <View style={_hw} />
// Dynamic: <View className="dark:p-4" /> ->  <View style={_tw("dark:p-4", undefined)} />
const SUPPORTED = new Set(['View', 'Text', 'TextInput', 'Pressable', 'ScrollView', 'Image',
  'ImageBackground', 'KeyboardAvoidingView', 'TouchableOpacity', 'FlatList', 'SectionList']);
const CHANGES = /(^|[\s:])(dark|active|sm|md|lg|xl|2xl):/;
const PROPS = { className: 'style', contentContainerClassName: 'contentContainerStyle' };

module.exports = function headwindBabel({ types: t }) {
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
    if (source === 'react-native-safe-area-context') return imported === 'SafeAreaView' ? imported : null;
    return source === 'react-native' && SUPPORTED.has(imported) ? imported : null;
  }

  function importName(program, state, name) {
    state.imports ??= {};
    state.imports[name] ??= program.scope.generateUidIdentifier(name);
    return t.cloneNode(state.imports[name]);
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
        program.traverse({
          JSXOpeningElement(path) {
            const name = componentName(path);
            if (!name) return;
            for (const [from, to] of Object.entries(PROPS)) convert(path, name, from, to);
          },
        });

        function convert(path, name, from, to) {
          const attrs = path.get('attributes');
          const find = (n) => attrs.find((a) => a.node.name?.name === n);
          const cls = find(from);
          if (!cls) return;
          const style = find(to);
          const value = (a) => t.isJSXExpressionContainer(a.node.value) ? a.node.value.expression : a.node.value;
          const classes = value(cls);
          const isStatic = t.isStringLiteral(classes) && !CHANGES.test(classes.value) &&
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
        if (hoisted.size) {
          const s = importName(program, state, 's');
          const decls = [...hoisted].map(([text, id]) => t.variableDeclaration('const', [
            t.variableDeclarator(id, t.callExpression(t.cloneNode(s), [t.stringLiteral(text)])),
          ]));
          const imports = program.get('body').filter((p) => p.isImportDeclaration());
          imports[imports.length - 1].insertAfter(decls);
        }
        if (state.imports) {
          program.unshiftContainer('body', t.importDeclaration(
            Object.entries(state.imports).map(([name, id]) => t.importSpecifier(t.cloneNode(id), t.identifier(name))),
            t.stringLiteral('react-native-headwind/runtime'),
          ));
        }
      },
    },
  };
};
