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
const pages = get('#pages');
const button = get<HTMLButtonElement>('#more');
const copy = (id: string) =>
  get<HTMLTemplateElement>(id).content.cloneNode(true) as DocumentFragment;
let number = 0;
let count = 0;
let loading = false;
let failed = false;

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

async function load(): Promise<void> {
  if (loading) return;
  // A region for each page, so the rows above a new one never move. A page
  // that failed tries again in its own.
  if (!failed) {
    number += 1;
    pages.append(copy('#page'));
  }
  const region = pages.lastElementChild as LoadingRegion;
  const rows = region.querySelector('[data-rows]') as Element;
  region.setAttribute('aria-label', `People, page ${number}`);
  region.update({ state: 'pending', timing: undefined });
  loading = true;
  failed = false;
  near.disconnect();
  // Always the same button, so it keeps the focus while a page loads.
  button.textContent = 'Show more';
  button.setAttribute('aria-disabled', 'true');
  try {
    const response = await fetch(`/api/people?page=${number}`);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    const answer: { people: Person[]; more: boolean } = await response.json();
    const list = document.createElement('ul');
    list.className = 'people';
    list.append(...answer.people.map(row));
    rows.replaceChildren(list);
    count += answer.people.length;
    get('#count').textContent = `${count} people`;
    region.update({ state: 'ready' });
    button.hidden = !answer.more;
    if (answer.more) near.observe(button);
  } catch {
    failed = true;
    rows.replaceChildren(copy('#failed'));
    region.update({ state: 'ready', timing: { duration: 0 } });
    button.textContent = 'Try again';
  }
  loading = false;
  button.setAttribute('aria-disabled', 'false');
}

// Loads the next page before the button is reached. Leave this out for a list
// that only grows when people ask.
const near = new IntersectionObserver(
  ([entry]) => {
    if (entry?.isIntersecting) void load();
  },
  { rootMargin: '300px' },
);

button.addEventListener('click', load);
void load();
