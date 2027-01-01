// Type-checked by scripts/pack-smoke.test.ts as a consumer would, against
// the built @dotquilt/vue: props, slots and events are typed.
import {
  type HandoffDetail,
  LoadingRegion,
  SkeletonText,
  TableLoader,
  TextLoader,
  TypingDots,
} from '@dotquilt/vue';
import { LoadingRegion as RegionEntry } from '@dotquilt/vue/region';
import { h } from 'vue';

h(
  LoadingRegion,
  {
    state: 'pending',
    cycle: '2',
    delay: 200,
    timing: { duration: 0 },
    'aria-label': 'Revenue',
    onHandoffEnd: (event: CustomEvent<HandoffDetail>) => event.detail.reason,
  },
  {
    placeholder: () => h(SkeletonText, { lines: 2, widths: [1, 0.6] }),
    default: () => h('article', 'content'),
  },
);
h(RegionEntry, { state: 'refreshing' });
h(TableLoader, { columns: [{ kind: 'number', width: 0.3 }], rows: 4 });
h(TypingDots, { count: 3, mark: 'square' });
h(TextLoader, { state: 'ready', mask: '$00,000' }, () => '$12,400');

// What a template may set when `strictTemplates` is on: `h` above takes any
// attribute, and a template only the declared ones.
type Attributes<C extends abstract new (...args: never[]) => unknown> =
  InstanceType<C> extends { $props: infer P } ? P : never;
const passedOn = {
  id: 'revenue',
  role: 'group',
  'aria-label': 'Revenue',
  'aria-labelledby': 'heading',
  'aria-describedby': 'note',
  'aria-hidden': 'true',
} as const;
export const region: Attributes<typeof LoadingRegion> = {
  state: 'ready',
  ...passedOn,
  'aria-label': 'Revenue',
};
export const text: Attributes<typeof TextLoader> = {
  id: 'total',
  'aria-label': 'Revenue',
};
export const table: Attributes<typeof TableLoader> = {
  'aria-label': 'Invoices',
};
export const line: Attributes<typeof SkeletonText> = { 'aria-hidden': true };
export const typo: Attributes<typeof TextLoader> = {
  // @ts-expect-error: not an attribute
  'aria-lable': 'Revenue',
};

// @ts-expect-error: not a loading state
h(LoadingRegion, { state: 'loading' });
// @ts-expect-error: not a column kind
h(TableLoader, { columns: [{ kind: 'image' }] });
// A custom mark is named by any string (defineMark, dotquilt/marks).
h(TypingDots, { mark: 'rim' });
// @ts-expect-error: a mark is a name
h(TypingDots, { mark: 3 });
