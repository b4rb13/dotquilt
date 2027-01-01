import { type LoadingRegion, registerLoadingRegion } from 'dotquilt/region';
import { registerSkeletonBlock, registerSkeletonText } from 'dotquilt/skeleton';

registerLoadingRegion();
registerSkeletonBlock();
registerSkeletonText();

interface Place {
  name: string;
  photo: string;
}

/** A photo that keeps its placeholder until the file is there. */
function showPhoto(region: LoadingRegion, { name, photo }: Place): void {
  const image = new Image(600, 400);
  image.className = 'photo';
  image.alt = name;
  image.loading = 'lazy';
  image.onload = () => region.update({ state: 'ready', timing: undefined });
  image.onerror = () => {
    const missing = document.createElement('p');
    missing.className = 'photo missing';
    missing.textContent = 'No photo';
    image.replaceWith(missing);
    region.update({ state: 'ready', timing: { duration: 0 } });
  };
  image.src = photo;
  region.setAttribute('aria-label', name);
  // In the page while it loads: a lazy photo needs a place to load at all.
  region.append(image);
}

async function load(): Promise<void> {
  const response = await fetch('/api/places');
  const places: Place[] = await response.json();
  const cards = document.querySelectorAll('#places .place');
  places.forEach((place, index) => {
    const card = cards[index];
    if (!card) return;
    // The name hands over with the data, each photo when it is there.
    const name = document.createElement('p');
    name.textContent = place.name;
    const text = card.querySelector<LoadingRegion>('[data-name]');
    text?.append(name);
    text?.update({ state: 'ready' });
    showPhoto(card.querySelector('[data-photo]') as LoadingRegion, place);
  });
}

void load();
