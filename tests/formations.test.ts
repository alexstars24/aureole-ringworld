import survey from '../src/assets/atlas.json';
import {it,expect} from 'vitest';
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {parseWorld,sampleField,originalSurface} from '../src/ring/field.ts';
import {passageData} from '../src/render/ground-relief.ts';
import {CIRC,DX,HW,NX,NZ} from '../src/ring/const.ts';
import {vault,vaultWater,gallery,sump,stream,hollow,returnPool,balcony,crossings,garden,vents,discharge,ice,keels,orchard,flowLine,tarns,divideLine,snowPass} from '../src/ring/formations.ts';
import {caveCap,upperPassage,footbridge,seedBed} from '../src/ring/strata.ts';
import {channelAt,dividers,races,raceFloor,inlet,brink} from '../src/ring/spillway.ts';
import {Masonry} from '../src/ring/masonry.ts';
import {airAt} from '../src/ring/wind.ts';
import {createPlayer,idleInput} from '../src/game/player.ts';
import {blank,restorePosition} from '../src/game/shelf.ts';
import {acoustics} from '../src/audio/landscape.ts';
import {sandstone,windBed} from '../src/ring/dunes.ts';
import {talus} from '../src/ring/talus.ts';
import {atlasLabel} from '../src/ring/atlas.ts';

const world=parseWorld(inflateSync(readFileSync('src/assets/world.bin')));
const plain=(s:number,z:number)=>originalSurface(world.overburden,s,z);
const h=(s:number,z:number)=>sampleField(world.height,s,z);
const d=(s:number,z:number)=>sampleField(world.water,s,z)-h(s,z);

it('keeps ponds, stream, orchard, reservoir and rim against a bank at their own level',()=>{
  let drop=0,climb=0,sag=0,edges=0;
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){
    const k=j*NX+i;
    if(!world.wet[k])continue;
    for(const q of [j*NX+(i+1)%NX,j*NX+(i+NX-1)%NX,k+NX,k-NX]){
      if(q<0||q>=world.height.length||world.wet[q])continue;
      drop=Math.max(drop,world.water[k]-world.height[q]);
      // Solve for the shoreline on each bilinearly interpolated edge.
      // Testing only wet samples misses a wall of rising water at a dam.
      const depth=world.water[k]-world.height[k],bank=world.height[q]-world.water[q];
      if(bank<=0)throw Error('Flooded dry sample at '+q);
      const rise=(world.water[q]-world.water[k])*depth/(depth+bank);
      climb=Math.max(climb,rise);sag=Math.max(sag,-rise);edges++;
    }
  }
  // An unfed 13 m water face beside Needlewater and a 4 m cliff by
  // the glass both escaped tests on selected lakes alone.
  expect(edges).toBeGreaterThan(45000);
  expect(drop).toBeLessThan(.61);
  expect(Math.max(climb,sag)).toBeLessThan(.61);
  // The head and tail cannot share a level through the masonry.
  for(const z of [-14,2,14]){
    expect(sampleField(world.water,12990.32,z)).toBeCloseTo(152,1);
    expect(sampleField(world.water,13017.15,z)).toBeCloseTo(255,1);
  }
  for(const z of [-62,2,62])expect(sampleField(world.water,16353,z)).toBeCloseTo(200,1);
  for(const v of vents){
    expect(d(v.s,v.z)).toBeGreaterThan(4);
    expect(h(v.s,v.z)+d(v.s,v.z)).toBeCloseTo(v.h,1);
  }
  expect(d(garden.s,garden.z)).toBeGreaterThan(4);
  let wet=0,land=0;
  for(let x=-195;x<195;x+=2){
    const depth=d(orchard.s+x,orchard.z);
    if(depth>1.7)wet++;
    if(depth<0)land++;
  }
  expect(wet).toBeGreaterThan(51);expect(land).toBeGreaterThan(21);
});

