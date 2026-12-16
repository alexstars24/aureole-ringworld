// Village layout, one per region at the site the bake chose (docs/WORLD.md; levelled, except the
// canyon town, which climbs its cliffs):
// a green with a well in the middle, a few winding dirt lanes running out into the country,
// small houses along them, gardens, and strip fields beyond. Pure data, shared by the
// renderer (houses, ground mask) and by anything that must keep off paths and roofs.
import { CIRC, HW, DX } from './const.ts';
import { sampleField, type WorldData } from './field.ts';
import { REGION_LEN, type SiteKind, type TownSite } from './regions.ts';
import { homes } from './homes.ts';
import { furnished, household, roomLocal, type Room } from './rooms.ts';
import { quarters, onPlot, upperLane } from './quarters.ts';
import { reserved, roadAt } from './trails.ts';
import { marketWear } from './workday.ts';
import { mulberry } from './noise.ts';

export type Roof = 'gable' | 'hip' | 'cone' | 'flat' | 'turf';
export interface Style {
  wall: number[]; wallPat: number;       // albedo; 0 plaster, 1 stone, 2 brick, 3 planks, 4 logs, 5 panels, 6 mud
  roof: number[]; roofPat: number;       // 0 tiles, 1 thatch, 2 turf, 3 slate, 4 reed, 5 sheet
  roofKind: Roof; pitch: number;         // radians
  streetGable?:boolean;                    // ridge perpendicular to the doorway
  round: number;                         // share of round huts
  stilts: number;                        // post height under the floor (m)
  size: [number, number];                // footprint width range (m)
  lofts: number;                         // share of houses with a loft storey
  path: number[];                        // trodden ground colour
  fields: number;                        // how much farmland (0..1)
  crops: number[];                       // weights of wheat, greens, ploughed
  stepUp?: number;                       // fall of ground a house may stand across, on a stone base (m; default 2.2)
}
export const STYLES: Record<SiteKind, Style> = {
  coast:   { wall: [0.48, 0.46, 0.41], wallPat: 1, roof: [0.12, 0.18, 0.22], roofPat: 3, roofKind: 'gable', pitch: 0.55, round: 0,    stilts: 0,   size: [5, 8],   lofts: 0.3, path: [0.33, 0.29, 0.22], fields: 0.35, crops: [0.3, 0.6, 0.1] },
  river:   { wall: [0.45, 0.24, 0.14], wallPat: 2, roof: [0.35, 0.28, 0.16], roofPat: 1, roofKind: 'gable', pitch: 0.85, round: 0,    stilts: 0,   size: [5, 8],   lofts: 0.35, path: [0.24, 0.18, 0.12], fields: 1.0, crops: [0.55, 0.25, 0.2] },
  forest:  { wall: [0.26, 0.18, 0.11], wallPat: 4, roof: [0.11, 0.15, 0.06], roofPat: 2, roofKind: 'gable', pitch: 0.7,  round: 0,    stilts: 0, size: [4, 6.5], lofts: 0,   path: [0.16, 0.12, 0.08], fields: 0.1, crops: [0, 1, 0] },
  meadow:  { wall: [0.36, 0.35, 0.32], wallPat: 1, roof: [0.15, 0.19, 0.08], roofPat: 2, roofKind: 'turf',  pitch: 0.45, round: 0,    stilts: 0,   size: [5, 9],   lofts: 0,   path: [0.22, 0.19, 0.14], fields: 0.5, crops: [0.2, 0.3, 0.5] },
  cliff:   { wall: [0.59, 0.53, 0.42], wallPat: 1, roof: [0.08, 0.12, 0.16], roofPat: 3, roofKind: 'hip', pitch: 0.87,    round: 0,    stilts: 0,   size: [4, 7],   lofts: 0.45, path: [0.42, 0.28, 0.17], fields: 0.08, crops: [0.4, 0.3, 0.3], stepUp: 1.5 },
  lake:    { wall: [0.44, 0.37, 0.28], wallPat: 3, roof: [0.20, 0.22, 0.25], roofPat: 3, roofKind: 'hip',   pitch: 0.6,  round: 0,    stilts: 0,   size: [4.5, 7], lofts: 0.25, path: [0.23, 0.19, 0.14], fields: 0.3, crops: [0.3, 0.5, 0.2] },
  machine: { wall: [0.30, 0.31, 0.32], wallPat: 1, roof: [0.28, 0.12, 0.06], roofPat: 0, roofKind: 'gable', pitch: 0.4,  round: 0,    stilts: 0,   size: [4, 7],   lofts: 0.2, path: [0.21, 0.19, 0.17], fields: 0.25, crops: [0.2, 0.5, 0.3] },
  marsh:   { wall: [0.33, 0.26, 0.18], wallPat: 6, roof: [0.40, 0.33, 0.19], roofPat: 4, roofKind: 'cone',  pitch: 0.9,  round: 0.8,  stilts: 0.6, size: [4, 6],   lofts: 0,   path: [0.20, 0.17, 0.12], fields: 0.15, crops: [0, 0.4, 0.6] },
};

