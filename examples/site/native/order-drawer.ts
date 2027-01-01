import { type LoadingRegion, registerLoadingRegion } from 'dotquilt/region';
import { registerSkeletonText } from 'dotquilt/skeleton';

registerLoadingRegion();
registerSkeletonText();

const drawer = document.querySelector<HTMLDialogElement>('#order');
const title = drawer?.querySelector('h1');
const region = drawer?.querySelector<LoadingRegion>('dotquilt-region');
const details = drawer?.querySelector('[data-details]');

// Orders opened before. Reading from here shows them at once.
const loaded = new Map<string, string>();

async function open(id: string, customer: string): Promise<void> {
  if (!drawer || !title || !region || !details) return;
  title.textContent = customer;
  // Each order is a load of its own.
  region.update({
    state: loaded.has(id) ? 'ready' : 'pending',
    cycle: id,
    timing: { duration: 500 },
  });
  details.textContent = loaded.get(id) ?? '';
  drawer.showModal();
  if (loaded.has(id)) return;
  // When this can fail, show your own error, as the HTML guide's card does.
  const response = await fetch(`/api/orders/${id}`);
  const text = await response.text();
  loaded.set(id, text);
  // Someone opened another order meanwhile: leave that one alone.
  if (region.cycle !== id) return;
  details.textContent = text;
  region.update({ state: 'ready' });
}

for (const button of document.querySelectorAll<HTMLElement>('[data-order]'))
  button.addEventListener('click', () => {
    const { order = '', customer = '' } = button.dataset;
    void open(order, customer);
  });
