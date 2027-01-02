// Sculpt the whole country in the same coordinate system as the walking game.
// Keep all flat water bodies exactly level. Reserve reliable walking grades for the
// public road and level living space without chopping the mountain into disks.
import { forestMap, forestSampler } from '../../src/ring/forest.ts';
import { parseWorld } from '../../src/ring/field.ts';
import { cinder, quarry } from '../../src/ring/habitats.ts';
import { contributingArea, rootDrainage, shapeBanks, quantiseHeight as quant } from './watershed.ts';
import { horizonMap } from './horizon.ts';
import {narrows,exposeBeds} from './narrows.ts';
import { cedarBasin } from './cedar.ts';
import { banks, backwater } from './banks.ts';
import { carveVault } from './basins.ts';
import { landforms } from './landmarks.ts';
import fs from 'node:fs';
import { highDivide, escarpments, terraces, badlands, weatherSlopes, sealMargins } from './relief.ts';
import zlib from 'node:zlib';
import { NX,NZ,DX,HW,CIRC,H_MIN,H_SCALE } from '../../src/ring/const.ts';
import { rainShadow, saltPan } from '../../src/ring/rain-shadow.ts';
import { regionAt } from '../../src/ring/regions.ts';
import { seats as SITES, valley, offset } from '../../src/ring/country.ts';
import { ss, fbm, ridged } from '../../src/ring/noise.ts';
// The cut stone floors were laid into the slopes. Outside the vaulted rooms
// the land blends back into the original ridge. The haulway drops to its road.
const courts=[ [1690,-1170,371.3], [11418,-467,373.4], [6880,-166,88.4], [18800,-305,170.4] ];
const N=NX*NZ,H=new Float32Array(N),W=new Float32Array(N).fill(-100);
const idx=(x:number,y:number)=>y*NX+(x+NX)%NX;
const log=console.log;
const mix=(x:number,y:number,t:number)=>x+(y-x)*t;
const helix=(x:number)=>valley((x+.5)*DX);
const rivers=Array.from({length:NX},(_,i)=>helix(i));
const roads=new Float32Array(NX);
function relief(s:number,z:number,v:ReturnType<typeof valley>) {
  const {centre,width}=v;
  // A dam holds back the water, not the entire mountain range. Blend the
  // level step into the uplands before generating the ridges on either bank.
  const back=ss(120,570,Math.abs(z-centre));
  const level=v.level+back*(103*(ss(12200,13650,s)-ss(12994,13014,s))
    +54*(ss(16350,16366,s)-ss(15800,17000,s)));
  const at=(q:number,r:number,t:number)=>1-ss(r,t,Math.abs(offset(s-q)));
  const isles=at(22850,900,1800), moor=at(10400,630,1890), gorge=at(12800,260,980),
    stone=at(18970,730,2110), forest=at(7460,680,1640), chalk=at(1500,490,1450), corn=at(4520,1050,1760);
  const crags=at(16350,520,1250);
  const n=fbm(s,z,43,5,922), f=fbm(s,z,137,4,311), detail=fbm(s,z,290,3,82);
  const r=ridged(s+n*89,z+f*50,27,6,78);
  const nearTown=Math.max(at(1500,168,300),at(4500,140,230),at(13500,96,195),at(12800,85,200),at(16350,72,130));
  const shore=Math.abs(z-centre)-width+(1-nearTown)*(n*Math.min(48,width*.34)+f*Math.min(17,width*.22)+detail*2);
  const foot=ss(12,575,shore+70*n+42*f), far=ss(260,1060,shore+120*n);
  const slope=1-.85*corn-.95*isles;
  const hills=foot*(50+122*n+19*f)+far*(96+380*r+42*detail);
  let h=level+ss(-6,130,shore)*(11+n*12+f*6)+Math.max(shore,0)*.022;
  h+=Math.max(-2, hills*slope + far*moor*(190*r+46) + forest*foot*(32+83*r));
  h+=ss(0,90,shore)*(detail*1.25+2*f);
  const lift=ss(10,210,shore);
  h=Math.max(level+Math.max(0,shore)*.008+lift*(3+2*n),h);
  h+=ss(30,230,shore)*moor*(40+n*52+f*9);
  // Fault lines, terraces and the chalk headlands either side of Bellhaven.
  const cliff=ss(64,218,shore+20*n+12*f);
  h+=cliff*(stone*(32+9*f)+chalk*(1-at(1500,138,245))*(26+11*f));
  h+=crags*lift*(16+16*Math.tanh(2.7*Math.sin((h+8*n)*.129)));
  h+=ss(5,50,shore)*Math.max(0,f*6+n*4);
  if(shore<0) h=level-Math.min(-shore*.17,4+width*.056)*(1+.32*n+.2*f);
  if(isles>0 && shore<50) h+=isles*ss(.12,.47,fbm(s,z,99,4,142)+.28*f)*ss(17,85,Math.abs(z-centre))*(2+Math.min(width*.024,4));
  if(gorge>0) {
    // The river divides around the isolated spur. The two channels reunite
    // before the sluices. Leave both open beneath the masonry spring lines.
    const fork=at(12800,11,184), axis=Math.abs(z)-(118+14*f)*fork;
    const bank=Math.abs(axis)-(39+12*n+6*f+12*(1-fork));
    const toe=ss(22,155,Math.abs(s-12800));
    const edge=Math.abs(z)-209+(47*n+f*37+14*detail)*(toe*.75+.25);
    const ravine=level+Math.min(36,Math.max(-11,bank*.32))+ss(3,56,bank)*(f*19+8*r);
    const bench=Math.max(272,level+9)+Math.max(0,edge-128)*.127+ss(5,140,edge)*(32*n+24*f);
    const falloff=ss(-52,23,edge+8*Math.sin(.154*z+2*f)+9*r);
    const carved=mix(ravine,bench,falloff)+falloff*(1-falloff)*(70*f+38*n+55*r);
    h=mix(h,carved,gorge*(1-ss(290,720,Math.abs(z))));
    const u=s-12800,angle=Math.atan2(z,u),core=Math.hypot(u*.89,z);
    const folds=13*Math.sin(3*angle+.37)+8*Math.sin(6*angle)+6*Math.cos(9*angle+.9)+32*f+9*n;
    const cut=core-ss(48,84,core)*folds;
    const talus=1-ss(49,105,cut);
    const spine=ss(0,1,talus)*.72+.28*talus;
    h=mix(h,272,spine)+spine*(1-spine)*(38*f+27*r);
    if(core<52)h=272;
    if(Math.abs(u)<19&&Math.abs(z)<56)h=272;
    if(Math.abs(u)<22&&Math.abs(z)>196)h=Math.max(h,272*ss(193,214,Math.abs(z)));
    if(Math.abs(s-12800)<42 && Math.abs(z)>202 && Math.abs(z)<355) h=mix(h,272,ss(202,218,Math.abs(z)));
  }
  // A hanging pasture opens into a saddle, with branching ridges beyond it.
  // The former circular pad went straight from the fold to a 300 m scarp.
  const moorRadius=Math.hypot((s-10500)*.69,z+440);
  if(moorRadius<760){
    const shoulder=ss(72,660,moorRadius+39*f+62*n);
    const bench=202+(.31+.14*n)*Math.max(0,moorRadius-61)+shoulder*(f*68+r*59);
    h=mix(h,bench,(1-shoulder)*ss(35,124,shore));
  }
  // Submerged town: a single sloping street links sound foundations to dry land.
  const linden=at(13500,76,128)*(1-ss(112,160,Math.abs(z+361)));
  h=mix(h,255-(z+361)*.128,linden);
  if(Math.abs(s-4500)<100) h=mix(h,16+Math.min(5.88,(Math.abs(z)-24)*.22),at(4500,35,90)*(1-ss(65,99,Math.abs(z))));
  // Keep both lips dry in the DEM so the curtain renderer can span the drop.
  if(Math.abs(z)<68 && s>=16346 && s<16386){
    // A dry passage in the rock behind the falls; the feeding river and
    // plunge pool are separate horizontal surfaces rather than a steep ramp.
    if(s<16352) h=196;
    else if(s<16356)h=200.04;
    else if(s<16368)h=149;
    else h=141+f*2;
  }
  if(s>=12996 && s<13012 && Math.abs(z)<228) h=263;
  return h;
}
for(let x=0;x<NX;x++) {
  const s=(x+.5)*DX,v=rivers[x];
  for(let y=0;y<NZ;y++) {
    const z=(y+.5)*DX-HW,i=idx(x,y);
    H[i]=relief(s,z,v);
  }
}
escarpments(H,rivers);
banks(H,rivers);
badlands(H,rivers);
cedarBasin(H,rivers);
narrows(H,rivers);
// A road crosses the finished valley, not the buried rough rock.
for(const [x,v] of rivers.entries()){
  roads[x]=Math.max(v.level+3,H[idx(x,Math.round((v.road+HW)/DX-.5))]);
}
// Even out the road bed in longitude. Use the same profile on both sides of the seam.
const grade=roads.slice();
for(let x=0;x<NX;x++) {
  let total=0,n=0;
  for(let k=-32;k<=32;k++) {const w=33-Math.abs(k);total+=roads[(x+NX+k)%NX]*w;n+=w;}
  grade[x]=total/n;
}
for(let x=0;x<NX;x++) {
  const s=(x+.5)*DX,v=rivers[x];
  const t=SITES[Math.floor(s/3000)],court=courts.find(([a])=>Math.abs(s-a)<(a===11418?129:39));
  for(let y=0;y<NZ;y++) {
    const z=(y+.5)*DX-HW,i=idx(x,y);
    const r=Math.hypot(s-t.s,z-t.z);
    let h=mix(H[i],grade[x],1-ss(9,67,Math.abs(z-v.road)));
    let townFloor=t.h;
    // Cedarholt straddles the crest. Grade the street along it and let
    // the individual plot terraces take up the fall on the river side.
    if(t.kind==='forest'){
      const u=s-t.s,d=z-t.z;
      const crossing=ss(17,60,Math.abs(d));
      townFloor+=.028*u-.026*d+1.12*Math.sin(u*.037+d*.009)-.32*Math.sin(d*.044)*crossing;
    }
    if(t.kind==='coast') {
      townFloor+=ss(8,26,z*-1-620)*6+ss(42,58,-z-620)*7;
      townFloor-=ss(31,48,z+580)*8+ss(78,96,z+580)*9+ss(110,136,z+580)*6;
    }
    const limit=t.kind==='cliff'?134:t.kind==='river'?110:t.r;
    const keep=ss(2,Math.min(66,t.kind==='river'?26:66),Math.abs(z-v.centre)-v.width);
    h=mix(h,townFloor,(1-ss(.57*limit,1.4*limit,r))*keep);
    if(t.kind==='cliff' && s>12990 && s<13016 && Math.abs(z)<210)h=263;
    // Old processional steps from the landing to the green, and a
    // stable lip under the wing platform at the foot of the guesthouse hill.
    if(Math.abs(s-1500)<27 && z>=-574 && z< -428) {
      const walk=27-24*ss(-552,-448,z);
      h=mix(h,walk,(1-ss(7,27,Math.abs(s-1500)))*ss(-574,-563,z)*(1-ss(-448,-428,z)));
    }
    if(court){
      const [a,b,foundation]=court, d=z-b;
      const length=a===1690&&d<0?33:19;
      const pad=(1-ss(11,a===11418?129:39,Math.abs(s-a)))*(1-ss(length,length+(a===11418?96:32),Math.abs(d)));
      h=mix(h,foundation,pad);
      if(a===18800 && d>17)h=mix(h,foundation-(d-17)*.24,(1-ss(5,19,Math.abs(s-a)))*(1-ss(54,104,d)));
    }
    // Two dry approaches at the sides of the waterfall. Cut the path below
    // the shelf so that a traveller can get out on foot in either direction.
    if(Math.abs(s-16361)<13 && Math.abs(z)>60 && Math.abs(z)<258){
      const d=Math.abs(z), grade=149.85+.36*Math.max(0,d-71)-.0011*Math.max(0,d-135)**2-(z>0?.13:0)*Math.max(0,d-124);
      h=mix(h,grade,(1-ss(5.8,13,Math.abs(s-16361)))*(1-ss(204,258,d))*ss(60,67,d));
    }
    // Finish the headrace at the actual lip under the seven sheets.
    // Carry the sill past the last wet sample on either side; otherwise
    // the two footpath cuts notch its corners ten metres below the pool.
    if(s>=16352 && s<16356 && Math.abs(z)<68)h=200.04;
    // Keep the high river inside the headrace. It formerly filled the
    // walking cut with two vertical strips of water beyond the spillways.
    if(s>=16346 && s<16352 && Math.abs(z)>63 && Math.abs(z)<132)h=Math.max(h,200.74);
    // Cut the headland keeps and the mill into their banks, not into
    // adjacent lots. The wheel stays in open water beyond the mill sill.
    if(s>1300&&s<1700&&z< -570){
      const dist=Math.max(Math.abs(Math.abs(s-1500)-136)-12,Math.abs(z+616)-21);
      h=mix(h,s<1500?27:31,1-ss(1,10,dist));
    }
    if(Math.abs(s-4467)<18&&z< -24)h=mix(h,20.14,(1-ss(9,18,Math.abs(s-4467)))*(1-ss(9,16,Math.abs(z+34))));
    if(Math.abs(s-16378)<18&&Math.abs(z+167)<46){
      const dist=Math.max(Math.abs(s-16378)-10,Math.abs(z+167)-32);
      h=mix(h,180,1-ss(1,8,dist));
    }
    // Cut a bench for the seven west galleries so the central spur never
    // rises through the interior. The upper chamber stands on its own plinth.
    if(s>12680&&s<12740&&Math.abs(z)<60){
      const edge=Math.max(Math.abs(s-12711)-17,Math.abs(z)-45);
      h=Math.min(h,mix(h,239-6*Math.abs(z)/13,1-ss(0,10,edge)));
    }
    // The tilted pre-dam relief crosses the old clipping box on the
    // shores. Return the sill to grade before ending open water.
    if(s>=13014&&s<13610&&Math.abs(z)>180&&Math.abs(z)<693){
      const inland=Math.abs(z-v.centre)-v.width*1.4-16;
      const berm=v.level+Math.min(7,.166*(inland+42))+2*fbm(s,z,218,3,227);
      h=mix(h,Math.max(h,berm),ss(178,210,Math.abs(z))*ss(693,536,Math.abs(z))*ss(z<0?13369:13610,z<0?13345:13420,s));
    }
    H[i]=h;
    if(h<v.level-.025 && (backwater(s) || Math.abs(z-v.centre)<v.width*1.4+16 || (s>12500&&s<12996&&Math.abs(z)<198))) W[i]=v.level;
    if(s>=16352 && s<16368 && Math.abs(z)<235)W[i]=-100;
    if(s>=16368 && s<16386 && Math.abs(z)<68)W[i]=146;
  }
}
landforms(H,W);
weatherSlopes(H,W,rivers);
exposeBeds(H);
highDivide(H,W);
terraces(H,W,rivers);
// Cut the towpath *after* grading the towns. A forward/backward slope limit
// stops the town pads forming artificial cliffs on the approaches. Two trips
// through each direction carry any cut over the wrapped end of the strip.
const cut=Float32Array.from(rivers,({road},x)=>H[idx(x,Math.round((road+HW)/DX-.5))]);
for(const dir of [1,-1])for(let j=0;j<2*NX;j++){
  const i=(NX+dir*(j%NX))%NX,prev=(i-dir+NX)%NX;
  cut[i]=Math.min(cut[i],cut[prev]+.29*DX);
}
for(let x=0;x<NX;x++){
  const {road}=rivers[x];
  // Feather to the shoulder. At the falls the road is cut below the distant
  // upstream waterline, separated from the channel by a ridge of dry rock.
  const i0=Math.round((road+HW)/DX-.5),height=H[idx(x,i0)],delta=height-cut[x];
  if(delta<.14)continue;
  const reach=Math.min(151,26+delta*1.36),spread=Math.ceil(reach/DX)+1;
  for(let y=i0-spread;y<=i0+spread;y++){
    const i=idx(x,y),d=Math.abs((y+.5)*DX-HW-road);
    if(d>=reach||W[i]>H[i])continue;
    const edge=ss(9,reach,d),rise=H[i]-height;
    const blend=ss(0,1.8,delta)*(1-edge);
    const bank=cut[x]+rise*edge;
    H[i]=mix(H[i],Math.min(H[i],bank),blend);
  }
}
sealMargins(H);
// The final glass rows inherit the contributing water level as well as
// the new height, so the last patch of a channel cannot break mid-water.
for(let i=0;i<NX;i++)for(const dir of [-1,1]){
  const edge=i+(dir>0?0:(NZ-1)*NX);
  if(!backwater((i+.5)*DX))continue;
  for(let j=2;j>=0;j--){
    const k=edge+j*dir*NX;
    W[k]=H[k]<rivers[i].level-.025?rivers[i].level:-100;
  }
}
shapeBanks(H,W,rivers);
const pt=(i:number)=>({s:(i%NX+.5)*DX,z:(Math.floor(i/NX)+.5)*DX-HW});
function peak(a:number,b:number){let j=-1;for(let i=0;i<N;i++)if(i%NX>=a/DX&&i%NX<b/DX&&(j<0||H[i]>H[j])) j=i; return {...pt(j),h:+H[j].toFixed(2)};}
function course(a:number,b:number) {
  const course=[];let metres=0;
  for(let s=a;s>=b;s-=40){const p={s,z:+valley(s).centre.toFixed(2)},end=course.at(-1);if(end)metres+=Math.hypot(p.s-end.s,p.z-end.z);course.push(p);}
  return {course,from:course[0],to:course.at(-1),metres:Math.round(metres)};
}
const atlas={summit:peak(0,CIRC),range:{mark:peak(18620,19200)},lake:{mark:{s:13500,z:0},from:{s:13100,z:0},to:{s:14300,z:0}},river:course(12600,2600),reach:course(12240,2760)};
fs.writeFileSync('src/assets/atlas.json',JSON.stringify(atlas,null,2)+'\n');
// heights: quantised to u16, then planar prediction (left + up - upleft) so the residuals are small;
// stored as low bytes then high bytes, which deflate compresses much better than interleaved
const enc16 = (q: Uint16Array) => {
  const lo = new Uint8Array(N), hi = new Uint8Array(N);
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x;
    const l = x ? q[i - 1] : 0, u = y ? q[i - NX] : 0, ul = x && y ? q[i - NX - 1] : 0;
    const r = (q[i] - (l + u - ul)) & 0xFFFF; lo[i] = r & 255; hi[i] = r >> 8;
  }
  return Buffer.concat([Buffer.from(lo.buffer), Buffer.from(hi.buffer)]);
};
const qH = new Uint16Array(N), qW = new Uint16Array(N);
for (let i = 0; i < N; i++) { qH[i] = quant(H[i]); qW[i] = W[i] > H[i] + 0.02 ? quant(W[i]) : 0; }
// Drain the actual plain, not the submerged passages underneath it.
const area=contributingArea(qH,qW,NX,NZ);
const horizons=horizonMap(H);
const overburden=carveVault(H,W);
for(let i=0;i<overburden.samples.length;i++){
  const k=(overburden.y0+Math.floor(i/overburden.width))*NX+overburden.x0+i%overburden.width;
  qH[k]=quant(H[k]);qW[k]=W[k]>H[k]+.02?quant(W[k]):0;
}
const flow=rootDrainage(area,NX);
const header = Buffer.from(JSON.stringify({ v: 5, overburden, NX, NZ, DX, H_MIN, H_SCALE, coding: 'planar-u16-split', water0: 'dry', sections: ['height', 'water', 'flow', 'horizons'], towns: SITES }));
const raw = Buffer.concat([Buffer.from(new Uint32Array([header.length]).buffer), header, enc16(qH), enc16(qW), Buffer.from(flow.buffer), Buffer.from(horizons.buffer)]);
const z = zlib.deflateSync(raw, { level: 9 });
fs.writeFileSync('src/assets/world.bin', z);
log('wrote src/assets/world.bin', (z.length / 1e6).toFixed(2), 'MB (raw', (raw.length / 1e6).toFixed(1), 'MB)');

