import { vault } from '../../src/ring/formations.ts';
import {incise} from './watershed.ts';
// A geomorphic pass over the continuous strip. All horizontal noise periods
// divide the circumference. Work from the unmodified valley so that a ridge
// cannot move its own watershed as the bake walks along a row.
import { duneSection, sandstone, sandSea } from '../../src/ring/dunes.ts';
import { rainShadow } from '../../src/ring/rain-shadow.ts';
import { DX, HW, NX, NZ } from '../../src/ring/const.ts';
import { offset, seats, type valley } from '../../src/ring/country.ts';
import { quarters, upperLane } from '../../src/ring/quarters.ts';
import { fbm, ridged, ss } from '../../src/ring/noise.ts';

export function escarpments(height:Float32Array, rivers:ReturnType<typeof valley>[]) {
  const original=height.slice();
  for(let x=0;x<NX;x++) {
    const s=(x+.5)*DX,v=rivers[x],town=seats[Math.floor(s/3000)];
    const district=(a:number,b:number,c:number)=>1-ss(b,c,Math.abs(offset(s-a)));
    const chalk=district(1500,620,1520), crags=district(16800,890,1990),
      slate=district(19300,860,1780), divide=district(11200,1830,3200),
      low=Math.max(district(4560,780,1480),district(22450,850,1700));
    const shoulders=3.5+51*chalk+67*slate+43*crags;
    for(let y=1;y<NZ-1;y++) {
      const i=x+y*NX,z=(y+.5)*DX-HW,h=original[i],rise=h-v.level;
      if(rise<5)continue;
      const land=ss(5,40,rise)*ss(18,86,Math.abs(z-v.road))*
        ss(town.r*.94,town.r*1.51,Math.hypot(s-town.s,z-town.z))*
        (1-district(13500,96,160)*(1-ss(105,185,Math.abs(z+361))))*
        (1-district(12800,58,133)*(1-ss(236,291,Math.abs(z))))*
        (1-district(16356,22,84)*(1-ss(96,227,Math.abs(z))))*
        (1-district(13005,18,58)*(1-ss(216,277,Math.abs(z))));
      if(!land)continue;
      const slope=Math.hypot(original[y*NX+(x+1)%NX]-original[y*NX+(x+NX-1)%NX],original[i+NX]-original[i-NX])/(2*DX);
      const exposure=ss(.24,1.25,slope+ss(120,420,rise)*.35);
      const warp=fbm(s,z,65,4,921),grain=fbm(s,z,352,4,613);
      // Long spurs point down the two sides of each catchment. In the bay
      // and at the quarry, resistant beds break off in staggered headwalls.
      const fan=s+warp*94+grain*9+.23*z, high=ss(39,420,rise);
      const ribs=ridged(fan,z*.53,112,5,17), bastion=fbm(fan,z*.83,94,3,552);
      const scarp=ss(-.08,.25,bastion+.25*grain)*ss(41,175,rise);
      const peak=high*(1-low)*(ribs-.38)*(85+139*divide);
      const bedding=h+warp*40+grain*4+z*.073;
      const ledge=Math.tanh(Math.sin(bedding*.19)*1.9)+.47*Math.sin(bedding*.44);
      const joint=fbm(fan,z*.4,474,3,175);
      const teeth=(ledge*(1.8+slate+chalk)+joint*12+grain*7)*exposure;
      // Preserve the lake margins and the design clearance of the glass rim.
      const change=peak+shoulders*scarp+(ribs-.49)*exposure*32+teeth+grain*(2+3*low);
      height[i]=h+land*Math.max(-rise*.65,Math.min(change,(992-h)*.83));
    }
  }
}

