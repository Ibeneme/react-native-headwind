import 'react';
// React Native's prop types are aliases that cannot be extended, so these are allowed on every JSX element.
declare module 'react' {
  interface Attributes {
    className?: string;
    contentContainerClassName?: string;
    /** Turn on animation classes when className cannot be read at build time, such as className={props.className}. */
    animated?: boolean;
    /** The same for focus:, disabled:, group-*, truncate, line-clamp-*, divide-* and placeholder-* classes. */
    smart?: boolean;
  }
}
/** Switch to a `.theme-*` block from global.css. `null` goes back to the normal colors. */
export function setTheme(name: string | null): void;
/** Change your own @theme colors while the app runs: setVars({ "--color-brand": "#0f766e" }). `null` goes back. */
export function setVars(values: Record<`--color-${string}`, string> | null): void;
export function useTheme(): string | null;
