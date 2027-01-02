import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { SiteNav } from './site-nav';

export const metadata: Metadata = {
  title: 'Dotquilt dashboard',
  description:
    "A shadcn/ui dashboard built from Dotquilt's registry blocks: cards, a chart, a table and a chat reply that hand over as their data arrives.",
};

// shadcn's dark theme is the `.dark` class. Follow the system setting before
// the first paint, so the page never flashes the wrong theme.
const theme = `document.documentElement.classList.toggle('dark', matchMedia('(prefers-color-scheme: dark)').matches)`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed string, no input */}
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body className="flex min-h-svh flex-col">
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
