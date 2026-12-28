import type { ReactNode, ReactElement } from 'react';
import type { ScrollViewProps, TextProps, ViewProps } from 'react-native';

/** Counts up (or down) to a number. */
export function CountUp(props: Omit<TextProps, 'children'> & {
  to: number; from?: number; duration?: number; format?: (value: number) => string; className?: string;
}): ReactElement;
/** A ScrollView whose direct ScrollEffect children react to scrolling. */
export function MotionScroll(props: ScrollViewProps & {
  children?: ReactNode; className?: string; contentContainerClassName?: string;
}): ReactElement;
export function ScrollEffect(props: ViewProps & {
  effect?: 'parallax' | 'fade' | 'shrink' | 'reveal'; className?: string;
}): ReactElement;
type Direction = 'left' | 'right' | 'up' | 'down';
/** Drag to dismiss. onSwipe runs after the element has left the screen. */
export function Swipe(props: ViewProps & {
  directions?: Direction[]; onSwipe?: (direction: Direction) => void; distance?: number; className?: string;
}): ReactElement;
