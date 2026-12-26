// Offline only. No per-frame probes, particles or additional world sections.
import {NX,NZ,DX,HW,H_MIN,H_SCALE} from '../../src/ring/const.ts';
import {seats,type valley} from '../../src/ring/country.ts';
import {ss,fbm,hash} from '../../src/ring/noise.ts';
import {extendWater} from '../../src/ring/field.ts';
import {springs,vault} from '../../src/ring/formations.ts';
import {shoreField} from '../../src/ring/shore.ts';

export const quantiseHeight=(v:number)=>Math.max(1,Math.min(65535,Math.round((v-H_MIN)/H_SCALE)));

// Split runoff between all lower neighbours, weighted by squared descent.
// Bucket order is exact for the stored 16-bit surface. Water and closed
// depressions are sinks. Plateaux retain rain rather than draining by index.
export function contributingArea(height:Uint16Array,wet:Uint16Array,nx:number,nz:number){
  if(height.length!==nx*nz||wet.length!==height.length||nx<3)throw Error('Bad drainage grid');
  const order=new Uint32Array(height.length),bucket=new Uint32Array(65536);
  const area=new Float32Array(height.length).fill(1);
  for(const h of height)bucket[h]++;
  for(let i=1;i<bucket.length;i++)bucket[i]+=bucket[i-1];
  for(let i=0;i<height.length;i++)order[--bucket[height[i]]]=i;
  const target=new Uint32Array(8),weights=new Float64Array(8);
  for(let k=order.length-1;k>=0;k--){
    const i=order[k];
    if(wet[i])continue;
    const x=i%nx,left=x?-1:nx-1,right=x===nx-1?1-nx:1;
    let n=0,total=0;
    for(let row=i-nx;row<=i+nx;row+=nx){
      if(row<0||row>=height.length)continue;
      for(let c=-1;c<=1;c++){
        const j=row+(c<0?left:c?right:0);
        const fall=height[i]-(wet[j]||height[j]);
        if(fall<=0)continue;
        const w=fall*fall*(row!==i&&c!==0 ? .5 : 1);
        target[n]=j;weights[n++]=w;total+=w;
      }
    }
    for(let j=0;j<n;j++)area[target[j]]+=area[i]*weights[j]/total;
  }
  return area;
}

// The outlet cannot cut below its next downhill neighbour. Start with
// fresh relief, then let slope weathering round the sides of each incision.
// The final plant survey is routed again on the finished, quantised bed.
export function incise(h:Float32Array,w:Float32Array,erodible:Float32Array){
  const area=contributingArea(Uint16Array.from(h,quantiseHeight),
    Uint16Array.from(w,(v,i)=>v>h[i]+.02?quantiseHeight(v):0),NX,NZ);
  const original=h.slice();
  for(let i=NX;i<h.length-NX;i++){
    if(!erodible[i]||area[i]<7)continue;
    const x=i%NX,left=x?i-1:i+NX-1,right=x===NX-1?i-NX+1:i+1;
    const descent=h[i]-Math.min(original[left],original[right],original[i-NX],original[i+NX]);
    if(descent<=0)continue;
    const transport=ss(2.8,9,Math.log2(area[i]))*ss(.09,1.35,descent);
    h[i]-=Math.min(1.32,descent*.61)*transport*erodible[i];
  }
}

// Fit the two sides of a reach separately. A bend pushes the deepest
// thread away from the centre of curvature. Low shelves grow inward on
// the other side. Lakes instead inherit the contours of their margins.
// A bar grows diagonally off the inner bank; the fast thread scours
// downstream of a bend. Fractured bedding is exposed on lake shelves
// too. Use flow-relative coordinates, not a row of sinusoidal ridges.
function bedSection(s:number,across:number,width:number,channel:number,bend:number,run:number){
  const span=Math.max(13,width);
  const drift=fbm(s,0,123,3,982);
  const normal=across/span;
  const core=normal+.43*bend-.34*drift;
  const thread=Math.exp(-core*core*8);
  const cross=across-11*drift;
  const sediment=fbm(s,cross*3.7,213,2,342);
  const chute=ss(.15,.84,Math.abs(bend)+drift*.47);
  const shoal=ss(-.12,.39,sediment+.52*bend*normal)*ss(1.1,.63,Math.abs(normal));
  const reach=1.57*shoal-(.84+1.65*chute)*thread-.43;
  const joint=fbm(s,run*.87+across*.38,489,3,211);
  const shelf=(ss(-.14,.11,joint)-.5)*ss(3,13,run)*ss(76,22,run);
  return channel*reach+1.39*shelf+.64*sediment;
}

