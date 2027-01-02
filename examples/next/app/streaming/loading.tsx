// Next shows this at once, on a full load and on a client-side navigation,
// until the page itself starts to arrive.
import { SkeletonLine, SkeletonText } from '@dotquilt/react';

export default function Loading() {
  return (
    <div className="report">
      <p role="status">Loading the report…</p>
      <SkeletonLine style={{ width: '40%' }} />
      <SkeletonText fit="text" lines={3} />
    </div>
  );
}
