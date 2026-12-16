// Village buildings: small houses built per culture (src/ring/villages.ts), a well on the
// green and oil lanterns, merged into one static mesh bent onto the ring on the CPU. Walls,
// roofs and windows are patterned in the shader; windows and lanterns light up at night, so
// from the far side a village reads as a faint cluster of warm points.
import * as THREE from 'three/webgpu';
import { dFdx, dFdy, cross, normalViewGeometry, positionView, attribute, vec3, vec2, float, int, varying, normalize, mix, smoothstep, fract, floor, abs, sin, max, min, length, positionWorld, cameraPosition, dot, select, hash, round, clamp, step, texture, uniform, uniformArray } from 'three/tsl';
import { Builder, nearKey, CLOTH, EMBER, WICK, FRONT, GLASS, GLOW, JOINERY, ROOF, STONE, CALCITE, KARST, EARTH, WALL, WOOD } from './masonry-kit.ts';
import { hangCloth } from './cloth.ts';
import { hearths } from './hearths.ts';
import { shuttle } from './shuttles.ts';
import { well } from './wells.ts';
import { windlass } from './workshop.ts';
import { WEAVE,RUNNER } from './weavings.ts';
import { vault } from '../ring/formations.ts';
import { WEAVE_LAYER, KARST_LAYER, EARTH_LAYER, FISSURE_LAYER } from './surfaces.ts';
import { interior } from './interiors.ts';
import { ambient } from './light.ts';
import { R, CIRC,stripToWorld } from '../ring/const.ts';
import { REGION_LEN } from '../ring/regions.ts';
import { furnish } from './household.ts';
import { CEILING, DOOR, LINTEL, craftAt, roomLamp, lampKey } from '../ring/rooms.ts';
import type { softContacts } from './shadows.ts';
import type { Chime } from '../ring/masonry.ts';
import { localToStrip, type Village, type House } from '../ring/villages.ts';

// Night light. Every lantern, door lamp and lit window lights the ground around it; the light
// is worked out once on the CPU into a small map per village (RG: lamps, window spill) that the
// ground, the houses, the grass and the people read at night. Which windows are lit is decided
// in the house shader by a hash of the wall's seed; hashU repeats that hash exactly, so each
// pool of light lies under a window that glows.
export const hashU = (x: number) => {   // three's TSL hash (PCG) on the float truncated to uint
  let st = (Math.trunc(x) >>> 0); st = (Math.imul(st, 747796405) + 2891336453) >>> 0;
  const w = Math.imul(((st >>> ((st >>> 28) + 4)) ^ st) >>> 0, 277803737) >>> 0;
  return (((w >>> 22) ^ w) >>> 0) / 4294967296;
};
const WIN_LIT = 0.7;   // share of windows lit at night
interface Light { s: number; z: number; y: number; ns: number; nz: number; I: number; win: boolean }
const LM = 256;        // light map texels per side (the village mask's square)

// Public rooms have actual openings and two faces to the masonry. The outside keeps the
// settlement's material; the inside is limewashed above a darker, washable dado. The
// mullions keep a body (and the orbit camera) inside the existing solid side-wall plane.
function publicShell(B: Builder, h: House, wallC: number[], pat: number, base: number) {
  const x = h.w/2, z = h.d/2, fl = h.floor, top = fl+CEILING, t = .16;
  const oak = [.21,.135,.077], reveal = [.37,.30,.21];
  const wash = wallC.map((v,i)=>v*.43+[.37,.33,.26][i]);
  const dado = wallC.map((v,i)=>v*.20+[.10,.135,.13][i]);
  // Each run is horizontal in wall space; UVs stay in metres across panel boundaries.
  function run(cx:number,cz:number,dx:number,dz:number,nx:number,nz:number,a:number,b:number,low:number,high:number) {
    const face = (inset:number,l:number,u:number,color:number[],code:number) => {
      if (u<=l) return;
      const X = cx-nx*inset, Z = cz-nz*inset;
      // Double-sided material flips back-face normals. Wind each skin toward its own normal.
      const flip = (dx*nz-dz*nx)*(inset?-1:1)<0, i=flip?b:a, j=flip?a:b;
      B.quad([[X+dx*i,fl+l,Z+dz*i],[X+dx*j,fl+l,Z+dz*j],[X+dx*j,fl+u,Z+dz*j],[X+dx*i,fl+u,Z+dz*i]],
        [[i,l],[j,l],[j,u],[i,u]], [inset?-nx:nx,0,inset?-nz:nz],color,code);
    };
    face(0,low,high,wallC,WALL+8*pat); // zero facade length: no synthetic windows or light pools
    face(t,Math.max(0,low),Math.min(.86,high),dado,WALL+8*(pat===1?1:3));
    face(t,Math.max(.86,low),high,wash,WALL+8*(pat===3||pat===4?pat:pat===2?2:6));
    face(t+.012,Math.max(low,.84),Math.min(high,.89),oak,WOOD);
  }
  const foot = base-fl, sill=1.05, head=2.50, middle=-.28, a=middle-.96,b=middle+.96;
  run(0,-z,-1,0,0,-1,-x,x,foot,CEILING);
  for (const [l,r] of [[-x,-DOOR],[DOOR,x]]) run(0,z,1,0,0,1,l,r,foot,CEILING);
  for (const side of [-1,1]) {
    const panel = (l:number,r:number,lo:number,hi:number)=>run(side*x,0,0,1,side,0,l,r,lo,hi);
    panel(-z,a,foot,CEILING); panel(b,z,foot,CEILING); panel(a,b,foot,sill); panel(a,b,head,CEILING);
    const box = (inset:number,out:number,lo:number,hi:number,l:number,r:number,c:number[])=>{
      const u=side*(x-inset),v=side*(x+out);
      B.box(Math.min(u,v),Math.max(u,v),fl+lo,fl+hi,l,r,c,JOINERY);
    };
    box(.29,.09,sill-.09,sill+.04,a-.13,b+.13,reveal);
    box(.21,.045,head-.02,head+.10,a-.12,b+.12,oak);
    for(const centre of [a,b]) box(.19,.025,sill,head,centre-.05,centre+.05,oak);
    for(const centre of [middle-.32,middle+.32]) box(.09,-.05,sill,head,centre-.027,centre+.027,oak);
    box(.105,-.045,head-.37,head-.33,a,b,oak);
    for (const end of [-1,1]) {
      const u=side*(x-t-.085),v=side*(x-t), j=end*(z-t-.10),k=end*(z-t);
      B.box(Math.min(u,v),Math.max(u,v),fl,top,Math.min(j,k),Math.max(j,k),oak,JOINERY);
    }
  }
}

