/** Immutable snapshot metadata, shared by independently evaluated compatible recipes. */
export const chartAppearance: unique symbol = Symbol.for(
  'dotquilt.chart-appearance',
);
export interface Appearance {
  /** Distance between mark centres across. */
  readonly pitch: number;
  /** Distance between rows; dashes have a different pitch down than across. */
  readonly rows: number;
  /** Radius of each painter command. */
  readonly scale: number;
  /** The loader's built-in mark; with dashes, the built-in recipes follow the line. */
  readonly mark?: import('../types.js').Mark | undefined;
  /**
   * A custom mark (dotquilt/marks): the fields draw only marks no edge cuts,
   * and table bars are one row of them, as line placeholders are.
   */
  readonly custom?: boolean | undefined;
  /** How many bars or groups of points a chart loader draws. */
  readonly columns?: number | undefined;
}