/** heading: the direction the front door faces, as an angle in the (s, z) plane. Local frame:
 *  X to the right (width w), Z forward (depth d), front wall at Z = +d/2. */
export interface House { room?: Room; s: number; z: number; heading: number; w: number; d: number; floor: number; ground: number; round: boolean; loft: boolean; stilts: number; seed: number }
export interface Lantern { s: number; z: number; h: number }
export interface Village {
  site: TownSite; style: Style; index: number; green: number;
  houses: House[]; lanes: [number, number][][]; lanterns: Lantern[]; well: [number, number];
  /** ground mask, MASK x MASK texels over a square of 2 * half metres around the site:
   *  R path, G trodden yard and green, B field (type * 64 + id), A roof footprint */
  mask: Uint8Array; half: number;
}

export const MASK = 768;

/** Local house coordinates (X right, Z forward, heading f) to strip (s, z). */
export const localToStrip = (s: number, z: number, f: number, X: number, Z: number): [number, number] =>
  [s + X * Math.sin(f) + Z * Math.cos(f), z - X * Math.cos(f) + Z * Math.sin(f)];
const wrapD = (a: number) => { let d = ((a % CIRC) + CIRC) % CIRC; if (d > CIRC / 2) d -= CIRC; return d; };

// Materials circulate locally. A rebuild can change the cut of the roof
// or replace one skin; the footprint, entrance and town plan never move.
const repairs:Record<SiteKind,[number,number,number[]]>={
  coast:[0,0,[.31,.128,.072]], river:[0,0,[.29,.119,.069]],
  forest:[3,3,[.128,.125,.112]], meadow:[0,1,[.31,.267,.147]],
  cliff:[0,5,[.08,.195,.16]], lake:[1,0,[.257,.117,.065]],
  machine:[2,3,[.16,.174,.18]], marsh:[3,1,[.285,.236,.124]],
};
function cottageStyle(q:House,kind:SiteKind,st:Style):Style{
  const [wallPat,roofPat,roof]=repairs[kind];
  const [a,b,c,d]=[11,47,137,337].map(k=>q.seed*k%1);
  const wall=st.wall.map((tone,i)=>tone*(.77+.28*d)+[.585,.49,.36][i]*(a<.33?.36:.06));
  const roofKind=q.round?'cone':a<.38?'hip':st.roofKind==='turf'&&b>.36?'turf':'gable';
  const pitch=Math.max(.36,Math.min(.91,st.pitch*(.8+.35*c)+(roofKind==='hip'?.052:0)));
  const streetGable=roofKind!=='hip'&&!q.round&&(q.seed*23)%1<(kind==='river'||kind==='forest'?.79:.55);
  return {...st,wall,roofKind,pitch,streetGable,wallPat:a<.33?wallPat:st.wallPat,
    ...(!q.round&&b<.36?{roofPat,roof}:{})};
}

