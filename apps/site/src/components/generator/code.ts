/** Writes a skeleton's plan as the code to copy, for each framework. */
import {
  type Column,
  dashed,
  element,
  type Loader,
  type Part,
  type Style,
  unit,
} from './plan';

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

/** How one kind of template writes what the plan holds. */
interface Syntax {
  class: string;
  /** Props on an item that stands for several. */
  listed: (count: number) => string[];
  /** Around such an item, when a prop isn't how it repeats. */
  around?: (count: number) => [start: string, end: string];
  /** A box's own CSS. */
  css: (css: string, depth: number) => string;
  style: (style: Style, depth: number) => string;
  tag: (loader: Loader) => string;
  /** A prop that isn't text; nothing when it can't be one. */
  bind: (name: string, code: string) => string | undefined;
  text: (value: string) => string;
  /** A loader's own end. */
  close: (tag: string) => string;
}
const css = (style: Style) =>
  Object.entries(style)
    .map(([name, value]) => `${dashed(name)}: ${unit(name, value)}`)
    .join('; ');
/** Svelte and Angular read a brace in an attribute as code. */
const braces = (value: string) =>
  attribute(value).replaceAll('{', '&#123;').replaceAll('}', '&#125;');

const html: Syntax = {
  class: 'class',
  listed: () => [],
  css: (value) => `style="${attribute(value)}"`,
  style: (style) => `style="${attribute(css(style))}"`,
  tag: element,
  bind: (name, code) =>
    /^\d/.test(code) ? `${dashed(name)}="${code}"` : undefined,
  text: attribute,
  close: (tag) => `></${tag}>`,
};
const react: Syntax = {
  class: 'className',
  listed: () => ['key={i}'],
  around: (count) => [`{Array.from({ length: ${count} }, (_, i) => (`, '))}'],
  css: (value, depth) => {
    const style = declarations(value);
    return style.length ? `style={${object(style, depth)}}` : '';
  },
  style: (style, depth) => `style={${object(Object.entries(style), depth)}}`,
  tag: (loader) => loader,
  bind: (name, code) => `${name}={${code}}`,
  text: attribute,
  close: () => '/>',
};
const vue: Syntax = {
  ...html,
  listed: (count) => [`v-for="i in ${count}"`, ':key="i"'],
  tag: react.tag,
  bind: (name, code) => `:${name}="${code}"`,
  close: react.close,
};
const svelte: Syntax = {
  ...html,
  around: (count) => [`{#each { length: ${count} }}`, '{/each}'],
  css: (value) => `style="${braces(value)}"`,
  style: (style) => `style="${braces(css(style))}"`,
  tag: react.tag,
  bind: react.bind,
  text: braces,
  close: react.close,
};
const angular: Syntax = {
  ...svelte,
  around: (count) => [
    `@for (i of [${Array.from({ length: count }, (_, i) => i + 1).join(', ')}]; track i) {`,
    '}',
  ],
  tag: element,
  bind: (name, code) => `[${name}]="${code}"`,
};

function markup(parts: readonly Part[], depth: number, to: Syntax): string {
  let out = '';
  for (let i = 0; i < parts.length; ) {
    const part = parts[i] as Part;
    let run = 1;
    while (
      i + run < parts.length &&
      shape(parts[i + run] as Part) === shape(part)
    )
      run++;
    // Plain HTML has no way to say "three of these".
    if (run < 3 || to === html || !('tag' in part)) {
      out += one(part, depth, to);
      i++;
      continue;
    }
    const [start, end] = to.around?.(run) ?? [];
    out += start
      ? `${pad(depth)}${start}\n${one(part, depth + 1, to, run)}${pad(depth)}${end}\n`
      : one(part, depth, to, run);
    i += run;
  }
  return out;
}

