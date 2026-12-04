import type {
  HandoffDetail,
  LoaderErrorDetail,
  MarkName,
  Motion,
  StylePolicy,
} from 'dotquilt';
import type { CSSProperties, HTMLAttributes } from 'react';
export interface DotquiltStyle extends CSSProperties {
  '--dotquilt-color'?: string | undefined;
  '--dotquilt-accent-color'?: string | undefined;
  '--dotquilt-dot-size'?: string | undefined;
  '--dotquilt-dot-gap'?: string | undefined;
  '--dotquilt-radius'?: string | undefined;
  /** LoadingRegion: how far above its top edge the refresh cue sits. */
  '--dotquilt-refresh-gap'?: string | undefined;
}
export interface LoaderEvents {
  onHandoffStart?: ((event: CustomEvent<HandoffDetail>) => void) | undefined;
  onHandoffEnd?: ((event: CustomEvent<HandoffDetail>) => void) | undefined;
  onHandoffCancel?: ((event: CustomEvent<HandoffDetail>) => void) | undefined;
  onLoaderError?: ((event: CustomEvent<LoaderErrorDetail>) => void) | undefined;
}
export interface HostProps<E extends HTMLElement>
  extends Omit<
      HTMLAttributes<E>,
      'style' | 'children' | 'dangerouslySetInnerHTML'
    >,
    LoaderEvents {
  style?: DotquiltStyle | undefined;
  stylePolicy?: StylePolicy | undefined;
  motion?: Motion | undefined;
  /**
   * The shape the loader draws (design/SPEC.md): a built-in mark or the name
   * of one defined with `defineMark` from `dotquilt/marks`. Passed as the
   * `mark` attribute.
   */
  mark?: MarkName | undefined;
}
export type {
  HandoffDetail,
  LoaderErrorDetail,
  LoadingState,
  Mark,
  MarkName,
  Motion,
  StylePolicy,
  Timing,
} from 'dotquilt';
