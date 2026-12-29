// Only imported by files whose classes need state or props: focus:, group, peer, first:, grid, truncate, *-safe...
import {
  Children, Fragment, cloneElement, createContext, createElement, forwardRef, isValidElement, useContext, useEffect, useMemo, useState,
} from 'react';
import { Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import table from 'headwind-styles';
import { MAX_CACHED, SMART, createResolver, takeParts } from './resolve';
import { useEnv } from './runtime';

const NONE = {};
const Groups = createContext(undefined); // name -> state of the nearest group/name
const Boxes = createContext(undefined); // name -> width of the nearest @container/name
const Peers = createContext(undefined);
const Place = createContext(undefined); // { index, count } among brothers
const noInsets = () => undefined;
export const forEnv = createResolver(table, undefined, (style) => {
  const parts = takeParts(style);
  return { style: Object.freeze(style), parts };
});

const same = ({ pressed, focused, hovered, disabled }) => [pressed, focused, hovered, disabled];
// These wrap only the elements that are a group, peer or container, so all others skip the extra hooks.
function Group({ name, state, children }) {
  const groups = useContext(Groups);
  const value = useMemo(() => ({ ...groups, '': state, [name]: state }), [groups, name, ...same(state)]);
  return createElement(Groups.Provider, { value }, children);
}
function Box({ name, width, children }) {
  const boxes = useContext(Boxes);
  const value = useMemo(() => ({ ...boxes, '': width, [name]: width }), [boxes, name, width]);
  return createElement(Boxes.Provider, { value }, children);
}
function Peer({ name, state, children }) {
  const set = useContext(Peers)?.set;
  useEffect(() => { set?.(name, state); }, [set, name, ...same(state)]);
  return children;
}

const between = (children, line) => Children.toArray(children).flatMap((child, i) =>
  (i && line ? [createElement(View, { key: `line${i}`, style: line }), child] : [child]));

// Babel puts this around children that use first:, last:, odd:, even:, only: or peer.
export function Family({ children, line }) {
  const [states, setStates] = useState(NONE);
  const [set] = useState(() => (name, state) => setStates((old) => ({ ...old, [name]: state })));
  const peers = useMemo(() => ({ states, set }), [states, set]);
  // Kept between renders, so a new peer state only renders the elements that read it.
  const content = useMemo(() => {
    const all = Children.toArray(children);
    return between(all.map((child, index) =>
      createElement(Place.Provider, { key: child.key ?? index, value: { index, count: all.length } }, child)), line);
  }, [children, line]);
  return createElement(Peers.Provider, { value: peers }, content);
}
// Changes the real children, also when Babel put a Family around them.
const mapChildren = (children, change) => {
  const list = Children.toArray(children);
  return list.length === 1 && list[0].type === Family
    ? cloneElement(list[0], { children: change(list[0].props.children) }) : change(children);
};

const NAMES = /(?:^|\s)(group|peer|@container)(?:\/(\S+))?(?!\S)/g;
// "p-4 before:m-1 md:before:p-1" -> { own: 'p-4', before: 'm-1 md:p-1' }
const PART = /(^|:)(before|after|\*):/;
const splits = new Map();
function split(classes) {
  let found = splits.get(classes);
  if (!found) {
    found = { own: [], before: [], after: [], '*': [], names: {} };
    for (const token of classes.split(/\s+/)) {
      const part = token.match(PART);
      found[part ? part[2] : 'own'].push(part ? token.replace(PART, '$1') : token);
    }
    for (const key of ['own', 'before', 'after', '*']) found[key] = found[key].join(' ');
    for (const [, kind, name = ''] of found.own.matchAll(NAMES)) found.names[kind] = name;
    found.hovers = /hover:/.test(classes) || 'group' in found.names || 'peer' in found.names;
    found.plain = !SMART.test(classes) && !classes.includes('active:');
    if (splits.size >= MAX_CACHED) splits.clear();
    splits.set(classes, found);
  }
  return found;
}

// Columns without measuring: every cell is a share of the width, and half a gap on each side.
function grid(children, columns, { gap = 0, columnGap = gap, rowGap = gap }, resolve) {
  const cells = Children.toArray(children).map((child) => {
    const span = Math.min(child.props?.className ? resolve(child.props.className).parts.span ?? 1 : 1, columns);
    const width = `${Math.floor((span / columns) * 1e5) / 1e3}%`;
    return createElement(View, { key: child.key, style: { width, paddingHorizontal: columnGap / 2 } }, child);
  });
  return createElement(View, { style: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -columnGap / 2, rowGap } }, cells);
}

// Classes that use no state only depend on the screen, so all elements share one lookup.
let screenNow;
let plainFind;
const forScreen = (screen) => {
  if (screen !== screenNow) { screenNow = screen; plainFind = forEnv({ ...screen, smart: true }); }
  return plainFind;
};