// ---------- 7. previews ----------
{
  const sharp = (await import('sharp')).default;
  const img = Buffer.alloc(N * 3);
  const canopy=forestSampler(forestMap(parseWorld(raw)));
  let hmin = 1e9, hmax = -1e9, water = 0;
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x, h = H[i]; hmin = Math.min(hmin, h); hmax = Math.max(hmax, h);
    const gx = (H[idx(x + 1, y)] - H[idx(x - 1, y)]) / (2 * DX), gy = (H[i + (y < NZ - 1 ? NX : 0)] - H[i - (y > 0 ? NX : 0)]) / (2 * DX);
    const shade = Math.max(0.25, Math.min(1.4, 0.9 + (-gx * 0.6 - gy * 0.4) * 1.2));
    const R = regionAt((x + 0.5) * DX);
    let c: number[];
    if (W[i] > H[i]) { water++; const d = Math.min(1, (W[i] - H[i]) / 25); c = [30 - 20 * d, 110 - 60 * d, 140 - 40 * d]; }
    else if(h<282&&saltPan((x+.5)*DX,(y+.5)*DX-HW)>.55)c=[239,229,196];
    else if(rainShadow((x+.5)*DX,(y+.5)*DX-HW,rivers[x])>.48)c=Math.hypot(gx,gy)>.75?[174,83,51]:[221,163,95];
    else if(quarry((x+.5)*DX,(y+.5)*DX-HW)>.5)c=[159,94,66];
    else if (h > 420 + 200 * (1 - R.cold)) c = [235, 238, 242];
    else if (Math.hypot(gx, gy) > 0.9) c = [120, 110, 100];
    else { const t = Math.min(1, h / 400); c = R.arid > 0.6 ? [190 - 30 * t, 110 - 10 * t, 70] : [70 + 90 * t + 60 * R.arid, 110 + 30 * t, 55 + 40 * t]; }
    if(W[i]<=h){
      const s=(x+.5)*DX,z=(y+.5)*DX-HW,trees=canopy(s,z),ash=cinder(s,z);
      c=c.map((v,j)=>mix(mix(v,[27,65,44][j],trees),[72,55,51][j],ash));
    }
    const o = i * 3; img[o] = Math.min(255, c[0] * shade); img[o + 1] = Math.min(255, c[1] * shade); img[o + 2] = Math.min(255, c[2] * shade);
  }
  for (const t of SITES) {
    const cx = Math.floor(t.s / DX), cy = Math.floor((t.z + HW) / DX), r = Math.ceil(t.r / DX);
    for (let a = 0; a < 360; a += 1) { const x = cx + Math.round(Math.cos(a * Math.PI / 180) * r), y = cy + Math.round(Math.sin(a * Math.PI / 180) * r); if (y < 0 || y >= NZ) continue; const o = idx(x, y) * 3; img[o] = 217; img[o + 1] = 119; img[o + 2] = 87; }
  }
  fs.mkdirSync('captures/bake', { recursive: true });
  // the strip in four rows of 6 km each
  const rows = [];
  for (let k = 0; k < 4; k++) rows.push({ input: await sharp(img, { raw: { width: NX, height: NZ, channels: 3 } }).extract({ left: k * (NX / 4), top: 0, width: NX / 4, height: NZ }).png().toBuffer(), left: 0, top: k * (NZ + 10) });
  await sharp({ create: { width: NX / 4, height: 4 * (NZ + 10), channels: 3, background: '#141413' } }).composite(rows).png().toFile('captures/bake/map.png');
  log(`preview captures/bake/map.png  height ${hmin.toFixed(0)}..${hmax.toFixed(0)} m, water ${(water / N * 100).toFixed(1)}%`);
}
