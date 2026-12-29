import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: ['index.html', 'dashboard.html', 'queries.html', 'lists.html'],
    },
  },
});
