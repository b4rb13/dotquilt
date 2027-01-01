import { SkeletonBlock } from '@dotquilt/react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * shadcn/ui's Skeleton, drawn in marks. It takes the same classes for its
 * size and shape, so it replaces components/ui/skeleton.tsx and every
 * skeleton you already have stays as it is.
 * https://dotquilt.dev/docs/guides/react/#shadcnui
 */
function Skeleton({
  className,
  ...props
}: ComponentProps<typeof SkeletonBlock>) {
  return (
    <SkeletonBlock
      data-slot="skeleton"
      // With h-auto, a class such as aspect-video sets the height. Round
      // corners would cut the corner marks, so only rounded-full clips them.
      className={cn(
        'h-auto rounded-md',
        !className?.includes('rounded-full') && 'overflow-visible',
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