it('restores the original surface on the land grid with openings only at both mouths',()=>{
  const p=world.overburden,cap=caveCap(plain),{map}=passageData(world,cap);
  const data=map.image.data!;
  let covered=0,error=0;
  const openings=new Set<number>();
  for(let i=0;i<p.samples.length;i++){
    const s=(p.x0+i%p.width+.5)*DX,z=(p.y0+Math.floor(i/p.width)+.5)*DX-HW;
    if((cap.at(s,z)?.edge??-1)>=0){
      covered++;
      error=Math.max(error,Math.abs(h(s,z)+data[4*i]-plain(s,z)));
    }
    if(data[4*i+1]<0){
      expect(data[4*i]).toBeGreaterThan(.04);
      const x=s-vault.s;
      expect(Math.abs(x)).toBeGreaterThan(160);
      expect(Math.abs(x)).toBeLessThan(210);
      openings.add(Math.sign(x));
    }
  }
  expect(openings.size).toBe(2);
  expect(covered).toBeGreaterThan(3000);
  expect(error).toBeLessThan(.00001);
  map.dispose();
});

it('buries every former skylight, exposing only two dry mouths above a blind stream',()=>{
  const body=new Masonry(),cap=caveCap(plain);body.strata.push(cap);
  let covered=0,clear=100;
  const gaps:number[]=[];
  for(let x=-154;x<=154;x++){
    const s=vault.s+x,z=vault.z+gallery(x),a=vault.z+stream(x);
    expect(d(s,z)).toBeLessThan(.05);
    if(Math.abs(x)<=147)expect(d(s,a)).toBeGreaterThan(2);
    if(Math.abs(x)===154)expect(d(s,a)).toBeLessThan(0);
    const section=cap.at(s,z)!;
    if(section.edge<0)continue;
    covered++;
    clear=Math.min(clear,section.low-h(s,z));gaps.push(section.low-h(s,z));
    expect(body.support(s,z,h(s,z))).toBe(-Infinity);
    expect(body.support(s,z,90)).toBeCloseTo(section.high,6);
    expect(body.eyeGap(s,z,section.low+.25,0)).toBeLessThan(0);
    expect(body.eyeGap(s,z,section.low-.25,.05)).toBeGreaterThan(0);
  }
  expect(covered).toBe(309);expect(clear).toBeGreaterThan(2.35);expect(clear).toBeLessThan(3.1);
  gaps.sort((a,b)=>a-b);
  expect(gaps[gaps.length>>1]).toBeLessThan(4.15);expect(gaps.at(-1)).toBeGreaterThan(10);
  expect(cap.vertices.every(v=>v.edge<0||Math.abs(v.x)<204&&Math.abs(v.z)<87)).toBe(true);
  for(const [x,z] of [[-90,-24],[20,27],[111,-4]]){
    expect(cap.at(vault.s+x,vault.z+z)!.edge).toBeGreaterThan(12);
    const turf=body.support(vault.s+x,vault.z+z,70);
    expect(turf).toBeCloseTo(plain(vault.s+x,vault.z+z),1);
    expect(turf-h(vault.s+x,vault.z+z)).toBeGreaterThan(16);
  }
  // Carving may lower the mouth, never lift the original meadow.
  for(const p of cap.vertices)if(p.edge>=0&&p.high>plain(vault.s+p.x,vault.z+p.z)+1e-6)
    throw Error('Raised surface at '+p.x+','+p.z);
  const portals=new Set<number>();
  cap.faces((_,cut)=>{
    if(!cut)return;
    for(const {x,z,low} of cut){
      if(low-h(vault.s+x,vault.z+z)<.4)continue;
      expect(Math.abs(z-gallery(x))).toBeLessThan(10);
      expect(Math.abs(x)).toBeGreaterThan(168);
      portals.add(Math.sign(x));
    }
  });
  expect(portals.size).toBe(2);
  const floor=(x:number)=>h(vault.s+x,vault.z+gallery(x));
  expect(Math.min(floor(-195),floor(195))-floor(76)).toBeGreaterThan(14);
  for(let x=71;x<=90;x++){
    const s=vault.s+x,z=vault.z+returnPool(x);
    const low=cap.at(s,z)!.low;
    expect(low).toBeLessThan(vaultWater-1);
    expect(low-h(s,z)).toBeGreaterThan(3.6);
    expect(cap.at(s,vault.z+stream(x))!.low).toBeGreaterThan(vaultWater+2);
  }
  const roof=seedBed();body.strata.push(roof,footbridge());
  expect(body.support(garden.s+18,garden.z-5,190)).toBe(-Infinity);
  expect(body.eyeGap(garden.s,garden.z,70,.19)).toBeGreaterThan(0);
  const [x]=body.push(garden.s+7.15,garden.z-5,109,.38,1.8);
  expect(x).toBeGreaterThan(garden.s+7.15);
  let last=54;
  for(let i=-300;i<1;i++){
    const a=body.support(garden.s+i,garden.z,last);
    expect(Math.abs(a-last)).toBeLessThan(.42);
    last=a;
  }
  expect(last).toBeCloseTo(110,2);
});