// Each submerged gravel tongue has a long upstream ramp, a short
// slip face and a plunge hollow just beyond it. Scatter in world space:
// neither a turn of the river nor a changing bank distance may stretch
// a formation into a row of parallel contour lines.
export function bedForms(s:number,z:number,river:number,slope:number){
  const cell=40,x=Math.floor(s/cell),y=Math.floor(z/cell);
  let relief=0;
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    const column=(i+NX*DX/cell)%(NX*DX/cell);
    const id=hash(column,j,1114);
    const direction=column*cell<13500?-1:1;
    const dx=s-cell*(i+((id&255)+.5)/256),dz=z-cell*(j+(((id>>>8)&255)+.5)/256);
    if(dx*dx+dz*dz>cell*cell)continue;
    const skew=((id>>>16)&255)/255-.5;
    const angle=Math.atan(slope)*river+skew*(2.95-1.31*river);
    const c=Math.cos(angle),d=Math.sin(angle);
    const across=direction*(c*dz-d*dx)/(9+(id>>>28)*.88);
    if(Math.abs(across)>=1)continue;
    const u=direction*(c*dx+d*dz)+across*(7*across+skew*10);
    const ramp=ss(-23,0,u)*ss(7,.5,u);
    const hollow=ss(1,10,u)*ss(26,10,u);
    relief+=ss(cell*cell,31*31,dx*dx+dz*dz)*ss(1,.08,Math.abs(across))*(ramp-hollow*.83)*(.63+((id>>>24)&15)*.075);
  }
  return relief;
}

// Transverse pools incised into the rock remain visible between bars.
function scouredReach(s:number,z:number,cross:number,channel:number,run:number,bend:number){
  const across=channel*cross+(1-channel)*z;
  const deflection=fbm(s,across,379,2,1113);
  const axis=across+8*deflection+channel*6*bend;
  const reach=fbm(s+.68*axis,axis*.72,845,2,1114);
  const chute=fbm(s,axis*1.84,657,2,1115);
  const step=ss(-.32,.32,reach+.43*deflection);
  const groove=ss(.267,.035,Math.abs(chute+.37*reach));
  const strength=ss(1.5,8,run)*ss(145,54,run);
  return strength*((step-.5)*1.33-groove*(.52+.91*(1-step)));
}