// A public room should tell you what people do here before the place caption appears.
function tradeWall(B: Builder, kind: string, fl: number, back: number, wallC: number[]) {
  const wood=[.22,.145,.086], linen=[.63,.54,.38], red=[.43,.16,.09], ink=[.12,.15,.14];
  // Flat marks and cut silhouettes in the plane of the work wall; no texture atlas or text.
  const panel=(points:number[][],depth:number,color:number[])=>{
    const p=points.map(([x,y])=>[x,fl+y,back+depth]), n=[0,0,1];
    for(let i=1;i<p.length-1;i++) B.tri([p[0],p[i],p[i+1]],[points[0],points[i],points[i+1]],n,color,STONE);
  };
  const line=(x:number,y:number,ex:number,ey:number,width:number,depth:number,color:number[])=>{
    const d=Math.hypot(ex-x,ey-y), u=(ey-y)*width/(2*d),v=(x-ex)*width/(2*d);
    panel([[x+u,y+v],[ex+u,ey+v],[ex-u,ey-v],[x-u,y-v]],depth,color);
  };
  if(kind==='river' || kind==='machine') {
    // Staff with high-water witness marks beside a pinned sectional survey. At the gauge
    // room the profile is stepped: it is the housing of a machine rather than a riverbed.
    B.box(-1.07,-.84,fl+1.14,fl+2.57,back,back+.065,linen,JOINERY);
    for(let i=0;i<15;i++) line(-1.055,1.20+i*.09,i%5===0?-.855:-.959,1.20+i*.09,.018,.069,i%5===0?red:ink);
    B.box(-.67,1.13,fl+1.29,fl+2.34,back,back+.055,wood,JOINERY);
    panel([[-.57,1.40],[1,1.37],[1.04,2.24],[-.55,2.27]],.064,[.59,.52,.37]);
    const bed=kind==='river'?[1.99,1.93,1.81,1.65,1.62,1.72,1.84,2.02]:[1.96,1.96,1.72,1.72,1.57,1.57,1.94,1.94];
    for(let i=0;i<bed.length-1;i++) line(-.45+i*.192,bed[i],-.45+(i+1)*.192,bed[i+1],.022,.068,ink);
    line(-.43,1.88,.85,1.88,.012,.071,red); line(-.44,2.12,-.09,2.12,.027,.071,ink);
    for(const u of [-.51,.975]) B.box(u,u+.035,fl+2.18,fl+2.22,back+.066,back+.087,ink,STONE);
  } else if(kind==='meadow' || kind==='cliff') {
    B.box(-1.25,1.25,fl+2.15,fl+2.21,back,back+.18,wood,JOINERY);
    for(let k=0;k<4;k++) {
      const dye=[linen,red,wallC,[.17,.25,.30]][k], left=-1.05+k*.54, low=1.16+(k%3)*.13;
      for(let j=0;j<5;j++) {
        const u=left+j*.084, v=u+.084, y=(i:number)=>low+.024*Math.cos(i*2.2+k), depth=(i:number)=>back+.19+.023*Math.sin(i*2+k);
        B.quad([[u,fl+y(j),depth(j)],[v,fl+y(j+1),depth(j+1)],[v,fl+2.19,depth(j+1)],[u,fl+2.19,depth(j)]],
          [[0,0],[.084,0],[.084,1],[0,1]],[0,0,1],dye.map(c=>c*(.86+.12*Math.cos(j*2+k))),STONE);
      }
    }
  } else {
    B.box(-1.07,1.07,fl+2.12,fl+2.20,back,back+.11,wood,JOINERY);
    // Beyond pole depth, the boat crew lowers a marked line and plummet instead.
    // Hang it off the third peg, with a loose end whose bindings can be read at arm's length.
    if(kind==='lake') {
      const rope=[.55,.405,.235], x=.61;
      B.box(x-.04,x+.04,fl+2.18,fl+2.29,back+.06,back+.22,wood,JOINERY);
      for(let j=0;j<3;j++) {
        const at=(i:number)=>{const a=i*Math.PI/8; return [x+(.145+j*.029)*Math.sin(a)*(1.0-.28*Math.cos(a))+j*.012,
          2.24-(.34+j*.031)*(1-Math.cos(a))];};
        for(let i=0;i<16;i++){const a=at(i),b=at(i+1);line(a[0],a[1],b[0],b[1],.031,.23+j*.006,rope);}
      }
      line(x+.17,1.80,x+.24,1.46,.028,.254,rope); line(x+.24,1.46,x+.24,1.22,.028,.254,rope);
      for(let j=0;j<2;j++) line(x+.22,1.39+j*.06,x+.26,1.39+j*.06,.024,.26,red);
      panel([[x+.24,1.24],[x+.32,1.12],[x+.285,1.00],[x+.19,1.02],[x+.16,1.12]],.255,ink);
      panel([[x+.24,1.24],[x+.32,1.12],[x+.285,1.00],[x+.24,1.11]],.258,[.26,.26,.22]);
    }
    for(let k=0;k<(kind==='lake'?2:3);k++) {
      const u=-.69+k*.66, lean=(k-1)*.072;
      line(u+lean,1.26,u,2.59,.041,.15,wood);
      if(kind==='coast') { // tapered oar blades, wider at the tip than the throat
        panel([[u+lean-.085,1.12],[u+lean+.065,1.12],[u+lean+.103,1.23],[u+.067,1.62],[u+.019,1.79],[u-.017,1.78],[u+lean-.095,1.40]],.155,[.39,.245,.116]);
        line(u+lean,1.19,u,1.76,.014,.158,wood);
      } else { // graduated poles and their weighted sounding shoes
        for(let j=0;j<4;j++) line(u+lean-.033,1.39+j*.14,u+lean+.033,1.39+j*.14,.023,.16,j%2?linen:red);
        B.box(u+lean-.046,u+lean+.046,fl+1.12,fl+1.31,back+.105,back+.179,ink,STONE);
      }
    }
  }
}