it('pins the clock to the pressure sequence and wraps wind across the seam',()=>{
  for(const t of [0,3.14,42.27,816.6])expect(airAt(0,400,t)).toBeCloseTo(airAt(CIRC,400,t),8);
  for(const v of vents){
    expect(discharge(v.delay+3,v.delay)).toBeGreaterThan(.78);
    expect(discharge(v.delay+18,v.delay)).toBe(0);
    expect(discharge(39*230+v.delay+3,v.delay)).toBeCloseTo(discharge(v.delay+3,v.delay),7);
  }
});
it('cuts staggered transverse fissures and parallel fins; firm snow still permits deliberate braking',()=>{
  const grooves=(f:(i:number)=>number,r:number,depth:number)=>{
    let pits=0;
    for(let i=-r;i<r;i+=2)if(Math.min(f(i-12),f(i+12))-f(i)>depth)pits++;
    return pits;
  };
  expect(grooves(x=>h(ice.s+x,ice.z+flowLine(x)),228,4)).toBeGreaterThan(4);
  const profile=Array.from({length:102},(_,i)=>h(keels.s+136,keels.z-185+4*i));
  expect(Math.max(...profile)-Math.min(...profile)).toBeGreaterThan(30);
  expect(atlasLabel(ice.s,ice.z)).toBe('The Blue Stair');
  const coast=(s:number,walk:boolean)=>{
    const player=createPlayer({circ:CIRC,halfWidth:1200,ground:()=>441,water:()=>300},s,ice.z);
    player.st.speed=player.st.vs=4;
    for(let i=0;i<60;i++)player.update(1/60,{...idleInput,walk});
    return player.st.s-s;
  };
  expect(coast(ice.s,false)).toBeGreaterThan(1.6);
  expect(coast(ice.s,true)).toBeLessThan(.68);
  expect(coast(vault.s,false)).toBeLessThan(.22);
});

it('walks over an occupied lower floor and gets back to both ends of the stream',()=>{
  const m=new Masonry(),cap=caveCap(plain),bridge=upperPassage();
  m.strata.push(cap,bridge);talus(m,h,cap,bridge);
  expect(m.fragments.length).toBeGreaterThan(1100);
  expect(m.fragments.every(q=>[q.s,q.z,q.scale,q.h,q.rake].every(Number.isFinite))).toBe(true);
  let crossing=0,minGap=Infinity;
  for(const [curve,a,b] of [[gallery,-202,199],[balcony,-154,5],[hollow,15,149],[stream,-142,142],[returnPool,26,141]] as const){
    let last=0;
    for(let x=a;x<=b;x+=.5){
      const s=vault.s+x,z=vault.z+curve(x),base=h(s,z);
      const dive=curve===returnPool?3.37*sump(x,curve(x)):0;
      const y=Math.max(base,m.support(s,z,last),base+d(s,z)-1.25-dive);
      if(curve===balcony)crossing=Math.max(crossing,y-base);
      if(curve===stream||curve===returnPool)expect(d(s,z)).toBeGreaterThan(2);
      else expect(d(s,z)).toBeLessThan(.1);
      minGap=Math.min(minGap,m.soffit(s,z,y)-y);
      expect(m.eyeGap(s,z,y+1.62,.08)).toBeGreaterThan(0);
      last=y;
    }
  }
  expect(minGap).toBeGreaterThan(2.17);expect(crossing).toBeGreaterThan(6.6);
  for(const {line,start,end} of crossings){
    expect(Math.abs(gallery(line(start))-start)).toBeLessThan(.1);
    expect(Math.abs(stream(line(end))-end)).toBeLessThan(.1);
    let grade=0;
    for(let y=start;y<=end;y+=.5){
      const s=vault.s+line(y),z=vault.z+y;
      grade=Math.max(grade,Math.hypot(h(s+.5,z)-h(s-.5,z),h(s,z+.5)-h(s,z-.5)));
      expect(m.eyeGap(s,z,Math.max(h(s,z),h(s,z)+d(s,z)-1.25)+1.64,.07)).toBeGreaterThan(0);
    }
    expect(grade).toBeLessThan(.9);
  }
});

