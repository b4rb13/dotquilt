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
  /**
   * How the element adds its styles: inline `<style>` (with an optional CSP
   * nonce) or an external stylesheet. Set it before the element connects; the
   * `nonce` attribute sets it too.
   */
  stylePolicy?: StylePolicy | undefined;
  /**
   * `system` follows the visitor's reduced-motion setting; `paused` stills the
   * marks.
   * @default 'system'
   */
  motion?: Motion | undefined;
  /**
   * The shape of each mark. Dashes suit text lines and table rows; squares stay
   * crisp at small sizes. Or the name of a mark defined with `defineMark` from
   * `dotquilt/marks`.
   * @default 'dot'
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
