/** Writes a skeleton's plan as the code to copy: React, or plain HTML. */
import { type Column, dashed, element, type Part, unit } from './plan';

const pad = (depth: number) => '  '.repeat(depth);
const camel = (name: string) =>
  name.startsWith('--')
    ? name
    : name
        .replace(/^-ms-/, 'ms-')
        .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
const key = (name: string) => (/^[\w$]+$/.test(name) ? name : `'${name}'`);
const literal = (value: string | number) =>
  typeof value === 'number'
    ? String(value)
    : `'${value.replaceAll("'", "\\'")}'`;
/** On one line when it fits in 80 with its indent, else an entry a line. */
function object(entries: [string, string | number][], depth: number) {
  const all = entries.map(([name, value]) => `${key(name)}: ${literal(value)}`);
  const line = `{ ${all.join(', ')} }`;
  return line.length + depth * 2 < 70
    ? line
    : `{\n${all.map((one) => `${pad(depth + 1)}${one},\n`).join('')}${pad(depth)}}`;
}
const attribute = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/** An element's own style attribute, as the entries of a React style. */
function declarations(css: string): [string, string][] {
  // A browser's own parser: it knows about quotes and brackets.
  const { style } = document.createElement('div');
  style.cssText = css;
  return [...css.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].flatMap(
    ([, name = '']): [string, string][] => {
      const value = style.getPropertyValue(name);
      return value ? [[camel(name), value]] : [];
    },
  );
}

const columns = (list: Column[], indent: string) =>
  `[\n${list.map(({ kind, width }) => `${indent}  { kind: '${kind}', width: ${width} },\n`).join('')}${indent}]`;

/** One opening tag: on one line when it fits in 80, else a prop a line. */
function open(name: string, props: string[], depth: number, end: string) {
  const line = `${pad(depth)}<${[name, ...props].join(' ')}${end === '/>' ? ' />' : end}`;
  if (!props.length || (line.length <= 80 && !line.includes('\n'))) return line;
  return `${pad(depth)}<${name}\n${props.map((prop) => `${pad(depth + 1)}${prop}\n`).join('')}${pad(depth)}${end}`;
}

/** Parts that differ only in how long their words are count as the same. */
const shape = (part: Part): string =>
  JSON.stringify(part, (name, value) =>
    name === 'width' && /ch$/.test(String(value)) ? 'ch' : value,
  );

function jsx(parts: readonly Part[], depth: number): string {
  let out = '';
  for (let i = 0; i < parts.length; ) {
    const part = parts[i] as Part;
    let run = 1;
    while (
      i + run < parts.length &&
      shape(parts[i + run] as Part) === shape(part)
    )
      run++;
    if (run > 2 && 'tag' in part) {
      out += `${pad(depth)}{Array.from({ length: ${run} }, (_, i) => (\n${one(part, depth + 1, true)}${pad(depth)}))}\n`;
      i += run;
    } else {
      out += one(part, depth);
      i++;
    }
  }
  return out;
}

function one(part: Part, depth: number, listed = false): string {
  const props = listed ? ['key={i}'] : [];
  if (part.class) props.push(`className="${attribute(part.class)}"`);
  if ('tag' in part) {
    const style = declarations(part.style);
    if (style.length) props.push(`style={${object(style, depth + 1)}}`);
    if (part.dir) props.push(`dir="${attribute(part.dir)}"`);
    if (!part.children.length) return `${open(part.tag, props, depth, '/>')}\n`;
    return `${open(part.tag, props, depth, '>')}\n${jsx(part.children, depth + 1)}${pad(depth)}</${part.tag}>\n`;
  }
  for (const [name, value] of Object.entries(part.props))
    props.push(
      typeof value === 'object'
        ? `${name}={${columns(value, pad(depth + 1))}}`
        : typeof value === 'number'
          ? `${name}={${value}}`
          : `${name}="${value}"`,
    );
  const style = Object.entries(part.style);
  if (style.length) props.push(`style={${object(style, depth + 1)}}`);
  return `${open(part.loader, props, depth, '/>')}\n`;
}

