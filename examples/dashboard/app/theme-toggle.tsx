'use client';

// Set `aria-disabled`, not `disabled`, on a button that switches itself off:
// `disabled` would drop the keyboard's place on the page.
export const buttonClass =
  'inline-flex min-h-8 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:pointer-events-none aria-disabled:opacity-50';

/** Switches shadcn's light and dark themes (the `.dark` class). */
export function ThemeToggle() {
  return (
    <button
      type="button"
      className={buttonClass}
      onClick={() => document.documentElement.classList.toggle('dark')}
    >
      {/* CSS picks the words, so the server's page is right in both themes. */}
      <span className="dark:hidden">Dark</span>
      <span className="hidden dark:inline">Light</span>
      {/* On a phone the word is only read aloud, so the buttons fit one row. */}
      <span className="whitespace-pre max-sm:sr-only"> theme</span>
    </button>
  );
}
