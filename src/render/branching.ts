// One normalised skeleton for all the three-dimensional cuts, the
// opposite shore and the overhead projection.
// Keep structural randomness separate from the number of leaves.
import {THORN,BROKEN_THORN,forms,FIR} from '../ring/stands.ts';
import {mulberry} from '../ring/noise.ts';

export type Point=[number,number,number];
export const spruceSeed=[11,37],oakSeed=[23,71];
export const alderSeed=65;
export const thornSeeds=[811,827];
export const thornIndex=(id:number)=>id===THORN?0:id===BROKEN_THORN?1:-1;
export const sidebearing=(id:number)=>id*2.4+.35;
export const projections=3; // front, quarter turn, overhead
export const plateSpan=1.105;
// A low lateral fork can extend beyond the ordinary broadleaf plate.
// Use exactly the same half-width to bake it and to project it in play.
export function crownSpan(id:number){
  const form=forms[id];
  return (form.kind===FIR?.408:thornIndex(id)>=0?.59:.535)*(1+form.f*.52);
}
export const turn=(angle:number,run:number,y:number):Point=>[Math.cos(angle)*run,y,Math.sin(angle)*run];
export function sum(a:Point,b:Point):Point{return [a[0]+b[0],a[1]+b[1],a[2]+b[2]];}
export const between=(a:Point,b:Point,q:number):Point=>[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,a[2]+(b[2]-a[2])*q];

// A low fork carries long bare elbows. The crown is a fan of
// separate sunlit tables; broken branches keep their woody stubs.
function thornPlan(seed:number){
  const r=mulberry(seed),broken=seed===thornSeeds[1],bearing=6.283*r();
  const head=turn(bearing,.041,.34+.065*r());
  const arms=[],start:Point=[0,0,0],scaffold:Point[]=[];
  for(let j=0;j<8;j++){
    // Four secondary branches grow out of existing elbows, not the
    // trunk. Cut levels and the remote projection share these joints.
    const f=j/7,primary=j<4;
    const a=bearing+(j%4)*2.4+.45*r()+(primary?0:j%2?.79:-.96);
    const from=primary?between(start,head,.72+j*.09):scaffold[j-4];
    // Older arms sag outward under an asymmetric load, younger shoots
    // rise into the resulting openings. Keep the same elbow and notch
    // on the contact skeleton and all three distant projections.
    const load=primary?.5+.5*Math.sin(3*a+bearing):0;
    const tip=.746+.138*f+.061*r()-load*.115-(broken&&j<3?.115:0);
    // Let a strong scaffold carry a wider table and leave sky
    // through the adjoining weak fork. Keep that gap in the far bake.
    const vigour=.5+.5*Math.cos(2*a-bearing);
    const reach=(.325-.111*f)*(.74+.24*r()+.19*vigour+.13*load);
    const shoulder=sum(from,turn(a+(j%2?.73:-.5),reach*(primary?.28:.22),
      primary?.119+.11*r()-load*.068:.035+.075*r()));
    scaffold.push(shoulder);
    const fork=sum(shoulder,turn(a-.22,reach*.39,tip-shoulder[1]-.145-.121*r()));
    const pair=[];
    if(j!==(broken?4:2)&&!(broken&&j===1)){
      for(const side of [-1,1]){
        const flare=side*Math.sin(a+bearing);
        const end=sum(fork,turn(a+side*(.41+.55*r()),(.49+.114*flare)*reach,
          tip-fork[1]+.036*r()-.047*flare));
        const heart=sum(between(fork,end,.63),turn(a+side*1.48,.031,-.024));
        pair.push({end,heart,size:.068+.047*r()+.04*vigour+.013*flare,dye:.72+.37*r()+.21*vigour});
      }
    }
    arms.push({from,shoulder,fork,pair});
  }
  const leader=turn(bearing-.86,.097,.882);
  const elbow=sum(between(head,leader,.48),turn(seed,.071,-.026));
  return {head,arms,leader,elbow};
}

// The centre rises out of a staggered fork. Low limbs spread and turn
// upward at the elbow, while the leader closes the crown from above.
export function broadPlan(seed:number){
  if(thornSeeds.includes(seed))return thornPlan(seed);
  const r=mulberry(seed);
  const head=turn(6.283*r(),.026*r(),.334+.056*r());
  const start:Point=[0,0,0];
  const arms=[],angle=6.283*r();
  for(let j=0;j<7;j++){
    const a=angle+j*2.40+.32*r(),f=j/6;
    const from=between(start,head,.779+.221*f);
    const light=.5+.5*Math.cos(a*2-angle);
    const run=(.172-.105*f)*(.77+.28*light+.31*r());
    const fork=sum(from,turn(a,run,.085+.204*f+.053*r()));
    const shoulder=sum(between(from,fork,.49),turn(a+1.4,.015*Math.sin(4*a),-.021-.008*Math.cos(a)));
    const pair=[];
    for(const side of [-1,1]){
      const b=a+side*(.37+.41*r());
      const reach=run*(.57+.57*r());
      const end=sum(fork,turn(b,reach,.088+.069*f+.088*r()));
      // Reserve room for the last flush of leaves above the twig.
      const size=.085+.055*light+.045*r();
      end[1]=Math.min(end[1],.997-size);
      pair.push({end,heart:between(fork,end,.43),size,dye:.76+.25*r()+.23*light});
    }
    arms.push({from,shoulder,fork,pair});
  }
  const leader=sum(head,turn(angle+.6,.049,.846-head[1]));
  return {head,arms,leader,elbow:null};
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
      const light=.5+.5*Math.cos(2*angle-bearing+.8*f);
      const length=radius*(.63+.45*r()+.17*light)*(long?1:.35+.38*r());
      const drop=length*(.111+.291*r()-.219*f);
      const root:Point=[0,y+(.6-r())*(.065-.039*f),0];
      const elbow=sum(root,turn(angle,length*.56,-drop*.64+.018*(1-f)));
      const tip=sum(root,turn(angle+.086*(r()-.5),length,-drop));
      arms.push({root,elbow,tip,angle,length,drop,long,dye:.68+.37*r()+.19*light});
    }
    rows.push({f,y,radius,arms});
  }
  return rows;
}
