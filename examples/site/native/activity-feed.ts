import { type LoadingRegion, registerLoadingRegion } from 'dotquilt/region';
import { registerSkeletonText } from 'dotquilt/skeleton';

registerLoadingRegion();
registerSkeletonText();

const region = document.getElementById('activity') as LoadingRegion | null;
const list = region?.querySelector('[data-items]');
const button = document.getElementById('refresh') as HTMLButtonElement | null;
let requests = 0;
let loaded = false;

async function load(): Promise<void> {
  if (!region || !list) return;
  const cycle = `activity-${++requests}`;
  // The first load hides the feed; later ones keep it visible and usable.
  region.update({
    state: loaded ? 'refreshing' : 'pending',
    cycle,
    // Each load starts with the default handoff; an error below swaps at once.
    timing: undefined,
  });
  try {
    const response = await fetch('/api/activity');
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const items: string[] = await response.json();
    if (region.cycle !== cycle) return;
    list.replaceChildren(
      ...items.map((item) =>
        Object.assign(document.createElement('li'), { textContent: item }),
      ),
    );
    loaded = true;
    region.update({ state: 'ready' });
  } catch {
    if (region.cycle !== cycle) return;
    // A failed refresh keeps the feed you already have.
    if (!loaded) {
      const message = document.createElement('p');
      message.role = 'alert';
      message.textContent = "We couldn't load activity. Try again later.";
      list.replaceChildren(document.createElement('li'));
      list.firstElementChild?.append(message);
    }
    region.update({ state: 'ready', timing: { duration: 0 } });
  }
}

button?.addEventListener('click', () => void load());
void load();
