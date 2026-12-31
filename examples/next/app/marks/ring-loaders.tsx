'use client';
// A custom mark is defined in a client module: it then runs on the server for
// the first HTML and in the browser for the loaders that take it over. A
// Server Component's module runs on the server only.
import {
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLine,
  SkeletonText,
  TypingDots,
} from '@dotquilt/react';
import { defineMark } from 'dotquilt/marks';

const ring = defineMark('ring', {
  path: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22ZM12 5a7 7 0 1 0 0 14a7 7 0 1 0 0-14Z',
  viewBox: '0 0 24 24',
  fillRule: 'evenodd',
});

export function RingLoaders() {
  return (
    <>
      <SkeletonBlock data-check="block" mark={ring} style={{ height: 36 }} />
      <SkeletonBlock data-check="block-2" mark={ring} style={{ height: 36 }} />
      <SkeletonLine data-check="line" mark={ring} />
      <SkeletonCircle data-check="circle" mark={ring} />
      <SkeletonText fit="text" data-check="text" mark={ring} lines={2} />
      <TypingDots data-check="dots" mark={ring} />
    </>
  );
}
