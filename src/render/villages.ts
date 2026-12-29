// Village buildings: small houses built per culture (src/ring/villages.ts), a well on the
// green and oil lanterns, merged into one static mesh bent onto the ring on the CPU. Walls,
// roofs and windows are patterned in the shader; windows and lanterns light up at night, so
// from the far side a village reads as a faint cluster of warm points.
import * as THREE from 'three/webgpu';
import { Fn, If, attribute, vec3, vec2, float, int, varying, normalize, mix, smoothstep, floor, abs, max, length, positionWorld, cameraPosition, dot, select, hash, round, step, texture, uniform, uniformArray } from 'three/tsl';
import { Builder, nearKey, CLOTH, EMBER, WICK, GLASS, GLOW, LANTERN, JOINERY, ROOF, STONE, WALL, WOOD, METAL, GLAZE, LINEN, PAPER } from './masonry-kit.ts';
import { hangCloth } from './cloth.ts';
import { hearths } from './hearths.ts';
import { shuttle } from './shuttles.ts';
import { well } from './wells.ts';
import { turfRoof } from './turf.ts';
import { eaves, pendant, sillGarden } from './street-fronts.ts';
import { windlass } from './workshop.ts';
import { stripView } from './surfaces.ts';
import { houseSkin } from './house-skin.ts';
import { interior } from './interiors.ts';
import { ambient } from './light.ts';
import { R, CIRC,stripToWorld } from '../ring/const.ts';
import { court, courtSite } from '../ring/sky-islands.ts';
import { crossing, type Masonry } from '../ring/masonry.ts';
import { REGION_LEN } from '../ring/regions.ts';
import { furnish } from './household.ts';
import { CEILING, DOOR, LINTEL, rakeBox, craftAt, roomLamp, lampKey } from '../ring/rooms.ts';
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
    for(let i=1;i<p.length-1;i++) B.tri([p[0],p[i],p[i+1]],[points[0],points[i],points[i+1]],n,color,PAPER);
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
    for(const u of [-.51,.975]) B.box(u,u+.035,fl+2.18,fl+2.22,back+.066,back+.087,ink,METAL);
  } else if(kind==='meadow' || kind==='cliff') {
    B.box(-1.25,1.25,fl+2.15,fl+2.21,back,back+.18,wood,JOINERY);
    for(let k=0;k<4;k++) {
      const dye=[linen,red,wallC,[.17,.25,.30]][k], left=-1.05+k*.54, low=1.16+(k%3)*.13;
      for(let j=0;j<5;j++) {
        const u=left+j*.084, v=u+.084, y=(i:number)=>low+.024*Math.cos(i*2.2+k), depth=(i:number)=>back+.19+.023*Math.sin(i*2+k);
        B.quad([[u,fl+y(j),depth(j)],[v,fl+y(j+1),depth(j+1)],[v,fl+2.19,depth(j+1)],[u,fl+2.19,depth(j)]],
          [[0,0],[.084,0],[.084,1],[0,1]],[0,0,1],dye.map(c=>c*(.86+.12*Math.cos(j*2+k))),LINEN);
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
  // Keep the bracket, flame and light on the ground in one place.
  const doorLamp = (x:number,wall:number,hall=false)=>{
    if(!hall&&hashU(h.seed*9.7e5)>.65)return;
    const size=hall?.182:.116,top=fl+(hall?2.59:2.356),z=wall+(hall?.376:.22);
    B.solidBox(x-.039,x+.039,top,top+.063,wall-.048,z+.058,wood,WOOD,true);
    B.box(x-.066,x+.066,top-.211,top+.076,wall-.061,wall+.068,wood,WOOD);
    pendant(B,x,top,z,size);
    const [ls,lz]=localToStrip(h.s,h.z,f,x,z);
    lights.push({s:ls,z:lz,y:top-size*2.11,ns:0,nz:0,I:hall?.82:.55,win:false});
  };
  const simple=h.room!.fit;
  if(simple){
    furnish(B,h,wallC,wallCode(WALL));
    doorLamp(simple.door+.26,simple.front);
  }
  // Register after furnishing: the timber emitter also reads trim.
  // Two crossheads carry the deck. Their shoulders and all six piles
  // stop a swimmer or camera without closing the water between them.
  if(h.stilts>0){
    // The door cuts a chord out of a round hut. Keep the load-bearing
    // crosshead and its piles behind that chord by one shoulder radius.
    const px=h.round?h.w*.34:h.w/2-.3;
    const pz=h.round?Math.min(h.w*.34,h.room!.fit!.front-.53):h.d/2-.3;
    const beam=(l:number,r:number,b:number,t:number,a:number,d:number)=>{
      B.box(l,r,b,t,a,d,wood,WOOD);
      h.room!.trim.push([l,r,b-fl,t-fl,a,d]);
    };
    const deck=fl-(h.round?0:simple?.21:.35);
    for(const z of [-pz,pz]){
      beam(-px-.17,px+.17,deck-.24,deck,z-.155,z+.155);
      for(const x of [-px,0,px])beam(x-.13,x+.13,h.ground-1.5,deck-.24,z-.13,z+.13);
    }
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
    // The slab and rafter tails must end inside the wall, never at its face.
    B.box(-x+.028,x-.028,fl-0.35,fl,-z+.028,z-.022,[.29,.212,.146],JOINERY);
    B.box(-DOOR,DOOR,fl+LINTEL,top,z-0.17,z,wood,JOINERY,true);
    for (const side of [-1,1]) { const a = side*DOOR; B.box(a-0.07,a+0.07,fl,fl+LINTEL,z-0.18,z+0.09,wood,WOOD); }
    // Seen along the street: a green or ochre cloth with an undyed foot.
    B.box(DOOR+0.24,DOOR+0.32,fl+2.3,fl+2.39,z-.025,z+0.9,wood,WOOD);
    B.box(DOOR+0.25,DOOR+0.3,fl+1.80,fl+2.31,z+0.22,z+0.83,welcome,WOOD);
    B.box(DOOR+0.245,DOOR+0.305,fl+1.72,fl+1.8,z+0.22,z+0.83,linen,WOOD);
    h.room.trim.push([DOOR+.24,DOOR+.32,2.3,2.39,z,z+.9],[DOOR+.245,DOOR+.305,1.72,2.31,z+.22,z+.83]);
    // Open folio on the writing desk, clasp and a second register on the chest.
    if(!h.room.domestic)for(const [x,y,zz] of [[4.36,.815,-2.98]]){
      B.box(x-.36,x+.36,fl+y,fl+y+.054,zz-.23,zz+.23,[.18,.04,.022],WOOD);
      for(const sign of [-1,1]){
        const u=x+sign*.173;
        B.box(u-.163,u+.163,fl+y+.053,fl+y+.073,zz-.211,zz+.211,[.73,.58,.32],PAPER);
        for(let j=0;j<6;j++)B.box(u-.12,u+.11,fl+y+.073,fl+y+.075,zz-.14+j*.051,zz-.132+j*.051,[.16,.1,.04],PAPER);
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
    B.cyl(-0.85,shelf,0.125,fl+0.92,fl+1.14,10,welcome,GLAZE);
    B.cyl(-0.85,shelf,0.068,fl+1.14,fl+1.20,10,welcome,GLAZE);
    // Two leaves meet at the lower binding. A stripe of leather remains visible below the paper.
    B.box(-.47,.34,fl+.92,fl+.945,shelf-.21,shelf+.21,[.18,.08,.044],JOINERY);
    for (const side of [-1,1]) {
      const spine=-.065, edge=spine+side*.38;
      B.quad([[spine,fl+.952,shelf-.19],[edge,fl+.979,shelf-.19],[edge,fl+.979,shelf+.19],[spine,fl+.952,shelf+.19]],
        [[0,0],[.38,0],[.38,.38],[0,.38]],[0,1,0],linen,PAPER);
    }
    // Short ruled entries follow the pitch of each leaf: a ledger rather than a blank block.
    for(const side of [-1,1]) for(let i=0;i<5;i++) {
      const x1=.053, x2=.20+.048*((2*i+(side+1))%3), z0=shelf-.142+i*.059;
      const point=(t:number,z:number)=>[-.065+side*t,fl+.955+t*.027/.38,z];
      B.quad([point(x1,z0),point(x2,z0),point(x2,z0+.010),point(x1,z0+.010)],[[0,0],[1,0],[1,1],[0,1]],[0,1,0],[.26,.22,.17],STONE);
    }
    // Lantern foot and pierced cap surround a small light, rather than one luminous block.
    const brass=[.29,.19,.081];
    B.box(.84,1.08,fl+.92,fl+.97,shelf-.11,shelf+.11,brass,METAL);
    B.box(.90,1.02,fl+.97,fl+1.18,shelf-.057,shelf+.057,[.83,.68,.40],WICK);
    B.box(.86,1.06,fl+1.18,fl+1.225,shelf-.095,shelf+.095,brass,METAL);
    for (const u of [.875,1.025]) B.box(u,u+.018,fl+.96,fl+1.20,shelf+.066,shelf+.084,brass,METAL);
    B.quad([[-x,top,-z],[x,top,-z],[x,top,z],[-x,top,z]],[[0,0],[w,0],[w,d],[0,d]],[0,-1,0],wood,WOOD);
    for (const u of [-w/4,w/4]) {
      B.box(u-.07,u+.07,top-.12,top-.012,-z+.026,z-.026,wood,WOOD);
      // The standard box omits its bottom; an exposed joist needs its soffit.
      B.quad([[u-.07,top-.12,-z+.026],[u+.07,top-.12,-z+.026],[u+.07,top-.12,z-.026],[u-.07,top-.12,z-.026]],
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
    // Back corners need the same bearing as the street frontage.
    for(const j of [-1,1]){
      const left=j*zz-(j>0?.35:.15),right=j*zz+(j>0?.15:.35);
      B.box(side-.18,side+.18,base,fl+.47,left,right,stone,STONE);
      h.room!.trim.push([side-.18,side+.18,base-fl,.47,left,right],
        [side-.128,side+.128,.47,wh+.035,j*zz-.128,j*zz+.128]);
    }
    B.box(-xx-.09,xx+.09,top-.18,top,zz*k-.085,zz*k+.085,oak,JOINERY);
    if(!h.room)B.box(-xx-.04,xx+.04,base,fl+.13,k*zz-.043,k*zz+.043,stone,STONE);
  }
  if(!simple && h.room){
    // The occupied halls have a porch with carved gable, two deep windows,
    // shutter hardware, finials and local colours placed around the same door.
    const gable=(y:number,r:number,depth:number,c:number[])=>{
      const u=zz+depth;
      B.tri([[-r+.184,y,u-.015],[r-.184,y,u-.015],[0,y+r*.6-.11,u-.015]],[[0,0],[2*r,0],[r,r*.6]],[0,0,1],c,JOINERY);
      for(const k of [-1,1]){
        const ridge=y+r*.6;
        B.rake(0,ridge,k*r,y,zz-.07,u,.112,roofC,roofCode);
        B.rake(0,ridge+.008,k*r,y+.008,u,u+.045,.133,lime,WOOD);
        // Only the carved front closes the gable. The roof behind
        // it is hollow, with the same pitch as the visible planks.
        const start=(k>0?ridge:y)-fl;
        h.room!.trim.push(rakeBox([Math.min(0,k*r),Math.max(0,k*r),start-.125,start,zz,u+.045],0,-k*r*.6));
        for(let i=0;i<8;i++){
          const a=r*i/8,b=r*(i+1)/8;
          h.room!.trim.push([k>0?a:-b,k>0?b:-a,y-fl,ridge-fl-.3*(a+b),u-.035,u]);
        }
      }
    };
    gable(fl+2.94,2.19,1.46,paint);
    for(const k of [-1,1]){
      const u=k*1.68;
      h.room.trim.push([u-.16,u+.16,0,3.13,zz+1.05,zz+1.36]);
      B.box(u-.137,u+.137,base,fl+3.13,zz+1.07,zz+1.345,oak,JOINERY);
      for(const a of [.04,.49,2.32,2.78])B.box(u-.198,u+.198,fl+a,fl+a+.155,zz+1.015,zz+1.412,a>2?lime:stone,a>2?WOOD:STONE);
      const x=k*3.23;
      B.box(x-.76,x+.76,fl+.91,fl+2.46,zz,zz+.06,oak,JOINERY);
      for(let j=-1;j<=1;j++)for(let l=0;l<3;l++){
        const u=x+j*.453,y=fl+1.02+l*.476;
        B.box(u-.198,u+.198,y,y+.423,zz+.061,zz+.071,l===1&&j===0?[.31,.238,.14]:[.062,.102,.14],GLASS);
      }
      for(const j of [-1,1]){
        const u=x+j*1.08;
        B.box(u-.289,u+.289,fl+.968,fl+2.41,zz+.009,zz+.115,paint,JOINERY);
        for(const y of [1.15,2.11])B.box(u-.289,u+.289,fl+y,fl+y+.079,zz+.103,zz+.148,oak,WOOD);
      }
      B.box(x-.89,x+.89,fl+.812,fl+.962,zz-.03,zz+.3,lime,STONE);
      B.box(x-.84,x+.84,fl+2.39,fl+2.57,zz,zz+.25,lintel,STONE);
      sillGarden(B,h,x,zz,paint);
    }
    B.box(-1.86,1.86,fl+2.82,fl+3.02,zz+1.112,zz+1.395,oak,JOINERY);
    // From across the green, identify an open door by shape as well as dye.
    // One lozenge for a hearth, two leaves of a book for a public hall.
    B.box(-.421,.421,fl+3.046,fl+3.739,zz+1.451,zz+1.5,lime,WOOD);
    B.box(-.361,.361,fl+3.096,fl+3.68,zz+1.486,zz+1.53,welcome,WOOD);
    if (h.room.domestic) {
      const z = zz+1.536;
      B.quad([[0,fl+3.158,z],[.23,fl+3.393,z],[0,fl+3.628,z],[-.23,fl+3.393,z]],
        [[0,0],[.34,0],[.34,.34],[0,.34]],[0,0,1],lime,WOOD);
    } else for (const sign of [-1,1]) {
      const u = sign*.146;
      B.box(u-.117,u+.117,fl+3.213,fl+3.563,zz+1.515,zz+1.57,lime,WOOD);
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
        B.box(x,x+.187,y+.074,high,-zz+.18,-zz+.43,c,LINEN);
        B.box(x,x+.187,high-.074,high-.047,-zz+.425,-zz+.437,lime,PAPER);
      }
    }
    B.room=undefined;B.at(h.s,h.z,h.heading);
    for(const sign of [-1,1])doorLamp(sign*1.843,d/2,true);
    B.box(-DOOR,DOOR,Math.min(base,fl-.4),fl-.1,d/2,d/2+.85,stone,STONE);
    // Recess the sill behind the jambs; its top is a walking
    // surface, not a barrier in the doorway.
    B.box(-DOOR+.071,DOOR-.071,fl-.14,fl+.009,d/2-.13,d/2+.046,wood,JOINERY,true);
    const sill:import('../ring/rooms.ts').Box=[-DOOR+.071,DOOR-.071,-.14,.009,d/2-.13,d/2+.046];
    sill.step=.14;
    h.room.trim.push(sill);
  }
  if (st.roofKind === 'flat') {
    // The entrance already has its own built gable or shop shade.
    // Butt the parapets together, rather than doubling every corner.
    B.box(-xx-.1,xx+.1,top,top+.15,-zz-.1,zz+.1,roofC,roofCode);
    const parapet=(l:number,r:number,a:number,b:number)=>{
      B.box(l,r,top+.15,top+.6,a,b,wallC,wallCode(WALL));
      h.room!.trim.push([l,r,CEILING+.15,CEILING+.6,a,b]);
    };
    parapet(-xx,xx,zz-.15,zz);
    parapet(-xx,xx,-zz,-zz+.15);
    parapet(-xx,-xx+.15,-zz+.15,zz-.15);
    parapet(xx-.15,xx,-zz+.15,zz-.15);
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
  if(st.roofPat===2)turfRoof(B,h.s,h.z,st.streetGable?f+Math.PI/2:f,eaveY,rise,ex,D/2+o,rx,roofC);
  else if(rx>.09)B.solidBox(-rx-.07,rx+.07,ridge-.09,ridge+.145,-.145,.145,roofC.map(c=>c*.69),roofCode);
  for(const sign of [-1,1]){
    B.solidBox(-ex-.044,ex+.044,eaveY-.128,eaveY+.029,sign*(D/2+o)-.073,sign*(D/2+o)+.073,oak,JOINERY);
    if(!simple||h.loft)for(let j=0;j<7;j++){
      const u=(j/6-.5)*(W-.4);
      B.box(u-.065,u+.065,eaveY-.18,eaveY+.02,Math.min(sign*(D/2-.043),sign*(D/2+o-.031)),Math.max(sign*(D/2-.043),sign*(D/2+o-.031)),wood,JOINERY);
    }
  }
  eaves(B,h,st.streetGable?f+Math.PI/2:f,W,D,eaveY,o,st.roofPat,roofC);
  // front and back slopes
  B.quad([[-ex, eaveY, D / 2 + o], [ex, eaveY, D / 2 + o], [rx, ridge, 0], [-rx, ridge, 0]], [[0, 0], [2 * ex, 0], [ex + rx, sl], [ex - rx, sl]], [0, cp, sp], roofC, roofCode);
  B.quad([[ex, eaveY, -D / 2 - o], [-ex, eaveY, -D / 2 - o], [-rx, ridge, 0], [rx, ridge, 0]], [[0, 0], [2 * ex, 0], [ex + rx, sl], [ex - rx, sl]], [0, cp, -sp], roofC, roofCode);
  if (hip) {
    for (const sx of [1, -1]) B.tri([[sx * ex, eaveY, sx * (D / 2 + o)], [sx * ex, eaveY, -sx * (D / 2 + o)], [sx * rx, ridge, 0]], [[0, 0], [D + 2 * o, 0], [(D / 2 + o), sl]], [sx * sp, cp, 0], roofC, roofCode);
  } else {
    // Return both roof edges to the gable, including the back.
    // The soffit stops at the rafter tails; no second coplanar roof.
    for(const sx of [-1,1])for(const sign of [-1,1]){
      const depth=D/2+o,x=sx*ex,z=sign*depth,t=.115;
      const edge=[[x,eaveY,z],[x,ridge,0],[x,ridge-t,0],[x,eaveY-t,z]];
      const uv=[[0,0],[sl,0],[sl,t],[0,t]];
      if(sx===sign){edge.reverse();uv.reverse();}
      B.quad(edge,uv,[sx,0,0],oak,WOOD);
      const inner=sx*W/2;
      const soffit=[[x,eaveY-t,z],[inner,eaveY-t,z],[inner,ridge-t,0],[x,ridge-t,0]];
      const underside=[[0,0],[o,0],[o,sl],[0,sl]];
      if(sx!==sign){soffit.reverse();underside.reverse();}
      B.quad(soffit,underside,[0,-cp,-sign*sp],wood,WOOD);
      const l=Math.min(x,inner),r=Math.max(x,inner),a=Math.min(0,z),b=Math.max(0,z);
      const low=(sign>0?ridge:eaveY)-fl;
      const run=-sign*rise;
      // In the street-facing frame (x,z) becomes (-z,x).
      h.room!.trim.push(st.streetGable?rakeBox([-b,-a,low+run-t,low+run,l,r],0,-run):
        rakeBox([l,r,low-t,low,a,b],2,run));
    }
    // gable ends are wall, with a small loft window if there is a loft
    for (const sx of [1, -1]) {
      const seed = rnd();
      B.tri([[sx * W / 2, top, sx * D / 2], [sx * W / 2, top, -sx * D / 2], [sx * W / 2, ridge, 0]], [[0, wh], [D, wh], [D / 2, wh + ridge - top]], [sx, 0, 0], wallC, wallCode(WALL), h.room ? 0 : D, seed);
    }
    if (st.roofPat === 1 || st.roofPat === 4) {
      // The thatcher binds a thick bundle at the eaves.
      const edge=roofC.map(x=>x*.75),ec=roofCode,et=.35;
      B.solidBox(-ex, ex, eaveY - et, eaveY, D / 2 + o - 0.25, D / 2 + o, edge, ec);
      B.solidBox(-ex, ex, eaveY - et, eaveY, -D / 2 - o, -D / 2 - o + 0.25, edge, ec);
    }
  }
  if(st.streetGable){
    B.at(h.s,h.z,f,nearKey(h.s,h.z));
    const peak=ridge-top,front=d/2;
    // Raking boards under the roof edge, jettied king post and braces.
    B.box(-w/2,w/2,top-.14,top+.058,front-.022,front+.127,oak,JOINERY);
    for(const sign of [-1,1]){
      const run=sign*(D/2+o);
      if(st.roofPat!==2)B.rake(0,ridge+.043,run,eaveY+.043,front+o-.132,front+o+.02,.218,paint);
      B.rake(0,ridge-.107,run,eaveY-.107,front+o+.018,front+o+.058,.047,lime);
      if(peak>1.16)B.rake(0,top+.122,sign*w*.25,top+peak*.43,front,front+.138,.148,oak);
      // Purlin ends between the roof and the gable wall.
      for(const fraction of [.29,.64,.88]){
        const x=run*fraction,y=ridge-rise*fraction;
        B.solidBox(x-.073,x+.073,y-.161,y-.01,front-.04,front+o-.051,wood,JOINERY,true);
      }
      if(peak>1.65){
        const x=sign*w*.245;
        B.box(x-.053,x+.053,top,top+peak*.506,front,front+.08,oak,JOINERY);
      }
    }
    B.solidBox(-.094,.094,top,ridge,front-.02,front+.128,oak,JOINERY);
    if(peak>1.26){
      const base=top+peak*.45;
      B.box(-.296,.296,base,base+.376,front+.127,front+.16,[.048,.038,.027],WOOD);
      for(let i=0;i<4;i++)B.box(-.316,.316,base+.087*i,base+.087*i+.054,front+.147,front+.224,paint,JOINERY);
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
    if(h.room){
      h.room.trim.push([cx-.35,cx+.35,CEILING-.15,ridge+.798-fl,cz-.35,cz+.35]);
      if(fire)h.room.trim.push([cx-.278,cx+.278,ridge+.798-fl,ridge+1.23-fl,cz-.278,cz+.278]);
    }
    if(fire){
      const clay=paint.map((p,i)=>p*.39+[.21,.081,.029][i]);
      B.cyl(cx,cz,.239,ridge+.796,ridge+1.173,9,clay,GLAZE);
      B.cyl(cx,cz,.278,ridge+1.103,ridge+1.209,9,clay,GLAZE);
      B.cyl(cx,cz,.262,ridge+1.211,ridge+1.229,9,[.038,.024,.013],WOOD);
      B.quad([[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,t])=>[cx+.176*x,ridge+1.23,cz+.176*t]),
        [[0,0],[0,.35],[.35,.35],[.35,0]],[0,1,0],[.017,.015,.012],WOOD);
      const [s,z]=localToStrip(h.s,h.z,f,cx,cz);
      flues.push(...stripToWorld(s,ridge+1.2,z),h.seed);
    }else B.box(cx-.227,cx+.227,ridge+.799,ridge+.816,cz-.227,cz+.227,[.037,.025,.02],WOOD);
  }
}

/** extra: more buildings in the same mesh and material (the places between the towns) */
export async function createVillages(scene: THREE.Scene, villages: Village[], C: { masonry:Masonry; contacts:ReturnType<typeof softContacts>; stone: THREE.DataArrayTexture; shadowFn: any; uSun: any; uSunE: any; uTime:any; layer: number }, groundAt: (s: number, z: number) => number, extra?: (B: Builder) => void) {
  const B = new Builder(C.masonry),wells:ReturnType<typeof well>[]=[];
  const looms=new Map<House,ReturnType<typeof shuttle>>();
  const lightsOf: Light[][] = [],flues:number[]=[];
  for (const v of villages) {
    // Allow progress, resize and cancel events between settlement batches.
    if(lightsOf.length%2===0)await new Promise<void>(resolve=>setTimeout(resolve,0));
    const lights: Light[] = []; lightsOf.push(lights);
    let k = 0; const rnd = () => { k++; const x = Math.sin(v.index * 1000 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
    for (const h of v.houses){
      house(B,h,v,rnd,lights,flues);
      if(h.room?.fit?.trade==='cottage'&&craftAt(h)==='weave')looms.set(h,shuttle(B,h,-4000000-looms.size));
    }
    // the well on the green: a stone ring, two posts and a little roof
    const [ws, wz] = v.well, g = groundAt(ws, wz);
    B.at(ws, wz, 0);
    // In the well frame +X points toward -z. A single tall cylinder
    // blocked air beside the spindle but left the eaves permeable.
    const body=C.masonry;
    body.add(ws,wz,2,2,g-.3,g+.8,true).bore=.724;
    body.add(ws,wz,1.448,1.448,g-.3,g+.42,true);
    body.add(ws,wz,2.13,2.13,g+.72,g+.922,true).bore=.724;
    for(const side of [-1,1])body.add(ws,wz+side*.975,.16,.15,g,g+2.4);
    body.add(ws,wz-.055,.164,2.224,g+1.746,g+1.91);
    body.add(ws,wz,.314,1.38,g+1.671,g+1.985);
    for(const side of [-1,1]){
      const a=g+2.2,b=g+2.8;
      body.rail(ws+side*.9,wz,a-.075,-side*.9,0,.6,2.6,.075);
      B.at(ws,wz,Math.PI/2);
      B.rake(side*.9,a,0,b,-1.3,1.3,.075,v.style.roof,ROOF+8*v.style.roofPat);
      B.at(ws,wz,0);
    }
    B.cyl(0, 0, 1.0, g - 0.3, g + 0.8, 12, [0.27, 0.25, 0.22], STONE + 8);
    B.box(-1.05, -0.9, g, g + 2.4, -0.08, 0.08, [0.2, 0.14, 0.09], WOOD); B.box(0.9, 1.05, g, g + 2.4, -0.08, 0.08, [0.2, 0.14, 0.09], WOOD);
    const mechanism=well(ws,wz,g,v.index);wells.push(mechanism);
    B.at(ws,wz,0,nearKey(ws,wz));
    windlass(B,g,n=>B.at(ws,wz,0,mechanism.base-n));
    // lanterns: a post, an arm, a glass box with a flame
    for (const L of v.lanterns) {
      B.at(L.s, L.z, 0);
      const y = groundAt(L.s, L.z);
      C.masonry.add(L.s,L.z,.14,.14,y-.3,y+2.5);
      C.masonry.add(L.s,L.z-.275,.08,.65,y+2.35,y+2.45);
      B.box(-0.07, 0.07, y - 0.3, y + 2.5, -0.07, 0.07, [0.17, 0.12, 0.08], WOOD);
      B.box(-0.05, 0.6, y + 2.35, y + 2.45, -0.04, 0.04, [0.17, 0.12, 0.08], WOOD);
      pendant(B,.55,y+2.35,0,.137);
      const [ls,lz]=localToStrip(L.s,L.z,0,.55,0);
      lights.push({s:ls,z:lz,y:y+2.35-.137*2.11,ns:0,nz:0,I:1,win:false});
    }
  }
  hearths(scene,flues,C.uSun,C.uTime);
  extra?.(B);
  hangCloth(scene,B.cloth,C);
  const g = new THREE.BufferGeometry(), data=B.finish();
  g.setAttribute('position', new THREE.BufferAttribute(data.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.nrm, 4, true));
  g.setAttribute('bcol', new THREE.BufferAttribute(data.col, 4, true));
  g.setAttribute('bmeta', new THREE.BufferAttribute(data.meta, 2));
  g.setAttribute('bmeta2', new THREE.BufferAttribute(data.meta2, 2));
  g.setAttribute('indoor',new THREE.BufferAttribute(data.indoor,4,true));
  const { lampAtP } = lampMaps(villages, lightsOf, groundAt, B.lights);

  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  m.setupPositionView=stripView;
  const {code,kind,seed,kWin,vv,alb,bcol,pane,glass,lead,calcite,growth,view,rose,enamel,ripple}=houseSkin(m,C.stone,C.contacts);
  // ---- light: ambient as everywhere, and at night warm windows and lanterns ----
  const P = positionWorld, up = normalize(vec3(P.x.negate(), P.y.negate(), 0));
  const day: any = varying(C.shadowFn({ P: positionWorld, L: C.uSun }), 'vDayV');
  const elev = dot(C.uSun, up);
  const night = max(float(1).sub(day), float(1).sub(smoothstep(-.04,.12,elev)));
  const lit = step(hash(seed.mul(131.0).add(kWin.mul(7.0)).add(step(float(2.5), vv).mul(3.0))), float(WIN_LIT));
  const warm = vec3(1.0, 0.55, 0.22);
  const normal=normalize(attribute('normal','vec3'));
  const nUp = dot(normal,up).mul(.5).add(.5);
  // Metal and glazing return a broad image of sky and ground. The
  // narrow solar highlight is handled only by the shadowed direct light.
  const facing=dot(normal,view);
  const reflected=normal.mul(facing.mul(2)).sub(view);
  const high=smoothstep(-.27,.51,dot(up,reflected));
  const grazing=facing.abs().oneMinus().max(0).pow(4);
  const sky=mix(vec3(.186,.135,.092),vec3(.225,.399,.644),high).mul(day.mul(.91).add(.09));
  const gloss=select(code.equal(METAL),.62,select(code.equal(ROOF+40),.39,pane.mul(.42)));
  const returnLight=sky.mul(gloss).mul(grazing.mul(.65).add(.35)).mul(mix(alb,vec3(1),mix(.09,.5,pane)));
  const shelter=courtShelter(C.masonry,P,normal);
  const amb = alb.mul(ambient(day,nUp,C.uSunE,elev,dot(normal,C.uSun))).mul(shelter).add(returnLight);
  const backlit=select(glass,.201,lit).mul(2.27).mul(lead.mul(-.93).add(1)).mul(ripple);
  const flame=float(1).sub(smoothstep(.051,.268,vv.sub(.177).abs())).mul(2.47).add(.81);
  const glow=select(rose,enamel.mul(vec3(1.41,1.19,.831)),
    mix(select(kind.equal(GLOW),warm.mul(select(code.equal(LANTERN),flame,6.1)),vec3(0)),warm.mul(backlit).mul(bcol.g.mul(.95).add(.718)),pane));
  const wallness = float(1).sub(abs(dot(normal, up)));
  const pool=Fn(()=>{
    const spill=vec3(0).toVar();
    If(night.greaterThan(0),()=>{spill.assign(lampAtP(P,wallness,normal).mul(night));});
    return spill;
  })();
  // A little floor plan per type of room. Occlusion comes from the same
  // footprints used for walking, not from a decal in front of the camera.
  const shade=floorShade(villages.flatMap(v=>v.houses.filter(h=>h.room&&!h.room.fit&&(v.index===0||h.room.domestic))),[...B.plans.keys()]);
  // The first row holds the lamp and switch. Rows two and three describe
  // the entrance and window bays in metres, in the same frame as the walls.
  const keys=new Map<string,number>();
  const stride=B.plans.size*4,oils=new Float32Array(3*stride);
  for(const [q,i] of B.plans){
    const {x,y,z}=roomLamp(q);
    oils.set([10*x/q.w,y,8*z/q.d,1],4*i);
    const fit=q.room!.fit;
    oils.set([q.w,q.d,Math.sin(q.heading),Math.cos(q.heading)],stride+4*i);
    oils.set([fit?.doorX??0,fit?.front??q.d/2,fit?.door??DOOR,fit?.windows.length??1],2*stride+4*i);
    keys.set(lampKey(q),4*i+3);
  }
  const oilMap=new THREE.DataTexture(oils,B.plans.size,3,THREE.RGBAFormat,THREE.FloatType);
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
  const planRow=(row:number)=>texture(oilMap,vec2(tile.add(.5).div(B.plans.size),(row+.5)/3)).level(float(0));
  const oil=planRow(0),room=planRow(1),door=planRow(2);
  const wick=q.sub(oil.xyz);
  const stove=q.sub(vec3(-2.75,.54,-3.33));
  const fire=select(local.w.lessThan(-.38),float(.83).div(dot(stove,stove).mul(1.4).add(.64)),float(0));
  const lamplight=oil.w.mul(1.12).div(dot(wick,wick).mul(1.32).add(.46));
  const lamp=select(home,float(1.14).div(dot(hearth,hearth).mul(1.82).add(.74)),
    float(.24).div(length(vec3(abs(q.x).sub(3.34),q.y.sub(2.56),q.z.add(.11))).add(.31)));
  // Project the solid angle of the door and nearest opposing bays.
  // The aperture and the receiving face must see one another. A beam
  // from the sun still uses the real opening in the shadow caster.
  const receiver=q.mul(vec3(room.x.mul(.1),1,room.y.mul(.125)));
  const along=dot(normal.xy,vec2(up.y,up.x.negate()));
  const localNormal=vec3(along.mul(room.z).sub(normal.z.mul(room.w)),dot(normal,up),
    along.mul(room.w).add(normal.z.mul(room.z)));
  const aperture=(centre:any,area:any,axis:'x'|'z',sign:number)=>{
    const v=centre.sub(receiver),r2=dot(v,v).add(.04);
    const seen=dot(localNormal,v).max(0).mul(v[axis].mul(sign).max(0)).div(r2);
    return area.mul(seen).div(r2.mul(Math.PI).add(area));
  };
  const entry=aperture(vec3(door.x,LINTEL/2,door.y),door.z.mul(2*LINTEL),'z',1);
  const bays=door.w.max(1),pitch=room.y.div(bays);
  const bay=floor(receiver.z.div(pitch).add(bays.mul(.5))).clamp(0,bays.sub(1));
  const centre=select(lot,bay.add(.5).sub(bays.mul(.5)).mul(pitch),float(-.28));
  const side=(k:number)=>aperture(vec3(room.x.mul(k*.5),select(lot,1.71,1.775),centre),
    select(lot,1.12*1.36,1.92*1.45),'x',k);
  const windows=side(1).add(side(-1)).mul(step(.5,door.w));
  const skylight=ambient(day,float(1),C.uSunE,elev).mul(windows.add(entry).mul(1.84).min(.95));
  // Light retained by the limewash after an indirect bounce. Restrict
  // street lantern spill to the openings rather than the whole interior.
  const illumination=warm.mul(select(lot,fire,lamp).add(lamplight).mul(night.mul(.36).add(.69)))
    .add(skylight).add(pool.min(.27).mul(entry.add(windows).mul(3).min(1)));
  const sheltered=amb.mul(.26).add(alb.mul(illumination)).mul(contact).mul(coving);
  // The masonry batch also contains interiors. Only their fragments
  // need the floor plan, hearth, window and individual lamp lookup.
  const lamps=Fn(()=>{
    const light=amb.add(alb.mul(pool)).toVar();
    If(indoor.greaterThan(0),()=>{light.assign(sheltered);});
    If(code.equal(WICK),()=>{light.addAssign(warm.mul(oil.w).mul(2.13));})
      .Else(()=>{light.addAssign(glow.mul(night).mul(smoothstep(0,1,night).mul(.9).add(.1)));});
    return light;
  })();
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
  // Pack and release each batch in emission order; no world-sized
  // temporary index array or second walk over the builder's ranges.
  const mesh=new THREE.Group(),point=new THREE.Vector3(),moving=[...looms.values()];
  const shells:THREE.Mesh[]=[];
  for(const [key,indices] of B.batches){
    if(!indices.length)continue;
    const index=new Uint32Array(indices),box=new THREE.Box3();
    indices.length=0;
    for(const j of index)box.expandByPoint(point.fromArray(data.pos,3*j));
    const part=new THREE.BufferGeometry();
    for(const [id,attr] of Object.entries(g.attributes))part.setAttribute(id,attr);
    part.setIndex(new THREE.BufferAttribute(index,1));
    part.boundingBox=box;part.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    const child=new THREE.Mesh(part,m);child.castShadow=child.receiveShadow=true;
    child.layers.set(C.layer);mesh.add(child);
    for(const w of wells)w.attach(key,child);
    if(key<=-4000000)moving[-4000000-key].attach(child);
    // Rigid shells are authored in world space. Only fittings below
    // this group can move. Avoid recomposing every static shell each tick.
    if(key>=0){child.matrixAutoUpdate=false;shells.push(child);}
    else fittings.push({child,radius2:key<=-1000000?(61+part.boundingSphere.radius)**2:key<=-1000?(246+part.boundingSphere.radius)**2:65**2});
  }
  mesh.matrixAutoUpdate=false;
  scene.add(mesh);
  function roomsNear(eye:THREE.Vector3,dt:number){
    for(const w of wells)w.step(dt);
    for(const shuttle of moving)if(shuttle.busy)shuttle.step(dt);
    for(const {child,radius2} of fittings)child.visible=child.geometry.boundingSphere!.center.distanceToSquared(eye)<radius2;
  }
  return { mesh, shells, roomsNear, chime, blow, wells, looms, lampsByRoom, vertices: data.pos.length / 3, lampAtP };
}

/** Night irradiance: one atlas layer per settlement or raised crossing,
 *  R the warm irradiance from lamps (a point source: cosine over distance squared), G from lit
 *  windows (lighting only what lies in front of them). Units: the emissive factor on albedo
 *  at full night. Read in bent world space. */
function lampMaps(villages: Village[], lightsOf: Light[][], groundAt: (s: number, z: number) => number, lamps: Builder['lights']) {
  const seat=courtSite(),NV=villages.length;
  const hall={...seat,s:seat.s+court.hallX};
  // The new lanterns hang over the stair and raised east circuit.
  // Rasterise their actual support height once, not the valley below or
  // a single fictitious plane through both levels of the palace.
  const floorAt=(s:number,z:number)=>{
    const x=s-seat.s,d=Math.abs(z-seat.z);
    if(d>=court.wingZ-16)return seat.h-court.rise+
      (court.galleryRise+court.rise)*Math.min(1,Math.max(0,(x-36)/50));
    if(x>=180)return seat.h+court.galleryRise;
    if(d>=69&&x>152)return seat.h+court.galleryRise*(x-152)/28;
    return seat.h;
  };
  const decks=[{site:hall,half:141},{site:{...hall,h:hall.h+55.92},half:48},{site:crossing,half:68}];
  const maps=[...villages,...decks];
  for(const {site,half} of decks)lightsOf.push(lamps.filter(p=>{
    if(Math.abs(p.s-site.s)>=half||Math.abs(p.z-site.z)>=half)return false;
    const floor=site===hall?floorAt(p.s,p.z):site.h;
    return p.y>=floor&&p.y<floor+16;
  }).map(p=>({...p,ns:0,nz:0,win:false})));
  // BA store the weighted lamp height and local floor. This keeps lamp
  // pools off roofs, out of the undercroft and off the valley far below.
  const data = new Float32Array(LM * LM * 4 * maps.length);
  maps.forEach((v, k) => {
    const tx = (2 * v.half) / LM, off = k * LM * LM * 4;
    const gAt = new Float32Array(LM * LM);
    if(k>NV)gAt.fill(decks[k-NV].site.h);
    else for (let y = 0; y < LM; y++) for (let x = 0; x < LM; x++) gAt[y * LM + x] = (k===NV?floorAt:groundAt)(v.site.s - v.half + (x + 0.5) * tx, v.site.z - v.half + (y + 0.5) * tx);
    for (const L of lightsOf[k]) {
      const rad = L.win ? 9 : 15;
      let ds = ((L.s - v.site.s) % CIRC + CIRC * 1.5) % CIRC - CIRC / 2;
      const cx = (ds + v.half) / tx - 0.5, cy = (L.z - v.site.z + v.half) / tx - 0.5, rr = rad / tx;
      for (let y = Math.max(0, Math.floor(cy - rr)); y <= Math.min(LM - 1, Math.ceil(cy + rr)); y++) for (let x = Math.max(0, Math.floor(cx - rr)); x <= Math.min(LM - 1, Math.ceil(cx + rr)); x++) {
        const dx = (x - cx) * tx, dz = (y - cy) * tx, r2 = dx * dx + dz * dz;
        if (r2 > rad * rad) continue;
        const hh = Math.max(0.4, L.y - gAt[y * LM + x]), d2 = r2 + hh * hh, d = Math.sqrt(d2);
        const fade = 1 - Math.pow(r2 / (rad * rad), 2);
        const at=off+(y*LM+x)*4;
        let flux=L.I*(hh/d)/d2*fade;
        if (L.win) {
          const nl = Math.hypot(L.ns, L.nz) || 1, out = (dx * L.ns + dz * L.nz) / nl / Math.max(d, 1e-3);
          if (out <= 0) continue;
          flux*=1.6*out;
        }else flux*=11;
        data[at+Number(L.win)]+=flux;
        data[at+2]+=flux*(L.y-gAt[y*LM+x]);
        data[at+3]+=flux;
      }
    }
    for(let i=0;i<gAt.length;i++){
      const at=off+i*4;
      data[at+2]=gAt[i]+data[at+2]/Math.max(.000001,data[at+3]);
      data[at+3]=gAt[i];
    }
  });
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(data[i], 60000));
  const tex = new THREE.DataArrayTexture(half, LM, LM, maps.length);
  tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType; tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const uV=uniformArray(maps.map(v=>new THREE.Vector4(v.site.s,v.site.z,v.half,0)), 'vec4');
  const warm = vec3(1.0, .525, .216);
  // Select a raised deck only in its own height band.
  const lampAtP = (P:any, wallness:any=float(0), normal?:any)=>{
    const angle=P.x.atan(P.y.negate()).mul(R);
    const s=select(angle.lessThan(0),angle.add(CIRC),angle),h=float(R).sub(length(P.xy));
    let layer:any=int(s.div(REGION_LEN).floor().mod(NV));
    decks.forEach(({site,half},i)=>{
      const inside=abs(s.sub(site.s)).lessThan(half).and(abs(P.z.sub(site.z)).lessThan(half))
        .and(h.greaterThan(site.h-.47-(site===hall?court.rise:0))).and(h.lessThan(site.h+16+(site===hall?court.galleryRise:0)));
      layer=select(inside,int(NV+i),layer);
    });
    const q=(uV as any).element(layer);
    const uv=vec2(s.sub(q.x),P.z.sub(q.y)).div(q.z.mul(2)).add(.5);
    const inside = step(0,uv.x).mul(step(uv.x,1)).mul(step(0,uv.y)).mul(step(uv.y,1));
    const t=texture(tex,uv).depth(layer).level(float(0));
    const distance=abs(h.sub(t.b));
    const reach=max(1,t.b.sub(t.a));
    const fade=smoothstep(10,3,h.sub(t.b)).mul(smoothstep(-3,-.2,h.sub(t.a)));
    const rise=reach.add(1).div(distance.add(1)).min(2.12);
    // The lamp field grows brighter on the lit side of a column.
    // One directional difference on night masonry, not a loop over lights.
    let face:any=float(1);
    if(normal){
      const tangent=normalize(vec2(P.y.negate(),P.x));
      const projected=vec2(dot(tangent,normal.xy),normal.z);
      const towards=texture(tex,uv.add(projected.div(q.z.mul(2)))).depth(layer).level(float(0)).rg;
      const gradient=towards.x.add(towards.y).sub(t.r).sub(t.g).div(t.r.add(t.g).add(.025));
      face=mix(float(1),gradient.mul(1.32).add(.59).clamp(.21,1.15),wallness);
    }
    return warm.mul(t.r.add(t.g.mul(wallness.mul(-.85).add(1)))).mul(inside).mul(fade).mul(rise).mul(face);
  };
  return {lampAtP};
}

// A quarter-metre survey of the main court deck, in world space.
// Estimate lost diffuse sky at the feet of piers and parapets. The
// floor below a bridge and the high gallery above are different receivers.
function courtShelter(body:Masonry,P:any,normal:any){
  const site=courtSite(),s=site.s+court.hallX,z=site.z,h=site.h;
  const size=1024,pitch=.25,half=size*pitch/2;
  const pixels=new Uint8Array(size*size);
  const blocks=new Set<import('../ring/masonry.ts').Block>();
  for(const list of body.grid.values())for(const b of list){
    if(b.top<h+.25||b.bottom>h+.72||b.stair||b.rise||b.axes||
       Math.abs(b.x-s)>half+b.a||Math.abs(b.z-z)>half+b.b)continue;
    blocks.add(b);
  }
  for(const b of blocks){
    const reach=Math.min(4,b.top-h);
    const cx=b.x-s+half,cz=b.z-z+half;
    const first=(v:number)=>Math.max(0,Math.floor((v-reach)/pitch));
    const last=(v:number)=>Math.min(size,Math.ceil((v+reach)/pitch));
    const right=last(cx+b.a),end=last(cz+b.b);
    for(let j=first(cz-b.b);j<end;j++)for(let i=first(cx-b.a);i<right;i++){
      const x=Math.abs((i+.5)*pitch-cx),y=Math.abs((j+.5)*pitch-cz);
      const r=b.round?Math.hypot(x,y):0;
      const d=b.round?Math.max(0,r-b.a,(b.bore??0)-r):Math.hypot(Math.max(0,x-b.a),Math.max(0,y-b.b));
      if(d>=reach)continue;
      const solid=Math.min(1,Math.min(b.a,b.b)*3);
      const shade=(1-d/reach)**2*solid/(1+d*2+Math.max(0,b.bottom-h));
      const at=j*size+i;
      pixels[at]=Math.max(pixels[at],Math.round(255*shade));
    }
  }
  const field=new THREE.DataTexture(pixels,size,size,THREE.RedFormat);
  field.magFilter=THREE.LinearFilter;
  field.minFilter=THREE.LinearMipmapLinearFilter;field.generateMipmaps=true;field.needsUpdate=true;
  const centre=stripToWorld(s,h,z);
  // Sample on the exposed side, not inside the pier itself. Blur
  // the cast of neighbouring masonry as the receiver rises above it.
  const offset=P.sub(vec3(...centre)).add(normal.mul(.22));
  const reach=length(P.sub(cameraPosition)).mul(.004);
  const height=abs(float(R-h).sub(length(P.xy)));
  return Fn(()=>{
    const visibility=float(1).toVar();
    If(height.lessThan(1.6).and(dot(offset,offset).lessThan(2*half*half)),()=>{
      const uv=vec2(dot(offset.xy,vec2(Math.cos(s/R),Math.sin(s/R))).mul(R/(R-h)),offset.z).div(2*half).add(.5);
      const weight=smoothstep(.5,.47,max(abs(uv.x.sub(.5)),abs(uv.y.sub(.5))));
      const lod=height.mul(2.6).add(reach).max(1).log2();
      const shade=texture(field,uv).level(lod).r.mul(weight).mul(smoothstep(1.6,.07,height));
      visibility.subAssign(shade.mul(.54));
    });
    return visibility;
  })();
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
