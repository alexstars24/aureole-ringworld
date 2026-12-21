// Fit a day's walks to the built rooms. The route graph has only two kinds
// of junction: the bench at home and, for a public post, the start of a shift.
// All changes of itinerary keep both boots at the common point.
import { itinerary, type Point, type Trip, type streetPlanner } from './errands.ts';
import { localToStrip, type House, type Village } from './villages.ts';
import { market, marketPath } from './workday.ts';
import { lodgings } from './court-life.ts';
import { berth } from './rooms.ts';
import { quarters } from './quarters.ts';

export type Post = 'host'|'road'|'span'|'porter'|'miller'|'buyer'|'smith'|'scribe'|'steward';
type Planner=ReturnType<typeof streetPlanner>;
function dwelling(house:House,plan:Planner){
  const q=house,room=q.room!,fit=room.fit!,shop=room.stairs,bridge=fit.trade==='bridge';
  const at=(x:number,z:number)=>localToStrip(q.s,q.z,q.heading,x,z);
  const counters=room.furniture.filter(b=>b[3]>=.78&&b[3]<=.84);
  const cost=(a:number[])=>Math.abs(a[0]+a[1])+Math.abs(a[4]+a[5]);
  const [l,r,,,back,front]=counters.sort((a,b)=>cost(a)-cost(b))[0],z=(back+front)*.5;
  let bench=l>0?l-.36:r+.36;
  for(const [u,j,,,a,b] of room.furniture){
    if(z<a-.31||z>b+.31)continue;
    if(bench<0&&j<0)bench=Math.max(bench,j+.31);
    if(bench>0&&u>0)bench=Math.min(bench,u-.31);
  }
  const path:Point[]=[at(bench,z),at(0,z)];
  if(bridge)path.push(at(0,0),at(fit.doorX,0));
  path.push(at(fit.doorX,fit.front-.54),at(fit.doorX,fit.front+fit.steps.length*.31+.73));
  const porch=itinerary(path,'porch',q.heading,plan.station('house:'+q.s+':'+q.z));
  const answer=itinerary(path,'answer',q.heading);
  const [left,right,,surface,rear,end]=berth(q),t=(rear+end)*.5;
  const pillow=at((left+right)*.5,t);
  const rest=path.slice(0,2);
  if(shop){
    const x=shop.edge+.94,a=shop.run*.5+.85;
    rest.push(at(0,a),at(x,a),at(x,-a),at(0,-a),at(0,0),at(right+.45,t));
  }else rest.push(at(0,t),at(left>0?left-.34:right+.34,t));
  const bed=itinerary(rest,'rest',q.heading);
  const trips:Trip[]=[];
  return {house,porch,answer,bed,pillow,trips,index:0,span:end-rear,surface};
}

export type Household=ReturnType<typeof dwelling> & {
  post:Post; shift?:Trip; run?:Trip; crossing?:Trip;
};

function workRoute(v:Village,k:number,post:Post){
  const {s,z}=v.site;
  if(post==='buyer')return itinerary(marketPath(s,z),'browse',0);
  if(post==='smith')return itinerary([[s+market.worker,z+market.z-3.7],[s+market.worker,z+market.z]],'forge',Math.PI);
  const x=(k-2.5)*.72-(post==='porter'?.37:0);
  if(post==='porter')return itinerary([[s+x,z+1],[s+x,-482]],'quay',Math.PI/2);
  if(post==='miller')return itinerary([[s+x,-87],[s+x,-55]],'mill',Math.PI/2);
}

// Shop fronts on the high span face each other across a continuous deck.
// Their street is hundreds of metres above the river sample beneath it.
function spanLife(shop:House,shops:House[],k:number,plan:Planner):Household{
  const home=dwelling(shop,plan),first=home.porch.path.at(-1)!;
  const targets=shops.filter(q=>q!==shop&&q.s!==shop.s&&Math.abs(q.z-shop.z)<84);
  targets.sort((a,b)=>Math.abs(a.z-shop.z)-Math.abs(b.z-shop.z));
  for(const other of [targets.at(-1)!,targets[0]]){
    const goal=dwelling(other,plan),end=goal.porch.path.at(-1)!;
    const lane=12800+(k%7-3)*.79;
    end[0]+=1.29*Math.cos(other.heading);
    home.trips.push(itinerary([...home.porch.path,[lane,first[1]],[lane,end[1]],end],
      'visit',other.heading+Math.PI,goal.porch.station));
  }
  return {...home,post:'span'};
}

