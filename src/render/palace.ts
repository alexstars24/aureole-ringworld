// Court of the Keys, on the eastern shelf of the Oculus. Heights are
// measured from the audience floor; all runs and seats share its frame.
import {court, courtSite, garden, apronLevel, bankCoping} from '../ring/sky-islands.ts';
import {Builder,WALL,ROOF,WOOD,METAL,LINEN,JOINERY} from './masonry-kit.ts';
import {hanging,RUNNER} from './weavings.ts';
import {courtWings} from './court-wings.ts';
import {pendant} from './street-fronts.ts';
import {seal} from './regalia.ts';
import {vault} from './vault.ts';
import type {Masonry} from '../ring/masonry.ts';

const stone=WALL+8,copper=ROOF+40;
const lime=[.725,.604,.436],pier=[.388,.304,.211],cream=[.925,.799,.571],shade=[.205,.164,.131],
  roof=[.062,.15,.132],brass=[.605,.326,.092],chestnut=[.174,.065,.028],madder=[.339,.034,.02],blue=[.032,.089,.132];

export type Stair=(z:number,start:number,end:number,lo:number,hi:number,width:number,across:boolean)=>void;
export type Seat=(x:number,z:number,h:number,face?:1|-1)=>void;

export function palace(B:Builder,body:Masonry,stair:Stair,seat:Seat){
  const {s,z:originZ,h:floor}=courtSite(),centre=court.hallX;
  const landing=floor-court.rise;
  const reset=()=>B.at(s,originZ,Math.PI/2);
  function slab(x:number,z:number,w:number,d:number,b:number,t:number,c=lime,solid=false,material=stone,steps=false){
    B.box(x-w/2,x+w/2,b,t,z-d/2,z+d/2,c,material,true);
    if(solid||!steps&&t-b>=.07&&Math.min(w,d)>=.08)body.add(s+x,originZ+z,w,d,b,t,false,solid);
  }
  function column(x:number,z:number,r:number,b:number,t:number){
    const tall=t-b>23;
    B.cyl(x,z,r,b,t,tall?16:10,tall?[.092,.176,.174]:lime,stone);
    if(tall){
      // The high shafts change from dark water stone to pale carved
      // capitals. Brass binding marks the joints, not every course.
      for(const [y,h,k,c] of [[b+.84,1.57,1.12,pier],[b+2.41,.18,1.16,brass],
        [b+2.59,.3,1.08,cream],[b+14.7,.22,1.09,brass],[t-3,1.42,1.1,cream],
        [t-1.58,.5,1.15,blue],[t-1.08,.29,1.23,brass]] as const)
        {
          B.cyl(x,z,r*k,y,y+h,16,c,c===brass?METAL:stone);
          body.add(s+x,originZ+z,2*r*k,2*r*k,y,y+h,true);
        }
    }
    body.add(s+x,originZ+z,2*r,2*r,b,t,true);
    body.add(s+x,originZ+z,2.54*r,2.54*r,b,b+.84);
    body.add(s+x,originZ+z,2.62*r,2.62*r,t-.8,t);
    for(const [y,h,k,c] of [[b,.63,1.27,pier],[b+.63,.21,1.25,cream],[t-1.01,.16,1.13,brass],[t-.8,.8,1.31,cream]] as const){
      slab(x,z,2*r*k,2*r*k,y,y+h,c,false,c===brass?METAL:stone);
    }
  }
  // A shell, not a stack of solid cylinders. The oculus remains open.
  // Inner ribs and outer seams lie on the same meridians.
  function dome(x:number,z:number,r:number,b:number,rise:number,n:number){
    const m=9, skin=Math.min(.57,r*.075);
    // Larger roof panels bow out above the springing. The lining,
    // ribs, collision and the clear eye use this same section.
    const profile=(a:number)=>r*Math.cos(a)+(r>20?2.88*Math.sin(Math.PI*a/1.43)**2:0);
    for(let j=0;j<m;j++){
      const a=j*1.43/m,c=(j+1)*1.43/m;
      const low=b+rise*Math.sin(a),high=b+rise*Math.sin(c);
      const ra=profile(a),rb=profile(c);
      const length=Math.hypot(ra-rb,high-low),ny=(ra-rb)/length,nr=(high-low)/length;
      for(let i=0;i<n;i++){
        const da=2*Math.PI/n,mid=i*da,ca=Math.cos(mid),sa=Math.sin(mid);
        // Cut the courses out of one chord. The old gold strips followed
        // a larger circle and floated clear of the narrowing copper roof.
        const p=(f:number,q:number,y:number)=>{
          const radial=q*Math.cos(da*.5),across=2*q*f*Math.sin(da*.5);
          return [x+radial*ca-across*sa,y,z+radial*sa+across*ca];
        };
        const panel=(l:number,h:number,L:number,H:number,inside:boolean,col:number[],mat:number)=>{
          const d=inside?skin:0;
          const pts=[p(h,ra-d,low),p(l,ra-d,low),p(L,rb-d,high),p(H,rb-d,high)];
          const uv=[[h,a],[l,a],[L,c],[H,c]].map(([u,v])=>[(i+u)*da*r,v*r]);
          if(inside){pts.reverse();uv.reverse();}
          const k=inside?-1:1;
          B.quad(pts,uv,[k*nr*ca,k*ny,k*nr*sa],col,mat);
        };
        const great=r>20,gilded=great&&j===8,wide=great&&i%4===0;
        const inlay=great&&(j===7||j===0),leaf=great&&j>0&&j<7;
        const course=(inside:boolean,l:number,h:number,field:number[],surface:number,trim:number[],finish:number)=>{
          panel(-.5,-l,-.5,-h,inside,field,surface);
          panel(-l,l,-h,h,inside,trim,finish);
          panel(l,.5,h,.5,inside,field,surface);
        };
        const rib=wide?.18:.035;
        if(gilded)panel(-.5,.5,-.5,.5,false,[.84,.417,.084],METAL);
        else course(false,rib,rib,i%3?roof:[.074,.175,.142],copper,wide?[.818,.438,.108]:brass,METAL);
        // Inlaid leaves replace the lining, never a second surface
        // underneath it. Both edges meet the same joint one tier up.
        const w=(v:number)=>leaf?.082+(i%4===0?.4:i%2===0?.26:.16)*Math.sin(Math.PI*(v-1)/6):.041;
        course(true,w(j),w(j+1),inlay?brass:i%2?blue:[.046,.108,.14],inlay?METAL:stone,
          leaf?(i%2===0?brass:[.092,.25,.23]):cream,leaf&&i%2===0?METAL:stone);
      }
      // Approximate the inclined shell in short radial sections, keeping
      // the whole space below it and the hole in its crown clear.
      const steps=Math.max(1,Math.ceil((ra-rb)/.76));
      for(let k=0;k<steps;k++){
        const y=low+(high-low)*k/steps,t=low+(high-low)*(k+1)/steps;
        const outer=ra-(ra-rb)*k/steps+.09;
        const inner=(ra-(ra-rb)*(k+1)/steps)*Math.cos(Math.PI/n)-skin-.05;
        body.add(s+x,originZ+z,outer*2,outer*2,y,t,true).bore=inner;
      }
    }
    const eye=r*Math.cos(1.43),top=b+rise*Math.sin(1.43);
    body.add(s+x,originZ+z,2*eye,2*eye,top-.18,top+.52,true).bore=eye-skin;
    B.cyl(x,z,eye,top-.18,top+.52,n,brass,METAL);
    B.cyl(x,z,eye-skin,top-.18,top+.52,n,brass,METAL);
    for(let i=0;i<n;i++){
      const p=(j:number,q:number)=>[x+q*Math.cos(j*2*Math.PI/n),top+.52,z+q*Math.sin(j*2*Math.PI/n)];
      const ring=[p(i,eye),p(i,eye-skin),p(i+1,eye-skin),p(i+1,eye)];
      B.quad(ring,ring.map(([x,,z])=>[x,z]),[0,1,0],cream,stone);
    }
  }
  reset();
  // The port path enters beneath the first bay. Step the base down
  // into the hill and keep a level entablature along the arrival court.
  for(const side of [-1,1]){
    const z=side*garden.arcade,datum=court.island.anchorPose.h+court.island.dropOffset+apronLevel;
    const spring=datum+7,cap=spring+6;
    for(let j=0;j<=2;j++){
      const x=garden.arrival-court.originX+(j-.5)*garden.bay;
      const seat=datum+(j===2?2:.75);
      slab(x,z,3.5,3.5,datum-6,seat,pier,true);
      column(x,z,1.06,seat,spring+.5);
      slab(x,z,2.24,2.18,spring+.5,cap,cream,true);
      slab(x,z,2.86,2.77,cap,cap+1.04,blue,true);
      slab(x,z,3.08,2.96,cap+1.04,cap+1.38,cream,true);
      if(j===2)continue;
      const centre=x+garden.bay/2;
      B.at(s+centre,originZ+z,0);
      vault(B,0,0,garden.bay-2.24,2.12,spring+.5,4.4,cap,14,
        (u,w,b,dy)=>body.add(s+centre+u,originZ+z,w,2.12,b-Math.abs(dy),cap));
      reset();
      slab(centre,z,garden.bay-2.86,2.49,cap,cap+1.04,blue,true);
      slab(centre,z,garden.bay-3.08,2.69,cap+1.04,cap+1.38,cream,true);
    }
  }
  // A stepped retaining face holds the two high gardens. Return the
  // stone into the bank rather than balancing a balustrade on turf.
  for(const side of [-1,1]){
    const z=side*54,datum=landing-court.landing;
    for(let i=0;i<10;i++){
      const station=-81+6*i,x=station-court.originX;
      const top=datum+bankCoping(station+3);
      slab(x,z,6,1.9,top-6,top-.49,pier,true);
      slab(x,z,6,2.12,top-.49,top,cream,true);
      const foot=x-2.45;
      slab(foot,z-side*.89,1.23,1.66,top-6,top+.09,lime,true);
      slab(foot,z-side*.89,1.56,1.94,top+.09,top+.44,cream,true);
    }
  }
  // Twin gatehouses frame the stair axes. Open arches rather than
  // scenery fronts: the passage, soffit and seats agree on both sides.
  for(const side of [-1,1]){
    const z=side*court.stairZ,x=garden.gate-court.originX;
    const spring=landing+9.4,top=spring+6.3;
    for(const sign of [-1,1]){
      const w=z+sign*6.5;
      slab(x,w,5.5,4.6,landing-3,landing+.79,pier,true);
      slab(x,w,5.62,4.76,landing+.79,landing+1.12,cream,true);
      slab(x,w,3.22,3.14,landing+1.12,top,lime,true);
      for(const edge of [-1,1])column(x+edge*1.99,w,.59,landing+1.12,spring);
      slab(x,w,5.28,3.74,spring,spring+.54,cream,true);
      slab(x,w,4.4,3.84,top,top+1.28,blue,true);
      slab(x,w,4.91,4.2,top+1.28,top+1.72,cream,true);
      dome(x,w,1.94,top+1.72,3.98,12);
    }
    vault(B,x,z,9.88,3.2,spring,5,top,18,
      (v,w,b,dy)=>body.add(s+x,originZ+v,3.2,w,b-Math.abs(dy),top));
    slab(x,z,3.68,9.2,top,top+.92,blue,true);
    slab(x,z,3.92,9.17,top+.92,top+1.24,cream,true);
    slab(x,z,3.78,9.18,top+.61,top+.77,brass,false,METAL);
  }
  // The two outer walks are open at both levels. The west stairs
  // land between the piers; the side gates pass through the lower bays.
  for(const k of [-1,1]){
    const d=k*court.walkZ;
    stair(d,40,68,landing,floor,7,true);
    for(let j=0;j<=6;j++){
      const x=68+j*14;
      for(const side of [-1,1]){
        const z=d+side*6.5;
        slab(x,z,3.1,3.2,landing-3,landing+6,pier,true);
        slab(x,z,3.43,3.45,landing+4.85,landing+5.37,cream,true);
        column(x,z,.95,floor,floor+14);
        if(j===6)continue;
        // In the rotated frame the arch span follows the longitude.
        B.at(s+x+7,originZ+z,0);
        const bay=(width:number,depth:number,start:number,rise:number,top:number)=>
          vault(B,0,0,width,depth,start,rise,top,10,(u,w,y)=>body.add(s+x+7+u,originZ+z,w,depth,y,top));
        bay(10.94,3.1,landing+5.34,4.6,floor-1.2);
        bay(12.2,1.88,floor+10,6.8,floor+18);
        reset();
        slab(x+7,z,12.1,.69,floor,floor+.93,pier,true);
        slab(x+7,z,12.24,.81,floor+.93,floor+1.13,cream,true);
        slab(x+7,z,14,2.32,floor+17.17,floor+17.76,blue);
      }
      // Cross arches brace the two rows, leaving the long sightline
      // down the walk and the stairs at both western entrances clear.
      vault(B,x,d,11.17,1.86,floor+10,6.75,floor+18,10,
        (v,w,y)=>body.add(s+x,originZ+v,1.86,w,y,floor+18));
      slab(x,d,2.13,14,floor+17.3,floor+17.96,blue);
      // A pendant below each cross arch picks out the landing at night.
      slab(x,d,.054,.054,floor+5.5,floor+16.86,brass,false,METAL);
      pendant(B,x,floor+5.51,d,.34,1.78);
      if(j===6)break;
      if(j===1||j===4)seat(x+7,d-k*3.68,floor,k<0?-1:1);
      for(const q of [3.5,10.5]){
        slab(x+q,d,7,16.6,floor-1.22,floor,lime,true);
        for(const side of [-1,1]){
          slab(x+q,d+side*2.16,7,.42,floor+.007,floor+.017,blue);
          slab(x+q,d+side*2.16,7,.073,floor+.017,floor+.023,brass,false,METAL);
        }
        slab(x+q,d,7,16.8,floor+18,floor+19,cream,true);
        slab(x+q,d,7,17.1,floor+19,floor+19.32,brass,false,METAL);
        slab(x+q,d,7,16.75,floor+19.32,floor+20,roof,true,copper);
      }
      if(j===0||j===5){
        // Open belvederes at the ends; no solid tower under the caps.
        dome(x+7,d,7.07,floor+20,j===0?14:10,16);
        for(const side of [-1,1]){
          const z=d+side*6.5;
          slab(x+7,z,1.7,2.4,floor+15.8,floor+17.1,cream);
          slab(x+7,z+side*1.19,3.65,.34,floor+15.9,floor+16.09,brass,false,METAL);
          hanging(B,x+7,floor+15.9,z+side*1.27,3.25,9.64,j+(side+1),k<0?blue:madder);
        }
      }
    }
    for(const side of [-1,1])slab(68,d+side*5.9,.61,4.65,floor,floor+1.15,pier,true);
    stair(d,152,180,floor,floor+court.galleryRise,8,true);
    for(const side of [-1,1])slab(151.71,d+side*5.26,.58,2.52,floor,floor+1.16,pier,true);
    // The upper stair rests on a rib, not on the thin first tread.
    for(const x of [156,164,172])slab(x,d,3,7.9,landing-3,floor-.42,pier,true);
  }

  // Two outer lodges and a high transverse walk form a continuous circuit.
  // The forecourt stays clear; the new flights emerge behind the beacons.
  const high=floor+court.galleryRise, rear=court.rearX;
  function rail(x:number,z:number,w:number,d:number){
    slab(x,z,w,d,high,high+.82,pier,true);
    slab(x,z,w+.09,d+.09,high+.82,high+1.04,cream,true);
  }
  // Each pier carries the gallery above and an open arch below it.
  for(const side of [-1,1]){
    const x=rear+side*7.8;
    for(let i=-7;i<=7;i++){
      const z=i*18;
      slab(x,z,3.5,3.5,landing-4,high-2,pier,true);
      column(x,z,1.3,high,high+13);
      if(i===7)break;
      for(const [lo,rise,top] of [[landing+10,8,high-2],[high+11,6,high+18]])
        vault(B,x,z+9,14.54,2.62,lo,rise,top,10,
          (v,w,h)=>body.add(s+x,originZ+v,2.62,w,h,top));
      const opening=side<0&&[81,99,117].includes(Math.abs(z+9));
      if(!opening)rail(x,z+9,.62,15.7);
      slab(x,z+9,3.22,18,high+16.71,high+17.58,blue);
    }
  }
  // Close each pair of gallery columns with a transverse stone rib.
  // The capitals take the thrust, leaving the full floor and both
  // launches clear. The longitudinal spine carries the lamp hangers.
  for(let i=-7;i<=7;i++){
    const z=i*18;
    B.at(s+rear,originZ+z,0);
    vault(B,0,0,13.04,1.64,high+11.67,5.46,high+18,12,
      (v,w,b)=>body.add(s+rear+v,originZ+z,w,1.64,b,high+18));
    reset();
  }
  for(let i=-7;i<7;i++){
    const z=i*18+9;
    slab(rear,z,1.16,16.44,high+17.16,high+18,pier,true);
    slab(rear,z,1.38,16.44,high+17.08,high+17.16,cream);
    slab(rear,z,1.59,1.59,high+16.82,high+17.08,blue);
    slab(rear,z,18,18,high-2,high,cream,true);
    slab(rear,z,19.5,18,high+18,high+19,lime,true);
    slab(rear,z,19.85,18,high+19,high+19.37,brass,false,METAL);
    slab(rear,z,19.44,18,high+19.37,high+20.46,roof,true,copper);
    for(const side of [-1,1])slab(rear+side*2.13,z,.46,18,high+.003,high+.019,blue);
    if(Math.abs(z)<72&&i%2===0)seat(rear+4.74,z,high);
    slab(rear,z,.09,.09,high+7,high+16.82,brass,false,METAL);
    pendant(B,rear,high+7,z,.49,2.4);
  }
  for(const k of [-1,1]){
    // The end bays of the transverse walk open onto two cantilevered
    // flight decks. Their roots take the thrust at the last deep piers.
    const root=court.launchStart,tip=court.launchEnd;
    const dye=k>0?madder:blue;
    const span=(a:number,b:number)=>k*(a+b)/2;
    for(const i of [-1,1]){
      const x=rear+i*6.3;
      // Fan out of the existing column, ending just below the lip.
      B.at(s+x,originZ,Math.PI);
      for(let j=0;j<12;j++){
        const u=j/12,v=(j+1)/12;
        const y=(t:number)=>high-1.32-18*(1-Math.sqrt(1-(1-t)**2));
        const a=k*(root+(tip-root)*u),b=k*(root+(tip-root)*v);
        B.rake(a,y(u)-.37,b,y(v)-.37,-1.05,1.05,1.53,pier,stone);
        B.rake(a,y(u),b,y(v),-1.18,1.18,.37,cream,stone);
        body.stairs(false,s+x,originZ+a,originZ+b,2.36,y(u),y(v),0,y(u)-1.9,1.9);
        if(j<9){
          B.box(a-.22,a+.22,y(u)-.2,high-1.2,-.52,.52,lime,stone,true);
          body.add(s+x,originZ+a,1.04,.44,y(u)-.2,high-1.2);
        }
      }
      reset();
      rail(x,span(root,tip-4),.54,tip-root-4);
      // The inner faces are set far enough apart to launch a full wing.
      for(const t of [root+2,root+10,root+18,tip-4]){
        slab(x,k*t,1,1,high,high+1.34,cream,true);
        slab(x,k*t,1.08,1.08,high+1.34,high+1.52,brass,true,METAL);
      }
      // Splayed buttresses rise above the gallery roof. The paired
      // lanterns mark the way out from the opposite shore.
      const px=rear+i*7.8,pz=k*root;
      const crown=high+55;
      slab(px,pz,5.6,5.6,high+20.46,high+24,pier,true);
      column(px,pz,2.16,high+24,crown);
      for(const v of [-1,1])column(px+v*1.94,pz+k*1.78,.48,high+24,crown-1);
      slab(px,pz,5.9,5.9,crown-1,crown,cream,true);
      slab(px,pz,6.1,6.1,crown,crown+.48,brass,true,METAL);
      for(const a of [-1,1])for(const b of [-1,1])
        column(px+a*1.84,pz+b*1.84,.42,crown+.48,crown+7);
      pendant(B,px,crown+7,pz,.76,4.9);
      slab(px,pz,6,6,crown+7,crown+7.68,cream,true);
      dome(px,pz,3,crown+7.68,i<0?8:13,12);
      hanging(B,px-2.45,crown-4,pz,3.45,18,i+1,dye,0,1);
      slab(px-2.33,pz,.75,4.3,crown-4,crown-3.58,brass,false,METAL);
    }
    // A tall, open eye between the lights, over the older roof.
    B.at(s+rear,originZ+k*root,0);
    vault(B,0,0,11.6,3.52,high+35,13,high+52,18,
      (v,w,y)=>body.add(s+rear+v,originZ+k*root,w,3.52,y,high+52));
    reset();
    slab(rear,k*root,15.6,4.2,high+52,high+52.62,brass,true,METAL);
    slab(rear,k*root,15.6,4.6,high+52.62,high+53.8,roof,true,copper);
    // Five measured paving bays. The final transverse mark lies one
    // running stride inside an unrailed, unobstructed take-off lip.
    const run=(tip-root)/5;
    for(let j=0;j<5;j++){
      const z=k*(root+(j+.5)*run);
      slab(rear,z,14,run,high-1.35,high,j%2?lime:cream,true);
      for(const i of [-1,1]){
        slab(rear+i*2.13,z,.48,run,high+.003,high+.018,dye);
        slab(rear+i*2.43,z,.061,run,high+.003,high+.019,brass,false,METAL);
      }
      slab(rear,z+k*(run/2-1.45),j===4?5.4:1.6,.16,high+.005,high+.024,brass,false,METAL);
    }
    // A broad flight ascends to an open, three-bay loggia. The tall
    // copper canopy has a pierced drum, so sky reaches the stair head.
    const d=k*court.wingZ;
    stair(d,36,86,landing,high,11,true);
    // Buttressed stair cheeks and lamp landings break the long climb
    // into visible intervals. Keep the central eleven metres clear.
    for(let j=0;j<6;j++){
      const x=40+j*8,y=landing+(x-36)/50*(high-landing);
      for(const side of [-1,1]){
        const z=d+side*6.13;
        slab(x,z,1.27,1.46,landing-.6,y+1.15,pier,true);
        slab(x,z,1.49,1.62,y+1.15,y+1.51,cream,true);
        slab(x,z,1.2,1.4,y+1.51,y+1.62,brass,false,METAL);
        if(j%2===0){
          slab(x,z,.21,.21,y+1.62,y+4.3,brass,true,METAL);
          slab(x,z,.19,1.65,y+4.18,y+4.3,brass,false,METAL);
          pendant(B,x,y+4.17,z-side*.72,.22,1.1);
        }
      }
    }
    const roofY=high+32;
    for(const x of [86,116,148,178]){
      for(const side of [-1,1]){
        const z=d+side*13;
        slab(x,z,4.7,4.6,landing-4,high-2,pier,true);
        slab(x,z,5.02,5.12,landing+6,landing+7,lime,true);
        column(x,z,1.86,high,roofY);
        if(x===178)continue;
        const span=x===116?32:30,m=x+span/2;
        B.at(s+m,originZ+z,0);
        for(const [lo,rise,top] of [[landing+6.92,11,high-2],[high+15,14,roofY]])
          vault(B,0,0,span-4.45,3.88,lo,rise,top,14,
            (u,w,h,r,skirt)=>body.arch(s+m+u,originZ+z,true,w,4.214,h,r,top,skirt));
        reset();
        rail(m,z,span-3.4,.77);
        seat(m,z-side*2.08,high,side>0?-1:1);
        slab(m,z,span,4.53,roofY-1.36,roofY-.43,blue);
      }
      vault(B,x,d,22.6,3.75,high+14,14,roofY,16,
        (v,w,h,r,skirt)=>body.arch(s+x,originZ+v,false,w,4.084,h,r,roofY,skirt));
      slab(x,d,4.44,30,roofY-1.29,roofY-.46,blue);
      for(const side of [-1,1]){
        const z=d+side*12.88;
        hanging(B,x-2.56,high+22,z,2.85,13.5,x%8,k>0?madder:blue,0,1);
        slab(x-2.4,z,.57,3.45,high+22,high+22.3,brass,false,METAL);
      }
    }
    // Short chords keep the render floor on its actual walking surface.
    for(let j=0;j<16;j++){
      const x=86+(j+.5)*94/16;
      slab(x,d,94/16,30,high-2,high,lime,true);
      for(const side of [-1,1]){
        slab(x,d+side*3.2,94/16,.52,high+.004,high+.02,blue);
        slab(x,d+side*3.2,94/16,.11,high+.02,high+.027,brass,false,METAL);
      }
    }
    for(const side of [-1,1])rail(86,d+side*9.1,.78,7.3);
    // Four stone spandrels carry the open lantern ring.
    for(const side of [-1,1]){
      slab(101,d+side*13.35,32,5.5,roofY,roofY+2.36,cream,true);
      slab(101+side*13.15,d,5.1,21.2,roofY,roofY+2.36,cream,true);
    }
    const lantern=roofY+12;
    for(let j=0;j<16;j++){
      const a=Math.PI*j/8;
      column(101+13.46*Math.cos(a),d+13.46*Math.sin(a),.93,roofY+2.36,lantern);
    }
    for(const [y,r,h,c] of [[roofY+2.34,15,1,blue],[lantern,15.4,1.55,cream],[lantern+1.55,15.7,.78,brass]] as const){
      B.cyl(101,d,r,y,y+h,32,c,c===brass?METAL:stone);
      B.cyl(101,d,11,y,y+h,32,lime,stone);
      for(let j=0;j<32;j++){
        const p=(i:number,a:number,t:number)=>[101+a*Math.cos(i*Math.PI/16),t,d+a*Math.sin(i*Math.PI/16)];
        for(const [t,n] of [[y,-1],[y+h,1]]){
          const face=[p(j,11,t),p(j+1,11,t),p(j+1,r,t),p(j,r,t)];
          if(n<0)face.reverse();
          B.quad(face,face.map(([x,,z])=>[x,z]),[0,n,0],cream,stone);
        }
      }
      body.add(s+101,originZ+d,2*r,2*r,y,y+h,true).bore=11;
    }
    dome(101,d,15.35,lantern+2.33,24,24);
    // Smaller vaults recede toward the far gallery. Pendants and the
    // brass runner pick out the turn even when the sun is behind the ring.
    for(const x of [132,163]){
      const w=x===132?32:30;
      slab(x,d,w,31.6,roofY,roofY+1.87,cream,true);
      slab(x,d,w,32.46,roofY+1.87,roofY+2.25,brass,false,METAL);
      slab(x,d,w,31.3,roofY+2.25,roofY+3.16,roof,true,copper);
      dome(x,d,12.6,roofY+3.16,x===132?12:18,18);
      slab(x,d,.088,.088,high+8,roofY,brass,false,METAL);
      pendant(B,x,high+8,d,.59,3.2);
    }
  }
  // The outer wall follows the cut rock. Passages through every bay
  // keep the undercroft open to the two approaches from the field.
  for(const x of [81,104,128,151]){
    for(const z of [-45,-15,15,45]){
      slab(x,z,7.5,6.8,landing-4,floor-3,pier,true);
      slab(x,z,8,7.2,landing+3.1,landing+3.7,cream,true);
    }
    for(const z of [-30,0,30]){
      vault(B,x,z,23.2,7.4,landing+3.7,4.9,floor-3,16,
        (d,w,y)=>body.add(s+x,originZ+d,7.4,w,y,floor-3));
    }
  }
  // Subdivide the floor and its inlays on the same lines: a single 80 m
  // chord on the ring would swallow the paving and a traveller's boots.
  for(let i=0;i<20;i++){
    const x=78+i*4;
    slab(x,0,4,100,floor-3,floor,(i%4===0?lime:[.601,.511,.396]),true);
    for(const k of [-1,1]){
      slab(x,k*3.84,4,.33,floor+.009,floor+.022,shade);
      slab(x,k*4.08,4,.088,floor+.01,floor+.023,brass,false,METAL);
      slab(x,k*50,4,.63,floor,floor+1,pier,true);
      slab(x,k*50,4,.87,floor+1,floor+1.19,cream);
    }
  }
  for(const k of [-1,1]){
    const d=k*court.stairZ;
    for(let i=0;i<4;i++)slab(34+4*i,d,4,6,landing-.65,landing,lime,true);
    slab(62,d,28,6,landing-1,landing-.48,pier,true);
    stair(d,48,76,landing,floor,6,true);
    // Open rampart walks, with a broken parapet against the sky.
    for(let j=0;j<20;j++){
      const x=78+j*4;
      slab(x,k*50,2,.76,floor+1.19,floor+1.92,lime,true);
      slab(x,k*50,2.18,.89,floor+1.92,floor+2.06,cream);
    }
    slab(76,k*20.65,.49,41.3,floor,floor+1.04,pier,true);
    // A deep gate, set over the top landing, frames the field
    // on the descent. The path runs down the middle of the clear span.
    for(const a of [-1,1]){
      column(79,d+a*4.1,.89,floor,floor+13);
      slab(79,d+a*4.1,4.2,2.16,floor+12,floor+14.2,cream,true);
    }
    vault(B,79,d,6.51,3.1,floor+7,4.32,floor+14,12,
      (v,w,y)=>body.add(s+79,originZ+v,3.1,w,y,floor+14));
    slab(79,d,4.4,11,floor+14.2,floor+14.66,cream,true);
    for(let j=-2;j<=2;j++)slab(79,d+j*2.3,4,1.21,floor+14.66,floor+16,j%2?pier:lime,true);
    // Twin open courts for the upland and forest delegations.
    for(const z of [k*31,k*41]){
      for(let j=0;j<=6;j++){
        const x=92+j*10;
        column(x,z,.82,floor,floor+12);
        if(j===6)continue;
        B.at(s+x+5,originZ+z,0);
        vault(B,0,0,8.45,1.61,floor+9,5.8,floor+16,10,(d,w,y)=>body.add(s+x+5+d,originZ+z,w,1.61,y,floor+16));
        reset();
      }
    }
    slab(122,k*36,63,13,floor+16,floor+17,cream,true);

    for(const x of [92,152]){
      for(const a of [-1,1])for(const t of [-1,1])column(x+a*4.1,k*36+t*4.1,.59,floor+18,floor+25);
      slab(x,k*36,12,12,floor+25,floor+26,cream,true);
      dome(x,k*36,6,floor+26,6.9,12);
    }
    slab(76,k*48.65,.49,2.7,floor,floor+1.04,pier,true);
    // High cloth marks the two working galleries from the hearing floor.
    for(let j=0;j<3;j++)hanging(B,107+j*15,floor+14.7,k*41-.95,3.38,9.63,k<0?2:3,k<0?blue:madder);
  }
  courtWings(B,body,stair,seat);
  // Tie the detached loggias back into the high court. The larger
  // vault frames the open walk below, from the stair to the east wall.
  // Its springing bears on the tower and the first loggia pier.
  for(const k of [-1,1]){
    const bridgeZ=k*80.35,top=floor+42;
    vault(B,87,bridgeZ,32.7,3.24,floor+21,17.6,top,28,
      (z,w,y)=>body.add(s+87,originZ+z,3.24,w,y,top));
    slab(87,bridgeZ,4,34,top-.99,top-.25,blue);
    slab(87,bridgeZ,4.46,34,top-.25,top+.28,cream,true);
    slab(87,bridgeZ,4.52,34,top+.28,top+.43,brass,false,METAL);
    // A pierced crest above the arch, with the same copper coping as
    // the lanterns. Keep daylight visible between the two silhouettes.
    for(let j=-3;j<=3;j++){
      const z=bridgeZ+j*5;
      column(87,z,.48,top+.43,top+6.1);
      if(j<3)vault(B,87,z+2.5,4.1,1.03,top+3.5,1.9,top+6.1,8,
        (v,w,y)=>body.add(s+87,originZ+v,1.03,w,y,top+6.1));
    }
    slab(87,bridgeZ,1.88,31.8,top+6.1,top+6.72,roof,true,copper);
    // Two great inclined ribs carry thrust from the drum to the middle
    // of each flank. Their undersides stay above the roof gardens.
    const axis=118;
    B.at(s+axis,originZ,Math.PI);
    // A high third bow climbs from the outer tower to the projecting
    // eaves. Keep slits of sky between the separate load paths.
    for(const [start,finish] of [[36,24],[55,39],[69,48]]){
      const point=(j:number)=>{
        const t=j/12;
        return [k*(start===69?27+28*t:23+32*t),floor+start-(start-finish)*(1-Math.sqrt(1-.98*t*t))];
      };
      for(let j=0;j<12;j++){
        const [a,lo]=point(j),[b,hi]=point(j+1);
        B.rake(a,lo,b,hi,-1.19,1.19,2.42,j%3?lime:pier,stone);
        B.rake(a,lo+.42,b,hi+.42,-1.43,1.43,.42,cream,stone);
        B.rake(a,lo+.56,b,hi+.56,-1.49,1.49,.14,roof,copper);
        body.stairs(false,s+axis,originZ+b,originZ+a,2.86,hi+.56,lo+.56,0,hi-2.42,2.98);
      }
    }
    reset();
    // The arch loads are carried by three stepped towers. Leave the
    // lantern doors above them free and the garden approaches below.
    for(const [x,left,right] of [[103.5,94.8,113.9],[132.5,122.1,141.2]]){
      B.at(s+x,originZ+k*59,0);
      vault(B,0,(left+right)/2-x,right-left,3.8,floor+20,12,floor+35,18,
        (v,w,y)=>body.add(s+x+v,originZ+k*59,w,3.8,y,floor+35));
      reset();
      slab((left+right)/2,k*59,right-left,4.1,floor+33.6,floor+34.5,blue);
      slab((left+right)/2,k*59,right-left,4.52,floor+35,floor+35.72,cream,true);
      slab((left+right)/2,k*59,right-left,4.36,floor+35.72,floor+36,roof,true,copper);
    }
  }
  slab(155.75,0,.49,100,floor,floor+1.15,pier,true);
  // The high gate is set *behind* the stair-to-stair walk. Its middle
  // bay frames the throne and the two side bays lead to the galleries.
  const gate=90;
  for(const k of [-1,1]){
    const d=k*16;
    slab(gate,d,5,4.2,floor,floor+38,lime,true);
    for(const i of [-1,1])column(gate-2.7,d+i*1.78,.72,floor,floor+36);
    for(const [y,w,h,c] of [[0,7,1.32,pier],[1.32,6.2,.43,cream],[19,6,.59,cream],[34,6,.72,brass],[36,7,2,cream]] as const)
      slab(gate-.38,d,w,w*.79,floor+y,floor+y+h,c,true,c===brass?METAL:stone);
    vault(B,gate,k*23.55,11.2,3.8,floor+10,7.1,floor+19,12,
      (v,w,y)=>body.add(s+gate,originZ+v,3.8,w,y,floor+19));
    slab(gate,k*30.05,4.76,2.12,floor,floor+20.6,lime,true);
    slab(gate,k*24,5,14,floor+19,floor+19.6,cream,true);
    // Long pennants read clearly from across the forecourt.
    slab(gate-3,d,1.82,5.9,floor+32.5,floor+32.82,brass,false,METAL);
    hanging(B,gate-3.95,floor+32.51,d,5.15,11.8,k>0?1:4,k>0?madder:blue,0,1);
    // Flanking open cupolas, each supported by four small piers.
    for(const u of [-1,1])for(const v of [-1,1])column(gate+u*1.92,d+v*1.92,.48,floor+38,floor+44.4);
    slab(gate,d,6.3,6.3,floor+44.4,floor+45.15,cream,true);
    dome(gate,d,3.14,floor+45.15,5.5,12);
  }
  vault(B,gate,0,28,4.9,floor+14,13,floor+35,24,
    (v,w,y)=>body.add(s+gate,originZ+v,4.9,w,y,floor+35));
  for(const [y,w,h,c] of [[34.6,5.4,.7,cream],[35.3,5.65,1.1,blue],[36.4,5.93,.31,brass],[36.71,6.21,.58,cream]] as const)
    slab(gate,0,w,30,floor+y,floor+y+h,c,true,c===brass?METAL:stone);
  seal(B,gate-2.49,floor+30.9,0,3.32);
  for(let j=0;j<8;j++){
    const z=(j<4?-1:1)*(5.36+2.26*(j%4));
    slab(gate-2.52,z,.72,2.21,floor+33.67,floor+33.9,brass,false,METAL);
    hanging(B,gate-2.94,floor+33.68,z,1.95,4.58,j,undefined,0,1);
  }
  // The circular hearing hall. Paired open arches above the great bays
  // light the inner vault. The main axes fall between columns.
  const radius=23,n=16,da=2*Math.PI/n,chord=2*radius*Math.sin(da/2),apothem=radius*Math.cos(da/2);
  for(let i=0;i<n;i++){
    const a=i*da,theta=a-da/2,x=centre+radius*Math.cos(theta),z=radius*Math.sin(theta);
    column(x,z,1.07,floor,floor+36);
    // The reader's lamps are hung from the inner face of the binding,
    // clear of the routes through the arches.
    const lx=x-1.91*Math.cos(theta),lz=z-1.91*Math.sin(theta);
    B.at(s+x,originZ+z,Math.PI/2+theta);
    B.box(-2.02,-.99,floor+4.94,floor+5.08,-.095,.095,brass,METAL,true);
    reset();
    pendant(B,lx,floor+4.96,lz,.306,1.09);
    const cx=centre+apothem*Math.cos(a),cz=apothem*Math.sin(a);
    B.at(s+cx,originZ+cz,Math.PI/2+a);
    vault(B,0,0,chord-2,2.07,floor+16,6.4,floor+24,14,()=>{});
    for(const f of [-1,1])vault(B,0,f*chord/4,chord/2-1.11,1.86,floor+31,2.9,floor+35,9,()=>{});
    for(const [y,h,w,col] of [[floor+23.9,1.2,2.9,cream],[floor+25.1,.39,2.53,brass],[floor+34.8,1.35,3.42,lime]] as const)
      B.box(-w/2,w/2,y,y+h,-chord/2-.31,chord/2+.31,col,col===brass?METAL:stone,true);
    reset();
    column(cx,cz,.465,floor+25.37,floor+34.96);
    for(let j=-3;j<=3;j++){
      const q=j*chord/7,xx=s+cx-q*Math.sin(a),zz=cz+q*Math.cos(a);
      body.add(xx,originZ+zz,2.32,2.32,floor+22.4-5.4*(j/3)**2,floor+25.49,true);
      body.add(xx,originZ+zz,2.65,2.65,floor+33.52,floor+36.15,true);
    }
  }
  // A second, open drum lifts the dome above the gate. The eight longer
  // finials repeat the eight points of the seal. Clear air through the eye.
  for(let i=0;i<n;i++){
    const a=i*da, angle=a-da/2;
    const x=centre+radius*Math.cos(angle),z=radius*Math.sin(angle);
    column(x,z,1.14,floor+36,floor+53);
    B.at(s+centre+apothem*Math.cos(a),originZ+apothem*Math.sin(a),Math.PI/2+a);
    vault(B,0,0,chord-2,2.23,floor+45,5.4,floor+53,10,(v,w,y)=>{
      body.add(s+centre+apothem*Math.cos(a)-v*Math.sin(a),originZ+apothem*Math.sin(a)+v*Math.cos(a),w+1.36,w+1.36,y,floor+53,true);
    });
    for(const [y,h,w,c] of [[36,.65,3.38,cream],[36.65,.57,3.49,brass],[51.3,1.7,3.86,cream],
      [53,1.36,4.27,blue],[54.36,.55,4.84,brass],[54.91,1.01,5.28,cream]] as const)
      B.box(-w/2,w/2,floor+y,floor+y+h,-chord/2-.48,chord/2+.48,c,c===brass?METAL:stone,true);
    reset();
    const px=centre+24.36*Math.cos(angle),pz=24.36*Math.sin(angle);
    column(px,pz,.73,floor+36,floor+52);
    const tip=floor+(i%2?59:63);
    B.cyl(px,pz,.52,floor+55.8,tip,8,cream,stone);
    body.add(s+px,originZ+pz,1.04,1.04,floor+55.8,tip,true);
    body.add(s+px,originZ+pz,1.1,1.1,floor+55.8,tip+.95,true);
    B.cyl(px,pz,.7,tip-.3,tip+.35,8,brass,METAL);
    B.cyl(px,pz,.24,tip+.35,tip+.95,8,brass,METAL);
  }
  for(const [y,h] of [[36,1.22],[51.3,4.62]]){
    body.add(s+centre,originZ,50.5,50.5,floor+y,floor+y+h,true).bore=19.9;
  }
  // A flared drum carries the wider shell. Sixteen paired lights between
  // the ribs frame the sky from below. Keep the centre clear to the eye.
  const drum=70,rim=29.25,rise=61,eye=rim*Math.cos(1.43);
  for(let i=0;i<n;i++){
    const a=i*da,angle=a-da/2,ca=Math.cos(a),sa=Math.sin(a);
    const x=centre+apothem*ca,z=apothem*sa;
    B.at(s+x,originZ+z,Math.PI/2+a);
    for(const side of [-1,1]){
      vault(B,0,side*chord/4,chord/2-1.18,2.9,floor+63,2.97,floor+66.8,9,
        (v,w,y)=>body.add(s+x-v*sa,originZ+z+v*ca,w+1.8,w+1.8,y,floor+66.8,true));
    }
    // Eight projecting oil cages, one per pair of bays. A foot below
    // the bracket ties the outer rib back into the top walkway.
    if(i%2===0){
      B.box(.47,3.25,floor+61.48,floor+61.72,-.16,.16,brass,METAL,true);
      body.beam(s+x+1.86*ca,originZ+z+1.86*sa,2.78,.32,floor+61.48,floor+61.72,a);
      body.add(s+x+3.03*ca,originZ+z+3.03*sa,1.17,1.17,floor+61.48-3.19*.515,floor+61.48-.34*.515,true);
      B.rake(.5,floor+59.72,2.43,floor+61.51,-.105,.105,.16,brass,METAL);
      pendant(B,3.03,floor+61.48,0,.515,2.53);
    }
    for(const [y,h,out,c] of [[66.7,.72,2.9,cream],[67.42,.96,4.17,blue],
      [68.38,.44,5.25,brass],[68.82,1.18,6.48,cream]] as const)
      B.box(-2.35,out,floor+y,floor+y+h,-(apothem+out)*.2,(apothem+out)*.2,c,c===brass?METAL:stone,true);
    reset();
    column(x,z,.62,floor+55.92,floor+66.73);
    column(centre+radius*Math.cos(angle),radius*Math.sin(angle),1.03,floor+55.92,floor+66.79);
  }
  for(const [y,h,r] of [[66.7,1.68,26.9],[68.38,1.62,29.6]])
    body.add(s+centre,originZ,2*r,2*r,floor+y,floor+y+h,true).bore=20;
  dome(centre,0,rim,floor+drum,rise,32);
  // A light well with a second, smaller crown. No beam crosses the opening.
  const collar=floor+drum+rise*Math.sin(1.43)+.52;
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    column(centre+(eye-.23)*Math.cos(a),(eye-.23)*Math.sin(a),.43,collar,collar+10.2);
  }
  B.cyl(centre,0,4.86,collar+10.2,collar+11.12,16,brass,METAL);
  body.add(s+centre,originZ,9.72,9.72,collar+10.2,collar+11.12,true).bore=3.4;
  dome(centre,0,4.86,collar+11.12,10.72,16);
  // Eight folded sun leaves spring from the drum. A rib on each edge
  // frames an open lancet, leaving the outer shell visible through it.
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4,ca=Math.cos(a),sa=Math.sin(a);
    // The two east leaves curl closer to the shell: the beacon
    // galleries occupy the outer 41–58 m band at this height.
    const east=i===0||i===7,reach=east?8.3:22;
    const height=east?42:i%2?47:54;
    function leaf(t:number,w:number,back=0){
      const curved=Math.sin(t*2.17);
      const radius=rim-1.74+curved*reach+(east?1:2.8)*(1-w*w)*Math.sin(Math.PI*t)-back;
      const span=(9.3+(east?3:7.6)*Math.sin(t*Math.PI))*(1-.98*t*t);
      return [centre+radius*ca-w*span*sa,floor+drum-.4+height*(.39*t+.61*t*t),radius*sa+w*span*ca];
    }
    const face=(p:number[][],colour:number[],mat:number,u:number,v:number)=>{
      const [a,b,,d]=p;
      const x=b.map((k,i)=>k-a[i]),y=d.map((k,i)=>k-a[i]);
      const n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
      const w=Math.hypot(...x),h=Math.hypot(...y),l=Math.hypot(...n);
      if(l>1e-6)B.quad(p,[[u,v],[u+w,v],[u+w,v+h],[u,v+h]],n.map(k=>k/l),colour,mat);
    };
    const hole=(t:number)=>.56*Math.sin(Math.PI*Math.max(0,Math.min(1,(t-.2)/.6)));
    for(let j=0;j<20;j++){
      const t=j/20,T=(j+1)/20;
      for(const side of [-1,1]){
        const edge=(t:number,k:number)=>side*(hole(t)+(1-hole(t))*k);
        const strips=[0,.1,.46,.54,.89,1];
        for(let k=1;k<strips.length;k++){
          const u=strips[k-1],v=strips[k],metal=k%2===1;
          const strip=(d:number)=>[leaf(t,edge(t,u),d),leaf(T,edge(T,u),d),leaf(T,edge(T,v),d),leaf(t,edge(t,v),d)];
          const front=strip(0),back=strip(.81);
          face(side>0?front:front.reverse(),metal?brass:cream,metal?METAL:stone,u*12,t*height);
          face(side<0?back:back.reverse(),metal?brass:roof,metal?METAL:copper,u*12,t*height);
        }
        for(const k of [0,1]){
          if(!k&&(j<4||j>=16))continue;
          const a=edge(t,k),b=edge(T,k);
          const rimFace=[leaf(t,a),leaf(t,a,.81),leaf(T,b,.81),leaf(T,b)];
          face(side===(k?1:-1)?rimFace:rimFace.reverse(),brass,METAL,0,t*height);
        }
        if(j===19){
          const cap=[leaf(1,0),leaf(1,0,.81),leaf(1,side,.81),leaf(1,side)];
          face(side>0?cap:cap.reverse(),brass,METAL,0,0);
        }
        // Follow the taper in short round sections, never a solid
        // enclosing cylinder across the space between leaves.
        const mid=(t+T)*.5,lo=leaf(t,0)[1],hi=leaf(T,0)[1];
        const span=leaf(mid,edge(mid,1)),base=leaf(mid,edge(mid,0));
        const count=Math.ceil(Math.hypot(span[0]-base[0],span[2]-base[2])/1.45);
        for(let m=0;m<count;m++){
          const [x,,z]=leaf(mid,edge(mid,(m+.5)/count),.4);
          body.add(s+x,originZ+z,2.13,2.13,lo,hi,true);
        }
      }
    }
  }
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
  // A woven aisle stops at the inlaid sun. The panels and floor share
  // the same four-metre chords, so the fabric stays above the paving.
  for(let x=80;x<115;x+=4){
    const end=Math.min(115,x+4),y=floor+.035;
    B.quad([[x,y,-2.84],[x,y,2.84],[end,y,2.84],[end,y,-2.84]],
      [[0,(x-80)/7],[1,(x-80)/7],[1,(end-80)/7],[0,(end-80)/7]],[0,1,0],madder,RUNNER,35);
  }
  for(const k of [-1,1]){
    // Suspended from the eastern bays, clear of the dais canopy.
    slab(140,k*9,1.44,8.14,floor+21,floor+21.48,brass,false,METAL);
    hanging(B,139.2,floor+21,k*9,6.32,16.87,k<0?4:1,k<0?blue:madder,0,1);
  }
  // The audience dais faces the public stair. Two different keys are
  // picked out in brass against the back of the oak chair.
  for(let j=0;j<4;j++){
    const width=13-j*.71,lo=floor+j*.18,edge=127.5+j*.48;
    slab(132+j*.24,0,9-j*.48,width,lo,lo+.18,j%2?lime:cream,false,stone,true);
    for(const k of [-1,1])body.add(s+132+j*.24,originZ+k*(width+10)/4,9-j*.48,(width-10)/2,lo,lo+.18,false,true);
    slab(edge+.12,0,.048,width-.09,lo+.18,lo+.186,shade);
  }
  body.stairs(true,originZ,s+127.5,s+129.42,10,floor,floor+.72,4,floor);
  body.add(s+132.96,originZ,7.08,10,floor,floor+.72,false,true);
  const h=floor+.72;
  for(const k of [-1,1]){
    for(const x of [130,136])column(x,k*4,.29,h,h+8.2);
    for(const x of [132,134])slab(x,k*.94,.18,.18,h,h+1.32,chestnut,true,WOOD);
    slab(133,k*.94,2.23,.27,h+1.32,h+1.51,brass,false,METAL);
    hanging(B,133,h+8.1,k*4,5.9,6.5,4,madder);
  }
  // The seal belongs to the eight villages. Set it over the keys,
  // on a carved screen between the rear posts, not on the chair.
  slab(136,0,.26,7.54,h,h+8.12,chestnut,true,JOINERY);
  slab(135.84,0,.08,7.24,h+.34,h+7.86,blue,false,stone);
  for(const y of [.28,.96,7.65])slab(135.75,0,.24,7.44,h+y,h+y+.13,brass,false,METAL);
  for(const k of [-1,1]){
    for(const d of [1.75,3.51]){
      slab(135.65,k*d,.32,.25,h+.42,h+7.67,chestnut,false,JOINERY);
      for(const y of [.79,1.11,5.88,7.36])slab(135.64,k*d,.37,.32,h+y,h+y+.12,brass,false,METAL);
    }
    const stem=k*2.63;
    // Copper channels in the blue ground run down to the water line.
    for(let i=-2;i<=2;i++){
      const z=stem+i*.247,cap=h+5.18-.59*Math.abs(i);
      slab(135.735,z,.092,.048,h+1.1,cap,brass,false,METAL);
      const point=(d:number,y:number)=>[135.66,cap+y,z+d];
      B.quad([point(0,0),point(-.102,.3),point(0,.68),point(.102,.3)],[[0,0],[0,1],[1,1],[1,0]],[-1,0,0],cream,stone);
    }
    seal(B,135.74,h+6.59,stem,.53);
  }
  seal(B,135.745,h+5.92,0,1.38);
  // Deep oak coffers break up the underside of the canopy. The rib
  // pattern is legible even looking back from behind the seat.
  slab(133,0,7.8,9.1,h+8.2,h+8.56,chestnut,true,JOINERY);
  for(let i=-2;i<=2;i++){
    slab(133+i*1.5,0,.146,8.84,h+8.04,h+8.23,pier,false,WOOD);
    slab(133,i*1.76,7.41,.13,h+7.96,h+8.18,chestnut,false,WOOD);
  }
  for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)
    slab(133+j*1.5,k*1.76,.193,.192,h+7.89,h+7.98,brass,false,METAL);
  // Fold the metal over the timber edges rather than running a
  // bright, subpixel eight-centimetre strip straight through the beam.
  for(const sign of [-1,1]){
    slab(133+sign*3.922,0,.105,9.26,h+8.31,h+8.52,brass,false,METAL);
    slab(133,sign*4.58,7.74,.106,h+8.31,h+8.52,brass,false,METAL);
  }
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
