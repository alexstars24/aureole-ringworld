// The same cut through each side: rooms and work tables on the hearing
// level, a broad outdoor stair, then an open planted walk on the arcade.
import { archive,lodgings,wingRise,wingStair } from '../ring/court-life.ts';
import { courtSite } from '../ring/sky-islands.ts';
import type { Masonry } from '../ring/masonry.ts';
import { CEILING } from '../ring/rooms.ts';
import { mulberry } from '../ring/noise.ts';
import { type Builder, nearKey, LANTERN, WALL, ROOF, SHOOT, STONE, METAL, JOINERY, GLAZE, LINEN, PAPER, EARTH } from './masonry-kit.ts';
import { shop } from './household.ts';
import { hanging,threads } from './weavings.ts';
import type { Stair,Seat } from './palace.ts';

const lime=[.73,.622,.453],sand=[.48,.38,.25],oak=[.17,.071,.022],honey=[.35,.153,.05],
  gilt=[.73,.38,.091],copper=[.051,.167,.151],page=[.86,.736,.51],ink=[.024,.05,.068];
const stone=WALL+8;
export function courtWings(B:Builder,body:Masonry,stair:Stair,seat:Seat){
  const {s,z,h}=courtSite(),top=h+wingRise,rand=mulberry(8752);
  const reset=()=>B.at(s,z,Math.PI/2);
  const near=(x:number,d:number)=>B.at(s,z,Math.PI/2,nearKey(s+x,z+d));
  const box=(x:number,d:number,w:number,l:number,y:number,t:number,c=oak,m=JOINERY,solid=false)=>{
    B.box(x-w/2,x+w/2,y,y+t,d-l/2,d+l/2,c,m,true);
    if(solid||t>=.07&&Math.min(w,l)>=.05&&Math.max(w,l,t)>=.36)
      body.add(s+x,z+d,w,l,y,y+t,false,solid);
  };
  // Slender returns, bronze fittings and a small personal lamp in each
  // lodging. These are real households, with their own door and bed.
  for(const q of lodgings){
    shop(B,body,q.s,q.z,Math.PI,9.4,8,q.h,h,q.seed,'cottage',lime,stone);
    reset();
    const x=q.s-s,d=q.z-z,y=q.h+CEILING;
    box(x,d,8.55,9.86,y,.33,sand,stone,true);
    box(x,d,8.79,10,y+.33,.09,gilt,METAL);
    box(x,d,8.9,10.14,y+.42,.22,copper,ROOF+40,true);
    for(const k of [-1,1]){
      box(x-4.09,d+k*4.46,.38,.41,h,3.59,sand,stone,true);
      box(x-4.09,d+k*4.46,.53,.55,h+3.1,.38,lime,stone);
      box(x+k*4.08,d,.29,10,y+.64,.82,lime,stone,true);
    }
    for(let j=-4;j<=4;j++)box(x,d+j*1.09,7.93,.07,y+.64,.06,gilt,METAL);
  }
  // Valley copies. The lower lip projects beyond the cases; only the
  // open folio is in reach. Leave a transverse aisle behind each table.
  for(const [i,q] of archive.entries()){
    const x=q.s-s,d=q.z-z;
    box(x,d-.77,3.77,.94,h,3.55,oak,JOINERY,true);
    box(x,d+.01,3.93,.69,h,.985,honey,JOINERY,true);
    box(x,d-.76,4.02,1.08,h+3.55,.19,honey);
    for(const k of [-1,1]){
      box(x+k*.56,d-.68,.059,.085,h+3.72,2.23,honey);
      box(x+k*1.12,d+.37,1.29,.055,h+.19,.556,oak);
      box(x+k*1.12,d+.414,.18,.036,h+.43,.064,gilt,METAL);
    }
    hanging(B,x,h+5.85,d-.56,1.05,2.06,i);
    box(x,d-.59,1.28,.099,h+5.84,.084,gilt,METAL);
    for(const k of [-1,1])box(x+k*1.82,d-.22,.18,.22,h,3.54,honey);
    const spines:number[][]=[];
    for(let row=0;row<3;row++){
      const y=h+1.05+row*.806;
      box(x,d-.1,3.67,.5,y,.075,honey);
      for(let j=0;j<13;j++){
        const u=x+(j-6)*.256,t=.46+rand()*.236;
        const binding=threads[(i+row+Math.floor(rand()*3))%8].map((v,k)=>v*.53+oak[k]*.47);
        box(u,d-.082,.236,.37,y+.075,t,binding);
        spines.push([u,y,t,j]);
      }
    }
    near(x,d);
    for(const [u,y,t,j] of spines){
      for(const dy of [.18,t-.031])box(u,d+.111,.199,.018,y+dy,.024,gilt,METAL);
      if(j%3===0)box(u,d+.11,.136,.014,y+.29,.082,page,PAPER);
    }
    box(x,d+.13,1.21,.56,h+.989,.046,threads[i],LINEN);
    for(const k of [-1,1]){
      box(x+k*.243,d+.127,.475,.5,h+1.036,.048,page,PAPER);
      for(let j=-2;j<=2;j++)box(x+k*.243,d+.138+j*.066,.34,.012,h+1.085,.004,ink,STONE);
    }
    reset();
  }
  for(const side of [-1,1]){
    const dinner=side>0,d=side*35;
    for(const x of [107,122,137]){
      const w=dinner?9.6:6.1;
      body.add(s+x,z+d,w,1.74,h,h+.87);
      box(x,d,w,1.74,h+.746,.124,honey);
      for(const k of [-1,1]){
        box(x+k*(w/2-.51),d,.19,1.48,h,.75);
        box(x,d+k*.822,w,.092,h+.65,.12);
      }
      box(x,d,w-.09,.49,h+.87,.015,dinner?threads[3]:threads[4],LINEN);
      if(dinner)for(const k of [-1,1]){
        seat(x+2.62*k,d+2.58,h,-1);
        seat(x+2.62*k,d-2.58,h,1);
      }
      for(const u of [x-1.94,x+1.94]){
        B.cyl(u,d,.127,h+.887,h+.94,10,gilt,METAL);
        B.cyl(u,d,.042,h+.94,h+1.25,10,oak,JOINERY);
        B.cyl(u,d,.086,h+1.25,h+1.43,8,page,LANTERN);
        B.cyl(u,d,.121,h+1.43,h+1.47,8,gilt,METAL);
        box(u,d,.16,.16,h+1.47,.04,oak);
      }
      near(x,d);
      if(dinner){
        for(const k of [-1,1])for(let j=-3;j<=3;j++){
          const u=x+j*1.31+.08*rand(),v=d+.53*k;
          B.cyl(u,v,.19,h+.875,h+.933,12,page,GLAZE);
          // Shallow ceramic dishes, with a recessed food surface.
          for(let l=0;l<12;l++){
            const a=l*Math.PI/6,b=(l+1)*Math.PI/6;
            const rim=(a:number,r:number,y:number)=>[u+r*Math.cos(a),h+y,v+r*Math.sin(a)];
            const p=rim(a,.145,.907),q=rim(b,.145,.907),uv=[[0,0],[0,1],[1,1],[1,0]];
            B.quad([rim(b,.19,.933),rim(a,.19,.933),p,q],uv,[0,1,0],page,GLAZE);
            B.tri([q,p,[u,h+.907,v]],uv,[0,1,0],j%2?honey:page,STONE);
          }
          B.cyl(u+.37,v-k*.16,.074,h+.871,h+1.034,9,copper,GLAZE);
          B.cyl(u+.37,v-k*.16,.078,h+1.024,h+1.041,9,gilt,METAL);
          box(u-.283,v,.025,.257,h+.871,.022,gilt,METAL);
        }
      }else{
        for(let j=-2;j<=2;j++){
          const u=x+j*1.14;
          box(u,d+.39,.768,.679,h+.887,.019,page,PAPER);
          for(let i=0;i<8;i++)box(u,d+.17+i*.058,.34+rand()*.316,.01,h+.907,.002,ink,STONE);
          B.cyl(u+.465,d+.33,.062,h+.875,h+1.024,8,ink,GLAZE);
          for(let i=0;i<=j+2;i++)box(u,d-.5,.82,.45,h+.873+i*.092,.088,threads[(i+3+j)%8]);
        }
      }
      reset();
    }
    // Outer steps finish on a supported landing beside the roof, not on
    // top of the parapet. Keep its mouth clear on both sides of the stair.
    // Short chords follow the ring; a continuous 64 m sheet would
    // hide ankles and bench feet in the middle of the garden.
    for(let j=0;j<16;j++){
      const x=92+4*j;
      box(x,side*36,4,14,top-1,.94,copper,ROOF+40,true);
      box(x,side*36,4,13.51,top-.06,.06,j%3?lime:[.65,.54,.386],stone,true);
      for(const k of [-1,1]){
        box(x,side*36+k*3.95,4,.108,top,.012,copper,stone);
        box(x,side*36+k*4.13,4,.046,top,.012,gilt,METAL);
      }
    }
    const {from,to,z:lane,width}=wingStair;
    stair(side*lane,from,to,h,top,width,true);
    for(const x of [to-5.4,to-.94]){
      box(x,side*47.4,1.05,1.04,h,wingRise-.85,sand,stone,true);
      box(x,side*47.4,1.41,1.41,top-1.37,.58,lime,stone,true);
    }
    box(to-3.2,side*46.1,6.4,6.2,top-.94,.94,lime,stone,true);
    const rail=(x:number,t:number,w:number,l:number)=>{
      box(x,side*t,w,l,top,.84,sand,stone,true);
      box(x,side*t,w+.08,l+.08,top+.84,.123,lime,stone,true);
    };
    rail(to-3.2,49,6.4,.32);rail(to-6.24,46,.32,6);
    rail(103.3,42.79,10.6,.34);rail(130.5,42.79,31,.34);rail(122,29.23,48,.36);
    for(const x of [103,121,133,142])bed(x,side*36,top,side);
    for(const x of [111,127,137.5])seat(x,side*36,top);
    // Narrow forecourt beds keep the stair-to-stair walk open at x=85.
    for(const u of [9.7,19.6,36.78])bed(80.9,side*u,h,side,true);
  }
  function bed(x:number,d:number,y:number,side:number,front=false){
    const w=front?3.6:5.45,l=front?(Math.abs(d)>30?4:6.2):3.58;
    box(x,d,w,l,y,.65,sand,stone,true);
    box(x,d,w+.21,l+.21,y+.65,.15,lime,stone,true);
    box(x,d,w-.27,l-.27,y+.8,.054,[.095,.052,.028],EARTH);
    // Wind-pruned trees. Unequal whorls of overlapping leaves around
    // a bent spine; short clumps fill the bed beneath the crown.
    const leaf=(u:number,v:number,b:number,r:number,t:number,colour:number[],n:number)=>{
      const cut=rand()*6.28;
      const rim=Array.from({length:n},(_,i)=>{
        const a=cut+i*2*Math.PI/n,R=r*(.73+rand()*.32);
        return [u+R*Math.cos(a),b+rand()*t*.24,v+R*Math.sin(a)];
      });
      for(let j=0;j<n;j++){
        const a=cut+(j+.5)*2*Math.PI/n,q=rim[j],p=rim[(j+1)%n];
        const normal=[Math.cos(a)*.8,.6,Math.sin(a)*.8];
        const c=colour.map(m=>m*(.74+rand()*.53));
        B.tri([p,q,[u+.16*r,b+t,v]],[[0,0],[r,0],[r*.5,t]],normal,c,SHOOT);
        B.tri([q,p,[u,b-.38*r,v]],[[0,0],[r,0],[r*.5,r]], [normal[0],-.6,normal[2]],c,SHOOT);
      }
    };
    const height=(front?5.4:3.1)+rand()*1.63;
    B.cyl(x,d,.156,y+.82,y+height,9,oak,JOINERY);
    body.add(s+x,z+d,.42,.42,y+.85,y+height,true);
    const twist=rand()*6.28;
    for(let i=0;i<34;i++){
      const t=i/34,a=i*2.4+twist,r=(.53+rand()*.48)*(1-t*.66);
      const reach=(.36+rand()*.42)*(1-t*.72);
      const u=x+t*.28+reach*Math.cos(a),v=d+reach*Math.sin(a);
      const base=y+1.52+t*(height-1.29),green=.08+rand()*.07+t*.04;
      leaf(u,v,base,r,r*(1.06+rand()*.54),[green*.35,green,green*.54],7);
    }
    near(x,d);
    for(let i=0;i<66;i++){
      const u=x+(rand()-.5)*(w-.75),v=d+(rand()-.5)*(l-.75),a=y+.873+rand()*.14;
      const radius=.3+rand()*.16;
      leaf(u,v,a,radius,.18+rand()*.17,[.086,.174,.053],6);
      // Thin shoots break the closed outline of the cushion.
      for(let j=0;j<6;j++){
        const theta=j*1.047+rand(),c=Math.cos(theta),s=Math.sin(theta),tip=.28+rand()*.32;
        const pt=(r:number,t:number,y:number)=>[u+c*r-s*t,a+y,v+s*r+c*t];
        B.quad([pt(0,0,0),pt(.21,.047,tip*.58),pt(radius,0,tip),pt(.21,-.047,tip*.58)],
          [[0,0],[0,.5],[1,1],[1,.5]],[0,1,0],[.09+rand()*.046,.173+rand()*.121,.062],SHOOT);
      }
      if(i%3===0){
        const y=a+.45+rand()*.22;
        B.cyl(u,v,.013,a+.16,y,4,[.085,.184,.028],SHOOT);
        for(let j=0;j<5;j++){
          const theta=j*1.257;
          leaf(u+.068*Math.cos(theta),v+.068*Math.sin(theta),y,.067,.071,side<0?[.71,.441,.73]:[.94,.652,.193],4);
        }
      }
    }
    reset();
  }
}
