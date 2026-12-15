import { valley } from './country.ts';
import { fbm, ss } from './noise.ts';

// Continuous moisture masks used by the plant scatter, relief and atlas.
export function saltPan(s:number,z:number){
  if(s<13800||s>16000||z> -505)return 0;
  const rim=Math.max(Math.abs((s-14910)/1060),Math.abs((z+846)/320));
  return ss(1,.65,rim+fbm(s,z,89,4,910)*.057);
}
export function waterMeadow(s:number,z:number){
  if(s<2800||s>6050||z>150)return 0;
  const edge=valley(s).road-z;
  return ss(2800,3140,s)*ss(6050,5600,s)*ss(237,106,edge)*ss(-185,-85,edge);
}

// The high range shelters the far bank. Let the wet fringe follow the actual
// river and reservoir, not a straight line across water or the town plots.
export function rainShadow(s:number,z:number,bed?:ReturnType<typeof valley>){
  if(z<0)return saltPan(s,z);
  if(s<=10800||s>=15800||z<90)return 0;
  const {centre,width}=bed??valley(s);
  const eddy=fbm(s,z,49,3,800)*124;
  const town=1-ss(100,262,Math.abs(s-12800));
  return ss(10800,11750,s)*ss(15800,14850,s)*(1-town*(1-ss(395,590,z)))*
    ss(80,325,z-centre-width+eddy)*ss(90,230,z);
}
