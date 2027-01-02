// Content that is in the page's HTML, in parts that React hydrates late.
import { connection } from 'next/server';
import { Late } from './late';

export default async function LatePage() {
  await connection();
  return (
    <div className="report">
      <h1>Hydrated late</h1>
      <Late />
    </div>
  );
}
