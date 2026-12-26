// Routines use the light at home, not the visitor's light or draw distance.
import { streetPlanner, type Destination, type Counter, type Trip } from './errands.ts';
import { courtHouseholds, households, type Household, type Post } from './households.ts';
import { workday,browsingAngle } from './workday.ts';
import { localToStrip,type House,type Village } from './villages.ts';
import { craftAt,roomFloor,roomLocal,roomIndex,pushRoom,nearRoom,sweepWalls,type Craft } from './rooms.ts';
import { crossing as span,type Masonry } from './masonry.ts';
import { StreetTalk, givenName } from './conversation.ts';
import { mulberry } from './noise.ts';

export type TownClock={layout:number;people:number[][];stock:number[]};
type Task='travel'|'sort'|Destination|Craft;
export interface Walker{
  name:string; slot?:number; saying:number; inflection:number;
  house:House; v:Village; homeLife:Household; post:Post;
  trip:Trip; path:Trip['path']; cum:number[]; t:number; b:number; dir:number;
  task:Task; rounds:number; pause:number; pace:number; speed:number; moving:number;
  occupied:boolean; crossed:boolean; draw:boolean; cargo:number; handed:boolean;
  s:number; z:number; height:number; f:number; look:number; ds:number; dz:number;
  phase:number; wave:number; sleep:number; bedWait:number; seed:number; robe:number; scale:number;
  counters:Counter[];
}

const clamp=(a:number,lim=1)=>Math.max(-lim,Math.min(lim,a));
function position(w:Walker){
  let i=1;
  while(i<w.cum.length-1&&w.cum[i]<w.t)i++;
  const t=(w.t-w.cum[i-1])/Math.max(1e-6,w.cum[i]-w.cum[i-1]);
  const [s,z]=w.path[i-1],[x,y]=w.path[i];
  return [s+(x-s)*t,z+(y-z)*t,Math.atan2(y-z,x-s)];
}
function release(w:Walker){
  if(w.occupied){w.trip.station!.occupied=false;w.occupied=false;}
}
function start(w:Walker,trip:Trip,dir=1){
  release(w);
  if(trip.station)w.occupied=trip.station.occupied=true;
  w.trip=trip;w.path=trip.path;w.cum=trip.cum;w.b=w.cum.at(-1)!;
  w.dir=dir;w.t=dir>0?0:w.b;w.task='travel';w.handed=false;w.pause=0;
}

// Keep public benches busy but leave time for lunch and visiting. The well
// and each receiving ledge are shared by all the streets that reach them.
function leaveHome(w:Walker,dark:boolean){
  const home=w.homeLife;
  if(dark){start(w,home.bed);return;}
  const turn=home.index++;
  if(home.shift&&turn%5!==4){start(w,home.shift);return;}
  const trips=home.trips,n=trips.length,first=(home.shift?Math.floor(turn/5):turn)%Math.max(1,n);
  for(let j=0;j<=n;j++){
    const next=j<n?trips[(first+j)%n]:home.porch;
    if(next.station?.occupied||next.stop==='market'&&next.station!.stock>=2)continue;
    start(w,next);
    if(next.stop==='market'||next.stop==='tally'||next.stop==='visit'&&w.seed>.36)w.cargo=1;
    return;
  }
  w.task=trade(w);w.pause=3+w.seed*4;
}
function trade(w:Walker){
  return w.house.room!.fit!.trade==='cottage'?craftAt(w.house):'sort';
}
function atHome(w:Walker,dark:boolean,rhythm:number){
  w.cargo=0;w.draw=false;release(w);
  if(dark){start(w,w.homeLife.bed);return;}
  w.task=trade(w);
  w.pause=(w.homeLife.run?7:13)+rhythm*17+w.seed*11;
}
function startShift(w:Walker,open:boolean){
  const {crossing,run}=w.homeLife;
  w.crossed=!!crossing&&open;
  start(w,w.crossed?crossing!:run!);
  if(w.post==='porter'||w.post==='miller')w.cargo=1;
}