export function households(v:Village,rooms:House[],plan:Planner){
  const {s,z}=v.site,distance=(q:House)=>Math.hypot(q.s-s,q.z-z);
  const n=Math.min(32,Math.round(v.houses.length*.44+quarters[v.index].length*.22)+7);
  const plots=v.houses.filter(q=>q.room?.fit?.trade==='cottage');
  const shops=rooms.filter(q=>q.room?.stairs&&distance(q)<220).sort((a,b)=>distance(a)-distance(b));
  const candidates=[...plots,...shops].map(q=>dwelling(q,plan));
  const homes:Household[]=[],taken=new Set<House>();
  // Connect the least flexible jobs first. A poor connection disqualifies
  // this address for a porter, not the room or its nearest neighbours.
  const assign=(post:Post,k:number)=>{
    const run=workRoute(v,k,post)!;
    const start=run.path[0],cost=({house:q}:ReturnType<typeof dwelling>)=>Math.hypot(q.s-start[0],q.z-start[1]);
    for(const home of candidates.slice().sort((a,b)=>cost(a)-cost(b))){
      if(taken.has(home.house))continue;
      const path=plan.route(home.porch.path.at(-1)!,start);
      if(!path)continue;
      const shift=itinerary([...home.porch.path,...path],'shift',run.face);
      const crossing=post==='miller'?itinerary([...run.path,[start[0],80]],'mill',run.face):undefined;
      homes.push({...home,post,shift,run,crossing});taken.add(home.house);
      return;
    }
  };
  if(v.index<2)for(let k=1;k<=4;k++)assign(v.index?'miller':'porter',k);
  assign('smith',0);assign('buyer',0);
  const free=candidates.filter(q=>!taken.has(q.house));
  // Use distinct cursors for houses and workshops; a missing shop must
  // not give the next family an already occupied address.
  const cottages=free.filter(q=>!q.house.room!.stairs),shopsLeft=free.filter(q=>q.house.room!.stairs);
  let index=0;
  while(homes.length<n&&(cottages.length||shopsLeft.length)){
    const lot=(index%3===2?shopsLeft.shift():cottages.shift())??cottages.shift()??shopsLeft.shift()!;
    const home:Household={...lot,post:index===0?'host':'road'};
    home.trips.push(...plan.errands(home.porch.path,index));
    homes.push(home);index++;
  }
  // Give every household a neighbour to visit. Try a different short
  // connection if an intervening boundary is too steep or closed.
  for(const [i,home] of homes.entries()){
    const start=home.porch.path.at(-1)!;
    const cost=(other:ReturnType<typeof dwelling>)=>Math.hypot(other.house.s-start[0],other.house.z-start[1]);
    const near=homes.filter(o=>o!==home&&cost(o)<65).sort((a,b)=>cost(a)-cost(b)).slice(0,5);
    const others=candidates.filter(o=>!taken.has(o.house)&&o.house!==home.house&&cost(o)<45).sort((a,b)=>cost(a)-cost(b));
    for(let j=0;j<near.length+others.length;j++){
      const other=j<near.length?near[(i+j)%near.length]:others[j-near.length],end=other.porch.path.at(-1)!;
      const gap:Point=[end[0]+1.25*Math.cos(other.house.heading),end[1]+1.25*Math.sin(other.house.heading)];
      const path=plan.route(start,gap);
      if(path){
        home.trips.push(itinerary([...home.porch.path,...path],'visit',other.house.heading+Math.PI,other.porch.station));
        break;
      }
    }
  }
  if(v.index===4){
    const span=rooms.filter(q=>q.room?.fit?.trade==='bridge');
    for(const [k,q] of span.slice(0,22).entries())homes.push(spanLife(q,span,k,plan));
  }
  return homes;
}

// Keep these households separate from street planning: ground samples
// along these paths describe the valley several hundred metres below.
export function courtHouseholds(rooms:House[],plan:Planner){
  const homes:Household[]=[];
  for(const q of lodgings){
    const room=rooms.find(r=>r.s===q.s&&r.z===q.z&&r.floor===q.h);
    if(!room)continue;
    const home=dwelling(room,plan);
    for(const work of q.stops){
      const path:Point[]=[...home.porch.path,[q.lane,q.z],[q.lane,q.turn],[work.via,q.turn],[work.via,work.z]];
      if(work.via!==work.s)path.push([work.s,work.z]);
      home.trips.push(itinerary(path,'tally',q.face,plan.station('table:'+work.s+':'+work.z)));
    }
    homes.push({...home,post:q.post});
  }
  return homes;
}
