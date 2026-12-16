// One normalised skeleton for all the three-dimensional cuts, the
// opposite shore and the overhead projection.
// Keep structural randomness separate from the number of leaves.
import {mulberry} from '../ring/noise.ts';

export type Point=[number,number,number];
export const spruceSeed=[11,37],oakSeed=[23,71];
export const alderSeed=65;
export const sidebearing=(id:number)=>id*2.4+.35;
export const projections=3; // front, quarter turn, overhead
export const plateSpan=1.105;
export const breadth=(fir:boolean)=>fir?.408:.535;
export const turn=(angle:number,run:number,y:number):Point=>[Math.cos(angle)*run,y,Math.sin(angle)*run];
export function sum(a:Point,b:Point):Point{return [a[0]+b[0],a[1]+b[1],a[2]+b[2]];}
export const between=(a:Point,b:Point,q:number):Point=>[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,a[2]+(b[2]-a[2])*q];

// The centre rises out of a staggered fork. Low limbs spread and turn
// upward at the elbow, while the leader closes the crown from above.
export function broadPlan(seed:number){
  const r=mulberry(seed);
  const head=turn(6.283*r(),.026*r(),.334+.056*r());
  const start:Point=[0,0,0];
  const arms=[],angle=6.283*r();
  for(let j=0;j<7;j++){
    const a=angle+j*2.40+.32*r(),f=j/6;
    const from=between(start,head,.779+.221*f);
    const run=(.172-.105*f)*(.885+.33*r());
    const fork=sum(from,turn(a,run,.085+.204*f+.053*r()));
    const shoulder=sum(between(from,fork,.49),turn(a+1.4,.015*Math.sin(4*a),-.021-.008*Math.cos(a)));
    const pair=[];
    for(const side of [-1,1]){
      const b=a+side*(.37+.41*r());
      const reach=run*(.57+.57*r());
      const end=sum(fork,turn(b,reach,.088+.069*f+.088*r()));
      // Reserve room for the last flush of leaves above the twig.
      const size=.119+.042*r();
      end[1]=Math.min(end[1],.997-size);
      pair.push({end,heart:between(fork,end,.43),size,dye:.87+.28*r()});
    }
    arms.push({from,shoulder,fork,pair});
  }
  const leader=sum(head,turn(angle+.6,.049,.846-head[1]));
  return {head,arms,leader};
}

// Open slots persist between live whorls even as the finest sprays
// merge. Lower, heavier boughs droop. The new growth turns up.
export function firPlan(seed:number) {
  const r=mulberry(seed),rows=[];
  const low=.234+.071*r(),bearing=r()*6.283;
  for(let j=0;j<13;j++){
    const f=(j+.35*r())/13,y=low+(.974-low)*f;
    const radius=(.033+.257*(1-f)**.83)*(.86+.21*r());
    const a=bearing+2.39996*j+.47*r(),arms=[];
    for(let i=0;i<7;i++){
      const angle=a+(i+.48*r())*6.283/7;
      const long=(i*3+j)%4!==0;
      const length=radius*(.67+.53*r())*(long?1:.35+.38*r());
      const drop=length*(.111+.291*r()-.219*f);
      const root:Point=[0,y+(.6-r())*(.065-.039*f),0];
      const elbow=sum(root,turn(angle,length*.56,-drop*.64+.018*(1-f)));
      const tip=sum(root,turn(angle+.086*(r()-.5),length,-drop));
      arms.push({root,elbow,tip,angle,length,drop,long,dye:.76+.41*r()});
    }
    rows.push({f,y,radius,arms});
  }
  return rows;
}