function one(part: Part, depth: number, to: Syntax, count = 0): string {
  const props = count ? to.listed(count) : [];
  if (part.class) props.push(`${to.class}="${to.text(part.class)}"`);
  if ('tag' in part) {
    const style = part.style && to.css(part.style, depth + 1);
    if (style) props.push(style);
    if (part.dir) props.push(`dir="${to.text(part.dir)}"`);
    for (const [name, value] of Object.entries(part.data ?? {}))
      props.push(`${name}="${to.text(value)}"`);
    const { tag } = part;
    if (tag === 'hr') return `${open(tag, props, depth, '/>')}\n`;
    const inner = markup(part.children, depth + 1, to);
    if (!inner)
      return `${open(tag, props, depth, to === react ? '/>' : `></${tag}>`)}\n`;
    return `${open(tag, props, depth, '>')}\n${inner}${pad(depth)}</${tag}>\n`;
  }
  for (const [name, value] of Object.entries(part.props)) {
    const prop =
      typeof value === 'string'
        ? `${name}="${to.text(value)}"`
        : to.bind(
            name,
            typeof value === 'number'
              ? String(value)
              : columns(value, pad(depth + 1)),
          );
    if (prop) props.push(prop);
  }
  if (Object.keys(part.style).length)
    props.push(to.style(part.style, depth + 1));
  const tag = to.tag(part.loader);
  return `${open(tag, props, depth, to.close(tag))}\n`;
}

export function loaders(parts: readonly Part[], into = new Set<string>()) {
  for (const part of parts)
    if ('loader' in part) into.add(part.loader);
    else loaders(part.children, into);
  return into;
}

/** The names to import, on one line when they fit. */
function names(parts: readonly Part[], ...more: string[]): string {
  const all = ['LoadingRegion', ...more, ...loaders(parts)].sort();
  return all.length > 3
    ? `{\n${all.map((name) => `  ${name},\n`).join('')}}`
    : `{ ${all.join(', ')} }`;
}

export function reactCode(parts: readonly Part[]): string {
  const list = names(parts);
  const several = parts.length > 1;
  return `import ${list} from '@dotquilt/react';
import type { ReactNode } from 'react';

function CardSkeleton() {
  return (
${several ? `    <>\n${markup(parts, 3, react)}    </>\n` : markup(parts, 2, react)}  );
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

export function vueCode(parts: readonly Part[]): string {
  return `<script setup lang="ts">
import ${names(parts)} from '@dotquilt/vue';

// Put your own content inside: <Card :loading="!data">…</Card>
defineProps<{ loading: boolean }>();
</script>

<template>
  <LoadingRegion aria-label="Card" :state="loading ? 'pending' : 'ready'">
    <template #placeholder>
${markup(parts, 3, vue)}    </template>
    <slot />
  </LoadingRegion>
</template>
`;
}

export function svelteCode(parts: readonly Part[]): string {
  return `<script lang="ts">
import ${names(parts)} from '@dotquilt/svelte';
import type { Snippet } from 'svelte';

// Put your own content inside: <Card loading={!data}>…</Card>
let { loading, children }: { loading: boolean; children?: Snippet } = $props();
</script>

<LoadingRegion aria-label="Card" state={loading ? 'pending' : 'ready'}>
  {#snippet placeholder()}
${markup(parts, 2, svelte)}  {/snippet}
  {@render children?.()}
</LoadingRegion>
`;
}

export function angularCode(parts: readonly Part[]): string {
  const list = names(parts, 'DotquiltPlaceholder');
  // The template stands in a template string.
  const inner = markup(parts, 4, angular).replace(/[\\`]|\$(?=\{)/g, '\\$&');
  return `import { Component, input } from '@angular/core';
import ${list} from '@dotquilt/angular';

// Put your own content inside: <app-card [loading]="!data()">…</app-card>
@Component({
  selector: 'app-card',
  imports: [
${list
  .replace(/[{}\s]/g, '')
  .split(',')
  .filter(Boolean)
  .map((name) => `    ${name},\n`)
  .join('')}  ],
  template: \`
    <dotquilt-region
      aria-label="Card"
      [state]="loading() ? 'pending' : 'ready'"
    >
      <div dotquiltPlaceholder>
${inner}      </div>
      <ng-content />
    </dotquilt-region>
  \`,
})
export class Card {
  readonly loading = input.required<boolean>();
}
`;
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
  const from = (path: string) =>
    used
      .filter((name) => entry[name] === path)
      .map((name) => `register${name}`);
  const imports = ['chart', 'skeleton', 'table']
    .filter((path) => from(path).length)
    .map(
      (path) =>
        `  import { ${from(path).join(', ')} } from 'dotquilt/${path}';\n`,
    )
    .concat("  import { registerLoadingRegion } from 'dotquilt/region';\n")
    .join('');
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
${markup(parts, 2, html)}  </div>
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
