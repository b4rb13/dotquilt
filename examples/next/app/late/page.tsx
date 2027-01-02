import { Late } from './late';

// `?served` puts the region in the server's HTML; tests/next.
export default async function LatePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return <Late served={(await searchParams).served !== undefined} />;
}
