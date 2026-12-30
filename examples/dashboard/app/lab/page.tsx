import type { Metadata } from 'next';
import { Lab } from './lab';

export const metadata: Metadata = {
  title: 'Dotquilt lab',
  description:
    'Every loading case with real components: more, fewer or no items than placeholders, slow data, slow motion, marks, phone width and right-to-left text.',
  // A page for trying things, not one to find in a search.
  robots: { index: false },
};

export default function LabPage() {
  return <Lab />;
}