export function loaders(parts: readonly Part[], into = new Set<string>()) {
  for (const part of parts)
    if ('loader' in part) into.add(part.loader);
    else loaders(part.children, into);
  return into;
}

export function reactCode(parts: readonly Part[]): string {
  const names = ['LoadingRegion', ...loaders(parts)].sort();
  const list =
    names.length > 3
      ? `{\n${names.map((name) => `  ${name},\n`).join('')}}`
      : `{ ${names.join(', ')} }`;
  const several = parts.length > 1;
  return `import ${list} from '@dotquilt/react';
import type { ReactNode } from 'react';

function CardSkeleton() {
  return (
${several ? `    <>\n${jsx(parts, 3)}    </>\n` : jsx(parts, 2)}  );
}

// Put your own content inside: <Card loading={!data}>…</Card>
export function Card({
  loading,
  children,
}: {
  loading: boolean;
  children?: ReactNode;
}) {
  return (
    <LoadingRegion
      aria-label="Card"
      state={loading ? 'pending' : 'ready'}
      placeholder={<CardSkeleton />}
    >
      {children}
    </LoadingRegion>
  );
}
`;
}

function html(parts: readonly Part[], depth: number): string {
  return parts
    .map((part) => {
      const props = part.class ? [`class="${attribute(part.class)}"`] : [];
      if ('tag' in part) {
        if (part.style) props.push(`style="${attribute(part.style)}"`);
        if (part.dir) props.push(`dir="${attribute(part.dir)}"`);
        const inner = html(part.children, depth + 1);
        const start = open(part.tag, props, depth, '>');
        return inner || part.tag === 'hr'
          ? `${start}\n${inner}${part.tag === 'hr' ? '' : `${pad(depth)}</${part.tag}>\n`}`
          : `${start}</${part.tag}>\n`;
      }
      for (const [name, value] of Object.entries(part.props))
        if (typeof value !== 'object') props.push(`${dashed(name)}="${value}"`);
      const style = Object.entries(part.style)
        .map(([name, value]) => `${dashed(name)}: ${unit(name, value)}`)
        .join('; ');
      if (style) props.push(`style="${attribute(style)}"`);
      const name = element(part.loader);
      return `${open(name, props, depth, '>')}</${name}>\n`;
    })
    .join('');
}

const entry: Record<string, string> = {
  SkeletonBlock: 'skeleton',
  SkeletonCircle: 'skeleton',
  SkeletonText: 'skeleton',
  ChartLoader: 'chart',
  TableLoader: 'table',
};
const tables = (parts: readonly Part[]): Column[][] =>
  parts.flatMap((part) =>
    'tag' in part
      ? tables(part.children)
      : Array.isArray(part.props.columns)
        ? [part.props.columns]
        : [],
  );

export function htmlCode(parts: readonly Part[]): string {
  const used = [...loaders(parts)].sort();
  const imports = [
    ...used.map(
      (name) =>
        `  import { register${name} } from 'dotquilt/${entry[name]}';\n`,
    ),
    "  import { registerLoadingRegion } from 'dotquilt/region';\n",
  ].join('');
  const calls = [...used, 'LoadingRegion']
    .map((name) => `  register${name}();\n`)
    .join('');
  const set = tables(parts)
    .map(
      (list, i) =>
        `  document.querySelectorAll('dotquilt-table-loader')[${i}].columns = ${columns(list, '  ')};\n`,
    )
    .join('');
  return `<dotquilt-region id="card" state="pending" aria-label="Card">
  <div slot="placeholder">
${html(parts, 2)}  </div>
  <!-- Your own content goes here. -->
</dotquilt-region>

<script type="module">
${imports}
${calls}${set}
  // When the content above is in place:
  // document.getElementById('card').update({ state: 'ready' });
</script>
`;
}
