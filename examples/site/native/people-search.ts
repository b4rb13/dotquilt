import { type LoadingRegion, registerLoadingRegion } from 'dotquilt/region';
import {
  registerSkeletonCircle,
  registerSkeletonText,
} from 'dotquilt/skeleton';

registerLoadingRegion();
registerSkeletonCircle();
registerSkeletonText();

interface Person {
  name: string;
  role: string;
}

const get = <T extends Element>(selector: string) =>
  document.querySelector<T>(selector) as T;
const input = get<HTMLInputElement>('#search');
const found = get('#found');
const region = get<LoadingRegion>('#people');
const results = get('[data-results]');
const copy = (id: string) =>
  get<HTMLTemplateElement>(id).content.cloneNode(true) as DocumentFragment;
let latest: AbortController | undefined;
let answered = false;

function row(person: Person): DocumentFragment {
  const part = copy('#person');
  const write = (selector: string, text = '') => {
    const element = part.querySelector(selector);
    if (element) element.textContent = text;
  };
  write('.avatar', person.name[0]);
  write('[data-name]', person.name);
  write('[data-role]', person.role);
  return part;
}

async function search(): Promise<void> {
  // Only the latest search may update the list.
  latest?.abort();
  const request = new AbortController();
  latest = request;
  const text = input.value;
  // With results on screen a new search keeps them there.
  region.update({
    state: answered ? 'refreshing' : 'pending',
    timing: undefined,
  });
  try {
    const response = await fetch(`/api/people?q=${encodeURIComponent(text)}`, {
      signal: request.signal,
    });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const people: Person[] = await response.json();
    if (request.signal.aborted) return;
    const list = document.createElement(people.length ? 'ul' : 'p');
    if (people.length) {
      list.className = 'people';
      list.append(...people.map(row));
    } else list.textContent = `No one matches “${text}”.`;
    results.replaceChildren(list);
    found.textContent = `${people.length} found`;
    answered = true;
    region.update({ state: 'ready' });
  } catch {
    if (request.signal.aborted) return;
    // The last results don't answer this search.
    results.replaceChildren(copy('#failed'));
    results.querySelector('button')?.addEventListener('click', search);
    found.textContent = '';
    answered = false;
    region.update({ state: 'ready', timing: { duration: 0 } });
  }
}

input.addEventListener('input', search);
void search();