it('checks a rising head and migrates a buried footing without losing the player or journal',()=>{
  const m=new Masonry(),cap=caveCap(plain);m.strata.push(cap,upperPassage());
  const world={ground:(s:number,z:number,y=0)=>Math.max(h(s,z),m.support(s,z,y)),
    circ:CIRC,halfWidth:1200,water:(s:number,z:number)=>h(s,z)+d(s,z),soffit:m.soffit.bind(m)};
  const x=-25,s=vault.s+x,z=vault.z+gallery(x),player=createPlayer(world,s,z);
  const st=player.st;
  st.h=h(s,z);const roof=m.soffit(s,z,st.h);
  let head=-Infinity;
  for(let i=0;i<125;i++){
    player.update(1/60,{...idleInput,jump:i<15,jumpPressed:i===0});
    head=Math.max(head,st.h+1.83);
  }
  expect(head).toBeLessThanOrEqual(roof);expect(head).toBeGreaterThan(roof-.28);
  const book=blank(),look={yaw:0,pitch:0};
  const oldH=h(s,z);
  book.ink=['untouched'];book.rest={s,z:z+5,h:oldH,yaw:.85,pitch:.18};
  book.wingSave={s,z,h:roof+.5,yaw:0,cam:0,vh:0,vs:0,vz:0,mode:'air'};
  restorePosition(book,player,world,look);
  expect(st.mode).toBe('ground');expect(m.soffit(st.s,st.z,st.h)-st.h).toBeGreaterThan(1.8);
  expect(Math.hypot(st.s-s,st.z-z)).toBeLessThan(12);
  expect(look).toEqual({yaw:.85,pitch:.18});expect(book.ink).toEqual(['untouched']);
  const hear=(s:number,z:number,y:number)=>acoustics({...st,s,z,h:y},1,()=>({
    ground:h(s,z),paved:false,canopy:0,soffit:m.soffit(s,z,y)}));
  expect(hear(s,z,oldH).cave).toBe(true);
  expect(hear(s,z,cap.at(s,z)!.high).cave).toBe(false);
  expect(hear(s,vault.z+stream(x),vaultWater-1).torrent).toBeGreaterThan(.9);
});

it('keeps a sharp leeward edge, low passes and isolated stone spurs on the far bank',()=>{
  let sharp=0,open=0,ribs=0,steep=0;
  for(let z=480;z<1140;z+=40){
    let best=0;
    for(let s=13902;s<15502;s+=4){
      if(sandstone(s,z)>2){ribs++;continue;}
      if(windBed(s,z)<.51){open++;continue;}
      best=Math.max(best,h(s,z)-Math.max(h(s-20,z),h(s+12,z)));
      if(h(s,z)-h(s+8,z)>3.42)steep++;
    }
    if(best>3)sharp++;
  }
  expect(sharp).toBeGreaterThan(12);expect(steep).toBeGreaterThan(266);
  expect(open).toBeGreaterThan(1000);expect(ribs).toBeGreaterThan(110);
});