export function layoutVillages(world: WorldData): Village[] {
  return world.towns.map((site, index) => layoutVillage(world, site, index));
}

function layoutVillage(world: WorldData, site: TownSite, index: number): Village {
  const plots=quarters[index];
  const st = STYLES[site.kind], r = mulberry(1000 + index * 77);
  const half = site.r * 1.6, R = site.r;
  const H = (s: number, z: number) => sampleField(world.height, s, z);
  const Wt = (s: number, z: number) => sampleField(world.water, s, z);
  const wet = (s: number, z: number) => Wt(s, z) > H(s, z) + 0.1;
  const slope = (s: number, z: number) => Math.hypot(H(s + DX, z) - H(s - DX, z), H(s, z + DX) - H(s, z - DX)) / (2 * DX);
  const inBand = (z: number) => Math.abs(z) < HW - 40;

  // ---- the green and the lanes ----
  const green = 10 + R * 0.05;
  const lanes: [number, number][][] = [];
  const nl = 3 + (R > 180 ? 1 : 0);
  const a0 = r() * Math.PI * 2;
  for (let k = 0; k < nl && index!==4; k++) {
    let a = a0 + (k + 0.25 * (r() - 0.5)) / nl * Math.PI * 2, s = site.s + Math.cos(a) * green, z = site.z + Math.sin(a) * green;
    const pts: [number, number][] = [[site.s, site.z], [s, z]];
    const len = R * (1.35 + 0.2 * r());
    let turn = 0;
    for (let d = green; d < len; d += 12) {
      turn = turn * 0.7 + (r() - 0.5) * 0.35;
      // lanes bend away from water and steep ground
      let best = a + turn, bestCost = 1e9;
      for (const da of [-0.35, 0, 0.35]) {
        const aa = a + turn + da, ns = s + Math.cos(aa) * 12, nz = site.z + (z - site.z) + Math.sin(aa) * 12;
        const cost = (wet(ns, nz) ? 100 : 0) + slope(ns, nz) * 30 + Math.abs(da) * 2 + (inBand(nz) ? 0 : 100);
        if (cost < bestCost) { bestCost = cost; best = aa; }
      }
      a = best; s += Math.cos(a) * 12; z += Math.sin(a) * 12;
      if (bestCost >= 100) break;
      pts.push([s, z]);
    }
    lanes.push(pts);
  }
  // Do not draw an alley through the hall that will occupy the head of the
  // green. Go around its nearer corner before rejoining the old alignment.
  for(const lane of lanes){
    const [s,z]=lane[1];
    if(z<site.z-9&&Math.abs(s-site.s)<9){
      const side=Math.sign(s-site.s)||1;
      lane.splice(1,1,[site.s+side*15,site.z],[site.s+side*15,site.z-10],[site.s+side*9,site.z-23]);
    }
  }
  // Sample the whole walk, including the ground between two apparently
  // suitable endpoints. No steep tail, hidden water or corner of a warehouse.
  function fit(lane:[number,number][]){
    for(let i=1;i<lane.length;i++){
      const [s,z]=lane[i-1],dx=lane[i][0]-s,dz=lane[i][1]-z;
      const length=Math.hypot(dx,dz),n=Math.ceil(length);
      let prev=H(s,z);
      for(let k=1;k<=n;k++){
        const u=s+dx*k/n,v=z+dz*k/n,y=H(u,v);
        if(Math.abs(y-prev)>.48*length/n||wet(u,v)||plots.some(p=>onPlot(p,u,v,2.7))){
          lane.length=i;
          if(k>4)lane.push([s+dx*(k-2)/n,z+dz*(k-2)/n]);
          return;
        }
        prev=y;
      }
    }
  }
  for(const lane of lanes)fit(lane);
  if(index===0){
    lanes.length=0;
    for(const sign of [-1,1]){
      const u=site.s+sign*52.8;
      lanes.push([[site.s,site.z],[site.s+sign*18,-580],[u,-580],[site.s+sign*113,-580]]);
      lanes.push([[u,-580],[u,-631],[u,-662],[u,-703]]);
      lanes.push([[site.s,-631],[u,-631],[site.s+sign*111,-631]]);
    }
  }
  if(index===2||index===3){
    const {s,z}=site,woods=index===2;
    lanes.length=0;
    for(const sign of [-1,1]){
      const x=(n:number)=>s+sign*n;
      // Pass around the common hall, between the long sheds, then
      // fan out along their doorways rather than ending in a wall.
      lanes.push([[s,z],[x(14),z],[x(12),z-18],[x(6),z-28],[s,z-33]]);
      lanes.push([[s,z-33],[x(19),z-(woods?37:25)],[x(42),z-(woods?26:33)],
        [x(74),z-22],[x(91),z-27],[x(109),z-48],[x(118),z-74]]);
      lanes.push([[x(51),z],[x(51),z+28],[x(59),z+46],[x(68),z+72],[x(88),z+87]]);
    }
    lanes.push([[s,z-33],[s,z-89],[s-3,z-121],[s-9,z-165]]);
    for(const lane of lanes)fit(lane);
  }
  if(index===4){
    // A pair of service streets connects the great courts to the common
    // road. The upper street climbs past the hall to the cut in the rock.
    const {s,z}=site;
    for(const sign of [-1,1]){
      lanes.push([[s,z-49],[s+sign*44,z-52],[s+sign*87,z-49],[s+sign*119,z-51]]);
      lanes.push([[s,z+60],[s+sign*48,z+59],[s+sign*87,z+61],[s+sign*119,z+61]]);
      lanes.push([[s+sign*87,z-49],[s+sign*84,z],[s+sign*87,z+61]]);
    }
    lanes.push([[s-15,z],[s-15,z-31],[s-11,z-49],[s-12,z-79],[s-8,z-98],[s,upperLane(s).z]]);
    lanes.push(Array.from({length:25},(_,i)=>{const u=s+(i-12)*8;return [u,upperLane(u).z];}));
  }
  // short spurs off the lanes, toward back plots
  const spurs: [number, number][][] = [];
  if(index!==4)for (const L of lanes) for (let i = 3; i < L.length - 2; i += 4 + Math.floor(r() * 3)) {
    if (r() < 0.4) continue;
    const [s0, z0] = L[i], [s1, z1] = L[i + 1], a = Math.atan2(z1 - z0, s1 - s0) + (r() < 0.5 ? 1 : -1) * (1.2 + 0.4 * r());
    const pts: [number, number][] = [[s0, z0]];
    let s = s0, z = z0, aa = a;
    for (let d = 0; d < 25 + 30 * r(); d += 10) { aa += (r() - 0.5) * 0.4; s += Math.cos(aa) * 10; z += Math.sin(aa) * 10; if (wet(s, z) || !inBand(z) || plots.some(p=>onPlot(p,s,z,6))) break; pts.push([s, z]); }
    fit(pts);if (pts.length > 1) spurs.push(pts);
  }
  // The common road enters all eight settlements. The court runs the
  // other way out of the green, from the public doorway to the water.
  const end=[-431,-53,site.z+109,-383,-221,-173,-206,-156][index];
  lanes.push([[site.s,site.z-13],[site.s,site.z+green],[site.s,end]]);
  const allPaths = [...lanes.map(p => ({ p, w: 2.6 })), ...spurs.map(p => ({ p, w: 1.7 }))];
  const distToPath = (s: number, z: number) => {
    let best = 1e9;
    for (const { p, w } of allPaths) for (let i = 0; i + 1 < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
      const t = Math.max(0, Math.min(1, ((s - ax) * vx + (z - az) * vz) / (l2 || 1)));
      best = Math.min(best, Math.hypot(s - ax - vx * t, z - az - vz * t) - w / 2);
    }
    return best;
  };

  // ---- houses: along the lanes and spurs, facing them, and around the green ----
  const houses: House[] = [];
  const free = (s: number, z: number, rad: number) => houses.every(h => Math.hypot(wrapD(h.s - s), h.z - z) > rad + Math.hypot(h.w, h.d) / 2 + 1.5);
  const tryHouse = (s: number, z: number, face: number, far: number) => {
    const w = st.size[0] + (st.size[1] - st.size[0]) * r(), d = w * (0.7 + 0.35 * r()), rad = Math.hypot(w, d) / 2;
    if (plots.some(p=>onPlot(p,s,z,rad+1)) || reserved(s,z) || !inBand(z) || Math.hypot(wrapD(s - site.s), z - site.z) > R * far) return false;
    const isRound = r() < st.round;
    const corners = [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2],[0,0]]
      .map(([X,Z])=>localToStrip(s,z,face,X,Z));
    // A centre outside the road reserve is not enough for a rotated cottage.
    if(corners.some(([u,v])=>Math.abs(roadAt(u)-v)<3.2))return false;
    const gs = corners.map(([cs, cz]) => H(cs, cz));
    const waterAt = corners.some(([cs, cz]) => wet(cs, cz));
    if (waterAt && site.kind !== 'lake' && site.kind !== 'marsh') return false;
    if (Math.max(...gs) - Math.min(...gs) > (st.stepUp ?? 2.2)) return false;
    if (distToPath(s, z) < rad || !free(s, z, rad)) return false;
    let stilts = st.stilts, floor = Math.max(...gs) + 0.2;
    if (waterAt) { const wl = Math.max(...corners.map(([cs, cz]) => Wt(cs, cz))); stilts = Math.max(stilts, wl + 1.1 - floor + 0.2); floor = Math.max(floor, wl + 1.1); }
    houses.push({ s, z, heading: face, w: isRound ? d : w, d, floor: floor + stilts, ground: Math.min(...gs), round: isRound, loft: r() < st.lofts, stilts, seed: r() });
    return true;
  };
  if(index===4){
    for(let i=-9;i<=9;i++){
      const s=site.s+i*10+(r()-.5)*1.4,front=upperLane(s);
      const tilt=Math.atan2(upperLane(s+1).z-upperLane(s-1).z,2);
      tryHouse(s,front.z-7.7-r(),Math.PI/2+tilt,1.4);
    }
  }
  for (const { p, w } of allPaths) {
    for (let i = 1; i + 1 < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], a = Math.atan2(bz - az, bx - ax), seg = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < seg; t += 7 + 7 * r()) {
        for (const side of [1, -1]) {
          if (r() < 0.35) continue;
          const set = w / 2 + 2.5 + 3 * r() + st.size[1] * 0.4;
          const s = ax + Math.cos(a) * t - Math.sin(a) * side * set, z = az + Math.sin(a) * t + Math.cos(a) * side * set;
          const dc = Math.hypot(wrapD(s - site.s), z - site.z);
          if (r() > 1.15 - dc / R * 0.75) continue;          // thinner toward the edge of the village
          tryHouse(s, z, a + (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5) * 0.35, 0.95);   // facing the lane
        }
      }
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = r() * Math.PI * 2, d = green + 6 + 5 * r();
    tryHouse(site.s + Math.cos(a) * d, site.z + Math.sin(a) * d, a + Math.PI + (r() - 0.5) * 0.3, 1);   // facing the green
  }

  // Small cottages backing the return lanes leave the yard in front of
  // each byre open. Use the same corner and road checks as the outer plots.
  if(index===2||index===3)for(const side of [-1,1]){
    for(const [u,v] of [[23,19],[36,16],[62,15],[76,11],[88,15],[102,18],[90,-9],[106,-13],[7,-117]]){
      tryHouse(site.s+u*side,site.z+v,(v>0?-1:1)*Math.PI/2+.12*side,1);
    }
  }
  for(const q of houses){
    // A stilt house on a steep bank needs its stair on the high side. Round
    // walls can turn freely without changing the outline or touching a lane.
    const doorstep=(angle:number)=>localToStrip(q.s,q.z,angle,0,q.d/2+1.35);
    if(q.round&&q.floor-H(...doorstep(q.heading))>1.55&&H(...doorstep(q.heading+Math.PI))<q.floor-.16)q.heading+=Math.PI;
    const style=cottageStyle(q,site.kind,st);
    q.room=household(q,'cottage',H(...doorstep(q.heading)),style);
    // A longer stair on the low bank ends farther down the slope.
    // Fit its last riser against that ground, not a point under the run.
    for(let i=0;i<4;i++){
      const end=q.room.fit!.steps.at(-1)!;
      const landing=H(...localToStrip(q.s,q.z,q.heading,0,end[5]+.056));
      if(q.floor+end[3]-landing<.264)break;
      q.room=household(q,'cottage',landing,style);
    }
  }
  // One recognisable public door at the head of every green. The interior is
  // part of the street, with the same floor in the renderer and controller.
  const names = ['The Linden Guesthouse','Millers’ Hall','The Timber House','The Shepherds’ Hearth',
    'Hall of the Locks','The Charter Library','Quarry Guild','The Boat House'];
  const ps=site.s, pz=site.z-17, floor=H(ps,pz)+0.18;
  for(let j=houses.length-1;j>=0;j--) if(Math.hypot(houses[j].s-ps,houses[j].z-pz)<14) houses.splice(j,1);
  houses.push({s:ps,z:pz,heading:Math.PI/2,w:10,d:8,floor,ground:floor-.45,round:false,loft:false,stilts:0,seed:.314,
    room:furnished(names[index],st.pitch,st.roofKind==='hip')});
  const home=homes[index], level=H(home.s,home.z)+.18;
  for(let j=houses.length-1;j>=0;j--){
    const h=houses[j],r=Math.hypot(h.w,h.d)*.5;
    if(Math.abs(h.s-home.s)<5.6+r&&h.z+r>home.z-4.6&&h.z-r<site.z)houses.splice(j,1);
  }
  houses.push({s:home.s,z:home.z,heading:Math.PI/2,w:10,d:8,floor:level,ground:level-.45,
    round:false,loft:false,stilts:0,seed:.782,room:furnished(home.name,st.pitch,st.roofKind==='hip',true,index)});
  allPaths.push({p:[[home.s,home.z+4],[home.s,site.z]],w:1.95});

  // ---- lanterns: at the green and now and then along the lanes ----
  const lanterns: Lantern[] = [];
  for (let k = 0; k < 4; k++) { const a = a0 + (k + 0.5) / 4 * Math.PI * 2; const s = site.s + Math.cos(a) * (green + 1), z = site.z + Math.sin(a) * (green + 1); lanterns.push({ s, z, h: H(s, z) }); }
  for (const L of lanes) for (let i = 3; i < L.length - 1; i += 3) {
    if (Math.hypot(wrapD(L[i][0] - site.s), L[i][1] - site.z) > R * 0.9) break;
    const [ax, az] = L[i], [bx, bz] = L[i + 1], a = Math.atan2(bz - az, bx - ax), side = i % 2 ? 1 : -1;
    const s = ax - Math.sin(a) * side * 2.2, z = az + Math.cos(a) * side * 2.2; lanterns.push({ s, z, h: H(s, z) });
  }

  // ---- the ground mask ----
  const mask = new Uint8Array(MASK * MASK * 4), tx = (2 * half) / MASK;
  const toTex = (s: number, z: number) => [(wrapD(s - site.s) + half) / tx - 0.5, (z - site.z + half) / tx - 0.5];
  const paint = (c: number, minS: number, maxS: number, minZ: number, maxZ: number, f: (s: number, z: number) => number) => {
    const [x0, y0] = toTex(minS, minZ), [x1, y1] = toTex(maxS, maxZ);
    for (let y = Math.max(1, Math.floor(y0)); y <= Math.min(MASK - 2, Math.ceil(y1)); y++) for (let x = Math.max(1, Math.floor(x0)); x <= Math.min(MASK - 2, Math.ceil(x1)); x++) {
      const s = site.s - half + (x + 0.5) * tx, z = site.z - half + (y + 0.5) * tx, v = f(s, z);
      const o = (y * MASK + x) * 4 + c; if (v > mask[o]) mask[o] = v;
    }
  };
  const soft = (dist: number, edge: number) => Math.round(255 * Math.min(1, Math.max(0, (edge - dist) / edge + 0.5)));
  // fields first: strips in the open country around the village, aligned with the nearest lane
  if (st.fields > 0) {
    let id = 1;
    const nf = Math.round(40 * st.fields);
    for (let k = 0; k < nf * 3 && id <= nf; k++) {
      const a = r() * Math.PI * 2, dd = R * (0.75 + 0.75 * r());
      const cs = site.s + Math.cos(a) * dd, cz = site.z + Math.sin(a) * dd;
      if (!inBand(cz) || wet(cs, cz) || slope(cs, cz) > 0.14 || distToPath(cs, cz) < 6) continue;
      // nearest lane direction
      let dir = 0, bd = 1e9;
      for (const L of lanes) for (let i = 0; i + 1 < L.length; i++) { const d = Math.hypot(wrapD(L[i][0] - cs), L[i][1] - cz); if (d < bd) { bd = d; dir = Math.atan2(L[i + 1][1] - L[i][1], L[i + 1][0] - L[i][0]); } }
      const fw = 14 + 18 * r(), fl = 35 + 45 * r(), ca = Math.cos(dir), sa = Math.sin(dir);
      const pick = r() * (st.crops[0] + st.crops[1] + st.crops[2]), type = pick < st.crops[0] ? 1 : pick < st.crops[0] + st.crops[1] ? 2 : 3;
      const ext = (fw + fl) / 2 + 2, code = type * 64 + (id & 63);
      paint(2, cs - ext, cs + ext, cz - ext, cz + ext, (s, z) => {
        const ds = wrapD(s - cs), dz = z - cz, u = ds * ca + dz * sa, v = -ds * sa + dz * ca;
        if (Math.abs(u) > fl / 2 || Math.abs(v) > fw / 2 || Math.abs(roadAt(s)-z)<3 || wet(s, z) || slope(s, z) > 0.2) return 0;
        return code;
      });
      id++;
    }
    // fields under lanes and houses are cleared below
  }
  // green
  paint(1, site.s - green - 3, site.s + green + 3, site.z - green - 3, site.z + green + 3, (s, z) => soft(Math.hypot(wrapD(s - site.s), z - site.z) - green, 2.5));
  paint(0,site.s-13,site.s+13,site.z-9,site.z+5,(s,z)=>soft(marketWear(s-site.s,z-site.z),.94));
  // paths
  for (const { p, w } of allPaths) for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], m = w + 2;
    paint(0, Math.min(ax, bx) - m, Math.max(ax, bx) + m, Math.min(az, bz) - m, Math.max(az, bz) + m, (s, z) => {
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = Math.max(0, Math.min(1, ((s - ax) * vx + (z - az) * vz) / (l2 || 1)));
      const d = Math.hypot(s - ax - vx * t, z - az - vz * t) - w / 2;
      return soft(d, 0.9);
    });
  }
  // house footprints and their trodden yards
  for (const h of houses) {
    const ext = Math.hypot(h.w, h.d) / 2 + 4, ca = Math.cos(h.heading), sa = Math.sin(h.heading);
    paint(3, h.s - ext, h.s + ext, h.z - ext, h.z + ext, (s, z) => { const ds = wrapD(s - h.s), dz = z - h.z, u = ds * ca + dz * sa, v = -ds * sa + dz * ca; return h.round ? soft(Math.hypot(u, v) - h.w / 2, 0.6) : soft(Math.max(Math.abs(u) - h.d / 2, Math.abs(v) - h.w / 2), 0.6); });
    paint(1, h.s - ext, h.s + ext, h.z - ext, h.z + ext, (s, z) => { const ds = wrapD(s - h.s), dz = z - h.z, u = ds * ca + dz * sa, v = -ds * sa + dz * ca; return Math.round(soft(Math.max(Math.abs(u) - h.d / 2 - 2.5, Math.abs(v) - h.w / 2 - 2), 2) * 0.55); });
  }
  for(const p of plots){
    const a=p.w/2,b=p.d/2;
    for(const c of [1,3])paint(c,p.s-a-4,p.s+a+4,p.z-b-4,p.z+b+4,(s,z)=>{
      const margin=Math.max(Math.abs(s-p.s)-a,Math.abs(z-p.z)-b);
      return soft(margin-(c===1?2.2:0),c===1?2:.66);
    });
  }
  // Lane posts predate the final house lots. Reserve room for the arm and
  // lantern too, including on the oblique streets of the smaller villages.
  for (let j = lanterns.length - 1; j >= 0; j--) {
    const { s, z } = lanterns[j];
    const crossesHouse = houses.some(h => {
      const [x, y] = roomLocal(h, s, z);
      return Math.abs(x) < h.w / 2 + 1.2 && Math.abs(y) < h.d / 2 + 1.2;
    });
    if (crossesHouse || plots.some(p => onPlot(p, s, z, 1))) lanterns.splice(j, 1);
  }
  // no crops under paths, yards or roofs
  for (let i = 0; i < MASK * MASK; i++) if (mask[i * 4] > 40 || mask[i * 4 + 1] > 60 || mask[i * 4 + 3] > 20) mask[i * 4 + 2] = 0;

  return { site, style: st, index, green, houses, lanes: allPaths.map(x => x.p), lanterns, well: [site.s-5.8, site.z+2], mask, half };
}

