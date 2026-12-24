/**
 * @file Vite and Vitest settings. Tauri loads the dev server on a fixed port and the built files
 * from `dist/`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Puts the files that PDF.js loads by itself at `/pdfjs/`: character maps, standard fonts, colour
 * profile, image decoders and the signs for notes, with their licences. The script engine for forms stays out.
 *
 * @returns {import('vite').Plugin} The plugin.
 */
function pdfjsAssets() {
  const root = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));
  const images = 'legacy/web/images';
  const files = ['cmaps', 'standard_fonts', 'iccs', 'wasm', images]
    .flatMap((folder) => readdirSync(path.join(root, folder)).map((name) => `${folder}/${name}`))
    .filter((name) => !name.toLowerCase().includes('quickjs'))
    // Of the pictures only the signs for notes are used; the others belong to its own window.
    .filter((name) => !name.startsWith(images) || name.includes('/annotation-'));
  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use('/pdfjs/', (request, response, next) => {
        const name = (request.url ?? '').slice(1);
        if (!files.includes(name)) return next();
        if (name.endsWith('.wasm')) response.setHeader('Content-Type', 'application/wasm');
        if (name.endsWith('.svg')) response.setHeader('Content-Type', 'image/svg+xml');
        return response.end(readFileSync(path.join(root, name)));
      });
    },
    generateBundle() {
      for (const name of files) {
        const source = readFileSync(path.join(root, name));
        this.emitFile({ type: 'asset', fileName: `pdfjs/${name}`, source });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pdfjsAssets()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    // The oldest web views we support: Safari 18 on macOS 15 and the WebView2 that updates itself.
    target: ['safari18', 'chrome130'],
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}', 'scripts/**/*.test.js'],
    setupFiles: ['tests/setup.js'],
    restoreMocks: true,
  },
});
