// Run by test/jsdom.test.ts: every loader in jsdom, as in an app's component
// tests. jsdom has no layout and none of the browser's observers.
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('<!doctype html><body>', {
  pretendToBeVisual: true,
});
const problems = [];
window.addEventListener('error', (event) =>
  problems.push(String(event.error ?? event.message)),
);
process.on('uncaughtException', (error) => problems.push(String(error)));
process.on('unhandledRejection', (error) => problems.push(String(error)));
// What Jest and Vitest do for their jsdom environments.
for (const name of [
  'document',
  'HTMLElement',
  'Element',
  'Node',
  'customElements',
  'MutationObserver',
  'getComputedStyle',
  'CustomEvent',
  'Event',
  'AbortController',
  'AbortSignal',
])
  globalThis[name] = window[name];
globalThis.window = window;

const { registerAll } = await import('../../dist/register-all.js');
registerAll();
const { document } = window;
document.body.innerHTML = `<dotquilt-region state="pending" aria-label="Team">
  <div slot="placeholder">
    <dotquilt-skeleton-block></dotquilt-skeleton-block>
    <dotquilt-skeleton-line></dotquilt-skeleton-line>
    <dotquilt-skeleton-circle></dotquilt-skeleton-circle>
    <dotquilt-skeleton-text lines="2"></dotquilt-skeleton-text>
    <dotquilt-chart-loader></dotquilt-chart-loader>
    <dotquilt-table-loader></dotquilt-table-loader>
    <dotquilt-typing-dots></dotquilt-typing-dots>
  </div>
  <p>Ada</p>
</dotquilt-region>
<dotquilt-text-loader state="pending" mask="$00">$12</dotquilt-text-loader>`;
const loaders = [
  ...document.querySelectorAll('dotquilt-region,dotquilt-text-loader'),
];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const steps = [];
for (const [state, text] of [
  ['pending'],
  ['ready'],
  ['refreshing'],
  ['ready', 'Grace'],
]) {
  if (text) document.querySelector('p').textContent = text;
  for (const loader of loaders) {
    loader.refreshEffect = 'changes';
    loader.state = state;
  }
  await wait(30);
  steps.push(loaders.map((loader) => loader.dataset.presentation).join());
}
console.log(JSON.stringify({ steps, problems }));
process.exit(0);
