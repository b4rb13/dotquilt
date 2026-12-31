import node from '@astrojs/node';
import { defineConfig } from 'astro/config';

// Server islands need an adapter: any of Astro's will do.
export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  devToolbar: { enabled: false },
});