function house(B: Builder, h: House, v: Village, rnd: () => number, lights: Light[],flues:number[]) {
  const st = h.room?.fit?.style??v.style, f = h.heading;
  B.at(h.s, h.z, f);
  const tint = 0.88 + 0.24 * rnd(), wallC = st.wall.map(x => x * tint), roofC = st.roof.map(x => x * (0.85 + 0.3 * rnd()));
  const wood = [0.20, 0.14, 0.09], stone = [0.32, 0.31, 0.29];
  const wallCode = (k: number) => k + 8 * st.wallPat, roofCode = ROOF + 8 * st.roofPat;
  const fl = h.floor, base = h.stilts > 0 ? fl : h.ground - 0.5, wh = CEILING, top = fl + wh;   // cottages: low walls, big roofs
  // a lamp by the door of most houses
  const doorLamp = (X: number, Z: number) => {
    if (hashU(h.seed * 9.7e5) > 0.65) return;
    B.box(X - 0.04, X + 0.04, fl + 2.3, fl + 2.38, Z - 0.02, Z + 0.24, [0.17, 0.12, 0.08], WOOD);
    B.box(X - 0.1, X + 0.1, fl + 1.95, fl + 2.25, Z + 0.1, Z + 0.3, [0.9, 0.75, 0.45], GLOW);
    const [ls, lz] = localToStrip(h.s, h.z, f, X, Z + 0.2);
    lights.push({ s: ls, z: lz, y: fl + 2.1, ns: 0, nz: 0, I: 0.55, win: false });
  };
  // stilts and the deck they carry
  if (h.stilts > 0) {
    const px = h.round ? h.w / 2 * 0.7 : h.w / 2 - 0.3, pz = h.round ? h.w / 2 * 0.7 : h.d / 2 - 0.3;
    for (const [x, z] of [[-px, -pz], [px, -pz], [px, pz], [-px, pz], [0, -pz], [0, pz]]) B.box(x - 0.13, x + 0.13, h.ground - 1.5, fl, z - 0.13, z + 0.13, wood, WOOD);
  }
  const simple=h.room!.fit;
  if(simple){
    furnish(B,h,wallC,wallCode(WALL));
    doorLamp(simple.door+.26,simple.front);
  }
  if(h.round){
    const rr=h.w/2;
    // cone roof of reed or thatch
    const ro = rr + 0.6, apex = top + ro * Math.tan(st.pitch), n = 14;
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2, sl = Math.hypot(ro, apex - top);
      const nn = [Math.cos(am) * Math.sin(st.pitch), Math.cos(st.pitch), Math.sin(am) * Math.sin(st.pitch)];
      B.tri([[Math.cos(a0) * ro, top - 0.25, Math.sin(a0) * ro], [Math.cos(a1) * ro, top - 0.25, Math.sin(a1) * ro], [0, apex, 0]], [[a0 * ro, 0], [a1 * ro, 0], [am * ro, sl]], nn, roofC, roofCode);
    }
    return;
  }
  const w=h.w,d=h.d;
  const welcome = h.room?.domestic ? [.043,.245,.146] : [.57,.259,.051];
  if (!simple && h.room) {
    const z = d/2, x = w/2, linen = [0.58,0.54,0.39];
    B.room=h;
    publicShell(B,h,wallC,st.wallPat,base);
    B.box(-x,x,fl-0.35,fl,-z,z,[.29,.212,.146],JOINERY);
    B.box(-DOOR,DOOR,fl+LINTEL,top,z-0.17,z,wood,JOINERY);
    B.quad([[-DOOR,fl+LINTEL,z-.17],[DOOR,fl+LINTEL,z-.17],[DOOR,fl+LINTEL,z],[-DOOR,fl+LINTEL,z]],
      [[0,0],[2*DOOR,0],[2*DOOR,.17],[0,.17]],[0,-1,0],wood,JOINERY);
    for (const side of [-1,1]) { const a = side*DOOR; B.box(a-0.07,a+0.07,fl,fl+LINTEL,z-0.18,z+0.09,wood,WOOD); }
    // Seen along the street: a green or ochre cloth with an undyed foot.
    B.box(DOOR+0.24,DOOR+0.32,fl+2.3,fl+2.39,z,z+0.9,wood,WOOD);
    B.box(DOOR+0.25,DOOR+0.3,fl+1.77,fl+2.31,z+0.22,z+0.83,welcome,WOOD);
    B.box(DOOR+0.245,DOOR+0.305,fl+1.72,fl+1.8,z+0.22,z+0.83,linen,WOOD);
    // Open folio on the writing desk, clasp and a second register on the chest.
    if(!h.room.domestic)for(const [x,y,zz] of [[4.36,.815,-2.98]]){
      B.box(x-.36,x+.36,fl+y,fl+y+.054,zz-.23,zz+.23,[.18,.04,.022],WOOD);
      for(const sign of [-1,1]){
        const u=x+sign*.173;
        B.box(u-.163,u+.163,fl+y+.053,fl+y+.073,zz-.211,zz+.211,[.73,.58,.32],WOOD);
        for(let j=0;j<6;j++)B.box(u-.12,u+.11,fl+y+.073,fl+y+.075,zz-.14+j*.051,zz-.132+j*.051,[.16,.1,.04],WOOD);
      }
    }
    // Table and bench tops on trestles; chest with two straps. Keep the aisle open.
    for (const [i,[a,b,,y,c,d1]] of h.room.furniture.entries()) {
      if(h.room.domestic && i!==1)continue;
      B.box(a,b,fl+(i===2?0:y-0.1),fl+y,c,d1,wood,WOOD);
      if (i<2) for (const u of [a+0.08,b-0.18]) for (const v of [c+0.08,d1-0.18]) B.box(u,u+0.09,fl,fl+y-0.1,v,v+0.09,wood,WOOD);
      if (i===1) {
        B.box(a+.12,b-.12,fl+.24,fl+.31,c+.18,d1-.18,[.24,.16,.10],JOINERY);
        B.box(a+.07,b-.07,fl+y-.17,fl+y-.10,d1-.12,d1-.05,wood,JOINERY);
      }
      if (i===2) {
        B.box(a-.015,b+.015,fl+y-.12,fl+y,c-.015,d1+.015,[.27,.18,.105],JOINERY);
        B.box(a+.19,b-.19,fl+y-.19,fl+y-.099,d1+.016,d1+.04,[.22,.15,.07],STONE);
      }
      if (i===2) for (const v of [c+0.23,d1-0.26]) B.box(a-0.01,b+0.01,fl+0.02,fl+y+0.01,v,v+0.045,stone,STONE);
    }
    // A runner gives the door a clear sightline; each keeper has different work on the back wall.
    const rugEnd = z-.42, rugStart = -z+1.27;
    const rugColor=[[.11,.235,.271],[.384,.081,.038],[.246,.13,.054],[.41,.16,.052],[.063,.123,.23],[.057,.22,.156],[.296,.094,.061],[.282,.216,.094]][v.index];
    B.quad([[-.65,fl+.014,rugEnd],[.65,fl+.014,rugEnd],[.65,fl+.014,rugStart],[-.65,fl+.014,rugStart]],
      [[0,0],[1.30,0],[1.30,rugEnd-rugStart],[0,rugEnd-rugStart]],[0,1,0],rugColor,CLOTH,rugEnd-rugStart);
    if(h.room.domestic){
      lights.push({s:h.s-3.5,z:h.z-2.78,y:fl+.65,ns:0,nz:0,I:.084,win:false});
      // The household pages have a hanging rack instead of a public chart.
    }else if(v.site.kind==='coast'){
      // Leave the centre of the back wall free for the survey the player hangs.
      // The bell itself occupies the dresser beside the empty frame.
    }else tradeWall(B,v.site.kind,fl,-z+.18,wallC);
    const shelf = -z+0.68;
    B.cyl(-0.85,shelf,0.125,fl+0.92,fl+1.14,10,welcome,WOOD);
    B.cyl(-0.85,shelf,0.068,fl+1.14,fl+1.20,10,welcome,WOOD);
    // Two leaves meet at the lower binding. A stripe of leather remains visible below the paper.
    B.box(-.47,.34,fl+.92,fl+.945,shelf-.21,shelf+.21,[.18,.08,.044],JOINERY);
    for (const side of [-1,1]) {
      const spine=-.065, edge=spine+side*.38;
      B.quad([[spine,fl+.952,shelf-.19],[edge,fl+.979,shelf-.19],[edge,fl+.979,shelf+.19],[spine,fl+.952,shelf+.19]],
        [[0,0],[.38,0],[.38,.38],[0,.38]],[0,1,0],linen,STONE);
    }
    // Short ruled entries follow the pitch of each leaf: a ledger rather than a blank block.
    for(const side of [-1,1]) for(let i=0;i<5;i++) {
      const x1=.053, x2=.20+.048*((2*i+(side+1))%3), z0=shelf-.142+i*.059;
      const point=(t:number,z:number)=>[-.065+side*t,fl+.955+t*.027/.38,z];
      B.quad([point(x1,z0),point(x2,z0),point(x2,z0+.010),point(x1,z0+.010)],[[0,0],[1,0],[1,1],[0,1]],[0,1,0],[.26,.22,.17],STONE);
    }
    // Lantern foot and pierced cap surround a small light, rather than one luminous block.
    const brass=[.29,.19,.081];
    B.box(.84,1.08,fl+.92,fl+.97,shelf-.11,shelf+.11,brass,JOINERY);
    B.box(.90,1.02,fl+.97,fl+1.18,shelf-.057,shelf+.057,[.83,.68,.40],WICK);
    B.box(.86,1.06,fl+1.18,fl+1.225,shelf-.095,shelf+.095,brass,JOINERY);
    for (const u of [.875,1.025]) B.box(u,u+.018,fl+.96,fl+1.20,shelf+.066,shelf+.084,brass,JOINERY);
    B.quad([[-x,top,-z],[x,top,-z],[x,top,z],[-x,top,z]],[[0,0],[w,0],[w,d],[0,d]],[0,-1,0],wood,WOOD);
    for (const u of [-w/4,w/4]) {
      B.box(u-.07,u+.07,top-.12,top,-z,z,wood,WOOD);
      // The standard box omits its bottom; an exposed joist needs its soffit.
      B.quad([[u-.07,top-.12,-z],[u+.07,top-.12,-z],[u+.07,top-.12,z],[u-.07,top-.12,z]],
        [[0,0],[.14,0],[.14,d],[0,d]],[0,-1,0],wood,JOINERY);
    }
    B.room=undefined;
  }
  // Local builders share a jointing pattern, not a uniformly coloured wall.
  // Give the ground storey a stone footing and a shadow line under the eaves.
  const oak=[.128,.068,.036],lime=[.61,.52,.374],lintel=v.index===2||v.index===1?oak:stone;
  const paint=[[.089,.208,.244],[.314,.119,.063],[.166,.194,.059],[.26,.157,.098],[.106,.164,.23],[.083,.199,.168],[.257,.13,.085],[.111,.171,.172]][v.index];
  const zz=d/2,xx=w/2;
  for(const k of [-1,1]){
    const side=k*(xx-.07);
    for(const j of [-1,1])B.box(side-.128,side+.128,base,top+.035,j*zz-.128,j*zz+.128,lintel,JOINERY);
    B.box(side-.18,side+.18,base,fl+.47,zz-.35,zz+.15,stone,STONE);
    B.box(-xx-.09,xx+.09,top-.18,top,zz*k-.085,zz*k+.085,oak,JOINERY);
    if(!h.room)B.box(-xx-.04,xx+.04,base,fl+.13,k*zz-.043,k*zz+.043,stone,STONE);
  }
  if(!simple && h.room){
    // The occupied halls have a porch with carved gable, two deep windows,
    // shutter hardware, finials and local colours placed around the same door.
    const gable=(y:number,r:number,depth:number,c:number[])=>{
      const u=zz+depth;
      B.tri([[-r,y,u],[r,y,u],[0,y+r*.6,u]],[[0,0],[2*r,0],[r,r*.6]],[0,0,1],c,JOINERY);
      for(const k of [-1,1]){
        B.quad([[0,y+r*.6,zz-.7],[0,y+r*.6,u],[k*r,y,u],[k*r,y,zz-.7]],[[0,0],[depth,0],[depth,r],[0,r]],[k*.515,.857,0],roofC,roofCode);
        B.quad([[0,y+r*.6,u+.04],[k*r,y,u+.04],[k*r,y-.125,u+.04],[0,y+r*.6-.125,u+.04]],[[0,0],[r,0],[r,.125],[0,.125]],[0,0,1],lime,WOOD);
      }
    };
    gable(fl+2.94,2.19,1.46,paint);
    for(const k of [-1,1]){
      const u=k*1.68;
      B.box(u-.137,u+.137,base,fl+3.13,zz+1.07,zz+1.345,oak,JOINERY);
      for(const a of [.04,.49,2.32,2.78])B.box(u-.198,u+.198,fl+a,fl+a+.155,zz+1.015,zz+1.412,a>2?lime:stone,WOOD);
      const x=k*3.23;
      B.box(x-.76,x+.76,fl+.91,fl+2.46,zz,zz+.06,oak,JOINERY);
      for(let j=-1;j<=1;j++)for(let l=0;l<3;l++){
        const u=x+j*.453,y=fl+1.02+l*.476;
        B.box(u-.198,u+.198,y,y+.423,zz+.061,zz+.071,l===1&&j===0?[.31,.238,.14]:[.062,.102,.14],GLASS);
      }
      for(const j of [-1,1]){
        const u=x+j*1.08;
        B.box(u-.289,u+.289,fl+.968,fl+2.41,zz+.009,zz+.115,paint,JOINERY);
        for(const y of [1.15,2.11])B.box(u-.289,u+.289,fl+y,fl+y+.079,zz+.115,zz+.148,oak,WOOD);
      }
      B.box(x-.89,x+.89,fl+.812,fl+.962,zz-.03,zz+.3,lime,STONE);
      B.box(x-.84,x+.84,fl+2.39,fl+2.57,zz,zz+.25,lintel,STONE);
      for(let j=-2;j<=2;j++){
        const u=x+j*.248;
        B.cyl(u,zz+.174,.118,fl+.968,fl+1.103,7,[.4,.191,.091],WOOD);
        B.cyl(u,zz+.174,.11,fl+1.103,fl+1.213+.089*Math.cos(j*7),7,j%2?[.118,.213,.063]:[.271,.294,.047],WOOD);
      }
    }
    B.box(-1.86,1.86,fl+2.82,fl+3.02,zz+1.112,zz+1.395,oak,JOINERY);
    // From across the green, identify an open door by shape as well as dye.
    // One lozenge for a hearth, two leaves of a book for a public hall.
    B.box(-.421,.421,fl+3.046,fl+3.739,zz+1.451,zz+1.5,lime,WOOD);
    B.box(-.361,.361,fl+3.096,fl+3.68,zz+1.5,zz+1.53,welcome,WOOD);
    if (h.room.domestic) {
      const z = zz+1.536;
      B.quad([[0,fl+3.158,z],[.23,fl+3.393,z],[0,fl+3.628,z],[-.23,fl+3.393,z]],
        [[0,0],[.34,0],[.34,.34],[0,.34]],[0,0,1],lime,WOOD);
    } else for (const sign of [-1,1]) {
      const u = sign*.146;
      B.box(u-.117,u+.117,fl+3.213,fl+3.563,zz+1.53,zz+1.57,lime,WOOD);
    }
    // Fine fittings are culled as a group; a distant house keeps its roof,
    // doorway, glazing, lamp, and shadow regardless of the listener.
    B.at(h.s,h.z,h.heading,-1-2*v.index-Number(h.room.domestic));
    B.room=h;
    interior(B,h,v.index,paint);
    // Eight different workrooms: shelving and stacks of bound ledgers,
    // cloth bolts or wrapped reams. Never occupy the central hanging.
    if(!h.room.domestic)for(let k=0;k<4;k++){
      const y=fl+.53+k*.556;
      B.box(-4.56,-2.26,y,y+.074,-zz+.152,-zz+.476,oak,JOINERY);
      for(let j=0;j<10;j++){
        const x=-4.47+.207*j,c=[paint,oak,[.311,.144,.059],[.53,.371,.18],wallC][(k*7+j+v.index)%5];
        const high=y+.31+.14*Math.sin((j+1)*(k+4))**2;
        B.box(x,x+.187,y+.074,high,-zz+.18,-zz+.43,c,WOOD);
        B.box(x,x+.187,high-.074,high-.047,-zz+.425,-zz+.437,lime,WOOD);
      }
    }
    B.room=undefined;B.at(h.s,h.z,h.heading);
    doorLamp(DOOR+.36,d/2);
    B.box(-DOOR,DOOR,Math.min(base,fl-.4),fl-.1,d/2,d/2+.85,stone,STONE);
  }
  if (st.roofKind === 'flat') {
    // flat roof with a low parapet, a cloth awning over the door
    B.box(-w / 2 - 0.1, w / 2 + 0.1, top, top + 0.15, -d / 2 - 0.1, d / 2 + 0.1, roofC, roofCode);
    B.box(-w / 2, w / 2, top, top + 0.6, d / 2 - 0.15, d / 2, wallC, wallCode(WALL));
    B.box(-w / 2, w / 2, top, top + 0.6, -d / 2, -d / 2 + 0.15, wallC, wallCode(WALL));
    B.box(-w / 2, -w / 2 + 0.15, top, top + 0.6, -d / 2, d / 2, wallC, wallCode(WALL));
    B.box(w / 2 - 0.15, w / 2, top, top + 0.6, -d / 2, d / 2, wallC, wallCode(WALL));
    const aw = [[0.55, 0.18, 0.12], [0.62, 0.48, 0.2], [0.22, 0.32, 0.42], [0.5, 0.45, 0.35]][Math.floor(rnd() * 4)];
    const awning = fl + (h.room ? LINTEL+.38 : 2.3);
    B.quad([[-1.2, awning, d / 2], [1.2, awning, d / 2], [1.2, awning-.3, d / 2 + 1.3], [-1.2, awning-.3, d / 2 + 1.3]], [[0, 0], [2.4, 0], [2.4, 1.3], [0, 1.3]], [0, 0.97, 0.23], aw, WOOD);
    return;
  }
  // Turn the roof frame for narrow street gables, not the interior
  // plan. The actual stove position is still in the original frame.
  const W=st.streetGable?d:w,D=st.streetGable?w:d;
  if(st.streetGable)B.at(h.s,h.z,f+Math.PI/2);
  const o = st.roofPat === 1 || st.roofPat === 2 || st.roofPat === 4 ? 0.7 : 0.45, pitch = st.pitch * (h.loft ? 1.1 : 1), rise = (D / 2 + o) * Math.tan(pitch), ridge = top + (D / 2) * Math.tan(pitch);
  const eaveY = top - o * Math.tan(pitch), sl = Math.hypot(D / 2 + o, rise), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const hip = st.roofKind === 'hip', rx = hip ? Math.max(0, W / 2 - D / 2) : W / 2 + o;
  const ex = W / 2 + o;
  if(rx>.09)B.box(-rx-.07,rx+.07,ridge-.09,ridge+.145,-.145,.145,roofC.map(c=>c*.69),roofCode);
  for(const sign of [-1,1]){
    B.box(-ex-.044,ex+.044,eaveY-.128,eaveY+.029,sign*(D/2+o)-.073,sign*(D/2+o)+.073,oak,JOINERY);
    if(!simple||h.loft)for(let j=0;j<7;j++){
      const u=(j/6-.5)*(W-.4);
      B.box(u-.065,u+.065,eaveY-.18,eaveY+.02,Math.min(sign*D/2,sign*(D/2+o)),Math.max(sign*D/2,sign*(D/2+o)),wood,JOINERY);
    }
  }
  // front and back slopes
  B.quad([[-ex, eaveY, D / 2 + o], [ex, eaveY, D / 2 + o], [rx, ridge, 0], [-rx, ridge, 0]], [[0, 0], [2 * ex, 0], [ex + rx, sl], [ex - rx, sl]], [0, cp, sp], roofC, roofCode);
  B.quad([[ex, eaveY, -D / 2 - o], [-ex, eaveY, -D / 2 - o], [-rx, ridge, 0], [rx, ridge, 0]], [[0, 0], [2 * ex, 0], [ex + rx, sl], [ex - rx, sl]], [0, cp, -sp], roofC, roofCode);
  if (hip) {
    for (const sx of [1, -1]) B.tri([[sx * ex, eaveY, sx * (D / 2 + o)], [sx * ex, eaveY, -sx * (D / 2 + o)], [sx * rx, ridge, 0]], [[0, 0], [D + 2 * o, 0], [(D / 2 + o), sl]], [sx * sp, cp, 0], roofC, roofCode);
  } else {
    // gable ends are wall, with a small loft window if there is a loft
    for (const sx of [1, -1]) {
      const seed = rnd();
      B.tri([[sx * W / 2, top, sx * D / 2], [sx * W / 2, top, -sx * D / 2], [sx * W / 2, ridge, 0]], [[0, wh], [D, wh], [D / 2, wh + ridge - top]], [sx, 0, 0], wallC, wallCode(WALL), h.room ? 0 : D, seed);
    }
    if (st.roofKind === 'turf' || st.roofPat === 1 || st.roofPat === 4) {
      // turf sits on a timber edge; thatch is a thick bundle at the eaves
      const edge = st.roofKind === 'turf' ? wood : roofC.map(x => x * 0.75), ec = st.roofKind === 'turf' ? WOOD : roofCode, et = st.roofKind === 'turf' ? 0.25 : 0.35;
      B.box(-ex, ex, eaveY - et, eaveY, D / 2 + o - 0.25, D / 2 + o, edge, ec);
      B.box(-ex, ex, eaveY - et, eaveY, -D / 2 - o, -D / 2 - o + 0.25, edge, ec);
    }
  }
  if(st.streetGable){
    B.at(h.s,h.z,f,nearKey(h.s,h.z));
    const peak=ridge-top,front=d/2;
    // Raking boards under the roof edge, jettied king post and braces.
    B.box(-w/2,w/2,top-.14,top+.058,front-.022,front+.127,oak,JOINERY);
    for(const sign of [-1,1]){
      const run=sign*(D/2+o);
      B.rake(0,ridge+.043,run,eaveY+.043,front+o-.132,front+o+.02,.218,paint);
      B.rake(0,ridge-.107,run,eaveY-.107,front+o+.02,front+o+.05,.047,lime);
      if(peak>1.16)B.rake(0,top+.122,sign*w*.25,top+peak*.43,front,front+.138,.148,oak);
      // Purlin ends between the roof and the gable wall.
      for(const fraction of [.29,.64,.88]){
        const x=run*fraction,y=ridge-rise*fraction;
        B.box(x-.073,x+.073,y-.161,y-.01,front-.04,front+o-.051,wood,JOINERY,true);
      }
      if(peak>1.65){
        const x=sign*w*.245;
        B.box(x-.053,x+.053,top,top+peak*.506,front,front+.08,oak,JOINERY);
      }
    }
    B.box(-.094,.094,top,ridge,front-.02,front+.128,oak,JOINERY);
    if(peak>1.26){
      const base=top+peak*.45;
      B.box(-.296,.296,base,base+.376,front+.127,front+.16,[.048,.038,.027],WOOD);
      for(let i=0;i<4;i++)B.box(-.316,.316,base+.087*i,base+.087*i+.054,front+.16,front+.224,paint,JOINERY);
      B.box(-.37,.37,base-.064,base,front+.123,front+.229,wood,JOINERY);
    }
    B.at(h.s,h.z,f);
  }
  // Keep the street's small variations independent of which houses have
  // a stove. Some old chimneys remain capped after their hearth was removed.
  const oldFlue=rnd()<.75,side=oldFlue&&!h.room?.domestic?(rnd()<.5?-1:1):1;
  const stove=simple?.stove,fire=stove||h.room?.domestic;
  if(oldFlue||fire){
    const cx=stove?(stove[0]+stove[1])*.5:h.room?.domestic?-3.51:side*w*.3;
    const cz=stove?stove[5]-.42:h.room?.domestic?-3.49:-d*.18;
    B.box(cx-.35,cx+.35,top-.15,ridge+.7,cz-.35,cz+.35,stone,WALL+16);
    B.box(cx-.456,cx+.456,ridge+.427,ridge+.558,cz-.456,cz+.456,stone,STONE,true);
    B.box(cx-.425,cx+.425,ridge+.69,ridge+.798,cz-.425,cz+.425,lintel,STONE,true);
    if(fire){
      const clay=paint.map((p,i)=>p*.39+[.21,.081,.029][i]);
      B.cyl(cx,cz,.239,ridge+.796,ridge+1.173,9,clay,STONE);
      B.cyl(cx,cz,.278,ridge+1.103,ridge+1.209,9,clay,STONE);
      B.cyl(cx,cz,.262,ridge+1.211,ridge+1.229,9,[.038,.024,.013],WOOD);
      B.quad([[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,t])=>[cx+.176*x,ridge+1.23,cz+.176*t]),
        [[0,0],[0,.35],[.35,.35],[.35,0]],[0,1,0],[.017,.015,.012],WOOD);
      const [s,z]=localToStrip(h.s,h.z,f,cx,cz);
      flues.push(...stripToWorld(s,ridge+1.2,z),h.seed);
    }else B.box(cx-.227,cx+.227,ridge+.799,ridge+.816,cz-.227,cz+.227,[.037,.025,.02],WOOD);
  }
}

