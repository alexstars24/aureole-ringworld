// A wind crossing the dry banks drives lobes past fixed islands of harder
// sandstone. Wind coordinate u points downwind; v runs along the crest.
// Use the same section for the cut through the road, the high bank, the
// mineral cover and the loose chips. All dimensions in strip metres.
import { rainShadow } from './rain-shadow.ts';
import { fbm, ss } from './noise.ts';

export function sandSea(s:number,z:number){
  if(s<12800||s>16400)return 0;
  const cross=fbm(s,z,65,3,202)*91,lee=s+cross+fbm(s,z,139,3,87)*43;
  return z<0?ss(13820,14330,lee)*ss(15984,15570,lee)*ss(-621,-460,z+cross)*ss(0,-114,z):
    ss(13060,13740,lee)*ss(16200,15400,lee)*ss(117,365,z+cross*.5);
}

// The survey is not a repeating material. Leave room beyond all four
// sides of the dry reaches so its mip levels cannot expose a false rim.
export const windSurvey={s:12700,z:-820,length:3700,width:2120} as const;

// A thin cap of blown sand stays on the stone. The two banks have
// different sections; the lower road sometimes crosses latitude zero.
// Compare the two surfaces before adding their common foundation.
export function duneSection(s:number,z:number,bank:'high'|'road'){
  const drift=windBed(s,z),rock=sandstone(s,z);
  const rib=rock+(bank==='road'?.21:.2)*drift;
  const base=bank==='road'?0:.16*Math.min(drift,rock);
  return {height:Math.max(drift,rib)+base,drift,exposed:rib-drift};
}

export function windDeposit(s:number,z:number,dry=rainShadow(s,z)){
  const wind=sandSea(s,z)*ss(.07,.68,dry);
  if(!wind)return {wind:0,bare:0,mobile:0};
  const {drift,exposed}=duneSection(s,z,z<0?'road':'high');
  const bare=ss(1.7,9.6,exposed);
  const mobile=wind*ss(.16,5,drift)*(1-bare);
  return {wind,bare,mobile};
}

// The upper part of the slip face is close to the angle of repose.
// At its foot the sand rolls into a concave apron rather than ending
// in a ruler-straight shadow. Its low end is tangent to the flat.
function lobe(x:number,height:number,toe:number,run:number){
  if(height<=0)return 0;
  if(x<0){
    const f=Math.max(0,1+x/run);
    return height*f*f*(1.45-.45*f);
  }
  const skirt=Math.min(height*.63,5.1);
  const fall=height-toe*x;
  if(fall>=skirt)return fall;
  const f=Math.max(0,1+fall/skirt);
  return .25*skirt*f*f;
}
export function windBed(s:number,z:number){
  const k=z<0?.72:1;
  const x=(s-14490)/k,y=z/k;
  const u=x*.943+y*.333,v=y*.943-x*.333;
  const swell=28*Math.sin(.0052*v+.0022*u)+19*Math.sin(.0099*v-.0039*u);
  const at=Math.floor((u+swell)/208);
  let high=0;
  // Each train carries asymmetric crescents. Their two horns run past
  // the central face. Smaller detached dunes occupy some, not all, gaps.
  for(let i=at-1;i<=at+1;i++){
    const phase=i*4.233;
    const side=(v+192*Math.sin(phase))/(82+20*Math.cos(phase));
    const drift=side+.32*Math.sin(1.72*side+phase)+.112*Math.sin(.031*v-phase);
    const arc=Math.cos(drift),offset=Math.sin(drift+.72);
    const feed=ss(-1.04,.96,arc*.94+.26*Math.cos(.018*v+phase)+.16*Math.sin(.041*v));
    const height=(2.1+32*feed+1.87*Math.sin(.027*v+phase))*ss(-1.27,-.44,arc);
    const horn=(1-arc)*(33+9*Math.sin(phase+side*.39));
    const axis=i*208+horn+17*offset+5.1*Math.sin(.038*v+phase)+31*Math.sin(phase*2.7);
    const d=u+swell-axis;
    const fall=.563+.033*Math.cos(v*.019+phase)-.073*offset*offset;
    const main=lobe(d,height,fall,50+2.42*height+14*Math.cos(phase));
    const arm=Math.cos(.031*v-phase*1.67);
    const gap=ss(-.64,.74,arm+.24*Math.sin(.053*v))*(1-.31*feed);
    const tail=d-89-13*arm-16*Math.sin(v*.018+phase);
    const spur=lobe(tail,(6.9+5.4*Math.cos(.01*v+phase))*gap,.439,36+12*gap);
    high=Math.max(high,main,spur);
  }
  return high*k;
}

// Inclined strata break through where the sand sheet thins. Positions
// leave a corridor lengthwise from the spring and a saddle to the flats.
const ribs=[
  [14059,927,196,52,-.44,23],[14214,827,132,30,-.56,16],
  [14405,459,174,46,.28,21],[14589,443,115,32,.32,14],
  [15077,1003,224,61,-.34,36],[15247,897,174,44,-.36,24],
  [15351,582,136,45,.3,25],[15508,650,148,34,.29,13],
  [14860,-531,135,42,-.16,19],[14459,-396,121,29,-.28,14],
];
export function sandstone(s:number,z:number){
  if(s<13750||s>15720||z> -200&&z<264)return 0;
  let h=0;
  for(const [a,b,len,w,tilt,rise] of ribs){
    const dx=s-a;
    if(Math.abs(dx)>len)continue;
    const dy=z-b-tilt*dx+5*Math.sin(.048*dx)+3*Math.cos(dx*.088);
    const d=Math.hypot(dx/len,dy/w)+.071*Math.sin(.21*dx+.12*z)+.027*Math.cos(.44*dy);
    const bench=.37*ss(1.13,.54,d)+.24*ss(.76,.61,d)+.2*ss(.56,.45,d)+.19*ss(.48,.21,d);
    h=Math.max(h,rise*bench*(1-.23*dx/len));
  }
  return h;
}
