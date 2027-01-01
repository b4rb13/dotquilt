/**
 * Turns content that is on the page into the plan of its skeleton. The boxes
 * keep their elements and classes; what they hold becomes a loader of the
 * size the browser gave it.
 */
import { hooks } from './read';

export type Style = Record<string, string | number>;
export type Loader =
  | 'SkeletonBlock'
  | 'SkeletonCircle'
  | 'SkeletonText'
  | 'ChartLoader'
  | 'TableLoader';
export interface Column {
  kind: 'text' | 'number' | 'badge' | 'date';
  width: number;
}
export type Part =
  | {
      tag: string;
      class: string;
      style: string;
      dir?: string;
      data?: Record<string, string>;
      children: Part[];
    }
  | {
      loader: Loader;
      class?: string;
      style: Style;
      props: Record<string, string | number | Column[]>;
    };

const media = 'img,picture,video,canvas,svg';
const control = 'button,input,select,textarea,meter,progress';
/** Tailwind classes that place or size an element, not ones that paint it. */
const places =
  /^-?(?:m[trblxyse]?-|(?:justify-|place-)?self-|col-|row-|order-|flex-(?:1|auto|none|initial)|grow|shrink|basis-|absolute$|relative$|inset-|top-|left-|right-|bottom-|start-|end-|z-|w-|h-|size-|min-|max-|aspect-|hidden$|block$|float-)/;
/** The class without its screen size: `md:w-40` is `w-40`. */
const screen =
  /^(?:@?(?:max-|min-)?(?:3xs|2xs|xs|sm|md|lg|\dxl|xl)|@?(?:max|min)-\[[^\]]+\]):/;
function bare(name: string): string {
  const rest = name.replace(screen, '');
  return rest === name ? name : bare(rest);
}
const has = (names: string, test: RegExp) =>
  names.split(/\s+/).some((name) => test.test(bare(name)));
const round = Math.round;

const clear = (colour: string) =>
  colour === 'transparent' || /[,/]\s*0\)$/.test(colour);
function painted(css: CSSStyleDeclaration): boolean {
  return (
    !clear(css.backgroundColor) ||
    css.backgroundImage !== 'none' ||
    (parseFloat(css.borderTopWidth) > 0 &&
      parseFloat(css.borderLeftWidth) > 0 &&
      !clear(css.borderTopColor))
  );
}
/** A colour of the person's own theme, which isn't known here. */
const coloured = (element: Element) =>
  has(
    element.getAttribute('class') ?? '',
    /^bg-(?!transparent|none|clip|origin|blend|no-repeat|repeat|cover|contain|fixed|local|scroll|center|\[)/,
  );

function shown(element: Element): boolean {
  const css = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  return (
    css.display !== 'none' &&
    css.visibility !== 'hidden' &&
    // Text for screen readers only is a pixel in size.
    (box.width > 1 || box.height > 1 || css.display === 'contents')
  );
}

/** The lines its text takes, each as left and right edges. */
function lines(node: Node): [number, number][] {
  const range = document.createRange();
  range.selectNodeContents(node);
  const found: { top: number; bottom: number; x: [number, number] }[] = [];
  for (const box of range.getClientRects()) {
    if (box.width < 1) continue;
    const middle = (box.top + box.bottom) / 2;
    const line = found.find((l) => middle > l.top && middle < l.bottom);
    if (!line)
      found.push({
        top: box.top,
        bottom: box.bottom,
        x: [box.left, box.right],
      });
    else
      line.x = [Math.min(line.x[0], box.left), Math.max(line.x[1], box.right)];
  }
  return found.map((line) => line.x);
}

const pen = () => document.createElement('canvas').getContext('2d');
let context: CanvasRenderingContext2D | null | undefined;
/** How wide 1ch is in this font. */
function ch(css: CSSStyleDeclaration): number {
  context ??= pen();
  if (!context) return parseFloat(css.fontSize) / 2;
  context.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  const spacing = parseFloat(css.letterSpacing) || 0;
  return context.measureText('0').width + spacing;
}

/** Where the element sits, for a loader that takes its place. */
function place(element: Element): { class: string; style: Style } {
  const css = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const parent = element.parentElement;
  const names = (element.getAttribute('class') ?? '')
    .split(/\s+/)
    // A size that comes from the words means nothing once they are gone.
    .filter(
      (name) =>
        name &&
        places.test(bare(name)) &&
        !/^[wh]-(?:fit|min|max|auto)$/.test(bare(name)),
    );
  const kept = names.join(' ');
  const style: Style = {};
  const around = parent && getComputedStyle(parent);
  const room =
    parent && around
      ? parent.clientWidth -
        parseFloat(around.paddingLeft) -
        parseFloat(around.paddingRight)
      : 0;
  const row =
    around?.display.endsWith('flex') &&
    !around.flexDirection.startsWith('column');
  const fills = !row && Math.abs(room - box.width) < 2;
  if (!has(kept, /^(?:w|size|basis)-|^flex-1|^grow/)) {
    if (row && parseFloat(css.flexGrow) > 0) style.flexGrow = 1;
    else if (!fills) style.width = round(box.width);
  }
  if (!has(kept, /^(?:h|size|aspect)-/)) style.height = round(box.height);
  const spaced = has(parent?.getAttribute('class') ?? '', /^space-/);
  if (!spaced && !has(kept, /^-?m[trblxyse]?-/))
    for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
      const margin = round(parseFloat(css[`margin${side}`]));
      if (margin) style[`margin${side}`] = margin;
    }
  return { class: kept, style };
}

