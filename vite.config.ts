import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Duas páginas: o painel ao vivo (/) e o relatório mensal (/relatorio).
export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), relatorio: resolve(__dirname, 'relatorio.html') },
    },
  },
});