// Shared by auto(), smart() and animate(): works out the state, then turns className into props.
// find(env) returns className => { style, parts, ... }.
export function useElement(Component, input, find, useInsets = noInsets, more) {
  const { className, contentContainerClassName, style, children, ...props } = input;
  const { own, before, after, '*': each, names, hovers, plain } = split(className || '');
  const screen = useEnv();
  const insets = useInsets();
  const groups = useContext(Groups);
  const boxes = useContext(Boxes);
  const peers = useContext(Peers)?.states;
  const place = useContext(Place);
  const [now, setNow] = useState(NONE);
  const { down = false, focused = false, hovered = false } = now;
  const change = (part) => setNow((old) => ({ ...old, ...part }));
  const isGroup = 'group' in names;
  const isPeer = 'peer' in names;
  const isBox = '@container' in names;
  const canPress = Component === Pressable || Component === TouchableOpacity;
  const disabled = !!props.disabled || props.editable === false;
  const pressed = down && !disabled;
  // Without state classes a press does not have to render anything.
  const still = plain && !more && !contentContainerClassName && typeof style !== 'function';
  const on = (name, run) => {
    const theirs = props[name];
    props[name] = (event) => { run(event); theirs?.(event); };
  };

  if (canPress && !still) {
    on('onPressIn', () => change({ down: true }));
    on('onPressOut', () => change({ down: false }));
  }
  // An input always keeps track, because its classes can start to use focus: while it has focus.
  if (Component === TextInput || (!still && (canPress || isGroup))) {
    on('onFocus', () => change({ focused: true }));
    on('onBlur', () => change({ focused: false }));
  }
  if (hovers) {
    on(Component === Pressable ? 'onHoverIn' : 'onPointerEnter', () => change({ hovered: true }));
    on(Component === Pressable ? 'onHoverOut' : 'onPointerLeave', () => change({ hovered: false }));
  }
  if (isBox) on('onLayout', (event) => change({ width: event.nativeEvent.layout.width }));

  const env = still ? screen : { ...screen, ...more, insets, smart: true, pressed, focused, hovered, disabled, groups, boxes, peers, place };
  const resolve = still ? forScreen(screen) : find(env);
  const found = resolve(own);
  const { lines, placeholder, divideX, divideY, divideColor, columns } = found.parts;
  if (lines) props.numberOfLines ??= lines;
  if (placeholder) props.placeholderTextColor ??= placeholder;
  if (contentContainerClassName) {
    props.contentContainerStyle = [resolve(contentContainerClassName).style, props.contentContainerStyle];
  }

  let content = children;
  if (typeof children !== 'function') {
    if (each) {
      const theirs = resolve(each).style;
      content = mapChildren(content, (list) => Children.map(list, (child) =>
        (isValidElement(child) ? cloneElement(child, { style: [child.props.style, theirs] }) : child)));
    }
    if (divideX || divideY) {
      const line = { backgroundColor: divideColor ?? '#e5e7eb', alignSelf: 'stretch', ...(divideY ? { height: divideY } : { width: divideX }) };
      content = isValidElement(content) && content.type === Family ? cloneElement(content, { line }) : between(content, line);
    }
    if (columns && found.parts.grid) content = mapChildren(content, (list) => grid(list, columns, found.style, resolve));
    if (before || after) content = [part(resolve, before, 'before'), createElement(Fragment, { key: 'own' }, content), part(resolve, after, 'after')];
  }

  const wrap = (element) => {
    const state = { pressed, focused, hovered, disabled };
    if (isGroup) element = createElement(Group, { name: names.group, state }, element);
    if (isPeer) element = createElement(Peer, { name: names.peer, state }, element);
    return isBox ? createElement(Box, { name: names['@container'], width: now.width }, element) : element;
  };
  return { env, found, props, content, wrap, style: typeof style === 'function' ? style({ pressed }) : style };
}

// before: and after: are real views, or text when they have content-['...'].
function part(resolve, classes, key) {
  if (!classes) return null;
  const { style, parts } = resolve(classes);
  return createElement(parts.content ? Text : View, { key, style, pointerEvents: 'none' }, parts.content || undefined);
}

export const create = (Component, props, children) =>
  createElement(Component, props, ...(children === undefined ? [] : [children]));

// One version of each component per insets hook, so React never remounts it.
export function once(build) {
  const made = new Map();
  return (Component, useInsets) => {
    if (!made.has(Component)) made.set(Component, new Map());
    const versions = made.get(Component);
    if (!versions.has(useInsets)) versions.set(useInsets, build(Component, useInsets));
    return versions.get(useInsets);
  };
}

export const smart = once((Component, useInsets) => forwardRef(function Headwind(input, ref) {
  const { found, props, content, style, wrap } = useElement(Component, input, forEnv, useInsets);
  return wrap(create(Component, { ...props, ref, style: style ? [found.style, style] : found.style }, content));
}));

// Components that take some styles as props.
const withProps = (pick) => once((Component, useInsets) => forwardRef(function Headwind(input, ref) {
  const { found, props, content, style, wrap } = useElement(Component, input, forEnv, useInsets);
  const { rest, ...picked } = pick(StyleSheet.flatten([found.style, style]));
  for (const key in picked) if (picked[key] !== undefined) props[key] ??= picked[key];
  return wrap(create(Component, { ...props, ref, style: rest }, content));
}));

// Icons: text-red-500 sets the color, size-6 or text-2xl sets the size.
export const icon = withProps(({ color, fontSize, lineHeight, width, height, ...rest }) =>
  ({ color, size: width ?? height ?? fontSize, rest }));
// expo-image: object-cover and tint-red-500.
export const image = withProps(({ resizeMode, objectFit, tintColor, ...rest }) => {
  const fit = objectFit ?? resizeMode;
  return { contentFit: { stretch: 'fill', center: 'none' }[fit] ?? fit, tintColor, rest };
});
