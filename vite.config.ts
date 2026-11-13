import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';

// The production build is one self-contained file, Ringworld.html, so the game
// opens by double-clicking it: a page opened from disk may not load other files.
function singleFile(): Plugin {
  return {
    name: 'ringworld-single-file',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = Object.values(bundle).find(b => b.type === 'asset' && b.fileName.endsWith('.html'));
      if (!html || html.type !== 'asset') return;
      let src = String(html.source);
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const tag = new RegExp(`<script[^>]*src="[^"]*${chunk.fileName.replace(/[.]/g, '\\.')}"[^>]*></script>`);
        const code = chunk.code.replace(/<\/script/gi, '<\\/script');
        src = src.replace(tag, () => `<script type="module">\n${code}</script>`);
        delete bundle[name];
      }
      html.source = src;
    },
    closeBundle() {
      if (fs.existsSync('dist/index.html')) fs.copyFileSync('dist/index.html', 'Ringworld.html');
    },
  };
}

export default defineConfig({
  base: './',
  build: { target: 'es2022', modulePreload: false, assetsInlineLimit: 100000000, rollupOptions: { output: { inlineDynamicImports: true } } },
  server: { port: 5173, strictPort: true },
  plugins: [singleFile()],
  test: { include: ['tests/**/*.test.ts'] },
} as any);
