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

/** A command on one line, ready to copy. */
export const Install = ({
  command = 'npm install dotquilt',
  className,
}: {
  command?: string;
  className?: string;
}) => (
  <div
    className={cn(
      'flex h-11 w-fit max-w-full items-center gap-2 rounded-lg border bg-card ps-4 pe-1 font-mono text-[13px]',
      className,
    )}
  >
    <span className="truncate">{command}</span>
    <Copy text={command} label="Copy the command" className="max-sm:size-9" />
  </div>
);