const corner = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();
  const radius = getComputedStyle(element).borderTopLeftRadius;
  const px = radius.endsWith('%')
    ? (parseFloat(radius) / 100) * width
    : parseFloat(radius) || 0;
  return Math.min(px, width / 2, height / 2);
};

function block(element: Element): Part {
  const { width, height } = element.getBoundingClientRect();
  const at = place(element);
  const radius = corner(element);
  const size = Math.max(width, height);
  const circle = Math.abs(width - height) < 2 && radius > size * 0.45;
  if (circle) {
    // A circle is as tall as it is wide.
    if (has(at.class, /^(?:w|size)-/)) delete at.style.height;
    else at.style = { ...at.style, width: round(width) };
    if ('width' in at.style) delete at.style.height;
    if (has(at.class, /^h-/) && !('width' in at.style))
      at.style.width = round(width);
  } else if (Math.abs(radius - 6) > 3 && Math.min(width, height) > 18)
    at.style['--dotquilt-radius'] = `${round(radius)}px`;
  return {
    loader: circle ? 'SkeletonCircle' : 'SkeletonBlock',
    ...at,
    props: {},
  };
}

/** Bars stand on one line; the squares of a QR code are everywhere. */
function chart(element: Element): Part {
  const boxes = [...element.querySelectorAll('rect')]
    .map((rect) => rect.getBoundingClientRect())
    .filter((box) => box.width && box.height);
  const floors = new Map<number, number>();
  for (const { bottom } of boxes)
    floors.set(round(bottom), (floors.get(round(bottom)) ?? 0) + 1);
  const standing = Math.max(0, ...floors.values());
  if (boxes.length > 20 && standing < boxes.length / 3) return block(element);
  const bars = standing > 2;
  return {
    loader: 'ChartLoader',
    ...place(element),
    props: bars ? { variant: 'bar' } : {},
  };
}