// Cut a terrace into a steep yard before the final road and survey passes.
// Never fill a wet cell, cross the towpath or change a neighbouring plot's
// target height. The slipways deliberately straddle the shallows.
export function terraces(height:Float32Array,water:Float32Array,rivers:ReturnType<typeof valley>[]) {
  const old=height.slice();
  // Blend neighbouring shoulders, but never let the last shoulder painted
  // raise or lower the interior of another building's foundation.
  const cuts=new Map<number,{sum:number;weight:number;blend:number}>();
  for(const plots of quarters)for(const p of plots){
    if(p.trade==='slip')continue;
    const {s,z,w,d}=p;
    const cx=Math.floor(s/DX),cy=Math.floor((z+HW)/DX),level=old[cy*NX+cx];
    const extentX=Math.ceil((w/2+11)/DX),extentY=Math.ceil((d/2+11)/DX);
    for(let x=cx-extentX;x<=cx+extentX;x++)for(let y=cy-extentY;y<=cy+extentY;y++){
      const i=y*NX+x,u=(x+.5)*DX,v=(y+.5)*DX-HW;
      const edge=Math.max(Math.abs(u-s)-w/2,Math.abs(v-z)-d/2);
      if(edge>=11||water[i]>-100||old[i]<rivers[x].level+1)continue;
      const wgt=(1-ss(.3,11,edge))*ss(8,20,Math.abs(v-rivers[x].road));
      if(!wgt)continue;
      const weight=wgt/Math.max(.001,edge+1)**2;
      const cut=cuts.get(i)??{sum:0,weight:0,blend:0};
      cut.sum+=weight*Math.max(rivers[x].level+1,level);cut.weight+=weight;
      cut.blend=Math.max(cut.blend,wgt);cuts.set(i,cut);
    }
  }
  for(const [i,c] of cuts)height[i]+=c.blend*(c.sum/c.weight-height[i]);
  // The uphill street follows a shelf. Taper back into rock beyond the roofs
  // and down to the square on the outer side of the lane.
  const town=seats[4];
  for(let x=Math.floor((town.s-122)/DX);x*DX<town.s+122;x++){
    const s=(x+.5)*DX,ledge=upperLane(s),end=1-ss(98,122,Math.abs(s-town.s));
    for(let y=0;y<NZ;y++){
      const i=y*NX+x,d=(y+.5)*DX-HW-ledge.z;
      if(d< -36||d>32||water[i]>-100)continue;
      const weight=end*ss(-36,-15,d)*(1-ss(4,32,d));
      height[i]+=weight*(ledge.h-height[i]);
    }
  }
}

// Wind has excavated the soft layer below a hard red cap. The same tilted
// beds crop out on separate islands of rock. Long dunes run between them;
// their short lee face is steeper than the upwind side.
export function badlands(height:Float32Array,rivers:ReturnType<typeof valley>[]){
  for(let x=0;x<NX;x++){
    const s=(x+.5)*DX,bed=rivers[x];
    for(let y=NZ/2;y<NZ;y++){
      const z=(y+.5)*DX-HW,i=x+y*NX;
      const lee=sandSea(s,z);
      const dry=rainShadow(s,z,bed)*ss(1,38-lee*26,height[i]-bed.level);
      if(!dry)continue;
      const swale=fbm(s,z,51,3,130),wind=fbm(s,z,133,3,700),grain=fbm(s,z,447,3,88);
      const wave=(s*.72+z*.48+42*swale+13*wind)/94;
      const p=wave-Math.floor(wave),dune=ss(0,.73,p)*(1-ss(.73,1,p));
      const base=bed.level+103*(ss(12200,13650,s)-ss(12994,13014,s));
      const basin=base+15+z*.019+11*swale+2*wind+dune*(5+3*wind)+.49*grain;
      const cap=fbm(s+swale*64,z+wind*28,79,3,444)+.05*grain;
      const exposure=cap+(z-740)*.00054+.17*Math.cos((s-12150)/360);
      const bench=ss(-.16,.13,exposure)*37+ss(.065,.174,exposure)*48+ss(.19,.25,exposure)*52;
      const crown=bench+ss(.24,.36,exposure)*(16+swale*14)+ss(.34,.41,exposure)*45;
      const caps=.24*ss(11850,12430,s)*ss(13470,12840,s)*ss(480,806,z);
      const red=basin+caps*(crown+(1-dune)*ss(15,60,crown)*6);
      const sand=base+8+.017*z+3.8*swale+.54*wind+grain*.071+
        (lee?duneSection(s,z,'high').height:0);
      height[i]+=dry*(red+(sand-red)*lee-height[i]);
    }
  }
}

