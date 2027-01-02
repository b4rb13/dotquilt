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
  /** The first `paired` of each belong together; the rest are spare or new. */
  readonly from: readonly Element[];
  readonly to: readonly Element[];
  readonly paired: number;
  /** A board's pairs of cards come first, and then its pairs of columns. */
  readonly cards?: number;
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

/** What each placeholder element holds: the names of the loaders in it. */
function holdings(participants: readonly HTMLElement[]): Map<Element, string> {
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
  return holds;
}

/** The placeholder's repeated items: siblings that hold the same loaders. */
function placeholderItems(
  roots: readonly Element[],
  holds: ReadonlyMap<Element, string>,
): readonly Element[] {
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
          // A reply and the thread under it hold the same, but aren't a list.
          item.children.length === first.children.length &&
          holds.get(item) === holds.get(first),
      )
    )
      return items;
  }
  return [];
}

/**
 * The real items: siblings from one template, each about as wide as one of the
 * placeholder's items (tags and chat bubbles differ), or a single element in
 * the first one's place.
 */
function contentItems(
  roots: readonly Element[],
  samples: readonly Element[],
  boxOf: (element: Element) => LocalBox,
): readonly Element[] {
  const sizes = samples.map(boxOf);
  const close = (a: number, b = 0) => Math.abs(a - b) <= 0.35 * b;
  const fits = (element: Element) =>
    sizes.some(({ width }) => close(boxOf(element).width, width));
  let single: Element | undefined;
  for (const group of siblings(roots)) {
    const shown = group.filter((element) => {
      const box = boxOf(element);
      return box.width >= 2 && box.height >= 2;
    });
    const only = shown[0];
    if (shown.length === 1 && only) {
      if (only.localName === samples[0]?.localName && fits(only))
        single ??= only;
      continue;
    }
    // One for one, each in its placeholder's size: a picture with a badge on
    // it is an item too, beside plain ones.
    if (
      shown.length === samples.length &&
      shown.every((element, i) => {
        const { width, height } = boxOf(element);
        return (
          element.localName === only?.localName &&
          close(width, sizes[i]?.width) &&
          close(height, sizes[i]?.height)
        );
      })
    )
      return shown;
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

/** The cards of a board's column, or of a grid's row: the nearest ones in it. */
function cardsIn(
  column: Element,
  isCard: (element: Element) => boolean,
): readonly Element[] {
  for (const group of siblings([...column.children])) {
    const cards = group.filter(isCard);
    if (cards.length) return cards;
  }
  return [];
}

/**
 * A board: columns of cards side by side. Its cards pair column by column, so
 * a longer column gets new cards and a shorter one loses some, as a list does.
 * Each column pairs as well, after its cards, for its heading and its frame.
 */
function boardItems(
  placeholder: readonly Element[],
  content: readonly Element[],
  holds: ReadonlyMap<Element, string>,
  boxOf: (element: Element) => LocalBox,
  framed: (element: Element) => boolean,
): Items | undefined {
  for (const group of siblings(placeholder)) {
    const columns = group.filter((element) => holds.has(element));
    const first = columns[0];
    if (!first || columns.length < 2) continue;
    const from = columns.map((column) =>
      cardsIn(column, (element) => holds.has(element) && framed(element)),
    );
    const sample = from[0]?.[0];
    if (!sample || !from.every((cards) => cards.length)) continue;
    const model = boxOf(sample).width;
    const real = contentItems(content, columns, boxOf);
    const to = real.map((column) =>
      cardsIn(
        column,
        (element) =>
          framed(element) &&
          Math.abs(boxOf(element).width - model) <= 0.35 * model,
      ),
    );
    // One card in each is a plain grid whose cards have a wrapper.
    if (
      !to.flat().length ||
      [...from, ...to].every((cards) => cards.length < 2)
    )
      return undefined;
    const pairs = from.map((cards, i) =>
      Math.min(cards.length, to[i]?.length ?? 0),
    );
    const wide = Math.min(columns.length, real.length);
    const side = (all: readonly Element[], cards: readonly Element[][]) => [
      ...cards.flatMap((own, i) => own.slice(0, pairs[i] ?? 0)),
      ...all.slice(0, wide),
      ...cards.flatMap((own, i) => own.slice(pairs[i] ?? 0)),
    ];
    const cards = pairs.reduce((sum, n) => sum + n, 0);
    return {
      from: side(columns, from as Element[][]),
      to: side(real, to as Element[][]),
      paired: cards + wide,
      cards,
    };
  }
  return undefined;
}

const words = (element: Element) =>
  element.textContent?.replace(/\s+/g, ' ').trim() ?? '';

/**
 * A calendar: its days are there from the start, in one grid or in weeks, and
 * only some wait for events. Each day becomes itself.
 */
function calendarItems(
  placeholder: readonly Element[],
  content: readonly Element[],
  holds: ReadonlyMap<Element, string>,
): Items | undefined {
  const grids = function* (roots: readonly Element[]) {
    for (const group of siblings(roots)) {
      yield group;
      yield group.flatMap((week) => [...week.children]);
    }
  };
  for (const days of grids(placeholder)) {
    const waiting = days.filter((day) => holds.has(day));
    if (
      // A working week at least, and its days say which they are: all that
      // wait, and most of the others.
      days.length < 5 ||
      !waiting.length ||
      waiting.length === days.length ||
      !waiting.every(words) ||
      days.filter(words).length <= days.length / 2
    )
      continue;
    for (const real of grids(content))
      if (
        real.length === days.length &&
        real.every((day, i) => {
          const shown = days[i] as Element;
          return (
            day.localName === shown.localName &&
            words(day).startsWith(words(shown))
          );
        })
      )
        return {
          from: waiting,
          to: real.filter((_, i) => holds.has(days[i] as Element)),
          paired: waiting.length,
        };
  }
  return undefined;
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
  const holds = holdings(participants);
  const calendar = calendarItems(placeholder, content, holds);
  if (calendar) return calendar;
  const board = boardItems(
    placeholder,
    content,
    holds,
    boxOf,
    (element) => cardOf(element) === element,
  );
  if (board) return board;
  const repeated = placeholderItems(placeholder, holds);
  const card = repeated[0] ?? cardOf(placeholder[0]);
  if (!card) return undefined;
  // A row of headings that the placeholder already shows is no item, although
  // it is made like the rows under it.
  const said = new Set(
    [...(repeated[0]?.parentElement?.children ?? [])]
      // The region itself is the parent of cards straight in it, real ones too.
      .filter(
        (element) =>
          !holds.has(element) &&
          placeholder.some((root) => root.contains(element)),
      )
      .map(words),
  );
  const to = contentItems(
    content,
    repeated.length ? repeated : [card],
    boxOf,
  ).filter((element) => !words(element) || !said.has(words(element)));
  // A heading and a paragraph, each in an element of its own, look like items
  // too. They are a list only when the content is: nothing but items, each
  // about as tall as its placeholder when there is just one.
  const only = to[0];
  if (
    only &&
    repeated.length &&
    !cardOf(card) &&
    /^(dotquilt-skeleton-(line|text) )+$/.test(holds.get(card) ?? '') &&
    (to.length > 1
      ? (only.parentElement?.children.length ?? 0) > to.length
      : boxOf(only).height > 2 * boxOf(card).height)
  )
    return undefined;
  if (repeated.length)
    return { from: repeated, to, paired: Math.min(repeated.length, to.length) };
  return to.length > 1 && to.every(cardOf)
    ? { from: [card], to, paired: 1 }
    : undefined;
}