function table(element: HTMLTableElement): Part {
  const rows = [...element.rows].filter(shown);
  const body = rows.find((row) => row.querySelector('td')) ?? rows[0];
  const cells = [...(body?.cells ?? [])].filter(shown);
  const total = element.getBoundingClientRect().width || 1;
  const columns = cells.slice(0, 20).map((cell): Column => {
    const text = (cell.textContent ?? '').trim();
    const badge = [...cell.querySelectorAll('*')].some((inner) =>
      painted(getComputedStyle(inner)),
    );
    return {
      kind:
        badge && !cell.querySelector(media)
          ? 'badge'
          : /^[\d\s.,$€£¥%+()−-]+$/.test(text) && /\d/.test(text)
            ? 'number'
            : /\d/.test(text) &&
                /\b\d{4}-\d\d|\d+\/\d+|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(
                  text,
                )
              ? 'date'
              : 'text',
      width: round((cell.getBoundingClientRect().width / total) * 100),
    };
  });
  const heights = rows.map((row) => row.getBoundingClientRect().height);
  const all = heights.reduce((sum, height) => sum + height, 0);
  const height = all / (rows.length || 1);
  const at = place(element);
  delete at.style.height;
  // A caption keeps its room.
  const { caption } = element;
  if (caption && shown(caption)) {
    const css = getComputedStyle(caption);
    at.style[css.captionSide === 'top' ? 'marginTop' : 'marginBottom'] = round(
      caption.getBoundingClientRect().height +
        parseFloat(css.marginTop) +
        parseFloat(css.marginBottom),
    );
  }
  return {
    loader: 'TableLoader',
    ...at,
    props: {
      rows: Math.min(rows.length, 50),
      rowHeight: Math.max(16, round(height)),
      columns,
    },
  };
}

/**
 * How far below the top of its line a small text sits, beside larger ones.
 * An empty box takes its place for a moment to see, as the marks will.
 */
function below(node: Node, css: CSSStyleDeclaration): number {
  const around = node.parentElement,
    range = document.createRange();
  range.selectNode(node);
  const [words] = range.getClientRects();
  if (!around || !words) return 0;
  const { height } = around.getBoundingClientRect();
  const box = document.createElement('span');
  const tall = Number.parseFloat(css.lineHeight) || words.height;
  box.style.cssText = `display:inline-block;vertical-align:top;width:${words.width}px;height:${tall}px`;
  node.parentNode?.replaceChild(box, node);
  const at = box.getBoundingClientRect();
  const down = Math.round(words.top + words.height / 2 - at.top - tall / 2);
  box.style.marginTop = `${down}px`;
  const grown = around.getBoundingClientRect().height - height;
  box.replaceWith(node);
  return down > 1 && grown < 1.5 ? down : 0;
}

function text(
  node: Node,
  css: CSSStyleDeclaration,
  room: number,
  inline: boolean,
): Part {
  const clamp = Number.parseInt(css.webkitLineClamp, 10) || undefined;
  const found = lines(node).slice(0, clamp);
  const style: Style = {};
  const [first] = found;
  if (found.length > 1) {
    const wide = Math.max(...found.map(([from, to]) => to - from));
    // Text that wraps fills its box. In a box as wide as its text, say so.
    if (inline) style.width = `${round(wide / ch(css))}ch`;
  } else if (first)
    style.width = `${Math.max(1, round((first[1] - first[0]) / ch(css)))}ch`;
  // At the top of its line, it is as tall as the words were.
  if (inline) {
    Object.assign(style, { display: 'inline-grid', verticalAlign: 'top' });
    const down = found.length === 1 ? below(node, css) : 0;
    if (down) style.marginTop = down;
  } else if (room && found.length === 1) {
    if (css.textAlign === 'center') style.marginInline = 'auto';
    if (css.textAlign === 'right' || css.textAlign === 'end')
      style.marginInlineStart = 'auto';
  }
  return {
    loader: 'SkeletonText',
    style,
    props: { fit: 'text', lines: Math.min(found.length || 1, 50) },
  };
}

/** How wide it is with nothing in it. */
function emptied(element: Element): number {
  const inside = [...element.childNodes];
  element.replaceChildren();
  const { width } = element.getBoundingClientRect();
  element.append(...inside);
  return width;
}
/** How wide it would be with all its text on one line. */
function unwrapped(element: HTMLElement): number {
  const own = element.getAttribute('style');
  element.style.cssText +=
    ';position:absolute;width:max-content;max-width:none';
  const { width } = element.getBoundingClientRect();
  if (own === null) element.removeAttribute('style');
  else element.setAttribute('style', own);
  return width;
}

