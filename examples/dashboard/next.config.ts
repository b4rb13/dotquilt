import type { NextConfig } from 'next';

// Tailwind CSS v4 through Turbopack, as create-next-app sets it up.
const config: NextConfig = {
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
};

export default config;
