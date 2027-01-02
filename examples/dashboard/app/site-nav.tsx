'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const pages = [
  ['/', 'Overview'],
  ['/chat', 'Chat'],
  ['/charts', 'Charts'],
  ['/agent', 'Agent'],
  ['/lab', 'Lab'],
  ['/skeletons', 'Skeletons'],
] as const;

/** The same links on every page; a line marks the one you are on. */
export function SiteNav() {
  const path = usePathname();
  return (
    <nav aria-label="Pages" className="border-b">
      <ul className="mx-auto flex max-w-6xl flex-wrap gap-x-3.5 px-4 text-sm sm:gap-x-5 sm:px-6 lg:px-8">
        {pages.map(([href, name]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={path === href ? 'page' : undefined}
              className="-mb-px block rounded-t-sm border-b-2 border-transparent py-3 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:border-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
