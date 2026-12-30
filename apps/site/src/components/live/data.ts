/** The example data the live demos show. All of it is made up. */
export const WEEKS = [24, 28, 27, 31, 34, 33, 37, 40, 39, 43, 46, 49];
export const SERIES = [
  WEEKS,
  [31, 29, 33, 36, 35, 39, 38, 42, 47, 45, 50, 54],
  [22, 26, 24, 31, 29, 37, 33, 41, 44, 40, 47, 52],
];
export const TOTALS = ['$48,210', '$51,094', '$47,862'];
export const INVOICES = [
  ['Northwind', '$4,200', 'Paid', 'Nov 2'],
  ['Acme Labs', '$1,870', 'Open', 'Nov 14'],
  ['Globex', '$9,640', 'Overdue', 'Oct 28'],
  ['Initech', '$3,115', 'Paid', 'Nov 20'],
];
export const FEED = [
  { from: 'NW', text: 'Northwind paid $4,200', time: '2 minutes ago' },
  { from: 'AL', text: 'Acme Labs opened INV-2042', time: '18 minutes ago' },
  { from: 'AR', text: 'Ana signed the new quote', time: '1 hour ago' },
];
export const STAYS = [
  { name: 'Cabin above the lake', price: '$180', hue: 205 },
  { name: 'Stone house, sea view', price: '$240', hue: 250 },
  { name: 'Loft by the station', price: '$135', hue: 30 },
  { name: 'Garden room', price: '$95', hue: 150 },
  { name: 'Farmhouse, two floors', price: '$210', hue: 60 },
  { name: 'Pine lodge', price: '$165', hue: 330 },
];

/** Each value's place in a box, with a little room above and below. */
export function points(values: readonly number[], w: number, h: number) {
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  return values.map((value, i) => ({
    x: (i / (values.length - 1)) * w,
    y: h * (0.9 - ((value - low) / span) * 0.8),
  }));
}
/** The same as an SVG path. */
export const line = (values: readonly number[], w: number, h: number) =>
  points(values, w, h)
    .map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join('');
export function bars(values: readonly number[], w: number, h: number) {
  const step = w / values.length;
  const top = Math.max(...values) * 1.08;
  return values.map((value, i) => ({
    x: i * step + step * 0.14,
    y: h - (value / top) * h,
    width: step * 0.72,
    height: (value / top) * h,
  }));
}
