import { defineConfig } from 'vite';
import fs from 'node:fs';

// The v1 build ships next to v2 as the fallback for browsers without WebGPU.
export default defineConfig({
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { port: 5173, strictPort: true },
  plugins: [{
    name: 'aureole-v1-fallback',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'v1/index.html', source: fs.readFileSync('v1/dist/index.html', 'utf8') });
    },
  }],
  test: { include: ['tests/**/*.test.ts'] },
} as any);
