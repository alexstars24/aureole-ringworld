// A geomorphic pass over the continuous strip. All horizontal noise periods
// divide the circumference. Work from the unmodified valley so that a ridge
// cannot move its own watershed as the bake walks along a row.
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