/** extra: more buildings in the same mesh and material (the places between the towns) */
export function createVillages(scene: THREE.Scene, villages: Village[], C: { contacts:ReturnType<typeof softContacts>; stone: THREE.DataArrayTexture; shadowFn: any; uSun: any; uSunE: any; uTime:any; layer: number }, groundAt: (s: number, z: number) => number, extra?: (B: Builder) => void) {
  const B = new Builder(),wells:ReturnType<typeof well>[]=[];
  const looms=new Map<House,ReturnType<typeof shuttle>>();
  const lightsOf: Light[][] = [],flues:number[]=[];
  for (const v of villages) {
    const lights: Light[] = []; lightsOf.push(lights);
    let k = 0; const rnd = () => { k++; const x = Math.sin(v.index * 1000 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
    for (const h of v.houses){
      house(B,h,v,rnd,lights,flues);
      if(h.room?.fit?.trade==='cottage'&&craftAt(h)==='weave')looms.set(h,shuttle(B,h,-4000000-looms.size));
    }
    // the well on the green: a stone ring, two posts and a little roof
    const [ws, wz] = v.well, g = groundAt(ws, wz);
    B.at(ws, wz, 0);
    B.cyl(0, 0, 1.0, g - 0.3, g + 0.8, 12, [0.27, 0.25, 0.22], STONE + 8);
    B.box(-1.05, -0.9, g, g + 2.4, -0.08, 0.08, [0.2, 0.14, 0.09], WOOD); B.box(0.9, 1.05, g, g + 2.4, -0.08, 0.08, [0.2, 0.14, 0.09], WOOD);
    B.quad([[-1.3, g + 2.2, 0.9], [1.3, g + 2.2, 0.9], [1.3, g + 2.8, 0], [-1.3, g + 2.8, 0]], [[0, 0], [2.6, 0], [2.6, 1.1], [0, 1.1]], [0, 0.83, 0.55], v.style.roof, ROOF + 8 * v.style.roofPat);
    B.quad([[1.3, g + 2.2, -0.9], [-1.3, g + 2.2, -0.9], [-1.3, g + 2.8, 0], [1.3, g + 2.8, 0]], [[0, 0], [2.6, 0], [2.6, 1.1], [0, 1.1]], [0, 0.83, -0.55], v.style.roof, ROOF + 8 * v.style.roofPat);
    const mechanism=well(ws,wz,g,v.index);wells.push(mechanism);
    B.at(ws,wz,0,nearKey(ws,wz));
    windlass(B,g,n=>B.at(ws,wz,0,mechanism.base-n));
    // lanterns: a post, an arm, a glass box with a flame
    for (const L of v.lanterns) {
      B.at(L.s, L.z, 0);
      const y = groundAt(L.s, L.z);
      B.box(-0.07, 0.07, y - 0.3, y + 2.5, -0.07, 0.07, [0.17, 0.12, 0.08], WOOD);
      B.box(-0.05, 0.6, y + 2.35, y + 2.45, -0.04, 0.04, [0.17, 0.12, 0.08], WOOD);
      B.box(0.42, 0.68, y + 1.95, y + 2.3, -0.13, 0.13, [0.9, 0.75, 0.45], GLOW);
      const [ls, lz] = localToStrip(L.s, L.z, 0, 0.55, 0);
      lights.push({ s: ls, z: lz, y: y + 2.1, ns: 0, nz: 0, I: 1, win: false });
    }
  }
  hearths(scene,flues,C.uSun,C.uTime);
  extra?.(B);
  hangCloth(scene,B.cloth,C);
  const g = new THREE.BufferGeometry(), data=B.finish();
  g.setAttribute('position', new THREE.BufferAttribute(data.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.nrm, 3));
  g.setAttribute('bcol', new THREE.BufferAttribute(data.col, 3));
  g.setAttribute('bmeta', new THREE.BufferAttribute(data.meta, 3));
  g.setAttribute('bmeta2', new THREE.BufferAttribute(data.meta2, 2));
  g.setAttribute('indoor',new THREE.BufferAttribute(data.indoor,4,true));
  B.ranges.at(-1)!.end=B.idx.length;
  const { lampAt, lampAtP } = lampMaps(villages, lightsOf, groundAt);

  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const meta = attribute('bmeta', 'vec3'), meta2 = attribute('bmeta2', 'vec2'), bcol = attribute('bcol', 'vec3');
  const u = meta.x, vv = meta.y, code = meta.z.add(0.5).floor(), kind = code.mod(8), pat = code.div(8).floor();
  const len = meta2.x, seed = meta2.y;
  const dist = length(positionWorld.sub(cameraPosition));
  const fine = float(1).sub(smoothstep(32,129,dist));
  // A narrow groove disappears when it no longer covers a pixel. Distance
  // alone cannot filter boards seen obliquely across a floor.
  const span=max(length(dFdx(vec2(u,vv))),length(dFdy(vec2(u,vv))));
  const sharp=float(1).sub(smoothstep(.003,.022,span));
  const h1 = (x: any) => hash(x);
  // ---- wall patterns ----
  const wallPattern = (() => {
    // vertical planks / horizontal logs / panels / mud
    const plank = floor(u.div(0.26)), plankT = float(0.85).add(h1(plank.mul(3.3)).mul(0.3)).mul(float(1).sub(step(fract(u.div(0.26)), float(0.07)).mul(0.5)));
    const logT = float(0.7).add(sin(fract(vv.div(0.3)).mul(3.1416)).mul(0.45));
    const pan = max(step(fract(u.div(1.25)), float(0.025)), step(fract(vv.div(1.1)), float(0.03)));
    const panelT = float(0.85).add(h1(floor(u.div(1.25)).add(floor(vv.div(1.1)).mul(17.0))).mul(0.3)).mul(float(1).sub(pan.mul(0.5)));
    const mudT = float(0.9).add(sin(u.mul(3.1).add(sin(vv.mul(2.3)))).mul(0.06)).add(sin(u.mul(0.9).sub(vv.mul(1.7))).mul(0.05));
    let t: any = float(1);
    t = select(pat.equal(3), plankT, t);
    t = select(pat.equal(4), logT, t); t = select(pat.equal(5), panelT, t); t = select(pat.equal(6), mudT, t);
    t = mix(float(1), t, fine);
    // the plinth below the floor is darker and rougher
    return t.mul(select(vv.lessThan(0.0), float(0.72), float(1)));
  })();
  // ---- windows and doors (walls only) ----
  const isWall = kind.lessThan(2);
  const nWin = max(floor(len.sub(1.4).div(2.4)).add(1), float(0));
  const start = len.sub(nWin.sub(1).mul(2.4)).div(2);
  const kWin = clamp(round(u.sub(start).div(2.4)), float(0), max(nWin.sub(1), float(0)));
  const cWin = start.add(kWin.mul(2.4));
  const doorSlot = kind.equal(FRONT).and(abs(cWin.sub(len.div(2))).lessThan(1.1));
  // Terrace facades have a separate metric panel for each storey. Never
  // squeeze a second set of loft windows beneath their cornices.
  const panel=seed.greaterThan(1), head=select(panel,2.24,1.65);
  const inRow1 = vv.greaterThan(.9).and(vv.lessThan(head)), inRow2 = panel.not().and(vv.greaterThan(2.75)).and(vv.lessThan(3.4));
  const win = isWall.and(len.greaterThan(1.5)).and(abs(u.sub(cWin)).lessThan(0.32)).and(inRow1.or(inRow2)).and(doorSlot.not()).and(nWin.greaterThan(0.5));
  const winFrame = isWall.and(len.greaterThan(1.5)).and(abs(u.sub(cWin)).lessThan(0.42)).and(vv.greaterThan(0.8).and(vv.lessThan(head.add(.1))).or(panel.not().and(vv.greaterThan(2.65)).and(vv.lessThan(3.5)))).and(doorSlot.not()).and(nWin.greaterThan(0.5));
  const door = kind.equal(FRONT).and(abs(u.sub(len.div(2))).lessThan(0.5)).and(vv.lessThan(2.0)).and(vv.greaterThan(-0.1));
  // ---- roof patterns: u along the eave, v up the slope ----
  const roofPattern = (() => {
    const thatchT = float(0.85).add(sin(u.mul(37.0).add(sin(vv.mul(5.0)).mul(2.0))).mul(0.08)).add(h1(floor(u.mul(9.0))).mul(0.12)).mul(float(1).sub(step(fract(vv.div(0.55)), float(0.08)).mul(0.2)));
    const turfT = float(0.85).add(sin(u.mul(2.7).add(vv.mul(1.9))).mul(0.12)).add(sin(u.mul(7.3).sub(vv.mul(5.1))).mul(0.08));
    const sheetT = float(0.85).add(sin(u.mul(26.0)).mul(0.12)).add(h1(floor(u.div(0.9)).add(floor(vv.div(1.8)).mul(5.0))).mul(0.2));
    let t: any = float(1);
    t = select(pat.equal(1), thatchT, t); t = select(pat.equal(2), turfT, t);
    t = select(pat.equal(4), thatchT.mul(1.08), t); t = select(pat.equal(5), sheetT, t);
    // eaves darker underneath the overhang line
    return mix(float(1), t, fine).mul(float(0.8).add(smoothstep(0.0, 0.6, vv).mul(0.2)));
  })();
  let alb: any = bcol.mul(select(kind.equal(ROOF), roofPattern, select(isWall, wallPattern, float(1))));
  alb = select(winFrame, vec3(0.13, 0.09, 0.06), alb);
  // small panes in a wooden cross: a mullion down the middle, a transom across
  const mull = abs(u.sub(cWin)).lessThan(0.035).or(abs(fract(vv.div(1.0)).sub(select(inRow1, float(0.27), float(0.07)))).lessThan(0.035));
  alb = select(win, select(mull, vec3(0.13, 0.09, 0.06), vec3(0.045, 0.05, 0.055)), alb);
  alb = select(door, vec3(0.16, 0.10, 0.06).mul(float(0.9).add(step(fract(u.mul(4.0)), float(0.1)).mul(-0.3))), alb);
  // Floorboards run into the room. Staggered end joints and a narrow grain preserve their
  // direction; the old hash made a continuous floor read as metre-wide patches of cardboard.
  const board = floor(u.div(.21)), phase = h1(board.add(97)), along = vv.add(phase.mul(2.3));
  const joint = max(step(fract(u.div(.21)),.019),step(fract(along.div(2.3)),.004));
  const grain = sin(u.mul(86).add(sin(along.mul(1.8)).mul(1.7)).add(phase.mul(6)));
  alb = select(kind.equal(JOINERY), bcol.mul(float(.84).add(phase.mul(.23)).add(grain.mul(.024).sub(joint.mul(.31)).mul(sharp))), alb);
  const edge = min(u,float(1.30).sub(u)), end = min(vv,len.sub(vv));
  const border = min(edge,end);
  const stripe = border.greaterThan(.046).and(border.lessThan(.066)).or(border.greaterThan(.096).and(border.lessThan(.14)));
  const lozenge = abs(fract(u.div(.20)).sub(.5)).add(abs(fract(vv.div(.27)).sub(.5)));
  const hem = end.lessThan(.32).and(end.greaterThan(.16)).and(lozenge.lessThan(.31));
  alb = select(kind.equal(CLOTH),select(stripe.or(hem),vec3(.63,.47,.28),bcol).mul(float(.97).add(sin(vv.mul(132)).mul(.03).mul(sharp))),alb);
  // Warm reflected light at roof level, cool mineral staining where water
  // gathers under a sill. Broad washes break the uniformity of long walls.
  const wash = sin(positionWorld.y.mul(.74).add(sin(positionWorld.x.mul(.48)))).mul(.046)
    .add(sin(positionWorld.z.mul(.54).sub(positionWorld.x.mul(.34))).mul(.048)).add(.951);
  const footing=smoothstep(.05,1.94,vv).mul(.32).add(.68);
  alb=select(isWall,alb.mul(wash).mul(footing),alb);
  const surface=u.add(positionWorld.x.mul(.071)).add(positionWorld.z.mul(.173));
  // Metre UVs on the actual faces. One array fetch supplies grain and
  // relief, including the underside of vaults, without new material draws.
  const vertical=normalize(vec3(positionWorld.x.negate(),positionWorld.y.negate(),0));
  const flat=abs(dot(normalize(attribute('normal','vec3')),vertical)).greaterThan(.91);
  const timber=kind.equal(WOOD).or(kind.equal(JOINERY)).or(door).or(isWall.and(pat.equal(3).or(pat.equal(4))));
  const stone=code.equal(STONE).or(isWall.and(pat.equal(1))).and(winFrame.not()).and(door.not());
  const rough=kind.equal(STONE).or(bcol.r.lessThan(.36));
  const brick=isWall.and(pat.equal(2)),roof=kind.equal(ROOF);
  const fired=roof.and(pat.equal(0).or(pat.equal(3)));
  const layer=select(fired,4,select(brick,5,select(timber.or(roof),3,select(flat,2,select(rough,1,0)))));
  const scale=select(fired,4.35,select(brick,1.95,select(timber,1.04,select(flat,2.9,select(rough,3.5,3.74)))));
  const runner=code.equal(RUNNER),woven=code.equal(WEAVE).or(runner);
  const calcite=code.equal(CALCITE),rock=code.equal(KARST),soil=code.equal(EARTH);
  const natural=rock.or(soil).or(calcite);
  // A projected fracture cannot share the floor's UVs: a vertical
  // gully otherwise stretches a single pixel through a whole storey.
  // Select per primitive, not per vertex. Use the *physical* height
  // along the ring to keep all the bedding planes continuous.
  const axial=vec3(vertical.y,vertical.x.negate(),0);
  const face=cross(dFdx(positionWorld),dFdy(positionWorld));
  const pitch=abs(dot(face,axial)),rise=abs(dot(face,vertical));
  const level=float(R).sub(length(positionWorld.xy));
  const east=positionWorld.x.mul(Math.cos(vault.s/R)).add(positionWorld.y.mul(Math.sin(vault.s/R)));
  const course=level.add(positionWorld.z.mul(.236)).sub(east.mul(.087));
  const across=select(pitch.greaterThan(abs(face.z)),positionWorld.z,east);
  const cutUV=select(rise.greaterThan(max(pitch,abs(face.z))),vec2(east,positionWorld.z),
    vec2(across.add(level.mul(.087)),course));
  const scale0=select(rock,6.34,select(soil,4.1,select(calcite,1.6,scale)));
  const metres=select(rock,cutUV,vec2(u,vv));
  const uv=select(woven,metres,metres.div(scale0).add(vec2(seed.mul(.73),seed.mul(.46))));
  const scan=select(rock.or(calcite),KARST_LAYER,select(soil,EARTH_LAYER,layer));
  const photo=texture(C.stone,uv).depth(int(select(woven,WEAVE_LAYER,scan)));
  const gain=select(natural,select(rock,1.28,select(soil,.93,.15)),
    select(winFrame,0,select(timber,.63,select(stone,.85,select(fired.or(brick),.94,select(roof.or(isWall),.33,0))))));
  const stain=sin(surface.mul(.23).add(vv.mul(.741))).mul(.045).add(sin(surface.mul(1.51).add(vv.mul(1.7))).mul(.036));
  alb=select(isWall.or(kind.equal(ROOF)),alb.mul(stain.add(.97)),alb);
  // Use the same quarried stone at a completely different scale for
  // mineral runs. Preserve a common vertical datum through adjacent blocks.
  const weatherUV=vec2(positionWorld.x.add(positionWorld.y.mul(.73)).add(positionWorld.z.mul(.84)),
    float(R).sub(length(positionWorld.xy)).add(positionWorld.z.mul(.083)));
  const rain=texture(C.stone,weatherUV.div(vec2(7.3,17.8))).depth(int(1)).b.sub(.5);
  const wear=rain.mul(.73).add(.9).clamp(.64,1.12);
  const chalk=vec3(.745,.718,.699).mul(wear);
  alb=alb.mul(select(stone,select(flat,vec3(.48,.466,.445),chalk),
    select(roof,vec3(.79,.69,.61),vec3(.88,.863,.836))));
  alb=alb.mul(photo.b.sub(.5).mul(2.15).mul(gain).add(1).clamp(.19,1.72));
  // Split fibres and small inclusions, offset from the larger dressed
  // faces. Keep the scan's grain along the length of the joinery.
  const localUV=select(timber,vec2(u.mul(2.69),vv.mul(.742)),metres.mul(select(rock,.53,1.23)));
  const pores=texture(C.stone,localUV.add(seed.mul(.169))).depth(int(select(rock,FISSURE_LAYER,select(natural,scan,select(timber,3,1)))));
  const tooth=select(rock,fine.mul(1.04),
    select(calcite,.09,select(timber,.54,select(stone.or(brick),.46,select(fired,.27,0)))).mul(sharp));
  alb=alb.mul(pores.b.sub(.5).mul(tooth).add(1));
  const layerH=course.add(photo.b.mul(.47)).add(pores.b.mul(.131)).add(rain.mul(.44));
  const splits=abs(fract(layerH.mul(.69)).sub(.5));
  const bed=sin(layerH.mul(3.25)).mul(.068).add(sin(layerH.mul(1.125)).mul(.099)).add(.797)
    .sub(smoothstep(.01,.043,splits).oneMinus().mul(.26).mul(fine));
  // The calcareous crust follows strata. A crystal has polished planes
  // with a faint milky inclusion, not miniature blocks of dressed stone.
  const growth=sin(weatherUV.y.mul(12.8).add(photo.b.mul(2.72))).mul(.043).add(.982);
  alb=alb.mul(select(rock,bed.mul(.89),select(soil,rain.mul(.67).add(.94),select(calcite,growth,1))));
  const yarn=photo.r.mul(vec3(.82,.67,.42)).add(photo.g.mul(vec3(.62,.295,.061))).add(photo.b.mul(bcol).mul(1.35));
  const wool=mix(bcol.mul(.77),vec3(.53,.343,.149),photo.a.sub(.095).max(0));
  alb=select(woven,select(runner,wool,yarn),alb);
  // The kit has no tangent stream. Reconstruct a cotangent frame from the
  // view-space triangle, including mirrored sections around circular towers.
  const N=normalViewGeometry,dp=cross(dFdy(positionView),N),dq=cross(N,dFdx(positionView));
  const du=dFdx(uv),dv=dFdy(uv);
  const tangent=dp.mul(du.x).add(dq.mul(dv.x)),bitangent=dp.mul(du.y).add(dq.mul(dv.y));
  const norm=max(dot(tangent,tangent),dot(bitangent,bitangent)).max(1e-13).sqrt();
  const slope=photo.rg.sub(.5).mul(1.81).mul(gain).mul(fine).add(pores.rg.sub(.5).mul(tooth));
  m.normalNode=normalize(N.add(tangent.mul(slope.x).add(bitangent.mul(slope.y)).div(norm)));
  // Leaded lights reflect blue sky by day. At night only the panes glow.
  // Filter the leadwork in metres so narrow bars cannot flicker on approach.
  const glass=code.equal(GLASS),pane=glass.or(win.and(mull.not()));
  const diamond=abs(fract(u.mul(4.05)).sub(.5)).add(abs(fract(vv.mul(2.8)).sub(.5)));
  const lead=float(1).sub(smoothstep(.012,.048,abs(diamond.sub(.5)))).mul(float(1).sub(smoothstep(9,29,dist)));
  const view=normalize(cameraPosition.sub(positionWorld));
  const sky=dot(view,vertical).negate().add(.2).clamp(0,1);
  const reflected=mix(vec3(.014,.022,.026),vec3(.089,.136,.158),sky)
    .mul(sin(vv.mul(2.6).add(u.mul(.89))).mul(.19).add(.93));
  alb=select(pane,mix(reflected,vec3(.023,.027,.028),lead),alb);
  alb=alb.mul(C.contacts.factor(positionWorld,dist));
  m.colorNode = alb;
  const roughness=select(timber,.76,select(fired,.68,.915)).add(photo.b.sub(.5).mul(.36).mul(gain)).clamp(.56,1);
  m.roughnessNode = select(pane.or(calcite), float(0.32), roughness); m.metalnessNode = select(pat.equal(5).and(kind.lessThan(3)), float(0.3), float(0));
  // ---- light: ambient as everywhere, and at night warm windows and lanterns ----
  const P = positionWorld, up = normalize(vec3(P.x.negate(), P.y.negate(), 0));
  const day: any = varying(C.shadowFn({ P: positionWorld, L: C.uSun }), 'vDayV');
  const elev = dot(C.uSun, up);
  const night = max(float(1).sub(day), float(1).sub(smoothstep(-.04,.12,elev)));
  const lit = step(h1(seed.mul(131.0).add(kWin.mul(7.0)).add(step(float(2.5), vv).mul(3.0))), float(WIN_LIT));
  const warm = vec3(1.0, 0.55, 0.22);
  const nUp = dot(normalize(attribute('normal', 'vec3')), up).mul(0.5).add(0.5);
  const amb = alb.mul(ambient(day, nUp, C.uSunE));
  const glow = select(pane, warm.mul(select(glass,.55,lit)).mul(2.62).mul(lead.mul(-.93).add(1)), select(kind.equal(GLOW), warm.mul(6.1), vec3(0)));
  const wallness = float(1).sub(abs(dot(normalize(attribute('normal', 'vec3')), up)));
  const pool = lampAtP(positionWorld, wallness).mul(night);
  // A little floor plan per type of room. Occlusion comes from the same
  // footprints used for walking, not from a decal in front of the camera.
  const shade=floorShade(villages.flatMap(v=>v.houses.filter(h=>h.room&&!h.room.fit&&(v.index===0||h.room.domestic))),[...B.plans.keys()]);
  // A single texel per room instead of hundreds of lights or a material
  // per desk. The xyz coordinates use the same normalised plan as indoor.
  const keys=new Map<string,number>();
  const oils=new Float32Array(B.plans.size*4);
  for(const [q,i] of B.plans){
    const {x,y,z}=roomLamp(q);
    oils.set([10*x/q.w,y,8*z/q.d,1],4*i);
    keys.set(lampKey(q),4*i+3);
  }
  const oilMap=new THREE.DataTexture(oils,B.plans.size,1,THREE.RGBAFormat,THREE.FloatType);
  oilMap.needsUpdate=true;
  const lampsByRoom={
    count:keys.size,
    set(key:string,on:boolean){
      const i=keys.get(key);if(i===undefined)return;
      oils[i]=+on;oilMap.needsUpdate=true;
    },
  };
  const local=attribute('indoor','vec4'), indoor=step(.05,abs(local.w));
  const home=local.w.greaterThan(0), q=local.xyz.mul(vec3(6,4,6));
  const lot=local.w.lessThan(-.1).and(local.w.greaterThan(-.75));
  const tile=round(seed.negate().sub(1)).max(0),uvRoom=q.xz.div(vec2(10,8)).add(.5);
  const quadrant=vec2(tile.mod(2),floor(tile.div(2)).mod(2));
  const floorUV=select(lot,uvRoom.clamp(.012,.988).add(quadrant).mul(.5),uvRoom);
  const floorLayer=select(lot,floor(tile.div(4)).add(9),round(max(local.w,0).mul(8)));
  const footprint=texture(shade,floorUV).depth(floorLayer.toInt()).level(float(0)).r;
  const contact=mix(float(1),footprint,float(1).sub(smoothstep(.02,.57,q.y)));
  const reveal=abs(q.x).sub(4.81).abs().min(abs(q.z).sub(3.8).abs());
  const coving=smoothstep(.0,.63,reveal).mul(.24).add(.76).mul(smoothstep(0,.46,q.y).mul(.17).add(.83));
  const hearth=q.sub(vec3(-3.51,.63,-2.64));
  const oil=texture(oilMap,vec2(tile.add(.5).div(B.plans.size),.5)).level(float(0));
  const wick=q.sub(oil.xyz);
  const stove=q.sub(vec3(-2.75,.54,-3.33));
  const fire=select(local.w.lessThan(-.38),float(.83).div(dot(stove,stove).mul(1.4).add(.64)),float(0));
  const lamplight=oil.w.mul(1.12).div(dot(wick,wick).mul(1.32).add(.46));
  const lamp=select(home,float(1.14).div(dot(hearth,hearth).mul(1.82).add(.74)),
    float(.24).div(length(vec3(abs(q.x).sub(3.34),q.y.sub(2.56),q.z.add(.11))).add(.31)));
  const window=vec3(abs(q.x).sub(4.87),q.y.sub(1.77),q.z.add(.28));
  const skylight=vec3(.42,.62,.88).mul(float(.89).div(dot(window,window).add(1.46))).mul(day);
  const illumination=warm.mul(select(lot,fire,lamp).add(lamplight).mul(night.mul(.36).add(.69))).add(skylight);
  const sheltered=amb.mul(.72).add(alb.mul(pool.min(.27))).add(alb.mul(illumination)).mul(contact).mul(coving);
  const litSurface=mix(amb.add(alb.mul(pool)),sheltered,indoor);
  const burning=code.equal(WICK);
  const lamps = litSurface.add(select(burning,warm.mul(oil.w).mul(2.13),vec3(0))).add(select(burning,vec3(0),glow).mul(night).mul(smoothstep(0.0, 1.0, night).mul(0.9).add(0.1)));
  const litInterior=code.equal(EMBER);
  const sheen=select(calcite,bcol.mul(.19).mul(dot(view,attribute('normal','vec3')).abs().oneMinus().mul(.83).add(.17)),vec3(0));
  // Colonies on the crystals flash along a struck seam. Delayed light
  // belongs to simulation time and stops with the pause menu.
  const blow=uniform(new THREE.Vector4(0,0,0,-1e5));
  const distance=length(positionWorld.sub(blow.xyz)),age=C.uTime.sub(blow.w).sub(distance.mul(.023));
  const flare=smoothstep(-.052,.09,age).mul(float(1).sub(smoothstep(.09,1.41,age)))
    .mul(float(1).sub(smoothstep(3,41,distance)));
  const answer=varying(select(calcite,flare.mul(bcol.g),float(0)),'vChime');
  const chime=(q:Chime)=>blow.value.set(...stripToWorld(q.s,q.h,q.z),C.uTime.value);
  m.emissiveNode=lamps.add(sheen).add(answer.mul(vec3(.17,.55,.45)).mul(growth)).add(select(litInterior,warm.mul(bcol.g.mul(1.63).add(.67)),vec3(0)));
  const fittings:{child:THREE.Mesh;radius2:number}[]=[];
  const mesh=new THREE.Group(),tiles=new Map<number,number[]>();
  for(const {key,start,end} of B.ranges){
    if(end<=start)continue;
    if(!tiles.has(key))tiles.set(key,[]);
    const idx=tiles.get(key)!;
    for(let i=start;i<end;i++)idx.push(B.idx[i]);
  }
  const point=new THREE.Vector3(),moving=[...looms.values()];
  for(const [key,idx] of tiles){
    const part=new THREE.BufferGeometry(),box=new THREE.Box3();
    for(const [id,attr] of Object.entries(g.attributes))part.setAttribute(id,attr);
    part.setIndex(idx);
    for(const i of idx)box.expandByPoint(point.fromArray(data.pos,3*i));
    part.boundingBox=box;part.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    const child=new THREE.Mesh(part,m);child.castShadow=child.receiveShadow=true;
    child.layers.set(C.layer);mesh.add(child);
    for(const w of wells)w.attach(key,child);
    if(key<=-4000000)moving[-4000000-key].attach(child);
    if(key<0)fittings.push({child,radius2:key<=-1000000?(61+part.boundingSphere.radius)**2:key<=-1000?(246+part.boundingSphere.radius)**2:65**2});
  }
  scene.add(mesh);
  function roomsNear(eye:THREE.Vector3,dt:number){
    for(const w of wells)w.step(dt);
    for(const shuttle of moving)if(shuttle.busy)shuttle.step(dt);
    for(const {child,radius2} of fittings)child.visible=child.geometry.boundingSphere!.center.distanceToSquared(eye)<radius2;
  }
  return { mesh, roomsNear, chime, blow, wells, looms, lampsByRoom, vertices: data.pos.length / 3, lampAt, lampAtP };
}

/** The night light maps: per village a LM x LM half-float RG map over the village mask's square,
 *  R the warm irradiance from lamps (a point source: cosine over distance squared), G from lit
 *  windows (lighting only what lies in front of them). Units: the emissive factor on albedo
 *  at full night. Returns lookups by strip position and by world position. */
function lampMaps(villages: Village[], lightsOf: Light[][], groundAt: (s: number, z: number) => number) {
  const NV = Math.max(1, villages.length);
  const data = new Float32Array(LM * LM * 2 * NV);
  villages.forEach((v, k) => {
    const tx = (2 * v.half) / LM, off = k * LM * LM * 2;
    const gAt = new Float32Array(LM * LM);
    for (let y = 0; y < LM; y++) for (let x = 0; x < LM; x++) gAt[y * LM + x] = groundAt(v.site.s - v.half + (x + 0.5) * tx, v.site.z - v.half + (y + 0.5) * tx);
    for (const L of lightsOf[k]) {
      const rad = L.win ? 9 : 15;
      let ds = ((L.s - v.site.s) % CIRC + CIRC * 1.5) % CIRC - CIRC / 2;
      const cx = (ds + v.half) / tx - 0.5, cy = (L.z - v.site.z + v.half) / tx - 0.5, rr = rad / tx;
      for (let y = Math.max(0, Math.floor(cy - rr)); y <= Math.min(LM - 1, Math.ceil(cy + rr)); y++) for (let x = Math.max(0, Math.floor(cx - rr)); x <= Math.min(LM - 1, Math.ceil(cx + rr)); x++) {
        const dx = (x - cx) * tx, dz = (y - cy) * tx, r2 = dx * dx + dz * dz;
        if (r2 > rad * rad) continue;
        const hh = Math.max(0.4, L.y - gAt[y * LM + x]), d2 = r2 + hh * hh, d = Math.sqrt(d2);
        const fade = 1 - Math.pow(r2 / (rad * rad), 2);
        if (L.win) {
          const nl = Math.hypot(L.ns, L.nz) || 1, out = (dx * L.ns + dz * L.nz) / nl / Math.max(d, 1e-3);
          if (out <= 0) continue;
          data[off + (y * LM + x) * 2 + 1] += 1.6 * L.I * out * (hh / d) / d2 * fade;
        } else data[off + (y * LM + x) * 2] += 11 * L.I * (hh / d) / d2 * fade;
      }
    }
  });
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(data[i], 60000));
  const tex = new THREE.DataArrayTexture(half, LM, LM, NV);
  tex.format = THREE.RGFormat; tex.type = THREE.HalfFloatType; tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const uV = uniformArray(Array.from({ length: NV }, (_, k) => villages[k] ? new THREE.Vector4(villages[k].site.s, villages[k].site.z, villages[k].half, 0) : new THREE.Vector4(0, 0, 1, 0)), 'vec4');
  const warm = vec3(1.0, 0.62, 0.32);
  /** warm light (vec3) at strip (s, z); `wallness` 0 for ground facing up, 1 for walls (which a
   *  window does not light: its spill falls outward) */
  const lampAt = (s: any, z: any, wallness: any = float(0)) => {
    const vi = s.div(REGION_LEN).floor().mod(NV), ii = int(vi);
    const P = (uV as any).element(ii);
    const uv = vec2(s.sub(P.x), z.sub(P.y)).div(P.z.mul(2)).add(0.5);
    const inside = step(0.0, uv.x).mul(step(uv.x, 1.0)).mul(step(0.0, uv.y)).mul(step(uv.y, 1.0));
    const t = texture(tex, uv).depth(ii).level(float(0));
    return warm.mul(t.r.add(t.g.mul(float(1).sub(wallness.mul(0.85))))).mul(inside);
  };
  const lampAtP = (Pw: any, wallness: any = float(0)) => {
    const s0 = Pw.x.atan(Pw.y.negate()).mul(R);
    return lampAt(select(s0.lessThan(0), s0.add(CIRC), s0), Pw.z, wallness);
  };
  return { lampAt, lampAtP };
}

function floorShade(rooms:House[],lots:House[]){
  const W=120,H=96,layers=9+Math.ceil(lots.length/4),bytes=new Uint8Array(W*H*layers).fill(255);
  // Rasterise only the small penumbra around each actual item of furniture.
  // Long halls cost the same texture space as cottages, not a 60 m lightmap.
  lots.forEach((q,id)=>{
    const w=W/2,h=H/2,base=(9+Math.floor(id/4))*W*H+(id%2)*w+((id>>1)%2)*h*W;
    for(const [l,r,y,top,s,t] of [...q.room!.furniture,...q.room!.walls]){
      if(y>.1)continue;
      const from=Math.max(0,Math.floor(w*(.5+(l-1)/q.w))),to=Math.min(w,Math.ceil(w*(.5+(r+1)/q.w)));
      const first=Math.max(0,Math.floor(h*(.5+(s-1)/q.d))),last=Math.min(h,Math.ceil(h*(.5+(t+1)/q.d)));
      for(let v=first;v<last;v++)for(let u=from;u<to;u++){
        const x=((u+.5)/w-.5)*q.w,z=((v+.5)/h-.5)*q.d;
        const dist=Math.hypot(Math.max(0,l-x,x-r),Math.max(0,s-z,z-t)),i=base+v*W+u;
        bytes[i]=Math.max(74,bytes[i]*(1-.56*Math.exp(-dist*4.1/Math.min(1,top+.4))));
      }
    }
  });
  for(const h of rooms){
    const plan=h.room!,boxes=[...plan.furniture,...plan.walls],layer=(plan.plan??0)*W*H;
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const x=(i+.5)*10/W-5,z=(j+.5)*8/H-4;
      let occlusion=1;
      for(const [l,r,y,b,s,t] of boxes){
        if(y>.1)continue;
        const d=Math.hypot(Math.max(0,l-x,x-r),Math.max(0,s-z,z-t));
        occlusion*=1-.47*Math.exp(-d*4.2/Math.min(1,b+.42));
      }
      bytes[layer+j*W+i]=Math.round(255*Math.max(.29,occlusion));
    }
  }
  const t=new THREE.DataArrayTexture(bytes,W,H,layers);
  t.format=THREE.RedFormat;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
  return t;
}
