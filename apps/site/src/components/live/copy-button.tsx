import { type ComponentProps, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

/** A button that says when it has copied, without changing its width. */
export function CopyButton({
  children,
  text,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children'> & {
  children: string;
  text: () => string;
}) {
  const [said, setSaid] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <Button
      variant="ghost"
      className="grid h-8 px-3 text-[0.8125rem] text-muted-foreground max-md:h-11"
      onClick={async () => {
        clearTimeout(timer.current);
        const done = await navigator.clipboard.writeText(text()).then(
          () => 'Copied',
          () => 'Failed',
        );
        setSaid(done);
        timer.current = setTimeout(() => setSaid(''), 1600);
      }}
      {...props}
    >
      <span className={`col-start-1 row-start-1 ${said ? 'invisible' : ''}`}>
        {children}
      </span>
      {said && <span className="col-start-1 row-start-1">{said}</span>}
    </Button>
  );
}