/** Ground mask at (s, z) as [path, yard, field code, roof], 0..255, or null outside every village. */
export function villageMaskAt(vs: Village[], s: number, z: number): [number, number, number, number] | null {
  const ri = Math.floor((((s % CIRC) + CIRC) % CIRC) / REGION_LEN) % vs.length, v = vs[ri];
  if (!v) return null;
  const tx = (2 * v.half) / MASK, x = Math.floor((wrapD(s - v.site.s) + v.half) / tx), y = Math.floor((z - v.site.z + v.half) / tx);
  if (x < 0 || y < 0 || x >= MASK || y >= MASK) return null;
  const o = (y * MASK + x) * 4;
  return [v.mask[o], v.mask[o + 1], v.mask[o + 2], v.mask[o + 3]];
}

/** May a tree (or a rock) stand at (s, z)? Not on paths, yards, roofs or fields; few inside
 *  a village except the forest village, which lives among its trees. */
export function villageAllows(vs: Village[], s: number, z: number, what: 'tree' | 'rock', rnd: number) {
  const m = villageMaskAt(vs, s, z);
  if (!m) return true;
  if (m[0] > 20 || m[1] > 30 || m[3] > 5 || m[2] > 0) return false;
  const v = vs[Math.floor((((s % CIRC) + CIRC) % CIRC) / REGION_LEN) % vs.length];
  const d = Math.hypot(wrapD(s - v.site.s), z - v.site.z) / v.site.r;
  if (what === 'rock') return d > 1.1 || rnd < 0.1;
  if (v.site.kind === 'forest') return true;
  return d > 0.9 || rnd < 0.15 * d;   // a few garden and orchard trees
}
