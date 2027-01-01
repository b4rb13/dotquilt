import { createHash } from 'node:crypto';
import * as react from '@dotquilt/react/server';

/** The stylesheets `@dotquilt/react` writes into server HTML, as CSP hashes. */
export const reactStyleHashes = Object.values(react)
  .filter((value): value is readonly string[] => Array.isArray(value))
  .map((css) => css.join('\n'))
  .map(
    (css) => `'sha256-${createHash('sha256').update(css).digest('base64')}'`,
  );