/** Whether its line is about as tall with this box at the top of it. */
function level(element: Element, around: Element): boolean {
  if (!(element instanceof HTMLElement)) return false;
  const own = element.getAttribute('style');
  const { height } = around.getBoundingClientRect();
  element.style.verticalAlign = 'top';
  const same = Math.abs(around.getBoundingClientRect().height - height) < 1.5;
  if (own === null) element.removeAttribute('style');
  else element.setAttribute('style', own);
  return same;
}

/** Whether some text inside takes more than one line. */
const wraps = (element: Element) =>
  [element, ...element.querySelectorAll('*')].some((inner) =>
    [...inner.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && lines(node).length > 1,
    ),
  );

/** A badge or a button over a picture waits as part of the picture. */
function covers(element: Element, css: CSSStyleDeclaration): boolean {
  if (css.position !== 'absolute') return false;
  const box = element.getBoundingClientRect();
  return [...(element.parentElement?.querySelectorAll(media) ?? [])].some(
    (picture) => {
      if (element.contains(picture)) return false;
      const under = picture.getBoundingClientRect();
      return (
        under.width > box.width &&
        box.left >= under.left - 1 &&
        box.right <= under.right + 1 &&
        box.top >= under.top - 1 &&
        box.bottom <= under.bottom + 1
      );
    },
  );
}

const words = (node: Node) => (node.textContent ?? '').trim() !== '';
const tags: Record<string, string> = {
  a: 'span',
  button: 'span',
  label: 'span',
  summary: 'div',
  details: 'div',
  form: 'div',
  fieldset: 'div',
};

