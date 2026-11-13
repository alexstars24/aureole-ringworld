import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto(process.argv[2] || 'http://localhost:5173/');
const r = await p.evaluate(async () => {
  if (!navigator.gpu) return 'navigator.gpu missing (secure=' + isSecureContext + ')';
  const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!a) return 'no adapter';
  const i = a.info || {};
  return [i.vendor, i.architecture, i.description, 'f16=' + a.features.has('shader-f16'), 'ts=' + a.features.has('timestamp-query'), 'maxTex2D=' + a.limits.maxTextureDimension2D, 'maxBuf=' + a.limits.maxStorageBufferBindingSize].join(' | ');
});
console.log(r);
await b.close();
