import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  // React 앱 진입점 HTML은 public/index.html에 위치
  build: {
    rollupOptions: {
      input: {
        admin: resolve(__dirname, 'public/index.html'),
      },
    },
    outDir: 'dist/admin',
    emptyOutDir: true,
  },
  server: {
    port: 4173,
    // dev 서버: /index.html 요청 시 public/index.html 서빙
  },
});
