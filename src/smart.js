// Only imported by files whose classes need state or props: focus:, disabled:, group, truncate, divide-*, *-safe...
import { Children, createContext, createElement, forwardRef, useContext, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import table from 'headwind-styles';
import { createResolver, takeParts } from './resolve';
import { useEnv } from './runtime';

const Group = createContext(undefined);
const noInsets = () => undefined;
const forEnv = createResolver(table, undefined, (style) => {
  const parts = takeParts(style);
  return { style: Object.freeze(style), parts };
});

// Shared by smart() and animate(): works out the state, then turns className into props.
// find(env) returns className => { style, parts, ... }.
export function useElement(Component, input, find, useInsets = noInsets, more) {
  const { className, contentContainerClassName, style, children, ...props } = input;
  const classes = className || '';
  const screen = useEnv();
  const insets = useInsets();
  const parent = useContext(Group);
  const [down, setDown] = useState(false);
  const [focused, setFocused] = useState(false);
  const isGroup = /(^|\s)group(?!\S)/.test(classes);
  const canPress = Component === Pressable || Component === TouchableOpacity;
  const disabled = !!props.disabled || props.editable === false;
  const pressed = down && !disabled;

  if (canPress) {
    const { onPressIn, onPressOut } = props;
    props.onPressIn = (event) => { setDown(true); onPressIn?.(event); };
    props.onPressOut = (event) => { setDown(false); onPressOut?.(event); };
  }
  if (canPress || isGroup || Component === TextInput) {
    const { onFocus, onBlur } = props;
    props.onFocus = (event) => { setFocused(true); onFocus?.(event); };
    props.onBlur = (event) => { setFocused(false); onBlur?.(event); };
  }

  const env = { ...screen, ...more, insets, smart: true, pressed, focused, disabled, group: parent };
  const resolve = find(env);
  const found = resolve(classes);
  const { lines, placeholder, divideX, divideY, divideColor } = found.parts;
  if (lines) props.numberOfLines ??= lines;
  if (placeholder) props.placeholderTextColor ??= placeholder;
  if (contentContainerClassName) {
    props.contentContainerStyle = [resolve(contentContainerClassName).style, props.contentContainerStyle];
  }

  let content = children;
  if ((divideX || divideY) && typeof children !== 'function') {
    const line = { backgroundColor: divideColor ?? '#e5e7eb', alignSelf: 'stretch', ...(divideY ? { height: divideY } : { width: divideX }) };
    content = Children.toArray(children).flatMap((child, i) =>
      (i ? [createElement(View, { key: `line${i}`, style: line }), child] : [child]));
  }

  const state = useMemo(() => ({ pressed, focused, disabled }), [pressed, focused, disabled]);
  const wrap = (element) => (isGroup ? createElement(Group.Provider, { value: state }, element) : element);
  return { env, found, props, content, wrap, style: typeof style === 'function' ? style({ pressed }) : style };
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
