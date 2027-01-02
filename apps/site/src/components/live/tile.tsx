import { cn } from 'cn';
import type { ReactNode } from 'react';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

/** A card with a title, the frame around every live demo. */
export const Tile = ({
  title,
  note,
  docs,
  className,
  children,
}: {
  title: string;
  note?: string;
  /** The component this card shows, linked to its page. */
  docs?: readonly [name: string, href: string];
  className?: string;
  children: ReactNode;
}) => (
  // `--stage` is the colour behind a demo: inside a card, the card's own.
  <Card className={cn('[--stage:var(--card)]', className)}>
    <CardHeader>
      <CardTitle className="text-[0.9375rem]">{title}</CardTitle>
      {note && <CardDescription className="text-sm">{note}</CardDescription>}
      {docs && (
        <CardAction>
          <a
            href={docs[1]}
            className="-my-3 flex min-h-11 items-center font-mono text-[0.8125rem] text-muted-foreground underline decoration-transparent underline-offset-4 transition-colors duration-320 ease-settle hover:text-foreground hover:decoration-current"
          >
            {docs[0]}
          </a>
        </CardAction>
      )}
    </CardHeader>
    <CardContent className="grow">{children}</CardContent>
  </Card>
);
