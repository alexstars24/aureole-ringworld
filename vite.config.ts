import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';

// The production build (dist/index.html) is one self-contained file, so it also
// runs when opened straight from disk. It is moved to ./Ringworld.html and dist/ is
// removed, so the folder holds one copy; it is a build output and stays out of git.
function singleFile(): Plugin {
  return {
    name: 'ringworld-single-file',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = Object.values(bundle).find(b => b.type === 'asset' && b.fileName.endsWith('.html'));
      if (!html || html.type !== 'asset') return;
      let src = String(html.source);
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'asset' && name.endsWith('.css')) {
          const tag = new RegExp(`<link[^>]*href="[^"]*${name.replace(/[.]/g, '\\.')}"[^>]*>`);
          if (!tag.test(src)) this.error(`Cannot inline stylesheet: ${name}`);
          src = src.replace(tag, () => `<style>${chunk.source}</style>`);
          delete bundle[name];
          continue;
        }
        if (chunk.type !== 'chunk') continue;
        const tag = new RegExp(`<script[^>]*src="[^"]*${chunk.fileName.replace(/[.]/g, '\\.')}"[^>]*></script>`);
        const code = chunk.code.replace(/<\/script/gi, '<\\/script');
        src = src.replace(tag, () => `<script type="module">\n${code}</script>`);
        delete bundle[name];
      }
      const notice=fs.readFileSync('src/assets/score/LICENSE.md','utf8');
      const meshLicense=fs.readFileSync('node_modules/meshoptimizer/LICENSE.md','utf8');
      html.source = src.replace('</body>',()=>`<script type="text/plain" id="score-license">${notice}</script><script type="text/plain" id="meshoptimizer-license">${meshLicense}</script></body>`);
    },
    closeBundle() {
      if (fs.existsSync('dist/index.html')) { fs.copyFileSync('dist/index.html', process.env.RINGWORLD_OUTPUT || 'Ringworld.html'); fs.rmSync('dist', { recursive: true, force: true }); }
    },
  };
}

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin', '**/*.glb'],
  build: { target: 'es2022', modulePreload: false, assetsInlineLimit: 100000000, rollupOptions: { output: { codeSplitting: false } } },
  server: { port: 5173, strictPort: true },
  plugins: [singleFile()],
  test: { include: ['tests/**/*.test.ts'] },
} as any);
