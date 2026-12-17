// The Court of the Keys. Both public stairs meet on the same open
// forecourt; the audience hall has no load door across the bridge.
import {Builder,WALL,ROOF,WOOD,METAL,LINEN,JOINERY} from './masonry-kit.ts';
import {hanging} from './weavings.ts';
import {vault} from './vault.ts';
import type {Masonry} from '../ring/masonry.ts';

const stone=WALL+8,copper=ROOF+40;
const lime=[.725,.604,.436],pier=[.388,.304,.211],cream=[.925,.799,.571],shade=[.205,.164,.131],
  roof=[.062,.15,.132],brass=[.605,.326,.092],chestnut=[.174,.065,.028],madder=[.339,.034,.02],blue=[.032,.089,.132];

type Stair=(z:number,start:number,end:number,lo:number,hi:number,width:number,across:boolean)=>void;
type Seat=(x:number,z:number,h:number)=>void;

export function palace(B:Builder,body:Masonry,s:number,stair:Stair,seat:Seat){
  const floor=284.25,centre=120;
  const reset=()=>B.at(s,0,Math.PI/2);
  function slab(x:number,z:number,w:number,d:number,b:number,t:number,c=lime,solid=false,material=stone){
    B.box(x-w/2,x+w/2,b,t,z-d/2,z+d/2,c,material,true);
    if(solid)body.add(s+x,z,w,d,b,t,false,true);
  }
  function column(x:number,z:number,r:number,b:number,t:number){
    B.cyl(x,z,r,b,t,10,lime,stone);
    body.add(s+x,z,2*r,2*r,b,t,true);
    body.add(s+x,z,2.68*r,2.68*r,b,b+.84);
    for(const [y,h,k,c] of [[b,.63,1.34,pier],[b+.63,.21,1.25,cream],[t-1.01,.16,1.13,brass],[t-.8,.8,1.31,cream]] as const){
      slab(x,z,2*r*k,2*r*k,y,y+h,c,false,c===brass?METAL:stone);
    }
  }
  // A shell, not a stack of solid cylinders. The oculus remains open.
  // Inner ribs and outer seams lie on the same meridians.
  function dome(x:number,z:number,r:number,b:number,rise:number,n:number){
    const m=9;
    for(let j=0;j<m;j++){
      const a=j*1.43/m,c=(j+1)*1.43/m;
      const low=b+rise*Math.sin(a),high=b+rise*Math.sin(c);
      const ra=r*Math.cos(a),rb=r*Math.cos(c);
      const length=Math.hypot(ra-rb,high-low),ny=(ra-rb)/length,nr=(high-low)/length;
      for(let i=0;i<n;i++){
        const da=2*Math.PI/n,mid=i*da,ca=Math.cos(mid),sa=Math.sin(mid);
        const p=(f:number,q:number,y:number)=>[x+q*Math.cos(mid+f*da),y,z+q*Math.sin(mid+f*da)];
        const panel=(lo:number,hi:number,out:number,inside:boolean,col:number[],mat:number)=>{
          const pts=[p(hi,ra+out,low),p(lo,ra+out,low),p(lo,rb+out,high),p(hi,rb+out,high)];
          const u=(i+lo)*da*r,v=(i+hi)*da*r,uv=[[v,a*r],[u,a*r],[u,c*r],[v,c*r]];
          if(inside){pts.reverse();uv.reverse();}
          const k=inside?-1:1;
          B.quad(pts,uv,[k*nr*ca,k*ny,k*nr*sa],col,mat);
        };
        panel(-.5,.5,0,false,i%3?roof:[.074,.175,.142],copper);
        panel(-.5,.5,-.57,true,i%2?blue:[.046,.108,.14],stone);
        // Follow the facet rather than its circumscribing circle.
        const k=1/Math.cos(da/2);
        panel(-.035,.035,ra*(k-1)+.08,false,brass,METAL);
        panel(-.041,.041,-.85,true,cream,stone);
      }
      // Approximate the inclined shell in short radial sections, keeping
      // the whole space below it and the hole in its crown clear.
      const steps=Math.ceil((ra-rb)/.76);
      for(let k=0;k<steps;k++){
        const y=low+(high-low)*k/steps,t=low+(high-low)*(k+1)/steps;
        const outer=ra-(ra-rb)*k/steps+.09;
        const inner=(ra-(ra-rb)*(k+1)/steps)*Math.cos(Math.PI/n)-.62;
        body.add(s+x,z,outer*2,outer*2,y,t,true).bore=inner;
      }
    }
    const eye=r*Math.cos(1.43),top=b+rise*Math.sin(1.43);
    body.add(s+x,z,2*eye,2*eye,top-.18,top+.52,true).bore=eye-.57;
    B.cyl(x,z,eye,top-.18,top+.52,n,brass,METAL);
    B.cyl(x,z,eye-.57,top-.18,top+.52,n,brass,METAL);
    for(let i=0;i<n;i++){
      const p=(j:number,q:number)=>[x+q*Math.cos(j*2*Math.PI/n),top+.52,z+q*Math.sin(j*2*Math.PI/n)];
      const ring=[p(i,eye),p(i,eye-.57),p(i+1,eye-.57),p(i+1,eye)];
      B.quad(ring,ring.map(([x,,z])=>[x,z]),[0,1,0],cream,stone);
    }
  }
  reset();
  // Spanning vaults leave the two watercourses and the base of the
  // rock visible below. No solid plinth across the river.
  for(const x of [81,107,133,151]){
    for(const z of [-45,-15,15,45]){
      slab(x,z,7.5,6.8,136,281,pier,true);
      slab(x,z,9,8.1,245,249,lime,true);
      slab(x,z,9,8.4,152,157,shade,true);
    }
    for(const z of [-30,0,30]){
      vault(B,x,z,23.2,7.4,249,26,281,16,(d,w,y)=>body.add(s+x,d,7.4,w,y,281));
    }
  }
  // Subdivide the floor and its inlays on the same lines: a single 80 m
  // chord on the ring would swallow the paving and a traveller's boots.
  for(let i=0;i<20;i++){
    const x=78+i*4;
    slab(x,0,4,100,280.4,floor,(i%4===0?lime:[.601,.511,.396]),true);
    for(const k of [-1,1]){
      slab(x,k*3.84,4,.33,floor+.009,floor+.022,shade);
      slab(x,k*4.08,4,.088,floor+.01,floor+.023,brass,false,METAL);
      slab(x,k*50,4,.63,floor,floor+1,pier,true);
      slab(x,k*50,4,.87,floor+1,floor+1.19,cream);
    }
  }
  for(const k of [-1,1]){
    const d=k*44.3;
    for(let j=0;j<6;j++)slab(9.5+j*7,d,7,4.12,270.94,272.14,lime,true);
    for(const a of [-1,1])slab(33,d+a*1.96,30,.22,272.14,273.17,pier,true);
    slab(62,d,28,6,270.34,271.98,pier,true);
    for(const x of [48,60,73])slab(x,d,4,5.7,150,271,pier,true);
    stair(d,48,76,272.14,floor,6,true);
    slab(76,k*20.65,.49,41.3,floor,floor+1.04,pier,true);
    // Twin open courts for the upland and forest delegations.
    for(const z of [k*31,k*41]){
      for(let j=0;j<=6;j++){
        const x=92+j*10;
        column(x,z,.82,floor,floor+12);
        if(j===6)continue;
        B.at(s+x+5,z,0);
        vault(B,0,0,8.45,1.61,floor+9,5.8,floor+16,10,(d,w,y)=>body.add(s+x+5+d,z,w,1.61,y,floor+16));
        reset();
      }
    }
    slab(122,k*36,63,13,floor+16,floor+17,cream,true);
    slab(122,k*36,64,14,floor+17,floor+18,roof,true,copper);
    for(const x of [107,122,137])seat(x,k*36,floor);
    for(const x of [92,152]){
      for(const a of [-1,1])for(const t of [-1,1])column(x+a*4.1,k*36+t*4.1,.59,floor+18,floor+25);
      slab(x,k*36,12,12,floor+25,floor+26,cream,true);
      dome(x,k*36,6,floor+26,6.9,12);
    }
    slab(76,k*48.65,.49,2.7,floor,floor+1.04,pier,true);
    // A sheltered bench faces the open registry, not the back of a pier.
    for(let j=0;j<3;j++)hanging(B,107+j*15,floor+14.7,k*41-.95,3.38,9.63,k<0?2:3,k<0?blue:madder);
  }
  slab(155.75,0,.49,100,floor,floor+1.15,pier,true);
  // The circular hearing hall. Paired open arches above the great bays
  // light the inner vault. The main axes fall between columns.
  const radius=23,n=16,da=2*Math.PI/n,chord=2*radius*Math.sin(da/2),apothem=radius*Math.cos(da/2);
  for(let i=0;i<n;i++){
    const a=i*da,theta=a-da/2,x=centre+radius*Math.cos(theta),z=radius*Math.sin(theta);
    column(x,z,1.07,floor,320);
    const cx=centre+apothem*Math.cos(a),cz=apothem*Math.sin(a);
    B.at(s+cx,cz,Math.PI/2+a);
    vault(B,0,0,chord-2,2.07,300,6.4,308,14,()=>{});
    for(const f of [-1,1])vault(B,0,f*chord/4,chord/2-1.11,1.86,315,2.9,319,9,()=>{});
    for(const [y,h,w,col] of [[307.9,1.2,2.9,cream],[309.1,.39,2.53,brass],[318.8,1.35,3.42,lime]] as const)
      B.box(-w/2,w/2,y,y+h,-chord/2-.31,chord/2+.31,col,col===brass?METAL:stone,true);
    reset();
    column(cx,cz,.465,309.37,318.96);
    for(let j=-3;j<=3;j++){
      const q=j*chord/7,xx=s+cx-q*Math.sin(a),zz=cz+q*Math.cos(a);
      body.add(xx,zz,2.32,2.32,306.4-5.4*(j/3)**2,309.49,true);
      body.add(xx,zz,2.65,2.65,317.52,320.15,true);
    }
  }
  dome(centre,0,23.7,320,27,32);
  // The brass circle under the oculus is its plan at floor level.
  // One long ray for each bay, a short one between; split the paving
  // radially so a curved ring never swallows a flat inset.
  const rosette=(a:number,r:number)=>[centre+r*Math.cos(a),floor+.026,r*Math.sin(a)];
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32,b=a+Math.PI/32;
    const spoke=(i+1)%4<2?3.76:3.12;
    const bands=[0,.63,.74,1.17,spoke,4.03,4.17,4.41,4.53];
    const colours=[brass,blue,cream,i%2?pier:brass,blue,cream,shade,brass];
    for(let j=1;j<bands.length;j++){
      const r=bands[j-1],t=bands[j],c=colours[j-1];
      const points=[rosette(b,r),rosette(b,t),rosette(a,t),rosette(a,r)];
      if(j===4||j===5)points[i%2?(j===4?2:3):(j===4?1:0)]=rosette(i%2?a:b,1.85);
      if(r===0)points.pop();
      B[r===0?'tri':'quad'](points,points.map(([u,,v])=>[u-centre,v]),[0,1,0],c,c===brass?METAL:stone);
    }
  }
  // The audience dais faces the public stair. Two different keys are
  // picked out in brass against the back of the oak chair.
  for(let j=0;j<4;j++){
    const width=13-j*.71,lo=floor+j*.18,edge=127.5+j*.48;
    slab(132+j*.24,0,9-j*.48,width,lo,lo+.18,j%2?lime:cream);
    for(const k of [-1,1])body.add(s+132+j*.24,k*(width+10)/4,9-j*.48,(width-10)/2,lo,lo+.18,false,true);
    slab(edge+.12,0,.048,width-.09,lo+.18,lo+.186,shade);
  }
  body.stairs(true,0,s+127.5,s+129.42,10,floor,floor+.72,4,floor);
  body.add(s+132.96,0,7.08,10,floor,floor+.72,false,true);
  const h=floor+.72;
  for(const k of [-1,1]){
    for(const x of [130,136])column(x,k*4,.29,h,h+8.2);
    for(const x of [132,134])slab(x,k*.94,.18,.18,h,h+1.32,chestnut,true,WOOD);
    slab(133,k*.94,2.23,.27,h+1.32,h+1.51,brass,false,METAL);
    hanging(B,133,h+8.1,k*4,5.9,6.5,4,madder);
  }
  // Deep oak coffers break up the underside of the canopy. The rib
  // pattern is legible even looking back from behind the seat.
  slab(133,0,7.8,9.1,h+8.2,h+8.56,chestnut,true,JOINERY);
  for(let i=-2;i<=2;i++){
    slab(133+i*1.5,0,.146,8.84,h+8.04,h+8.23,pier,false,WOOD);
    slab(133,i*1.76,7.41,.13,h+7.96,h+8.18,chestnut,false,WOOD);
  }
  for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)
    slab(133+j*1.5,k*1.76,.193,.192,h+7.89,h+7.98,brass,false,METAL);
  slab(133,0,7.97,9.28,h+8.39,h+8.47,brass,false,METAL);
  slab(133,0,7.33,8.65,h+8.56,h+9.18,roof,true,copper);
  for(const k of [-1,1]){
    slab(133,.97*k,2.21,.18,h+.36,h+.58,chestnut,false,WOOD);
    slab(134,k*.97,.31,.2,h+.75,h+4.32,shade,false,JOINERY);
    B.cyl(134,.97*k,.123,h+4.22,h+4.54,10,brass,METAL);
    slab(134,k*.97,.22,.22,h+4.53,h+4.61,chestnut);
    for(const x of [132,134])slab(x,k*.94,.241,.219,h+.02,h+.18,brass,false,METAL);
  }
  for(const y of [.4,1.01,3.78,4.04])
    slab(133.98,0,.31,2.17,h+y,h+y+.105,chestnut,false,JOINERY);
  for(const y of [1.16,3.67])slab(133.868,0,.04,1.87,h+y,h+y+.034,brass,false,METAL);
  slab(133,0,2.18,2.04,h+.51,h+.78,madder,true,LINEN);
  slab(134,0,.24,2.1,h+.66,h+4.04,chestnut,true,JOINERY);
  for(const k of [-1,1]){
    slab(133.85,k*.43,.1,.083,h+1.41,h+3.03,brass,false,METAL);
    for(let j=0;j<(k>0?2:3);j++)slab(133.842,k*.54,.11,.27,h+1.48+j*.225,h+1.57+j*.225,brass,false,METAL);
    const loop=(i:number,r:number)=>[133.79,h+3.25+r*Math.sin(i*Math.PI/12),k*.43+r*Math.cos(i*Math.PI/12)];
    for(let j=0;j<24;j++){
      const ring=[loop(j,.18),loop(j,.286),loop(j+1,.286),loop(j+1,.18)];
      B.quad(ring,ring.map(([,y,d])=>[d,y-h]),[-1,0,0],brass,METAL);
    }
  }
}