function arrive(w:Walker,dark:boolean,open:boolean){
  const {shift,run,crossing}=w.homeLife;
  const outward=w.dir>0,rhythm=Math.sin(++w.rounds*2.17+w.seed*17)**2;
  w.dir*=-1;w.handed=false;
  if(w.trip===shift&&outward&&!dark){startShift(w,open);return;}
  if(w.trip===run||w.trip===crossing){
    // A buyer coming back across the common keeps the purchase
    // in hand all the way down the surveyed route to the home bench.
    if(!outward&&w.post==='buyer'&&w.cargo){start(w,shift!,-1);return;}
    if(!outward&&(dark||w.post==='smith'||w.rounds%11===0)){
      start(w,shift!,-1);w.cargo=0;return;
    }
    w.task=w.trip.stop;
    w.pause=w.task==='browse'?3.8+rhythm*3:w.task==='forge'?52+rhythm*59:6+rhythm*12;
    return;
  }
  if(!outward){atHome(w,dark&&!w.bedWait,rhythm);return;}
  w.task=w.trip.stop;w.draw=w.task==='water';
  if(w.task==='tally'&&(w.post==='scribe'||w.post==='steward')){
    w.cargo=0;
    w.pause=w.post==='scribe'?31+rhythm*27:14+rhythm*18;
    return;
  }
  w.pause=w.task==='rest'?1:w.task==='water'?4.9:w.task==='visit'?7+rhythm*13:4+rhythm*5;
}

// Approach the fuller free rack, then the other one. The last step
// stays inside the ordinary saved lane offset. Do not take goods
// through the seller, another delivery or a passing traveller.
function purchase(w:Walker){
  const [,z]=w.dir>0?w.path[0]:w.path[w.path.length-1];
  let rack;
  for(const c of w.counters){
    if(c.side!==-w.dir||!c.station.stock||c.station.occupied)continue;
    if(!rack||c.station.stock>rack.station.stock)rack=c;
  }
  if(!rack)return;
  return {rack,ds:.41*rack.side,dz:Math.sign(rack.z-z)*1.03};
}

function handover(w:Walker){
  w.handed=true;
  if(w.task==='browse'){
    const q=purchase(w);
    if(q&&!w.cargo&&Math.hypot(q.rack.s-w.s,q.rack.z-w.z)<1.12){
      q.rack.station.stock--;q.rack.station.take++;w.cargo=1;
    }
  }else if(w.task==='market'){
    const shelf=w.trip.station!;
    if(w.cargo&&shelf.stock<2){shelf.stock++;shelf.put++;w.cargo=0;}
  }else if(w.task==='water')w.cargo=2;
  else if(w.task==='quay'||w.task==='mill')w.cargo=+(w.dir>0||(w.rounds%3===0));
  else if(w.task==='tally')w.cargo=0;
}

function create(v:Village,home:Household,i:number,counters:Counter[]):Walker{
  const {post,house,porch}=home,r=mulberry(4242+v.index*397+i*61),seed=r();
  const robe=+((['marsh','lake','forest'].includes(v.site.kind)?.6:.35)>r());
  const w:Walker={name:givenName(v.index,i),slot:i,saying:0,inflection:0,house,v,post,homeLife:home,trip:porch,path:porch.path,cum:porch.cum,t:0,b:0,dir:1,
    task:'travel',rounds:0,pause:0,pace:0,speed:.97+.48*r(),moving:0,
    occupied:false,crossed:false,draw:false,cargo:0,handed:false,
    s:house.s,z:house.z,height:house.floor,f:house.heading,look:0,ds:0,dz:0,
    phase:r()*6.28,wave:0,sleep:0,bedWait:0,seed,robe,scale:post==='smith'?1:.944+seed*.112,counters};
  w.b=porch.cum.at(-1)!;
  home.index=home.run?0:i%6;
  if(home.run){
    startShift(w,false);
    if(post==='smith'){w.t=w.b;arrive(w,false,false);}
    else{
      w.t=post==='porter'?w.b-4-i*21:post==='miller'?w.b-2-i*7:w.b*r();
      w.dir=i%2?1:-1;w.cargo=+(post!=='buyer'&&w.dir>0);
    }
  }else if(post==='span'||post==='host'||seed<.72){
    if(post==='span'&&!home.trips[0].station!.occupied)start(w,home.trips[0]);
    else leaveHome(w,false);
    if(!w.pause){
      w.t=w.b*(.14+.71*r());w.dir=i%2?-1:1;
      if(w.dir<0){w.cargo=w.trip.stop==='water'?2:0;release(w);}
    }
  }else{atHome(w,false,seed);w.pause*=r();}
  const [s,z,a]=position(w);w.s=s;w.z=z;w.f=w.task==='forge'?Math.PI:a+(w.dir<0||w.pause?Math.PI:0);
  return w;
}

