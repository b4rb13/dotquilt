import type { ReactNode } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

/** A card with a title, the frame around every live demo. */
export const Tile = ({
  title,
  note,
  className,
  children,
}: {
  title: string;
  note?: string;
  className?: string;
  children: ReactNode;
}) => (
  <Card className={className}>
    <CardHeader>
      <CardTitle className="text-[15px]">{title}</CardTitle>
      {note && <CardDescription className="text-sm">{note}</CardDescription>}
    </CardHeader>
    <CardContent className="grow">{children}</CardContent>
  </Card>
);
