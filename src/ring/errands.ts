// Solve the outdoor portion once per household, not once per frame. A straight
// run is common on a green. Where a fence, well, or another house blocks it,
// search outward from the shop and string-pull the result using the same probe.
import { clearFootway } from './footways.ts';
import { assize } from './quarters.ts';
import { market } from './workday.ts';
import type { Village } from './villages.ts';

export type Point=[number,number];
export type Destination='porch'|'water'|'market'|'rest'|'tally'|'visit'|'quay'|'mill'|'forge'|'browse'|'shift'|'answer';
export type Station={occupied:boolean;stock:number;put:number;take:number};
export type Counter={station:Station;s:number;z:number;side:number;height:number};
export function itinerary(path:Point[],stop:Destination,face:number,station?:Station){
  const cum=[0];
  for(let i=1;i<path.length;i++)cum.push(cum[i-1]+distance(path[i],path[i-1]));
  return {path,cum,stop,face,station};
}
export type Trip=ReturnType<typeof itinerary>;
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function streetPlanner(v:Village,ground:(s:number,z:number)=>number,
  passable:(s:number,z:number,r:number,h?:number)=>boolean){
  // Every street search in a town uses the same lattice and the same height
  // probe. Tiny cells inside the extra .22 m clearance also cache failures.
  const levels=new Map<number,number>();
  function level(s:number,z:number){
    const id=Math.round(s*25)*65536+Math.round(z*25),cached=levels.get(id);
    if(cached!==undefined)return cached;
    const h=clearFootway(v,s,z,.48)?ground(s,z):Infinity;
    const value=isFinite(h)&&passable(s,z,.46,h)?h:Infinity;
    levels.set(id,value);
    return value;
  }
  function clear(p:Point,q:Point){
    const n=Math.ceil(distance(p,q)/.54);
    let h=ground(...p);
    for(let j=1;j<=n;j++){
      const s=p[0]+(q[0]-p[0])*j/n,z=p[1]+(q[1]-p[1])*j/n;
      const next=level(s,z);
      if(Math.abs(h-next)>.32)return false;
      h=next;
    }
    return true;
  }
  // Same eight directed edges are queried by many families. Cache only
  // lattice-to-lattice checks; first/last steps and shortcuts are off-grid.
  // Track known and pass bits separately, leaving the centre bit unused.
  const edges=new Map<number,number>();
  const stride=1.5;
  function openEdge(p:Point,q:Point,dx:number,dy:number){
    const id=p[0]/stride*4096+p[1]/stride;
    const bit=1<<((dx+1)*3+dy+1);
    let bits=edges.get(id)??0;
    if(!(bits&bit)){
      bits|=bit;
      if(clear(p,q))bits|=bit<<9;
      edges.set(id,bits);
    }
    return !!(bits&(bit<<9));
  }
  function route(start:Point,end:Point){
    if(clear(start,end))return [end];
    // Bounded A* with eight neighbours; never fall back to walking through
    // a wall if an upper terrace cannot reach this particular common.
    const key=(x:number,y:number)=>x*1024+y;
    const u=Math.round(start[0]/stride)*stride,t=Math.round(start[1]/stride)*stride;
    const open=[{x:0,y:0,p:start,d:0,f:0}],best=new Map([[0,0]]);
    const back=new Map<number,number>();
    const position=(x:number,y:number):Point=>[u+x*stride,t+y*stride];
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
        if(next>=(best.get(k)??Infinity)-.0001)continue;
        if(!(p===start?clear(p,q):openEdge(p,q,i-x,j-y)))continue;
        best.set(k,next);back.set(k,id);
        open.push({x:i,y:j,p:q,d:next,f:next+1.15*distance(q,end)});
      }
    }
  }
  // A crank is shared even when two people approach from different
  // angles. A counter has room for several bundles, one per place.
  const stations=new Map<string,Station>();
  function station(key:string){
    if(!stations.has(key))stations.set(key,{occupied:false,stock:0,put:0,take:0});
    return stations.get(key)!;
  }
  // Separate the two parcel racks from the customer between them.
  const counters:Counter[]=[];
  for(const side of [-1,1])for(const lane of [-1,1]){
    const z=v.site.z+market.z+lane*market.rack;
    counters.push({station:station('rack'+side+':'+lane),s:v.site.s+side*market.counter,z,side,height:ground(v.site.s+side*market.back,v.site.z+market.z)});
  }
  function errands(porch:Point[],index:number){
    const trips:Trip[]=[],start=porch.at(-1)!;
    const a=(index%5-2)*.54;
    const water:Point=[v.well[0]+1.91*Math.cos(a),v.well[1]+1.91*Math.sin(a)];
    const rack=counters[index%4];
    const trade:Point=[v.site.s+rack.side*market.delivery,rack.z];
    const goals:[Destination,Point,number,Station?][]=[
      ['water',water,a+Math.PI,station('water')],['market',trade,rack.side===1?0:Math.PI,rack.station],
    ];
    if(v.index===4)goals.push(['tally',[assize.s+(index%3-1)*1.1,assize.z-1.24],Math.PI/2]);
    for(const [spot,end,heading,site] of goals){
      if(distance(start,end)>90||!passable(...end,.46))continue;
      const path=route(start,end);
      if(!path)continue;
      trips.push(itinerary([...porch,...path],spot,heading,site??station(end.join(':'))));
    }
    return trips;
  }
  return {errands,station,counters,route};
}
