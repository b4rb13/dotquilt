import { TextLoader } from '@dotquilt/react';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export interface StatCardProps {
  /** What the figure is, such as "Revenue this month". */
  label: string;
  /** The figure, formatted. Leave it out while it loads. */
  value?: string;
  /** The shape of a typical figure while it loads, such as "$00,000". */
  mask?: string;
  /** A line under the figure, such as "+12% from last month". */
  hint?: string;
  /** Names the current request: a new name starts a new load. */
  cycle?: string | number;
}

/**
 * A KPI card whose figure takes shape in marks while it loads, then hands
 * over to the real number. https://dotquilt.dev/docs/components/text-loader/
 */
export function StatCard({
  label,
  value,
  mask = '$00,000',
  hint,
  cycle,
}: StatCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">
          <TextLoader
            aria-label={label}
            mask={mask}
            state={value === undefined ? 'pending' : 'ready'}
            cycle={cycle}
          >
            {value ?? ''}
          </TextLoader>
        </CardTitle>
      </CardHeader>
      {hint ? (
        <CardFooter className="text-sm text-muted-foreground">
          {/* It compares a figure, so it waits for one, in its own place. */}
          <span
            className={
              value === undefined
                ? 'invisible opacity-0'
                : 'transition-opacity delay-500 duration-500'
            }
          >
            {hint}
          </span>
        </CardFooter>
      ) : null}
    </Card>
  );
}
