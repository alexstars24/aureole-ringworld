// Solve the outdoor portion once per household, not once per frame. A straight
// run is common on a green. Where a fence, well, or another house blocks it,
// search outward from the shop and string-pull the result using the same probe.
import { clearFootway } from './footways.ts';
import { assize } from './quarters.ts';
import { market } from './workday.ts';
import type { Village } from './villages.ts';

type Point=[number,number];
export type Destination='porch'|'water'|'market'|'rest'|'tally';
type Station={occupied:boolean};
export function itinerary(path:Point[],stop:Destination,face:number,station?:Station){
  const cum=[0];
  for(let i=1;i<path.length;i++)cum.push(cum[i-1]+distance(path[i],path[i-1]));
  return {path,cum,stop,face,station};
}
export type Trip=ReturnType<typeof itinerary>;
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function streetPlanner(v:Village,ground:(s:number,z:number)=>number,
  passable:(s:number,z:number,r:number)=>boolean){
  function clear(p:Point,q:Point){
    const n=Math.ceil(distance(p,q)/.54);
    let h=ground(...p);
    for(let j=1;j<=n;j++){
      const s=p[0]+(q[0]-p[0])*j/n,z=p[1]+(q[1]-p[1])*j/n;
      if(!clearFootway(v,s,z,.48)||!passable(s,z,.46))return false;
      const next=ground(s,z);
      if(Math.abs(h-next)>.32)return false;
      h=next;
    }
    return true;
  }
  function route(start:Point,end:Point){
    if(clear(start,end))return [end];
    // Bounded A* with eight neighbours; never fall back to walking through
    // a wall if an upper terrace cannot reach this particular common.
    const stride=1.68,key=(x:number,y:number)=>x*1024+y;
    const open=[{x:0,y:0,p:start,d:0,f:0}],best=new Map([[0,0]]);
    const back=new Map<number,number>();
    const position=(x:number,y:number):Point=>[start[0]+x*stride,start[1]+y*stride];
    for(let visit=0;open.length&&visit<360;visit++){
      let pick=0;
      for(let i=1;i<open.length;i++)if(open[i].f<open[pick].f)pick=i;
      const {x,y,p,d}=open[pick];open[pick]=open[open.length-1];open.pop();
      let id=key(x,y);
      if(best.get(id)!<d)continue;
      if(distance(p,end)<5&&clear(p,end)){
        const path=[end];
        while(id){
          const i=Math.round(id/1024);
          path.unshift(position(i,id-i*1024));id=back.get(id)!;
        }
        let anchor=start;
        return path.filter((q,i)=>{
          if(i+1<path.length&&clear(anchor,path[i+1]))return false;
          anchor=q;return true;
        });
      }
      for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
        const q=position(i,j),k=key(i,j),next=d+distance(p,q);
        if(next>=(best.get(k)??Infinity)-.0001||!clear(p,q))continue;
        best.set(k,next);back.set(k,id);
        open.push({x:i,y:j,p:q,d:next,f:next+1.15*distance(q,end)});
      }
    }
  }
  // A crank is shared even when two people approach from different
  // angles. A counter has room for several bundles, one per place.
  const stations=new Map<string,Station>();
  return (porch:Point[],index:number)=>{
    const trips:Trip[]=[],start=porch.at(-1)!;
    const a=(index%5-2)*.54;
    const water:Point=[v.well[0]+1.91*Math.cos(a),v.well[1]+1.91*Math.sin(a)];
    const side=index%2?1:-1;
    const trade:Point=[v.site.s+side*market.customer,v.site.z+market.z+(index%3-1)*1.89];
    const goals:[Destination,Point,number][]=[['water',water,a+Math.PI],['market',trade,side===1?0:Math.PI]];
    if(v.index===4)goals.push(['tally',[assize.s+(index%3-1)*1.1,assize.z-1.24],Math.PI/2]);
    for(const [spot,end,heading] of goals){
      if(distance(start,end)>90||!passable(...end,.46))continue;
      const path=route(start,end);
      if(!path)continue;
      const key=spot==='water'?spot:end.join(':');
      if(!stations.has(key))stations.set(key,{occupied:false});
      trips.push(itinerary([...porch,...path],spot,heading,stations.get(key)));
    }
    return trips;
  };
}