export function townsfolk(villages:Village[],groundAt:(s:number,z:number)=>number,masonry:Masonry,
  waterAt:(s:number,z:number)=>number){
  const streetRooms=roomIndex(villages.flatMap(v=>v.houses));
  const street=(s:number,z:number,r:number,h=groundAt(s,z))=>{
    if(h<waterAt(s,z)||masonry.support(s,z,h)>=h+.31)return false;
    const [x,y]=masonry.push(s,z,h,r,1.8);
    return x===s&&y===z;
  };
  const staff:Walker[]=[];
  const counters:Counter[]=[],towns=villages.map(v=>{
    const plan=streetPlanner(v,groundAt,street);
    counters.push(...plan.counters);
    const locals=households(v,masonry.rooms,plan).map((home,i)=>create(v,home,i,plan.counters));
    if(v.index===3)for(const home of courtHouseholds(masonry.rooms,plan)){
      staff.push(create(v,home,locals.length+staff.length,plan.counters));
    }
    return locals;
  });
  const people=towns.flat(),talk=new StreetTalk();
  // Store progress on surveyed routes, never arbitrary saved locations.
  // A changed street layout discards only the town clock, not the journey.
  const oldCount=people.length;
  people.push(...staff);
  for(const w of staff)towns[w.v.index].push(w);
  let layout=1,oldLayout=1;
  const routes=people.map(({homeLife:h},i)=>{
    if(i===oldCount)oldLayout=layout;
    const choices=[h.porch,h.bed,h.answer,h.shift,h.run,h.crossing,...h.trips].filter((t):t is Trip=>!!t);
    for(const t of choices)for(const [s,z] of t.path)layout=Math.imul(layout,31)+Math.round(s*100)*137+Math.round(z*100)|0;
    return choices;
  });
  const residents=new Map(people.map(w=>[w.homeLife.porch.station!,w]));
  function receive(guest:Walker,dark:boolean){
    const door=guest.trip.station!,host=residents.get(door);
    // A neighbour comes to the door only if actually at their bench.
    // If the house is empty, take the parcel home.
    if(!host||dark||host.t!==0||!host.pause||host.wave||talk.active?.person===host||host.task==='rest'||host.trip===host.homeLife.run){
      guest.pause=2.8+guest.seed*2;
      return;
    }
    start(host,host.homeLife.answer);
    guest.pause=host.b/host.speed+6.4;
  }
  function footHeight(w:Walker){
    if(w.sleep===1)return w.house.floor+(w.house.room!.stairs?.rise??0);
    const q=w.house,a=q.room!.stairs,[x,z]=roomLocal(q,w.s,w.z);
    if(w.post==='scribe'||w.post==='steward')return Math.max(q.ground,roomFloor(q,x,z,q.floor));
    if(w.post==='span')return Math.max(272.15,roomFloor(q,x,z,q.floor));
    if(w.post==='miller'&&Math.abs(w.z)<=span.leaf+span.approach)return span.h;
    const h=groundAt(w.s,w.z);
    if(Math.abs(x)>q.w*.5+3||Math.abs(z)>q.d*.5+3+q.room!.fit!.steps.length*.31)return Math.max(h,masonry.support(w.s,w.z,h+.036));
    let foot=q.floor;
    if(a&&w.trip.stop==='rest'&&w.t>=w.cum[3]){
      const u=w.t>=w.cum[4]?1:Math.max(0,Math.min(1,.5-z/a.run));
      foot+=a.rise*u+.08;
    }
    const support=roomFloor(q,x,z,foot);
    return Math.max(h,support,masonry.support(w.s,w.z,Number.isFinite(support)?foot:h+.036));
  }

  return {
    people,talk,counters,footHeight,count:people.length,working:false,
    tenants:new Map(people.map(w=>[w.house,w])),
    guestOf:null as Walker|null,
    wake(w:Walker){
      if(!w.sleep||w.bedWait)return;
      // Let the ordinary wake animation and return route clear the mattress.
      w.bedWait=12;
      w.pause=1;
    },
    remember():TownClock{
      return {layout,stock:counters.map(c=>c.station.stock),people:people.map((w,i)=>[
        routes[i].indexOf(w.trip),w.t,w.dir,w.pause,w.rounds,w.homeLife.index,w.cargo,+w.occupied,+w.handed,
        w.sleep,w.phase,w.f,w.ds,w.dz,w.pace,
      ])};
    },
    restore(save?:TownClock){
      // Older journeys have the same street routes, without the staff
      // appended at the end. Keep all their jobs and counter reservations.
      if(staff.length&&save?.layout===oldLayout&&Array.isArray(save.people)&&save.people.length===oldCount){
        save={...save,layout,people:save.people.concat(this.remember().people.slice(oldCount))};
      }
      if(save?.layout!==layout||!Array.isArray(save.stock)||save.stock.length!==counters.length||
        !save.stock.every(n=>Number.isInteger(n)&&n>=0&&n<=2)||!Array.isArray(save.people)||save.people.length!==people.length)return false;
      const booked=new Set();
      for(const [i,row] of save.people.entries()){
        if(!Array.isArray(row)||row.length!==15||!row.every(n=>Number.isFinite(n)&&Math.abs(n)<1e10))return false;
        const [id,t,dir,pause,count,index,load,busy,handed,sleep,,,x,z,pace]=row,trip=routes[i][id];
        if(!Number.isInteger(id)||!trip||t<0||t>trip.cum.at(-1)!||Math.abs(dir)!==1||pause<0||pause>180||
          ![count,index,load].every(n=>Number.isInteger(n)&&n>=0)||load>2||![busy,handed].every(n=>n===0||n===1)||
          Math.abs(x)>1.1||Math.abs(z)>1.1||sleep<0||sleep>1||pace<0||pace>1)return false;
        if(busy){
          if(!trip.station||booked.has(trip.station))return false;
          booked.add(trip.station);
        }
      }
      talk.end();this.guestOf=null;people.forEach(release);
      for(const [i,w] of people.entries()){
        const [id,t,dir,pause,rounds,index,cargo,busy,handed,sleep,phase,f,ds,dz,pace]=save.people[i],trip=routes[i][id];
        const h=w.homeLife;
        w.trip=trip;w.path=trip.path;w.cum=trip.cum;w.b=trip.cum.at(-1)!;
        h.index=index;w.occupied=!!busy;if(busy)trip.station!.occupied=true;
        w.task=!pause?'travel':!t&&trip!==h.run&&trip!==h.crossing?trade(w):trip.stop;
        Object.assign(w,{t,dir,pause,rounds,cargo,handed:!!handed,crossed:trip===h.crossing,sleep,phase,f,ds,dz,pace,bedWait:0,wave:0,saying:0,inflection:0,draw:w.task==='water'&&pause>2.5});
        const [s,z]=position(w);
        const e=sleep*sleep*(3-2*sleep),[x,y]=h.pillow;
        w.s=(s+ds)*(1-e)+x*e;w.z=(z+dz)*(1-e)+y*e;w.height=footHeight(w);
      }
      counters.forEach((q,i)=>{q.station.stock=save.stock[i];});
      return true;
    },
    visitor:null as null|{s:number;z:number;h:number},
    step(dt:number,camS:number,night:number,camZ=0,open=false,time=0,localNight?:number[],courtNight=night){
      dt=Math.max(0,Math.min(dt,.1));this.working=false;
      const v=this.visitor,work=workday(time);
      talk.step(dt,v);
      for(const w of people){
        const onIsland=w.post==='scribe'||w.post==='steward';
        const dark=(onIsland?courtNight:localNight?.[w.v.index]??night)>.34+.42*w.seed;
        // A short courtesy interval becomes a reservation while a visitor
        // lies here. Only the owner changes course, even far from the camera.
        if(w===this.guestOf)w.bedWait=2;
        else if(w.bedWait)w.bedWait=Math.max(0,w.bedWait-dt);
        // A sleeper has already reached the pillow. Advance breathing
        // and keep the wake delay, but do no path, avoidance or room work.
        if(dark&&!w.bedWait&&w.sleep===1&&w.task==='rest'&&!w.wave&&!w.saying&&talk.active?.person!==w){
          w.phase+=2.2*dt;
          w.pause=2+w.seed*8;
          w.moving=w.pace=0;
          [w.s,w.z]=w.homeLife.pillow;
          continue;
        }
        const {run,crossing}=w.homeLife;
        if(crossing&&open&&w.trip===run&&!w.crossed&&w.dir>0){
          const t=w.t;startShift(w,true);w.t=t;
        }
        if(w.occupied&&w.dir<0&&w.b-w.t>1.48)release(w);
        w.saying=Math.max(0,w.saying-dt);
        if(w.saying)w.inflection+=dt;
        const held=w.wave>0||talk.active?.person===w;
        if(held)w.wave=Math.max(0,w.wave-dt);
        else{
          w.pause=Math.max(0,w.pause-dt);
          if(w.task==='rest'&&dark&&!w.bedWait)w.pause=2+w.seed*8;
          if(w.bedWait&&dark&&w.t===0&&w.task!=='travel'&&w.trip!==run&&w.trip!==crossing)w.pause=1;
          if(onIsland&&dark&&w.task==='tally')w.pause=Math.min(w.pause,1.1);
          if(w.task==='forge'&&dark)w.pause=Math.min(w.pause,.35);
          if(w.task==='visit')talk.exchange(w,residents.get(w.trip.station!),dt);
          if(!w.handed&&w.pause>0&&w.pause<2.17){
            const load=w.cargo;
            if(w.task==='visit'){
              const host=residents.get(w.trip.station!);
              if(host?.task==='answer'&&!host.wave&&talk.active?.person!==host&&Math.hypot(host.s-w.s,host.z-w.z)<1.8){
                host.cargo=w.cargo;w.cargo=0;w.trip.station!.take++;
              }
            }
            handover(w);
            if(load!==w.cargo&&w.task!=='water')talk.sound(w,'load');
          }
          if(dark&&w.dir>0&&w.task==='travel'&&w.trip.stop!=='rest'&&w.t>2.8){
            // Turn back before committing to the length of another street.
            w.dir=-1;
          }
        }
        const wasSleeping=w.sleep;
        w.sleep=Math.max(0,Math.min(1,w.sleep+dt*(w.task==='rest'&&w.pause>1&&!w.bedWait?.72:-1.1)));
        if(w.bedWait&&wasSleeping>.5&&w.sleep<=.5)talk.sound(w,'aside');
        if(w.pause<=0&&!held&&w.task!=='travel'){
          if(!w.t&&w.trip!==run&&w.trip!==crossing)leaveHome(w,dark);
          else if(w.task==='browse'&&w.dir>0&&w.cargo)start(w,w.homeLife.shift!,-1);
          else{w.task='travel';w.draw=false;}
        }
        const [px,pz,angle]=position(w),cx=Math.cos(angle),sz=Math.sin(angle);
        const close=v&&Math.abs(v.s-w.s)<4&&Math.abs(v.z-w.z)<4&&Math.abs(v.h-footHeight(w))<1.7;
        const ahead=close?((v.s-px)*cx+(v.z-pz)*sz)*w.dir:Infinity;
        const across=close?(v.s-px)*sz-(v.z-pz)*cx:0;
        const stepAside=close&&ahead>-.85&&ahead<3.1&&w.task==='travel';
        const inside=w.trip!==run&&w.trip!==crossing&&(w.t<w.homeLife.porch.cum.at(-1)!||w.trip.stop==='rest');
        let side=0,wait=false;
        if(stepAside){
          // The last turn is along the open side of the bed, not through
          // a doorway. The door limit (.61) can never clear the .62 wait
          // radius when the visitor stands directly on the return path.
          const bedside=w.trip.stop==='rest'&&w.t>=w.cum.at(-2)!;
          const gap=bedside?.78:inside?Math.min(w.house.room!.fit!.door-.25,.61):1.04;
          side=Math.abs(across)<.31&&Math.hypot(w.ds,w.dz)>.09?Math.sign(w.ds*sz-w.dz*cx)*gap:across>0?-gap:gap;
          wait=ahead>0&&ahead<1.03&&Math.abs(across-w.ds*sz+w.dz*cx)<.62;
        }else if(!inside&&w.task==='travel'){
          for(const other of towns[w.v.index]){
            if(other===w||Math.abs(other.s-px)>2.6||Math.abs(other.z-pz)>2.6)continue;
            const y=(other.s-px)*sz-(other.z-pz)*cx;
            const d=((other.s-px)*cx+(other.z-pz)*sz)*w.dir;
            if(Math.abs(y)>.63||d<-.78||d>2.53)continue;
            side=(Math.abs(y)<.23?w.dir:y>0?-1:1)*(other.pause?.66:.43);
            break;
          }
        }
        const buying=w.task==='browse'&&!w.handed&&!w.cargo?purchase(w):undefined;
        if(!held){
          if(side&&!inside&&w.post!=='span'&&w.post!=='miller'&&w.post!=='scribe'&&w.post!=='steward'&&!street(px+sz*side,pz-cx*side,.3))side*=.26;
          const dx=(buying?.ds??sz*side)-w.ds,dy=(buying?.dz??-cx*side)-w.dz;
          const drift=Math.min(1,dt*1.19/Math.max(.001,Math.hypot(dx,dy)));
          w.ds+=dx*drift;w.dz+=dy*drift;
        }
        // People already on the span finish crossing. Those returning
        // from the far stores wait on the fixed landing, not over water.
        const landing=!open&&w.trip===crossing&&pz*w.dir<0&&Math.abs(pz)>span.leaf+1.35&&Math.abs(pz)<span.winches[0];
        if(landing)w.pace=0;
        const remaining=w.dir>0?w.b-w.t:w.t;
        const pace=w.pause||wait||held||landing?0:Math.sqrt(Math.min(1,remaining/.49));
        w.pace+=(pace-w.pace)*(1-Math.exp(-dt*(pace<w.pace?17:8)));
        if(!w.pause&&!held){
          w.t=Math.max(0,Math.min(w.b,w.t+w.dir*w.speed*dt*w.pace));
          if((w.dir>0?w.b-w.t:w.t)<.005){
            w.t=w.dir>0?w.b:0;arrive(w,dark,open);
            if(w.task==='visit')receive(w,dark);
            if(w.task==='answer')w.pause=7.4;
          }
        }
        const before=w.phase;
        w.phase+=dt*(w.pace>.05?w.speed*w.pace*Math.PI*2/(1.3*w.scale):2.2);
        if(!held&&w.pace>.52&&Math.floor(before/Math.PI)!==Math.floor(w.phase/Math.PI))talk.sound(w,'step');
        w.moving=w.pace;
        const [s,z,a]=position(w),q=w.house;
        const bench=w.pause>.38&&!w.t&&w.trip!==run&&w.trip!==crossing;
        const target=held&&v?Math.atan2(v.z-w.z,v.s-w.s):
          buying?Math.atan2(buying.rack.z-w.z,buying.rack.s-w.s):w.task==='browse'?browsingAngle(w.dir,w.pause,w.phase):
          bench?a+Math.PI:w.pause>.38?w.trip.face:a+(w.dir<0?Math.PI:0);
        const df=Math.atan2(Math.sin(target-w.f),Math.cos(target-w.f));
        w.f+=df*(1-Math.exp(-dt*6));
        const glance=close&&!held&&!w.sleep&&w.task!=='visit'&&w.task!=='answer'?Math.atan2(v.z-z,v.s-s)-w.f:0;
        w.look+=((glance?clamp(Math.atan2(Math.sin(glance),Math.cos(glance)),.72):
          Math.sin(w.phase*.247+w.seed*22)*.088)-w.look)*(1-Math.exp(-dt*5));
        if(w.task==='forge'&&!held){
          this.working||=Math.abs(camS-w.s)<600;
          w.look*=work.rest;w.moving=-1.112-.82*work.raise;
        }else if(w.pace<.12&&!held&&(bench||w.draw||['water','market','tally','mill','quay','browse'].includes(w.task))){
          const rate=w.task==='tally'&&w.post==='scribe'?.93:w.task==='water'?1.31:w.task==='weave'?2.74:w.task==='measure'?1.18:w.task==='turn'?.69:1.78;
          w.moving=-4+Math.sin(w.phase*rate)*(.56+.34*Math.cos(w.phase*.67));
          if(w.post==='scribe'&&w.task==='tally'&&Math.floor(before/8)!==Math.floor(w.phase/8))talk.sound(w,'bind');
          if((w.task==='measure'||w.task==='bind'||w.task==='turn')&&
            Math.floor(before*rate/6.283)!==Math.floor(w.phase*rate/6.283))talk.sound(w,w.task);
        }
        const fromS=w.s,fromZ=w.z;
        w.s=s+w.ds;w.z=z+w.dz;
        if(inside||close||Math.abs(w.ds)+Math.abs(w.dz)>.01){
          const upstairs=q.room!.stairs&&w.trip.stop==='rest'&&w.t>=w.cum[4];
          const level=upstairs?q.room!.stairs!.rise:0;
          if(close&&!w.sleep){
            const x=w.s-v.s,y=w.z-v.z,d=Math.hypot(x,y),space=.371+.31*w.scale;
            if(d<space&&d>.001){w.s=v.s+x*space/d;w.z=v.z+y*space/d;}
          }
          if(!inside||close){
            [w.s,w.z]=masonry.push(w.s,w.z,footHeight(w),.245,1.74);
          }
          const [x,t]=roomLocal(q,w.s,w.z),[u,j]=pushRoom(q,x,t,.23,level,1.74);
          if(x!==u||t!==j)[w.s,w.z]=localToStrip(q.s,q.z,q.heading,u,j);
          if(!inside)for(const other of streetRooms(w.s,w.z)){
            if(other===q||!nearRoom(other,w.s,w.z))continue;
            const [a,b]=roomLocal(other,w.s,w.z);
            const [ox,oz]=pushRoom(other,a,b,.24,footHeight(w)-other.floor,1.74);
            if(ox!==a||oz!==b)[w.s,w.z]=localToStrip(other.s,other.z,other.heading,ox,oz);
          }
          // A sidestep around the visitor can cross a whole partition.
          // Sweep that displacement, not a time skip or a move into bed.
          const travel=Math.hypot(w.s-fromS,w.z-fromZ);
          if(close&&!w.sleep&&travel>.19&&travel<2.5){
            [w.s,w.z]=sweepWalls((u,v,r,h)=>{
              [u,v]=masonry.push(u,v,h,r,1.74);
              for(const home of streetRooms(u,v))if(nearRoom(home,u,v)){
                const [x,z]=roomLocal(home,u,v),[a,b]=pushRoom(home,x,z,r,h-home.floor,1.74);
                if(a!==x||b!==z)[u,v]=localToStrip(home.s,home.z,home.heading,a,b);
              }
              return [u,v];
            },w.s,w.z,.23,footHeight(w),fromS,fromZ);
          }
          // Carry the actual correction across frames, including a porch
          // post met while yielding, not the point behind the obstruction.
          if(!inside&&!close){w.ds=w.s-s;w.dz=w.z-z;}
        }
        if(w.sleep){
          const [x,y]=w.homeLife.pillow,e=w.sleep*w.sleep*(3-2*w.sleep);
          w.s+=(x-w.s)*e;w.z+=(y-w.z)*e;
        }
      }
    },
  };
}
