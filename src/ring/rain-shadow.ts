import { floodwood, springBank } from './habitats.ts';
import { valley } from './country.ts';
import { fbm, ss } from './noise.ts';

// The outer grass table drains towards the river. Beyond the last
// melt-fed fold the grass sets seed standing. One long front follows
// the shoulder, not a threshold on each tuft's drainage or exposure.
export function savanna(s:number,z:number){
  if(s<9500||s>12500||z<50)return 0;
  const {centre,width}=valley(s);
  const bank=z-centre-width;
  const brow=s+z*.24+62*Math.sin(z/145)+34*Math.sin(z/87);
  const margin=bank+44*Math.sin(s/187)+16*Math.sin(s/76);
  return ss(10130,10540,brow)*ss(12500,11870,s)*ss(65,345,margin)*ss(50,290,z);
}

// Seasonal drainage runs down the table. The offset of each reach is a
// function of station alone: a bend cannot split the thalweg into islands.
export function dryWash(s:number,z:number){
  const bend=fbm(10647,z,92,3,929),cut=fbm(10647,z,364,2,514);
  const axis=s-10647+.32*(z-730)+84*bend+19*cut;
  const fork=axis-Math.max(0,z-697)*1.19+ss(697,804,z)*42*fbm(10954,z,142,3,63);
  const side=fbm(10447,z,179,3,748);
  const west=axis+Math.max(0,z-555)*.72+ss(555,670,z)*(48*side-16*cut);
  const east=s-11345-.48*(z-650)-76*fbm(11345,z,123,3,716);
  // The western feeder becomes shallower and narrower towards its head.
  const head=ss(1050,760,z);
  const d=Math.min(Math.abs(axis),Math.abs(fork)*.91,Math.abs(west)*.94+65*(1-head),Math.abs(east));
  // A resistant outer bank cuts sharply; colluvium fills the inner toe.
  const sidewall=fbm(s,z,327,3,43);
  const width=(27+15*ss(1110,365,z)+11*bend)*(1+.55*sidewall);
  const apron=ss(width*3.04,0,d);
  const run=ss(width*.92,width*.1,d);
  const bank=ss(width*.53,width*.09,d);
  const fringe=ss(width*1.35,width*.34,d)*(1-.93*bank);
  return {apron,run,fringe,bank};
}

// Weathered granite ribs. Model the buried foot and emergent lobes in
// the height field itself so that they persist past the small-rock cut.
const ribs=[
  [10449,704,26,15,5.6],[10469,697,17,10,3.6],[10435,711,15,10,3.2],
  [10536,897,32,18,7.8],[10515,901,17,15,3.9],[10791,569,45,25,11],
  [10814,552,27,17,7],[10774,561,24,14,5],[10983,786,46,21,12],
  [11018,764,26,17,9],[10972,814,31,18,7],[11226,441,28,16,7],
  [11364,1040,55,27,12],[11329,1048,35,23,8],[11659,574,40,24,10],
];
// Bin these once: the rock, canopy and soil surveys revisit the same
// area at different spacings. Keep the unrolled coordinates in metres.
const cells=new Map<number,number[][]>();
for(const rib of ribs){
  const [x,y,w,l]=rib;
  for(let i=Math.floor((x-w-l)/64);i<=Math.floor((x+w+l)/64);i++){
    for(let j=Math.floor((y-w-l)/64);j<=Math.floor((y+w+l)/64);j++){
      const key=i*64+j;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key)!.push(rib);
    }
  }
}
export function granite(s:number,z:number){
  const group=cells.get(Math.floor(s/64)*64+Math.floor(z/64));
  if(!group)return 0;
  let rise=0;
  for(const [x,y,w,l,h] of group){
    const a=s-x,b=z-y;
    if(Math.abs(a)>w+l||Math.abs(b)>w+l)continue;
    const r=((a-.47*b)/w)**2+((b+.47*a)/l)**2;
    if(r<1)rise=Math.max(rise,h*(1-r)**.81);
  }
  return rise;
}

// Continuous moisture masks used by the plant scatter, relief and atlas.
export function saltPan(s:number,z:number){
  if(s<13500||s>16300||z> -380)return 0;
  // A shallow evaporating basin, not a box in map coordinates.
  const bend=fbm(s,z,39,3,174);
  const rim=Math.hypot((s-14910+119*bend)/1040,(z+846+83*bend)/320);
  return ss(1.08,.61,rim+fbm(s,z,89,4,910)*.088);
}
export function waterMeadow(s:number,z:number){
  if(s>19700&&s<20940)return ss(1,.63,Math.hypot((s-20322)/620,(z+838)/245));
  if(s<2800||s>6050)return 0;
  if(z>150)return floodwood(s,z);
  const edge=valley(s).road-z;
  return ss(2800,3140,s)*ss(6050,5600,s)*ss(237,106,edge)*ss(-185,-85,edge);
}

// The high range shelters the far bank. Let the wet fringe follow the actual
// river and reservoir, not a straight line across water or the town plots.
export function rainShadow(s:number,z:number,bed?:ReturnType<typeof valley>){
  if(s<=10800||s>=16100)return 0;
  // The air is dry on both banks below the head lake. Sand blows
  // across the towpath but a narrow green strip follows the stream.
  if(z<90){
    const lee=s+fbm(s,z,37,4,49)*410;
    const drift=ss(13840,14370,lee)*ss(15980,15360,lee);
    if(!drift)return saltPan(s,z);
    const {centre,width}=bed??valley(s);
    return Math.max(saltPan(s,z),drift*ss(90,-60,z)*ss(9,113,centre-width-z+fbm(s,z,129,3,424)*48));
  }
  const {centre,width}=bed??valley(s);
  const eddy=fbm(s,z,49,3,800)*124;
  const town=1-ss(100,262,Math.abs(s-12800));
  const lee=s+eddy*2.2+fbm(s,z,28,3,114)*362;
  // Water spreads farther along the hollow than up the outer scarp.
  // Keep the basin floor moist; vary the drying front, not the waterline.
  const bank=springBank(s,z);
  const fringe=bank>340?1:ss(32,222,bank+ss(48,148,bank)*(eddy*.58+fbm(s,z,251,3,441)*42));
  return ss(10800,11750,lee)*ss(16100,15440,lee)*ss(10800,11050,s)*ss(16100,15900,s)*fringe*(1-town*(1-ss(395,590,z)))*
    ss(80,325,z-centre-width+eddy)*ss(90,230,z);
}

// The water table reaches farther under a low shelf than up a steep bank.
// Only redistribute marginal cover. Do not green salt crust, wet rock or
// the dry interior, and never draw a new lake just to mask a boundary.
export function marginDryness(dry:number,reach:number,rise:number,flow:number){
  if(dry<=0||dry>=1)return dry;
  const access=ss(118,6,reach)*ss(14,1,Math.abs(rise));
  const channel=ss(3,9,flow);
  const exposure=ss(1,13,rise);
  const balance=.44*exposure-.61*access-.27*channel;
  return dry+dry*(1-dry)*balance;
}