// Move loose soil down steep slopes. Protect surveyed abutments,
// town floors and shorelines. One pass reads only the preceding surface.
export function weatherSlopes(h:Float32Array,w:Float32Array,rivers:ReturnType<typeof valley>[]){
  const weight=new Float32Array(h.length),prev=h.slice();
  for(let x=0;x<NX;x++){
    const s=(x+.5)*DX,town=seats[Math.floor(s/3000)],v=rivers[x];
    for(let j=1;j<NZ-1;j++){
      const i=j*NX+x,z=(j+.5)*DX-HW;
      if(w[i]>-100||w[i-NX]>-100||w[i+NX]>-100||w[x?i-1:i+NX-1]>-100||w[x===NX-1?i-NX+1:i+1]>-100||Math.abs(z-v.road)<23||Math.hypot(s-town.s,z-town.z)<town.r+25||
        s>12450&&s<13700&&Math.abs(z)<515||s>15960&&s<16600&&Math.abs(z)<390||
        Math.abs(s-18800)<68&&Math.abs(z+305)<115||
        Math.abs(s-11418)<150&&Math.abs(z+467)<140||
        Math.abs(s-1690)<56&&z< -1070||Math.abs(s-6880)<65&&Math.abs(z+166)<70)continue;
      // Mobile sand already has a slip face. Twelve passes of bedrock
      // erosion previously removed every lip and left a rounded hill.
      const sand=sandSea(s,z)*ss(3,0,sandstone(s,z));
      weight[i]=(1-sand*.974)*ss(22,48,Math.abs(z-v.road))*ss(town.r+25,town.r+69,Math.hypot(s-town.s,z-town.z));
    }
  }
  incise(h,w,weight);
  for(let pass=0;pass<12;pass++){
    prev.set(h);
    for(let i=NX;i<h.length-NX;i++){
      if(!weight[i])continue;
      const x=i%NX,a=prev[x?i-1:i+NX-1],b=prev[x===NX-1?i-NX+1:i+1],c=prev[i-NX],d=prev[i+NX];
      const peak=prev[i]-Math.min(a,b,c,d);
      const flux=(a+b+c+d)*.25-prev[i];
      // Only take material off a crest: preserve gullies and low passes.
      h[i]+=Math.min(0,flux)*ss(1.2,4.5,peak)*weight[i]*.71;
    }
  }
  settleLowlands(h,prev,weight,rivers);
}

// Move only the excess above a stable soil grade. Equal and opposite
// transfers on a shared edge preserve the broad profile and soil volume.
// Retain the exclusions for water, engineered sites and mobile sand.
function settleLowlands(h:Float32Array,prev:Float32Array,weight:Float32Array,rivers:ReturnType<typeof valley>[]){
  const active:number[]=[];
  for(let i=NX;i<h.length-NX;i++){
    if(!weight[i])continue;
    const v=rivers[i%NX],rise=h[i]-v.level,z=(Math.floor(i/NX)+.5)*DX-HW;
    // The dry passage is under a second walkable surface, not a scarp.
    const cave=ss(0,37,Math.max(Math.abs((i%NX+.5)*DX-vault.s)-224,Math.abs(z-vault.z)-124));
    // Preserve both surveyed footways and the divider in the split gorge.
    const slot=ss(0,42,Math.max(Math.abs((i%NX+.5)*DX-11945)-615,Math.abs(z-732)-307));
    weight[i]*=cave*slot*ss(2,13,rise)*ss(110,58,rise)*ss(12,52,Math.abs(z-v.centre)-v.width);
    if(weight[i])active.push(i);
  }
  function transfer(i:number,j:number){
    const d=prev[i]-prev[j],excess=Math.abs(d)-.32*DX;
    if(excess<=0||!weight[j])return;
    const moved=Math.sign(d)*excess*.19*Math.min(weight[i],weight[j]);
    h[i]-=moved;
    h[j]+=moved;
  }
  for(let pass=0;pass<16;pass++){
    prev.set(h);
    for(const i of active){
      transfer(i,i%NX===NX-1?i-NX+1:i+1);
      transfer(i,i+NX);
    }
  }
}

// Erosion deliberately skips border texels. Do not leave that unmodified
// sample as a cliff behind the glass. A narrow shoulder meets the rim seal.
export function sealMargins(height:Float32Array){
  for(let x=0;x<NX;x++)for(const dir of [-1,1]){
    const edge=x+(dir>0?0:(NZ-1)*NX),inward=dir*NX;
    const h=height[edge+inward*3];
    for(let j=2;j>=0;j--)height[edge+j*inward]=h+(height[edge+j*inward]-h)*ss(1,3,j);
  }
}