it('keeps the White Nail inside the rim and clear of both saddles',()=>{
  const {s,z,h:peak}=survey.summit;
  expect(h(s,z)).toBeCloseTo(peak,1);
  expect(z+HW).toBeGreaterThan(24);
  const crest=(x:number)=>{
    let top=-Infinity;
    for(let y=-HW+DX/2;y<-1044;y+=DX)top=Math.max(top,h(x,y));
    return top;
  };
  const west=crest(10318),east=crest(10822);
  expect(peak-Math.max(west,east)).toBeGreaterThan(135);
  expect(crest(9938)-west).toBeGreaterThan(65);
  expect(crest(11166)-east).toBeGreaterThan(45);
});

it('joins both ends of the moraine to the old pass and the ice shoulder on foot',()=>{
  let maxSlope=0,wet=-Infinity,crest=0;
  function footing(s:number,z:number){
    const slope=Math.hypot(h(s+2,z)-h(s-2,z),h(s,z+2)-h(s,z-2))/4;
    maxSlope=Math.max(maxSlope,slope);wet=Math.max(wet,d(s,z));crest=Math.max(crest,h(s,z));
  }
  for(let v=-120;v<=124;v+=2)footing(tarns.s+divideLine(v),tarns.z+v);
  const x=tarns.s+divideLine(-120),z=tarns.z-120;
  for(let s=x;s<=ice.s-224;s+=2){
    footing(s,s<10400?z+(s-x)*(snowPass(10400)-z)/(10400-x):snowPass(s));
  }
  expect(wet).toBeLessThan(-.32);
  expect(maxSlope).toBeLessThan(.65);
  expect(crest).toBeGreaterThan(510);
  expect(Math.abs(ice.z+flowLine(-224)+71-snowPass(ice.s-224))).toBeLessThan(1);
  expect(d(tarns.s-110,tarns.z)).toBeGreaterThan(9);
  expect(d(tarns.s+133,tarns.z)).toBeGreaterThan(9);
});

it('keeps seven shallow races between their piers and out of the dry gallery underneath',()=>{
  expect(races.length).toBe(7);
  for(const [i,[z,width]] of races.entries()){
    const [left,w]=dividers[i],[right,d]=dividers[i+1];
    expect(z-width/2).toBeCloseTo(left+w/2);
    expect(z+width/2).toBeCloseTo(right-d/2);
    for(const s of [inlet,inlet+2,brink]){
      const surface=channelAt(s,z,raceFloor)!;
      expect(surface-raceFloor).toBeGreaterThan(.33);
      expect(surface-raceFloor).toBeLessThan(.6);
      expect(channelAt(s,left,201)).toBeUndefined();
      expect(channelAt(s,z,151.6)).toBeUndefined();
    }
    expect(channelAt(brink+.01,z,200)).toBeUndefined();
  }
});

it('keeps only manual shutters until the next local light change',async()=>{
  const {rememberBoards,restoreBoards,moveBoards}=await import('../src/ring/masonry.ts');
  const w={s:13,z:-45,h:22,threshold:.3,open:true,slide:1};
  const next={...w,h:26};
  moveBoards(w,false,1);w.open=false;
  const saved=rememberBoards([w,next]);
  const fresh={...w,open:true,slide:1};
  restoreBoards([next,fresh],saved);
  moveBoards(fresh,false,1);moveBoards(next,false,1);
  expect(fresh.slide).toBe(0);expect(next.slide).toBe(1);
  moveBoards(fresh,true,1);
  expect(rememberBoards([fresh])).toEqual([]);
  moveBoards(fresh,false,1);expect(fresh.slide).toBe(1);
});

it('leaves dry shingle between the deep lake and each back channel',()=>{
  for(const [s,z] of [[13640,288],[13942,208]]){
    expect(d(s,z-48)).toBeGreaterThan(2);
    expect(h(s,z)).toBeGreaterThan(255.1);
    expect(d(s,z+32)).toBeGreaterThan(1.5);
    expect(h(s,z+96)).toBeGreaterThan(255.1);
  }
});