export function shapeBanks(h:Float32Array,w:Float32Array,rivers:ReturnType<typeof valley>[]){
  const survey=w.slice();
  extendWater(h,survey,Uint8Array.from(w,(v,i)=>Number(v>h[i]+.02)));
  const {dist,level}=shoreField(h,survey,NX,NZ,DX);
  for(let x=0;x<NX;x++){
    const s=(x+.5)*DX,v=rivers[x],town=seats[Math.floor(s/3000)];
    const l=rivers[(x+NX-16)%NX],r=rivers[(x+16)%NX];
    const bend=Math.tanh((l.centre+r.centre-2*v.centre)/11);
    const river=ss(158,53,v.width);
    const works=ss(85,155,Math.abs(s-13000))*ss(100,165,Math.abs(s-16360));
    if(!works)continue;
    for(let y=3;y<NZ-3;y++){
      const i=y*NX+x,z=(y+.5)*DX-HW,d=dist[i],cross=z-v.centre;
      if(d>28||Math.abs(s-13500)<115&&z< -245||Math.abs(s-vault.s)<510&&z< -540)continue;
      // Reserve fragile spring lips and the narrow walkable tombolo.
      if(Math.abs(s-springs.s)<220&&Math.abs(z-springs.z)<160)continue;
      if(s>7050&&s<7530&&Math.abs(z-679-38*Math.sin((s-7092)/96))<11)continue;
      const depth=level[i]-h[i];
      if(d>=0&&(depth>=-.04||depth< -6||w[i]>h[i]-.04))continue;
      const townClear=ss(town.r+12,town.r+68,Math.hypot(s-town.s,z-town.z));
      const free=works*ss(3*DX,12*DX,HW-Math.abs(z))*ss(24,52,Math.abs(z-v.road))
        *Math.max(townClear,ss(2,11,-d));
      if(free===0)continue;
      const channel=river*ss(v.width+56,v.width+10,Math.abs(cross))*ss(2,.1,Math.abs(level[i]-v.level));
      const inside=channel*bend*Math.tanh(cross/12);
      const lens=fbm(s,z,173,3,848),rib=fbm(s,z,656,2,771);
      const bar=ss(-.47,.54,inside+.85*lens+.32*rib);
      const run=-d;
      // Scour continues up the outside bank, changing its grade. Keep
      // the surveyed wet footprint, shallow fords and skiff draught.
      const bank=ss(28,3,Math.abs(d));
      const terrace=ss(1,7,run)*ss(27,9,run);
      const gradient=ss(.01,.44,Math.abs(depth))*ss(7,2,Math.abs(depth));
      const toe=(bar-.5)*bank*gradient*(d>=0?-1.42:1.65);
      // Carry the shallow approach into each reach without filling
      // existing swimming lanes. Change to the deeper cross section
      // below the navigation sill, not at the shoreline.
      const shoalLine=(cross+bend*v.width*.4+9*lens)/(.32*v.width);
      const notch=Math.exp(-shoalLine*shoalLine)*channel;
      const ledge=ss(.14,.01,Math.abs(lens+.31*rib))*ss(3,17,run);
      const shallow=ss(1,5,depth)*(2.7*lens+.91*rib+.83*ledge-1.76*notch);
      const deep=depth>2.2?1.76*lens+.81*rib+bedSection(s,cross,v.width,channel,bend,run):0;
      const delta=toe+terrace*(1.23*bar-.53)+shallow+ss(2.2,3.75,depth)*(deep-shallow);
      // Cut the channel first. Do not let a depositing bar cancel
      // scour on a navigation sill. Keep the deepest slip faces out
      // of the broad still estuary where the two reaches meet.
      const wet=d<0&&depth>.14&&run<150;
      const cut=wet?scouredReach(s,z,cross,channel,run,bend):0;
      const tongue=wet?bedForms(s,z,channel,(r.centre-l.centre)/(32*DX))*ss(150,68,run):0;
      const deposit=ss(2.2,3.2,depth);
      const bedrock=(cut<0?cut:cut*deposit)-.19;
      const load=ss(.14,1.36,depth)*(.31+.69*deposit)
        *(tongue<0?tongue:tongue*Math.max(ss(1.35,.56,depth),deposit));
      const change=free*(delta+ss(.45,2.45,depth)*bedrock+load*ss(15,71,Math.min(s,NX*DX-s)));
      if(d<0){
        // Keep even the thinnest wet sample above the encoder threshold.
        const shoal=Math.min(.29*depth,Math.max(0,depth-.04),Math.max(0,1.45-depth)*.56);
        const room=Math.max(shoal,depth-2.2);
        h[i]+=change<=0?change:room>0?room*Math.tanh(change/room):0;
      }else h[i]+=Math.max(change,depth+.04);
    }
  }
}

// Supply root-zone wetness rather than single-texel streaks. Average
// log catchment locally, keeping part of the channel response. A half
// octave is already below the useful precision of the plant thresholds.
export function rootDrainage(area:Float32Array,nx:number){
  const log=Float32Array.from(area,Math.log2);
  const result=new Uint8Array(log.length);
  for(let i=0;i<log.length;i++){
    const x=i%nx,a=i+(x?-1:nx-1),b=i+(x===nx-1?1-nx:1);
    const u=i>=nx?-nx:0,v=i+nx<log.length?nx:0;
    const along=(log[a]+log[b]+log[i+u]+log[i+v]);
    const corners=log[a+u]+log[b+u]+log[a+v]+log[b+v];
    const local=(log[i]*12+along*2+corners)/24;
    result[i]=Math.min(255,Math.round(2*local)*6);
  }
  return result;
}
