import 'react';
// React Native's prop types are aliases that cannot be extended, so className is allowed on every JSX element.
declare module 'react' {
  interface Attributes { className?: string; contentContainerClassName?: string }
}
