// Different histories on opposite banks. The original incised relief survives
// at the divide, falls, headland and quarry. Elsewhere build out from the
// channel, not down from a common mountainous rim. All heights in metres.
import { CIRC, DX, HW, NX, NZ } from '../../src/ring/const.ts';
import { seats, type valley } from '../../src/ring/country.ts';
import { fbm, ss } from '../../src/ring/noise.ts';

const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const belt=(s:number,start:number,end:number,fade:number)=>
  ss(start-fade,start+fade,s)*ss(end+fade,end-fade,s);

// The few places where the bank can rejoin the river beyond its usual
// width. These lie well away from either head drop.
export const backwater=(s:number)=>s<600 || (s>3100 && s<6000) || s>21000;

export function banks(height:Float32Array,rivers:ReturnType<typeof valley>[]){
  for(let x=0;x<NX;x++){
    const s=(x+.5)*DX,v=rivers[x],town=seats[Math.floor(s/3000)];
    const head=ss(0,950,s)*ss(3100,2140,s);
    const estuary=s>CIRC/2?s-CIRC:s;
    const tide=ss(-2900,-1900,estuary)*ss(570,-500,estuary);
    const divide=belt(s,9370,13200,650);
    const waterfall=belt(s,16050,16950,470);
    const gorge=belt(s,12480,13200,220);
    const stone=belt(s,17500,19100,510);
    // Bring the far surface across a dam gradually. Never project the
    // abrupt difference between two water levels all the way to the seal.
    const lift=103*(ss(12200,13650,s)-ss(12994,13014,s))+
      54*(ss(16350,16366,s)-ss(15800,17000,s));
    for(let y=0;y<NZ;y++){
      const i=y*NX+x,z=(y+.5)*DX-HW,opposite=z>v.centre;
      const shore=Math.abs(z-v.centre)-v.width;
      if(shore<3)continue;
      const keep=opposite?Math.max(stone,waterfall,gorge*ss(690,315,z)):
        Math.max(head*ss(-690,-1090,z),divide,waterfall,stone*ss(19350,18780,s)*ss(-710,-320,z));
      const blend=(1-keep)*ss(3,92,shore)*ss(12,84,Math.abs(z-v.road))*
        ss(town.r*1.24,town.r*2.05,Math.hypot(s-town.s,z-town.z))*
        (1-belt(s,13372,13628,57)*ss(188,112,Math.abs(z+361)));
      if(blend===0)continue;
      const n=fbm(s,z,38,4,731), f=fbm(s,z,121,3,649), grain=fbm(s,z,425,3,103);
      const d=mix(shore,Math.abs(z),ss(120,820,shore));
      // Shift formation boundaries along bedding, not down a line of longitude.
      const u=s+107*n+39*f, base=v.level+lift*ss(110,490,shore);
      // Wave-cut strand, broad chalk platforms and intermittent bluffs.
      const shelf=d+137*n+43*f;
      const chalk=4+.019*d+5*f+grain+ss(164,218,shelf)*(14+6*n)
        +ss(455,510,shelf)*(23+17*n+9*f)+ss(700,910,shelf)*(26+41*n);
      let h=chalk;
      if(s>2200){
        // Two shallow steps on the farm bank. Old meanders cut through
        // natural levees on the other; the dry rim forms a low watershed.
        const fields=5+d*.014+11*n+2.6*f+.59*grain+
          ss(297,342,shelf)*5+ss(630,716,shelf)*9;
        const loop=Math.hypot((s-4410)*.58+.31*(z-450)+65*n,z-472+107*n+26*f)+19*f;
        const oxbow=ss(91,154,z)*ss(111,261,Math.abs(s-4410)+ss(435,550,z)*265)*
          ss(76+26*n,21,Math.abs(loop-243));
        const flats=3+ss(380,1010,d)*(17+19*n)+4*n+2.7*f+.6*grain;
        h=mix(h,opposite?mix(flats,-3.6+f,oxbow):fields,ss(2380,3410,u));
      }
      if(s>4960){
        // Long rounded forest ridges with different spacing and height,
        // broken by glades where the ends of the ridges run out.
        const roll=fbm(s+.36*z+47*n,z*.34,104,3,563);
        const hill=ss(-.28,.54,roll+.36*n);
        const cedar=10+ss(80,860,d)*(41+57*n)+ss(30,420,d)*hill*(68+50*f)+5*f+grain;
        h=mix(h,cedar,ss(5350,6580,u));
        // A tilted open grass table across the water from the high country.
        const steppe=12+d*.041+28*n+5*f+grain+ss(386,520,shelf)*(25+24*n);
        h=mix(h,steppe,ss(7950,9520,u));
      }
      if(s>12500){
        // Springs in the limestone pay for a chain of scalloped benches.
        // Flatten each tread while keeping the underlying regional tilt.
        const karst=d*.062+36*n+13*f;
        const tread=karst/14, part=tread-Math.floor(tread);
        const ledges=17+karst+11*(ss(.51,.85,part)-part)+2*f+grain;
        h=mix(h,ledges,ss(13000,14300,u));
        // A long strand with asymmetric spits below the quarry.
        const spit=fbm(s+.47*z,z*1.9,48,3,738);
        const strand=4+d*.021+5*n+3*f+grain+ss(210,660,d)*(24+24*spit);
        // The underlying rock must meet across the whole seam, even
        // where the tidal fill peters out on the high outer banks.
        h=mix(h,mix(strand,chalk,ss(CIRC-610,CIRC,s)),ss(17100,18350,u));
      }
      if(tide>0){
        // Distributaries, not a scatter of round ponds. Leave a low outer
        // berm and a winding succession of elongated islands between runs.
        const runs=fbm(s+.61*z,z*2.4,59,3,132)+n*.32;
        const bank=1.1+3.6*n+2.8*f+.52*grain;
        const creek=ss(.22,.035,Math.abs(runs+.08));
        const marsh=mix(bank,-3.1+f,creek)+ss(719,1080,Math.abs(z)+150*n+26*f)*(10+6*n);
        h=mix(h,marsh,tide*ss(0,112,shore+115*n));
      }
      height[i]=mix(height[i],base+Math.max(backwater(s)?-5:1.6,h),blend);
    }
  }
}
