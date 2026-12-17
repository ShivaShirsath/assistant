import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: resolve(import.meta.dirname, 'src/lib/index.js'),
      name: 'MorphkitAssistant',
      formats: ['es'],
      fileName: () => 'assistant.js',
    },
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        '@shivashirsath/morphkit',
        '@shivashirsath/morphkit/react',
        '@shivashirsath/morphkit/css',
        '@google/genai',
      ],
      output: {
        assetFileNames: (assetInfo) =>
          assetInfo.names?.some((n) => n.endsWith('.css')) ? 'assistant.css' : '[name][extname]',
      },
    },
  },
});
