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

async function load(id: string): Promise<void> {
  if (!region || !details) return;
  const known = loaded.get(id);
  // Each order is a load of its own.
  region.update({
    state: known ? 'ready' : 'pending',
    cycle: id,
    timing: { duration: 500 },
  });
  details.textContent = known ?? '';
  if (known) return;
  try {
    const response = await fetch(`/api/orders/${id}`);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const text = await response.text();
    loaded.set(id, text);
    // Someone opened another order meanwhile: leave that one alone.
    if (region.cycle !== id) return;
    details.textContent = text;
    region.update({ state: 'ready' });
  } catch {
    if (region.cycle !== id) return;
    const message = document.createElement('p');
    message.role = 'alert';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.addEventListener('click', () => void load(id));
    message.append('We couldn’t load this order. ', retry);
    details.replaceChildren(message);
    // An error is there at once, without the handoff.
    region.update({ state: 'ready', timing: { duration: 0 } });
  }
}

for (const button of document.querySelectorAll<HTMLElement>('[data-order]'))
  button.addEventListener('click', () => {
    const { order = '', customer = '' } = button.dataset;
    if (title) title.textContent = customer;
    void load(order);
    drawer?.showModal();
  });
