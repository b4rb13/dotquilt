import { IconCheck, IconCopy } from '@tabler/icons-react';
import { cn } from 'cn';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

/** Copies `text`; the icon turns into a tick and screen readers hear it. */
export function Copy({
  text,
  label = 'Copy',
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    clearTimeout(timer.current);
    setCopied(true);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className={cn('size-9 max-sm:size-11', className)}
      aria-label={copied ? 'Copied' : label}
      onClick={copy}
      data-copy-text
    >
      {copied ? <IconCheck /> : <IconCopy />}
    </Button>
  );
}

const PACKAGES = {
  React: '@dotquilt/react dotquilt',
  Vue: '@dotquilt/vue dotquilt',
  Svelte: '@dotquilt/svelte dotquilt',
  Angular: '@dotquilt/angular dotquilt',
  HTML: 'dotquilt',
} as const;

/** The install command for the visitor's framework, ready to copy. */
export function Install({ className }: { className?: string }) {
  const [framework, setFramework] = useState<keyof typeof PACKAGES>('React');
  const command = `npm install ${PACKAGES[framework]}`;
  return (
    <div
      className={cn(
        'flex min-h-11 w-fit max-w-full items-center rounded-lg border border-input bg-card pe-1 font-mono text-[0.8125rem]',
        className,
      )}
      data-install
    >
      <select
        aria-label="Framework"
        value={framework}
        onChange={(event) =>
          setFramework(event.target.value as keyof typeof PACKAGES)
        }
        className="shrink-0 self-stretch cursor-pointer rounded-s-lg border-e bg-transparent ps-3 pe-1 font-sans text-foreground"
      >
        {Object.keys(PACKAGES).map((name) => (
          <option key={name} className="bg-card text-foreground">
            {name}
          </option>
        ))}
      </select>
      <code className="truncate px-3 max-sm:px-2.5 max-sm:py-1.5 max-sm:text-xs/4 max-sm:text-wrap">
        {command}
      </code>
      <Copy
        text={command}
        label="Copy the command"
        className="ms-auto max-sm:size-9"
      />
    </div>
  );
}
