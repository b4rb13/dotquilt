'use client';
import { useEffect, useState } from 'react';

// Set `aria-disabled`, not `disabled`, on a button that switches itself off:
// `disabled` would drop the keyboard's place on the page.
export const buttonClass =
  'inline-flex h-8 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none aria-disabled:opacity-50';

/** Switches shadcn's light and dark themes (the `.dark` class). */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);
  return (
    <button
      type="button"
      className={buttonClass}
      onClick={() => {
        document.documentElement.classList.toggle('dark', !dark);
        setDark(!dark);
      }}
    >
      {dark ? 'Light theme' : 'Dark theme'}
    </button>
  );
}
