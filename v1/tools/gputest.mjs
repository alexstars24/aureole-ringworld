import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
for (const args of [
  ['--no-sandbox','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],
  ['--no-sandbox','--enable-unsafe-webgpu','--enable-features=Vulkan,UseSkiaRenderer','--use-vulkan=swiftshader','--use-webgpu-adapter=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--headless=new'],
]) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const p = await b.newPage();
  await p.goto('file:///home/claude/ring/dist/index.html?manual');
  const r = await p.evaluate(async () => {
    if (!navigator.gpu) return 'navigator.gpu missing (secure=' + isSecureContext + ')';
    try {
      const a = await navigator.gpu.requestAdapter();
      if (!a) return 'no adapter';
      const d = await a.requestDevice();
      const info = a.info || {};
      return 'adapter ok: ' + [info.vendor, info.architecture, info.description].join(' / ') + ' | compute limits ' + d.limits.maxComputeWorkgroupSizeX + ' | features ' + [...a.features].slice(0, 6).join(',');
    } catch (e) { return 'err ' + e.message; }
  }).catch(e => 'EVAL ' + e.message);
  console.log(r);
  await b.close();
}
