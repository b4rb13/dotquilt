/**
 * Reads pasted HTML, or JSX that is close to it, into elements that are safe
 * to show on this page: everything is made again from a list of what is
 * allowed, so scripts, handlers and frames never get here.
 */

const controls = ['button', 'input', 'select', 'option', 'textarea'];
const allowed = new Set(
  `a abbr address article aside b blockquote br caption cite code col colgroup
  dd del details dfn div dl dt em fieldset figcaption figure footer form h1 h2
  h3 h4 h5 h6 header hgroup hr i img ins kbd label legend li main mark menu
  meter nav ol p picture pre progress q s samp section small span strong sub
  summary sup table tbody td tfoot th thead time tr u ul var canvas video`
    .split(/\s+/)
    .concat(controls),
);
/** Left out with everything inside. */
const dropped = new Set(
  `script style template noscript iframe object embed link meta title head
  audio source track base param dialog`.split(/\s+/),
);
const attributes = new Set(
  `class alt width height type value placeholder rows cols colspan rowspan
  span open checked disabled dir lang start max min hidden`.split(/\s+/),
);
/** What shadcn/ui's own classes look at, as in `has-data-[slot=card-footer]`. */
export const hooks = /^data-(?:slot|size|variant|orientation|side|state)$/;
const drawing = new Set(
  `svg g path rect circle ellipse line polyline polygon text tspan defs
  lineargradient radialgradient stop clippath mask`.split(/\s+/),
);
const SVG = 'http://www.w3.org/2000/svg';
const voids = /^(area|br|col|hr|img|input|wbr)$/i;

/** JSX to HTML: class names, self-closed elements, comments, expressions. */
export function fromJsx(source: string): string {
  return (
    source
      .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
      .replace(/\bclassName=/g, 'class=')
      // class={cn('a', open && 'b')}: the first string is the one always there.
      .replace(
        /\b([\w-]+)=\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g,
        (_, name: string, code: string) => {
          const text = /(["'`])([\s\S]*?)\1/.exec(code)?.[2];
          return name === 'class' && text
            ? `class="${text.replace(/\$\{[^}]*\}/g, '').replaceAll('"', '')}"`
            : '';
        },
      )
      .replace(/<([A-Za-z][\w.]*)([^<>]*?)\/>/g, (all, tag: string, rest) =>
        voids.test(tag) ? all : `<${tag}${rest}></${tag}>`,
      )
      // {member.name} stands for some text: its own name is a fair length.
      .replace(
        />([^<>]*)</g,
        (_, text: string) =>
          `>${text.replace(/\{([^{}]*)\}/g, (_, code: string) => code.replace(/^[\s"'`]+|[\s"'`]+$/g, ''))}<`,
      )
  );
}

const looksJsx = (source: string) =>
  /\bclassName=|=\{|\{\s*\/\*|>\s*\{[^{}<]+\}\s*</.test(source);

/** Style rules that stay inside the preview and ask for no file. */
const quiet = (css: string) =>
  css
    .replace(/@import[^;]*;?/gi, '')
    .replace(/(?:url|image-set|image|src)\([^)]*\)/gi, 'none');

function copy(node: Node, into: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    into.appendChild(document.createTextNode(node.nodeValue ?? ''));
    return;
  }
  if (!(node instanceof Element)) return;
  const name = node.localName.toLowerCase();
  if (dropped.has(name)) return;
  const svg = node.namespaceURI === SVG;
  if (svg && !drawing.has(name)) return;
  const made = svg
    ? document.createElementNS(SVG, node.localName)
    : // A component's own tag, such as <card>, is a box like any other.
      document.createElement(allowed.has(name) ? name : 'div');
  for (const { name: key, value } of node.attributes) {
    const lower = key.toLowerCase();
    if (lower === 'style')
      (made as HTMLElement | SVGElement).style.cssText = quiet(value);
    else if (
      svg
        ? !/^on|href|^id$|^style$/.test(lower)
        : attributes.has(lower) || hooks.test(lower)
    )
      made.setAttribute(key, svg ? quiet(value) : value);
  }
  if (made instanceof HTMLImageElement) {
    const source = node.getAttribute('src') ?? '';
    made.referrerPolicy = 'no-referrer';
    made.src = /^(https:|data:image\/)/i.test(source) ? source : picture;
  }
  for (const child of node.childNodes) copy(child, made);
  into.appendChild(made);
}

/** Stands in for a picture the page can't reach. */
const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice"><path fill="#a9bcc4" d="M0 0h160v100H0z"/><circle cx="118" cy="30" r="11" fill="#f3e2c0"/><path fill="#5c7f86" d="M0 74q40-34 84-6t76-10v42H0z"/><path fill="#2f5358" d="M0 88q50-22 92-4t68-8v24H0z"/></svg>',
)}`;

export interface Pasted {
  content: DocumentFragment;
  /** The rules of its own <style> elements. */
  css: string;
  /** Every class name, for Tailwind to read. */
  classes: string[];
}

export function read(source: string): Pasted {
  const html = looksJsx(source) ? fromJsx(source) : source;
  // A parsed document runs nothing and loads nothing.
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const css = [...parsed.querySelectorAll('style')]
    .map((style) => quiet(style.textContent ?? ''))
    .join('\n');
  const content = document.createDocumentFragment();
  for (const child of parsed.body.childNodes) {
    // Words outside any element are a line of text.
    const loose = child.nodeType === Node.TEXT_NODE && child.nodeValue?.trim();
    copy(
      child,
      loose ? content.appendChild(document.createElement('p')) : content,
    );
  }
  const classes = new Set<string>();
  for (const element of content.querySelectorAll('[class]'))
    for (const name of element.classList) classes.add(name);
  return { content, css, classes: [...classes] };
}
