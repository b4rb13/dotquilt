import type { DotquiltElements } from 'dotquilt/jsx';

// A framework with JSX of its own, such as Preact, Solid or React 18: it
// names its type for an element's attributes, and the rest comes from the
// package. Checked by scripts/pack-smoke.test.ts.

interface Attributes {
  id?: string | undefined;
  slot?: string | undefined;
  'aria-label'?: string | undefined;
  children?: unknown;
}

declare global {
  namespace JSX {
    interface IntrinsicElements extends DotquiltElements<Attributes> {}
    interface ElementChildrenAttribute {
      children: unknown;
    }
  }
}

export const page = (
  <dotquilt-region
    state="pending"
    cycle={1}
    min-display={300}
    timing={{ duration: 500 }}
    aria-label="Team"
  >
    <dotquilt-skeleton-text
      slot="placeholder"
      lines={2}
      pointer-response="ripple"
    />
    <dotquilt-skeleton-line mark="dash" />
    <dotquilt-skeleton-block mark="a-mark-of-mine" />
    <dotquilt-skeleton-circle id="photo" />
    <dotquilt-typing-dots count={3} />
    <dotquilt-text-loader mask="00" state="ready" />
    <dotquilt-chart-loader variant="bar" bars={5} />
    <dotquilt-table-loader rows={4} columns={[{ kind: 'text' }]} />
  </dotquilt-region>
);

// @ts-expect-error there is no such state
export const state = <dotquilt-region state="loading" />;
// @ts-expect-error a misspelt attribute
export const misspelt = <dotquilt-skeleton-text line={2} />;
// @ts-expect-error a number, not a word
export const word = <dotquilt-skeleton-text lines="two" />;
