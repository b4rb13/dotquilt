import { cn } from 'cn';
import { Fragment } from 'react';

// Comments, strings, keywords, and names of components and elements.
const token =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->)|('[^'\n]*'|"[^"\n]*"|`[^`]*`)|\b(import|from|export|default|const|let|function|return|type|if|for|of|new|null|true|false|async|await)\b|(<\/?[A-Za-z][\w-]*|\/?>)/g;
const colours = [
  'text-(--dq-muted)',
  'text-(--dq-code-string)',
  'text-(--dq-code-keyword)',
  'text-(--dq-code-type)',
];

/** Code with its syntax in colour. The server and the browser draw the same. */
export function Source({
  code,
  className,
  ...props
}: {
  code: string;
  className?: string;
  id?: string;
  role?: string;
  'aria-label'?: string;
}) {
  const parts = [];
  let end = 0;
  for (const match of code.matchAll(token)) {
    const kind = match.slice(1).findIndex(Boolean);
    parts.push(
      <Fragment key={match.index}>
        {code.slice(end, match.index)}
        <span className={colours[kind]}>{match[0]}</span>
      </Fragment>,
    );
    end = match.index + match[0].length;
  }
  return (
    <pre
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
      tabIndex={0}
      className={cn(
        'overflow-auto p-5 text-[0.8125rem]/[1.75] text-(--dq-code-fg) -outline-offset-2',
        className,
      )}
      {...props}
    >
      <code data-code-out>
        {parts}
        {code.slice(end)}
      </code>
    </pre>
  );
}
