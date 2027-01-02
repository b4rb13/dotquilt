/**
 * Tailwind's own compiler, in the browser: it makes the rules for the classes
 * in the pasted HTML. Loaded only when that HTML has classes.
 */
import { compile } from 'tailwindcss';
import preflight from 'tailwindcss/preflight.css?raw';
import theme from 'tailwindcss/theme.css?raw';

// shadcn/ui's colour names, with its neutral palette, so its markup looks right.
const shadcn = `
@custom-variant dark (&:is(.dark *));
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--foreground);
  --color-popover: var(--card);
  --color-popover-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--muted);
  --color-secondary-foreground: var(--foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--muted);
  --color-accent-foreground: var(--foreground);
  --color-destructive: oklch(57.7% 0.245 27.3);
  --color-border: var(--border);
  --color-input: var(--border);
  --color-ring: var(--muted-foreground);
}
@layer base {
  :host {
    --background: oklch(100% 0 0);
    --foreground: oklch(14.5% 0 0);
    --card: oklch(100% 0 0);
    --primary: oklch(20.5% 0 0);
    --primary-foreground: oklch(98.5% 0 0);
    --muted: oklch(97% 0 0);
    --muted-foreground: oklch(55.6% 0 0);
    --border: oklch(92.2% 0 0);
  }
  .dark {
    --background: oklch(14.5% 0 0);
    --foreground: oklch(98.5% 0 0);
    --card: oklch(20.5% 0 0);
    --primary: oklch(92.2% 0 0);
    --primary-foreground: oklch(20.5% 0 0);
    --muted: oklch(26.9% 0 0);
    --muted-foreground: oklch(70.8% 0 0);
    --border: oklch(100% 0 0 / 10%);
  }
  * { border-color: var(--border); }
}`;

const source = `@layer theme, base, components, utilities;
@layer theme { ${theme.replace(/@layer theme[^;{]*;/g, '')} }
@layer base { ${preflight} }
${shadcn}
@layer utilities { @tailwind utilities; }`;

/** The rules for these classes; empty when none of them is Tailwind's. */
export async function tailwind(classes: string[]): Promise<string> {
  const { build } = await compile(source);
  // Without classes it knows, its output is the base alone.
  const base = build([]);
  const css = build(classes);
  return css === base ? '' : css;
}
