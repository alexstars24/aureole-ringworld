// Camera study of the actual local game. Each row specifies duration, local
// sun angle, two [s,z,h,yaw,pitch] poses and whether h follows the terrain.
// Use --preview for a contact sheet, otherwise export 24 frames per second.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const clips = [
  [4, -.87, [1389,-307,50,-56,-1], [1421,-339,42,-62,2]],
  [3, -.86, [4670,-146,1.8,3,1], [4678,-146,1.8,8,1], true],
  [3.5, 2.94, [10531.15,-447.41,203.83,-86,-7], [10532.1,-448.68,203.75,-83,-6]],
  [3, -.86, [10828,-469,44,32,-17], [10862,-452,40,39,-15], true],
  [3, .44, [12795.1,-149,274.12,82,4], [12795.4,-139,274.02,84,9]],
  [3, .38, [16498,42,148.36,198,12.4], [16488,22,148.13,190,14]],
  [4.5, .36, [12374,-95,218,13,10], [12454,-31,241,5.2,9]],
];
const preview = process.argv.includes('--preview');
const out = process.argv.slice(2).find(x => !x.startsWith('--')) || 'captures/reel';
fs.mkdirSync(out, {recursive:true});
const chrome = await chromium.launch({channel:'chrome', headless:true,
  args:['--enable-unsafe-webgpu','--enable-gpu','--ignore-gpu-blocklist']});
try {
  const p = await chrome.newPage({viewport:{width:1440,height:810}});
  const errors = [], images = [];
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', e => {if (e.type() === 'error') errors.push(e.text());});
  await p.goto(pathToFileURL('Ringworld.html').href+'?manual');
  await p.waitForFunction(() => window.__dbg?.ready, null, {timeout:70000});
  await p.addStyleTag({content:'#title,#keys,#hud,#markers,#help,#codex,.ui{display:none!important}'});
  await p.evaluate(() => {__dbg.fixScale(1); __dbg.hero().group.visible = false;});
  let frame = 0;
  for (const [i,[duration,sun,start,end,relative]] of clips.entries()) {
    const n = duration * 24;
    for (let j = 0; j < n; j++, frame++) {
      if (preview && ![0,n/2,n-1].includes(j)) continue;
      const t = j/(n-1), f = .52*t + .48*t*t*(3-2*t);
      const pose = start.map((v,k) => v+(end[k]-v)*f);
      await p.evaluate(async ([s,z,h,yaw,pitch,sun,relative,frame,steps]) => {
        const d = __dbg;
        d.setSky(d.skyFor(s,sun)); d.setView(s,z,h,yaw,pitch);
        if (!relative) d.setHeight(h);
        await d.renderShot(steps,frame/24);
      }, [...pose,sun,relative,frame,(j === 0 || preview) ? 5 : 1]);
      const file = await p.screenshot({type:'jpeg',quality:95});
      if (preview) {
        const input = await sharp(file).resize(422,238).jpeg().toBuffer();
        images.push({input,left:images.length%3*422,top:i*238});
      } else fs.writeFileSync(`${out}/${String(frame).padStart(4,'0')}.jpg`,file);
    }
    console.log('scene', i+1, frame);
  }
  assert.deepEqual(errors, []);
  if (preview) await sharp({create:{width:1266,height:238*clips.length,channels:3,background:'#141413'}})
    .composite(images).jpeg({quality:89}).toFile(`${out}/probes.jpg`);
} finally {
  await chrome.close();
}
