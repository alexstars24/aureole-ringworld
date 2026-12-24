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

// Remnant floodways in the dry grass table. A broad alluvial floor
// narrows upstream; the tributary joins the same trunk. A discontinuous
// gallery of trees survives on its banks, not as a line down its middle.
export function dryWash(s:number,z:number){
  const fold=fbm(s,z,93,3,929),rill=fbm(s+.31*z,z,376,2,514);
  const axis=s-10647+.32*(z-730)+79*fold+17*rill;
  const fork=axis-Math.max(0,z-697+fold*48)*1.26;
  const d=Math.min(Math.abs(axis),Math.abs(fork)+.11*Math.max(0,690-z));
  const width=21+21*ss(1110,365,z)+10*fold;
  const apron=ss(width*2.9,0,d);
  const run=ss(width*.83,width*.14,d);
  const fringe=ss(width*1.78,width*.56,d)*(1-.87*run);
  return {apron,run,fringe};
}

// Continuous moisture masks used by the plant scatter, relief and atlas.
export function saltPan(s:number,z:number){
  if(s<13800||s>16000||z> -505)return 0;
  const rim=Math.max(Math.abs((s-14910)/1060),Math.abs((z+846)/320));
  return ss(1,.65,rim+fbm(s,z,89,4,910)*.057);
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
  if(z<0){
    const lee=s+fbm(s,z,37,4,49)*410;
    const drift=ss(13840,14370,lee)*ss(15980,15360,lee);
    if(!drift)return saltPan(s,z);
    const {centre,width}=bed??valley(s);
    return Math.max(saltPan(s,z),drift*ss(9,113,centre-width-z+fbm(s,z,129,3,424)*48));
  }
  if(z<90)return 0;
  const {centre,width}=bed??valley(s);
  const eddy=fbm(s,z,49,3,800)*124;
  const town=1-ss(100,262,Math.abs(s-12800));
  const lee=s+eddy*2.2+fbm(s,z,28,3,114)*362;
  return ss(10800,11750,lee)*ss(16100,15440,lee)*ss(83,137,springBank(s,z))*(1-town*(1-ss(395,590,z)))*
    ss(80,325,z-centre-width+eddy)*ss(90,230,z);
}
