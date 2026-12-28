// Only imported by files whose classes need state or props: focus:, group, peer, first:, grid, truncate, *-safe...
import {
  Children, Fragment, cloneElement, createContext, createElement, forwardRef, isValidElement, useContext, useEffect, useMemo, useState,
  useSyncExternalStore,
} from 'react';
import { Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import table from 'headwind-styles';
import { createResolver, takeParts } from './resolve';
import { useEnv } from './runtime';

const Groups = createContext(undefined); // name -> state of the nearest group/name
const Boxes = createContext(undefined); // name -> width of the nearest @container/name
const Peers = createContext(undefined);
const Place = createContext(undefined); // { index, count } among brothers
const noInsets = () => undefined;
const forEnv = createResolver(table, undefined, (style) => {
  const parts = takeParts(style);
  return { style: Object.freeze(style), parts };
});

const nothing = () => () => {};
function usePeers(store) {
  return useSyncExternalStore(store?.subscribe ?? nothing, () => store?.value, () => store?.value);
}
function createPeers() {
  const listeners = new Set();
  const store = {
    value: {},
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    set(name, state) {
      store.value = { ...store.value, [name]: state };
      listeners.forEach((fn) => fn());
    },
  };
  return store;
}

const between = (children, line) => Children.toArray(children).flatMap((child, i) =>
  (i && line ? [createElement(View, { key: `line${i}`, style: line }), child] : [child]));

// Babel puts this around children that use first:, last:, odd:, even:, only: or peer.
export function Family({ children, line }) {
  const [peers] = useState(createPeers);
  const all = Children.toArray(children);
  const places = all.map((child, index) => createElement(Place.Provider, { key: child.key ?? index, value: { index, count: all.length } }, child));
  return createElement(Peers.Provider, { value: peers }, between(places, line));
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

// Shared by smart() and animate(): works out the state, then turns className into props.
// find(env) returns className => { style, parts, ... }.
export function useElement(Component, input, find, useInsets = noInsets, more) {
  const { className, contentContainerClassName, style, children, ...props } = input;
  const { own, before, after, '*': each, names, hovers } = split(className || '');
  const screen = useEnv();
  const insets = useInsets();
  const groups = useContext(Groups);
  const boxes = useContext(Boxes);
  const store = useContext(Peers);
  const peers = usePeers(store);
  const place = useContext(Place);
  const [down, setDown] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [width, setWidth] = useState();
  const isGroup = 'group' in names;
  const isPeer = 'peer' in names;
  const isBox = '@container' in names;
  const canPress = Component === Pressable || Component === TouchableOpacity;
  const disabled = !!props.disabled || props.editable === false;
  const pressed = down && !disabled;
  const on = (name, run) => {
    const theirs = props[name];
    props[name] = (event) => { run(event); theirs?.(event); };
  };

  if (canPress) {
    on('onPressIn', () => setDown(true));
    on('onPressOut', () => setDown(false));
  }
  if (canPress || isGroup || Component === TextInput) {
    on('onFocus', () => setFocused(true));
    on('onBlur', () => setFocused(false));
  }
  if (hovers) {
    on(Component === Pressable ? 'onHoverIn' : 'onPointerEnter', () => setHovered(true));
    on(Component === Pressable ? 'onHoverOut' : 'onPointerLeave', () => setHovered(false));
  }
  if (isBox) on('onLayout', (event) => setWidth(event.nativeEvent.layout.width));

  const env = { ...screen, ...more, insets, smart: true, pressed, focused, hovered, disabled, groups, boxes, peers, place };
  const resolve = find(env);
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

  const state = useMemo(() => ({ pressed, focused, hovered, disabled }), [pressed, focused, hovered, disabled]);
  useEffect(() => { if (isPeer) store?.set(names.peer, state); }, [isPeer, names.peer, state, store]);
  const nextGroups = useMemo(() => ({ ...groups, '': state, [names.group]: state }), [groups, names.group, state]);
  const nextBoxes = useMemo(() => ({ ...boxes, '': width, [names['@container']]: width }), [boxes, names, width]);
  const wrap = (element) => {
    const inGroup = isGroup ? createElement(Groups.Provider, { value: nextGroups }, element) : element;
    return isBox ? createElement(Boxes.Provider, { value: nextBoxes }, inGroup) : inGroup;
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
