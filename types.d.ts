import 'react';
// React Native's prop types are aliases that cannot be extended, so these are allowed on every JSX element.
declare module 'react' {
  interface Attributes {
    className?: string;
    contentContainerClassName?: string;
    /** Turn on animation classes when className cannot be read at build time, such as className={props.className}. */
    animated?: boolean;
  }
}
