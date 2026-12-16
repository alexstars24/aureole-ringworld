// A wind crossing the dry banks drives lobes past fixed islands of harder
// sandstone. Wind coordinate u points downwind; v runs along the crest.
// Use the same section for the cut through the road, the high bank, the
// mineral cover and the loose chips. All dimensions in strip metres.
import { ss } from './noise.ts';

export function sandSea(s:number,z:number){
  const south=z<0;
  if(s<12900||s>16200)return 0;
  return south?ss(13820,14330,s)*ss(15984,15570,s)*ss(-621,-460,z):
    ss(13060,13740,s)*ss(16200,15400,s)*ss(117,365,z);
}

export function windBed(s:number,z:number){
  const k=z<0?.72:1;
  const x=(s-14490)/k,y=z/k;
  const u=x*.943+y*.333,v=y*.943-x*.333;
  const swell=31*Math.sin(.0052*v+.0022*u)+21*Math.sin(.0099*v-.0039*u);
  const at=(u+swell)/196;
  let high=0;
  // Two neighbours can overlap around a migrating horn. Take the
  // envelope instead of adding hills, or the slip angles double.
  for(let i=Math.floor(at)-1;i<=Math.floor(at)+1;i++){
    const phase=i*4.233,drift=(v+182*Math.sin(phase))/(78+12*Math.cos(phase));
    const arm=Math.cos(drift+.48*Math.sin(drift*1.39+phase));
    const sand=ss(-.99,.94,arm*.83+.31*Math.cos(v*.023+phase)+.14*Math.sin(v*.05));
    const height=5.6+22.4*sand+3.6*Math.sin(phase+.007*v);
    const axis=i*196+(1-arm)*29+9*Math.sin(v*.026+phase)+21*Math.sin(phase*2.7);
    const d=u+swell-axis;
    // Keep the windward foot gentle and the lip sharp. The independent
    // lee slope runs out at the foot instead of rounding over at the top.
    const reach=74+2.22*height,left=Math.max(0,1+d/reach);
    const stoss=height*left*left*(1.47-.47*left);
    const fall=Math.max(0,height-.559*d);
    const main=d<0?stoss:fall*ss(0,2.2,fall);
    const tail=Math.abs(d-59-16*Math.sin(.022*v+phase));
    const spur=(1-sand)*ss(53,0,tail)*(4.2+2.9*Math.cos(.013*v+phase));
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
