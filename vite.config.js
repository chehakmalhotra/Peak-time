import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

/**
 * Emits classic <script defer> instead of type="module" so web/index.html
 * continues to work directly from file:// (solo mode) as well as server.py.
 */
function classicBundleHtml() {
  return {
    name: 'classic-bundle-html',
    enforce: 'post',
    apply: 'build',
    transformIndexHtml(html) {
      return html
        .replace(
          /<script\s+type="module"\s+crossorigin\s+src="([^"]+)"\s*><\/script>/g,
          '<script defer src="$1"></script>',
        )
        .replace(/\s+crossorigin(?=\s|>)/g, '');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [svelte(), classicBundleHtml()],
  build: {
    outDir: 'web',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        name: 'PeakTime',
        entryFileNames: 'js/app.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
