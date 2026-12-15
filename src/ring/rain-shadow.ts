import { valley } from './country.ts';
import { fbm, ss } from './noise.ts';

// The high range shelters the far bank. Let the wet fringe follow the actual
// river and reservoir, not a straight line across water or the town plots.
export function rainShadow(s:number,z:number,bed?:ReturnType<typeof valley>){
  if(s<=10800||s>=15800||z<90)return 0;
  const {centre,width}=bed??valley(s);
  const eddy=fbm(s,z,49,3,800)*124;
  const town=1-ss(100,262,Math.abs(s-12800));
  return ss(10800,11750,s)*ss(15800,14850,s)*(1-town*(1-ss(395,590,z)))*
    ss(80,325,z-centre-width+eddy)*ss(90,230,z);
}
