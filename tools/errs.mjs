// print shader compile errors and page errors from the v2 page
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu'] });
const p = await b.newPage();
const logs = [];
p.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });
p.on('pageerror', e => logs.push('PAGEERROR ' + e.message));
await p.goto(process.argv[2] || 'http://localhost:5173/?manual');
await p.waitForTimeout(4000);
console.log([...new Set(logs)].filter(l => !/previous error|While /.test(l) || /\.wgsl|:\d+:\d+/.test(l)).slice(0, 25).join('\n---\n'));
await b.close();
