import type { LocalBox } from './local-box.js';

/**
 * Lists and grids: which placeholder item becomes which real one. Without
 * this, a list whose real length differs from its placeholder's hands over as
 * one shape, and marks cross from card to card to find a place.
 *
 * Items pair in order. Spare placeholder items leave where they are, and real
 * items beyond the last placeholder appear in their own place.
 */
export interface Items {
  readonly from: readonly Element[];
  readonly to: readonly Element[];
}

const depthLimit = 6;
const classesOf = (element: Element) => new Set(element.classList);

/** Siblings made from one template: the same tag and mostly the same classes. */
function alike(a: Element, b: Element): boolean {
  if (a.localName !== b.localName) return false;
  const left = classesOf(a),
    right = classesOf(b);
  if (!left.size && !right.size)
    return a.children.length > 0 === b.children.length > 0;
  const shared = [...left].filter((name) => right.has(name)).length;
  return shared * 2 >= Math.max(left.size, right.size);
}

/** Groups of siblings under `roots`, nearest the surface first. */
function* siblings(roots: readonly Element[]): Generator<readonly Element[]> {
  let level: (readonly Element[])[] = [roots];
  for (let depth = 0; depth < depthLimit && level.length; depth++) {
    yield* level;
    // Lists are never this wide at one level but in the list itself, whose
    // items were just offered.
    level = level
      .flat()
      .slice(0, 60)
      .filter((element) => !element.localName.startsWith('dotquilt-'))
      .map((element) => [...element.children])
      .filter((children) => children.length);
  }
}

/** The placeholder's repeated items: siblings that hold the same loaders. */
function placeholderItems(
  roots: readonly Element[],
  participants: readonly HTMLElement[],
): readonly Element[] {
  const holds = new Map<Element, string>();
  for (const participant of participants)
    for (
      let element: Element | null = participant;
      element && element.localName !== 'dotquilt-region';
      element = element.parentElement
    )
      holds.set(
        element,
        `${holds.get(element) ?? ''}${participant.localName} `,
      );
  for (const group of siblings(roots)) {
    const items = group.filter((element) => holds.has(element));
    const first = items[0];
    if (
      items.length > 1 &&
      first &&
      // Sibling lines are one paragraph; sibling blocks are cards or images.
      (!first.localName.startsWith('dotquilt-') ||
        first.localName === 'dotquilt-skeleton-block') &&
      items.every(
        (item) =>
          item.localName === first.localName &&
          holds.get(item) === holds.get(first),
      )
    )
      return items;
  }
  return [];
}

/**
 * The real items: siblings from one template about as wide as a placeholder
 * item, or a single element in the first one's place.
 */
function contentItems(
  roots: readonly Element[],
  sample: Element,
  boxOf: (element: Element) => LocalBox,
): readonly Element[] {
  const model = boxOf(sample);
  const fits = (element: Element) =>
    Math.abs(boxOf(element).width - model.width) <= 0.35 * model.width;
  let single: Element | undefined;
  for (const group of siblings(roots)) {
    const shown = group.filter((element) => {
      const box = boxOf(element);
      return box.width >= 2 && box.height >= 2;
    });
    const only = shown[0];
    if (shown.length === 1 && only) {
      if (only.localName === sample.localName && fits(only)) single ??= only;
      continue;
    }
    // A heading or a filter bar may sit among them, but most are items.
    for (const first of shown.slice(0, 3)) {
      const items = shown.filter((element) => alike(first, element));
      if (
        items.length > 1 &&
        items.length > shown.length / 2 &&
        items.slice(0, 12).every(fits)
      )
        return items;
    }
  }
  return single ? [single] : [];
}

/**
 * Pairs a list's placeholder items with its real ones, or returns undefined
 * when the placeholder isn't a list. `to` is empty when the content is
 * something else, such as an empty state.
 *
 * One placeholder card can stand for a whole list, but only when the content
 * is one: several cards like it.
 */
export function listItems(
  placeholder: readonly Element[],
  content: readonly Element[],
  participants: readonly HTMLElement[],
  boxOf: (element: Element) => LocalBox,
  cardOf: (element: Element | undefined) => Element | undefined,
): Items | undefined {
  const repeated = placeholderItems(placeholder, participants);
  const card = repeated[0] ?? cardOf(placeholder[0]);
  if (!card) return undefined;
  const to = contentItems(content, card, boxOf);
  if (repeated.length) return { from: repeated, to };
  return to.length > 1 && to.every(cardOf) ? { from: [card], to } : undefined;
}
