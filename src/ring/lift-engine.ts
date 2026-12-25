// Dimensions in the enclosed spindle's frame, in metres. The two faces
// of a magnetic bearing have an air gap; there is no axle through it.
// A wheel is a continuous annulus, not a disk or independent flying tiles.
import type {SkyIslandSpec} from './sky-islands.ts';
import type {Masonry} from './masonry.ts';

export type Race={bore:number;outer:number;low:number;high:number;rate:number;phase:number;light:number};
export type Shoe={offset:number;angle:number;distance:number;length:number;width:number;low:number;high:number;metal:number;light:number};
export const roofLevel=(radius:number)=>Math.min(8.8,radius*1.85);
export function liftEngine(spec:SkyIslandSpec){
  const core=spec.core!,r=core.radius,roof=roofLevel(r);
  const races:Race[]=[],shoes:Shoe[]=[];
  const race=(bore:number,outer:number,low:number,high:number,rate=0,light=0)=>{
    races.push({bore,outer,low,high,rate,phase:races.length*2.4,light});
  };
  const shoe=(angle:number,distance:number,length:number,width:number,low:number,high:number,metal=0,light=0,offset=0)=>{
    shoes.push({offset,angle,distance,length,width,low,high,metal,light});
  };
  // The inner chamber protects the small end of the field. Split cheeks carry
  // the upper thrust pad, leaving the centre aisle open on both sides.
  const angle=Math.atan2(core.portalDir[1],core.portalDir[0]);
  race(0,.82*r,core.floorY-.14,-1.14*r);
  race(0,.44*r,-1.15*r,-1.09*r,0,.54);
  race(0,.48*r,1.13*r,1.44*r,0,.54);
  race(0,.89*r,1.43*r,roof+.09);
  race(1.18*r,1.49*r,-.12*r,.09*r,-.161,.65);
  for(const side of [-1,1]){
    const end=core.chamberRadius*.81;
    shoe(angle,0,1.44,end+.45,roof-1.62,roof+.06,.19,0,side*end*.5);
    shoe(angle,0,1.26,1.32,core.floorY-.08,roof-1.48,.22,0,side*end);
    for(const u of [-.62,.62])
      shoe(angle,u,.28,.36,core.floorY+.25,roof-1.52,.92,0,side*end);
    const reach=end-r*1.23;
    for(const sign of [-1,1]){
      const low=sign<0?-.67*r:.24*r;
      shoe(angle,0,2.4,reach+.19,low,low+.36*r,.26,0,side*(end-reach/2));
      shoe(angle,0,1.91,reach+.35,low+.09*r,low+.19*r,.86,.22,side*(end-reach/2));
    }
  }

  return {races,shoes};
}

export function registerLift(body:Masonry,spec:SkyIslandSpec){
  const {races,shoes}=liftEngine(spec),[x,y,z]=spec.core!.localPos,p=spec.anchorPose;
  const X=p.s+x,Y=p.h+spec.dropOffset+y,Z=p.z+z;
  for(const {centre:[u,h,v],radius,strand} of fieldBodies(spec)){
    const s=p.s+u,z=p.z+v,y=p.h+spec.dropOffset+h;
    body.sweep({s,z,h:y,r:radius,x:0,d:0,y:0,dr:0,low:y-radius,high:y+radius});
    for(let i=0;i<strand.length;i++){
      const a=strand[i],b=strand[(i+1)%strand.length];
      body.sweep({s:s+a.x,z:z+a.z,h:y+a.y,r:a.r,x:b.x-a.x,y:b.y-a.y,d:b.z-a.z,
        dr:b.r-a.r,low:y+Math.min(a.y-a.r,b.y-b.r),high:y+Math.max(a.y+a.r,b.y+b.r)});
    }
  }
  for(const w of races){
    const d=2*w.outer;
    const block=body.add(X,Z,d,d,Y+w.low,Y+w.high,true);
    if(w.bore)block.bore=w.bore;
  }
  for(const q of shoes){
    body.beam(X+q.distance*Math.cos(q.angle)-q.offset*Math.sin(q.angle),
      Z+q.distance*Math.sin(q.angle)+q.offset*Math.cos(q.angle),
      q.length,q.width,Y+q.low,Y+q.high,q.angle);
  }
}

// Both centres are in island metres, not offsets from the bearing.
// The public field sits above the stone forecourt. Moving the service
// room must not move the landmark, its illumination or its collision.
export const courtField={centre:[0,41,0] as [number,number,number],radius:5.2};
type Section={x:number;y:number;z:number;r:number};
export type FieldBody={centre:[number,number,number];radius:number;strand:Section[]};
export function fieldBodies(spec:SkyIslandSpec){
  const fields:FieldBody[]=[{centre:spec.core!.localPos,radius:spec.core!.radius,strand:[]}];
  if(spec.archetype!=='oculus')return fields;
  const strand:Section[]=[];
  for(let i=0;i<288;i++){
    const t=i*Math.PI/144,k=3*t+.19*Math.sin(2*t);
    const angle=2*t-1.32+.083*Math.sin(t);
    const run=16.35+5.1*Math.cos(k)+.78*Math.sin(t);
    const u=run*Math.cos(angle),v=run*Math.sin(angle),w=7.1*Math.sin(k);
    const depth=.8*w-.6*v;
    const r=1.91+.58*Math.sin(k-.68)+.31*Math.cos(5*t+.36);
    strand.push({x:.96*depth+.28*u,y:.6*w+.8*v,z:.96*u-.28*depth,r});
  }
  fields.push({...courtField,strand});
  return fields;
}
