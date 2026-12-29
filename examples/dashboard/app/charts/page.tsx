import type { Metadata } from 'next';
import { Charts } from './charts';

export const metadata: Metadata = {
  title: 'Dotquilt and shadcn/ui charts',
  description:
    "shadcn/ui's own chart component, with a Dotquilt skeleton that hands over to the real bars and line.",
};

export default function ChartsPage() {
  return <Charts />;
}