function visit(element: Element): Part | undefined {
  if (!shown(element)) return;
  const css = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const name = element.localName;
  if (name === 'br') return;
  if (element instanceof HTMLTableElement) return table(element);
  if (name === 'canvas' || name === 'svg')
    return box.width > 120 && box.height > 48 ? chart(element) : block(element);
  const text_ = words(element);
  // A button with no shape of its own is only its words.
  const filled = painted(css) || coloured(element);
  const wordy = name === 'button' && text_ && !filled;
  if (element.matches(`${media},${control}`) && !wordy) return block(element);
  if (covers(element, css)) return;
  const inner = element.querySelector(`${media},${control},table`);
  if (!text_ && !inner) {
    // A rule or an empty box keeps its place; a bar or a swatch is drawn.
    const drawn =
      filled ||
      [...element.querySelectorAll('*')].some((child) =>
        painted(getComputedStyle(child)),
      );
    if (drawn && box.height > 3 && box.width > 3 && name !== 'hr')
      return block(element);
  }
  const own = [...element.childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && words(node),
  );
  const flat =
    text_ &&
    !inner &&
    [...element.querySelectorAll('*')].every((child) => {
      const style = getComputedStyle(child);
      return (
        style.display === 'inline' &&
        // A chip between words is one of them; on its own it has a shape.
        (own || !painted(style)) &&
        // Larger words need a line of their own height.
        parseFloat(style.fontSize) < parseFloat(css.fontSize) * 1.2
      );
    });
  const parent = element.parentElement;
  const inRow =
    parent &&
    getComputedStyle(parent).display.endsWith('flex') &&
    !getComputedStyle(parent).flexDirection.startsWith('column');
  // In a row, an inline box counts as a block: ask whether its words size it.
  const hug =
    css.display.startsWith('inline') ||
    parent == null ||
    (text_ && filled && emptied(element) < box.width - 2);
  // A badge, a tag, the letters of an avatar: a few words on a shape of their
  // own, on one line, or on two in a pill that had no room.
  if (flat && filled) {
    const round_ = corner(element) > box.height * 0.3;
    const narrow = box.width < (parent?.clientWidth ?? 0) * 0.9;
    const count = lines(element).length;
    // More words than that are a message in a bubble, not a badge.
    const few = (element.textContent ?? '').trim().length < 26;
    const short = few && (count === 1 || (count === 2 && round_));
    const button = name === 'a' && box.height < 64;
    if (short && (button || (narrow && (hug || round_) && box.height < 130)))
      return block(element);
  }

  const made: Extract<Part, { tag: string }> = {
    tag: tags[name] && hug ? 'span' : (tags[name] ?? name),
    class: element.getAttribute('class') ?? '',
    style: element.getAttribute('style') ?? '',
    dir: element.getAttribute('dir') ?? undefined,
    data: Object.fromEntries(
      [...element.attributes]
        .filter(({ name: key }) => hooks.test(key))
        .map(({ name: key, value }) => [key, value]),
    ),
    children: [],
  };
  // Text that wraps holds a box open; a skeleton has nothing to do it.
  if (
    element instanceof HTMLElement &&
    wraps(element) &&
    emptied(element) < box.width - 2
  ) {
    const wrapping = parent && getComputedStyle(parent).flexWrap !== 'nowrap';
    const size = !inRow
      ? 'width: 100%'
      : // Its full length decides whether the row breaks.
        wrapping
        ? `flex: 0 1 ${round(unwrapped(element))}px`
        : 'flex: 1';
    made.style = `${made.style.replace(/;\s*$/, '')}${made.style ? '; ' : ''}${size}`;
  }
  // A button is a box without saying so. And an inline box of marks has no
  // words to line up by: at the top, its line keeps its height.
  const add: string[] = [];
  if (name === 'button' && css.display === 'inline-block')
    add.push('display: inline-block');
  if (
    /^inline-/.test(css.display) &&
    parent &&
    !/flex|grid/.test(getComputedStyle(parent).display) &&
    !has(made.class, /^align-/) &&
    level(element, parent)
  )
    add.push('vertical-align: top');
  if (add.length)
    made.style = [made.style.replace(/;\s*$/, ''), ...add]
      .filter(Boolean)
      .join('; ');
  if (flat) {
    made.children.push(
      text(element, css, element.clientWidth, css.display === 'inline'),
    );
    return made;
  }
  const flexible = /flex|grid/.test(css.display);
  for (const child of element.childNodes) {
    if (child instanceof Element) {
      const part = visit(child);
      if (!part) continue;
      // Between words, an icon or a badge stays in the line.
      const beside = getComputedStyle(child).display.startsWith('inline');
      if ('loader' in part && beside && !flexible)
        Object.assign(part.style, {
          display:
            part.loader === 'SkeletonText' ? 'inline-grid' : 'inline-block',
          verticalAlign: 'middle',
        });
      made.children.push(part);
    } else if (child.nodeType === Node.TEXT_NODE && words(child))
      made.children.push(text(child, css, 0, !flexible));
  }
  return made;
}

export function plan(content: Iterable<Element>): Part[] {
  return [...content].flatMap((element) => visit(element) ?? []);
}

/** Puts the elements a plan stands for on the page. */
export function mount(parts: readonly Part[], into: Element): void {
  for (const part of parts) {
    if ('tag' in part) {
      const made = document.createElement(part.tag);
      if (part.class) made.className = part.class;
      if (part.style) made.style.cssText = part.style;
      if (part.dir) made.dir = part.dir;
      for (const [key, value] of Object.entries(part.data ?? {}))
        made.setAttribute(key, value);
      mount(part.children, made);
      into.append(made);
      continue;
    }
    const made = document.createElement(element(part.loader));
    if (part.class) made.className = part.class;
    for (const [key, value] of Object.entries(part.style))
      made.style.setProperty(dashed(key), unit(key, value));
    for (const [key, value] of Object.entries(part.props))
      if (typeof value === 'object') Object.assign(made, { [key]: value });
      else made.setAttribute(dashed(key), String(value));
    into.append(made);
  }
}

export const element = (loader: Loader) =>
  `dotquilt-${dashed(loader).slice(1)}`;
export const dashed = (name: string) =>
  name.startsWith('--')
    ? name
    : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
export const unit = (key: string, value: string | number) =>
  typeof value === 'number' && key !== 'flexGrow'
    ? `${value}px`
    : String(value);
