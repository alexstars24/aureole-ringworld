// An original architectural kit. The silhouette is built from the same piers,
// vaults and stairs that the player can stand on, not a painted distant city.
import {originalSurface,type SurfacePatch} from '../ring/field.ts';
import { upperGround } from './overhangs.ts';
import { dividers, inlet, brink, raceFloor } from '../ring/spillway.ts';
import { court, courtSite } from '../ring/sky-islands.ts';
import { house } from '../ring/dispatch.ts';
import { readingStands, seal } from './regalia.ts';
import { palace } from './palace.ts';
import { vault } from './vault.ts';
import { charterFront } from './charter-front.ts';
import { wares } from './workshop.ts';
import { Builder, COPPER_PAN, nearKey, ENDGRAIN, STONE, TREAD, WALL, WOOD, GLOW, GLASS, ROOF, ROSE, LINEN, METAL, JOINERY } from './masonry-kit.ts';
import { shop } from './household.ts';
import { pendant } from './street-fronts.ts';
import { lanternRoom } from './lookouts.ts';
import { CEILING } from '../ring/rooms.ts';
import { fieldEdges } from './field-edges.ts';
import { buildQuarters } from './quarters.ts';
import { crossing, Masonry } from '../ring/masonry.ts';
import { market } from '../ring/workday.ts';
import { seats } from '../ring/country.ts';
import type { Place } from '../ring/places.ts';
import { shelters } from '../ring/wayside.ts';
import { mulberry } from '../ring/noise.ts';
const chalk=[.61,.55,.43], base=[.27,.245,.21], trim=[.75,.655,.48], slate=[.079,.103,.107], jade=[.092,.163,.132], oak=[.21,.103,.05], gold=[.76,.434,.096],
 ink=[.025,.033,.042], silk=[.48,.048,.027], moss=[.20,.236,.158],blue=[.05,.127,.20];
const stone=WALL+8,sheet=ROOF+40;
const cladding=(c:number[])=>c===base?stone:c===gold?METAL:c===slate?ROOF+24:sheet;
export function kingdom(B:Builder, floor:(s:number,z:number)=>number,sites:Place[],body:Masonry,surface:typeof floor,plain:SurfacePatch) {
 upperGround(B,body,surface,(s,z)=>originalSurface(plain,s,z));
 readingStands(B,body);
 buildQuarters(B,body,floor);
 fieldEdges(B,body,floor);
 const rand=mulberry(633),seat=courtSite();
 let s=0,z=0;
 function at(x:number,y:number){s=x;z=y;B.at(x,y,Math.PI/2);}
 function block(x:number,d:number,w:number,l:number,b:number,t:number,color=chalk,material=stone,solid=false,deck=false){
   if(t<=b)return;
   B.box(x-w/2,x+w/2,b,t,d-l/2,d+l/2,color,material,deck||!solid&&t-b<.75);
   // Masonry, including recessed backs, parapets and transverse beams,
   // is structural by default. Thin relief and painted lights are not.
   if(solid||material!==GLOW&&Math.min(w,l)>=.05&&
     (t-b>=.21||t-b>=.075&&Math.max(w,l)>=.27))
     body.add(s+x,z+d,w,l,b,t,false,deck);
 }
 function shaft(x:number,d:number,r:number,b:number,t:number,color=chalk,solid=false,n=12){
   B.shaft(x,d,r,b,t,n,color,color===gold?METAL:stone);
   if(solid||r>=.04&&t-b>=.12)body.add(s+x,z+d,2*r,2*r,b,t,true);
 }
 function taper(x:number,d:number,r:number,r2:number,y:number,t:number,c:number[],sides=12){
   const slope=(r-r2)/(t-y),norm=Math.hypot(1,slope);
   for(let i=0;i<sides;i++){
     const a=2*Math.PI*i/sides,b=2*Math.PI*(i+1)/sides,m=(a+b)*.5;
     const p=(a:number,r:number,y:number)=>[x+r*Math.cos(a),y,d+r*Math.sin(a)];
     // Unroll each facet vertically. Align the courses without restarting
     // the identical slate or copper panel at each rib of the spire.
     const length=Math.hypot(t-y,r-r2),k=2*Math.sin(Math.PI/sides),u=-(i+.5)*k*r;
     const uv=[[u-k*r*.5,0],[u+k*r*.5,0],[u+k*r2*.5,length],[u-k*r2*.5,length]];
     B.quad([p(b,r,y),p(a,r,y),p(a,r2,t),p(b,r2,t)],uv,
       [Math.cos(m)/norm,slope/norm,Math.sin(m)/norm],c,cladding(c));
   }
 }
 function banner(x:number,d:number,y:number,H:number,col=silk,hand=1){
    const top=y+H;
    // A long high-court staff needs a tapered socket. At street
    // distance the narrow harbour pole left the standard floating.
    const mast=s===seat.s?Math.max(.055,H*.022):.055;
    if(mast>.055){
      taper(x,d,mast*1.52,mast*.64,y-.12,top,oak);
      shaft(x,d,mast*1.62,y,y+H*.084,gold);
      shaft(x,d,mast*.95,top-H*.14,top-H*.065,gold);
      body.add(s+x,z+d,mast*2,mast*2,y,top,true);
    }else block(x,d,.11,.11,y,top,oak,WOOD);
    shaft(x,d,.108,top-.102,top+.038,gold);
    taper(x,d,.148,.036,top+.038,top+.205,gold);
    taper(x,d,.036,0,top+.205,top+.278,gold);
    block(x+hand*H*.126,d,H*.308,Math.max(.057,mast),y+H*.895,y+H*.93,gold,METAL);
    B.cloth.push({s:s+x+hand*H*.147,z:z+d,y:y+H*.906,w:H*.23,h:H*.62,dye:col});
 }
 // The awning and its counter are part of the silhouette. Only the goods
 // are cropped to street distance.
 function awning(x:number,d:number,y:number,w:number,side:number,dye:number[]){
   const ox=x+side*2.25;
   for(const k of [-1,1]){
     block(ox,d+k*w*.48,.105,.105,y-.2,y+2.54,oak,WOOD,true);
     block(ox,d+k*w*.48,.155,.155,y+2.52,y+2.67,gold,METAL);
   }
   block(ox,d,.078,w, y+2.348,y+2.422,oak,WOOD,true);
   // Follow the actual sag from one fixed rail to the next. Both halves
   // are thin, so the stall remains accessible from the street.
   const mid=s+(x+ox)/2;
   body.stairs(true,z+d,s+ox,mid,w,y+2.42,y+2.726,0,y+2.36,.06);
   body.stairs(true,z+d,mid,s+x,w,y+2.726,y+3.23,0,y+2.66,.06);
   B.cloth.push({s:s+x,z:z+d,y:y+3.23,w,h:.81,dye,side});
   const table=x+side*(market.back-market.counter);
   block(table,d,.88,w*.86,y,y+.93,oak,WOOD,true);
   block(table,d,1.03,w*.91,y+.9,y+.98,base,JOINERY);
   block(table+side*.45,d,.085,w*.88,y+.15,y+.196,base,WOOD);
   for(const k of [-1,1]){
     block(table+side*.45,d+k*w*.41,.1,.123,y,y+.944,oak,WOOD);
   }
   // Keep the shared skyline sequence independent of merchandise.
   for(let i=0;i<6;i++)rand();
   B.at(s,z,Math.PI/2,nearKey(s+table,z+d));
   wares(B,table,y+.98,d,w,side,Math.floor(s/3000),Math.round((s+x)*37+d));
   B.at(s,z,Math.PI/2);
 }
 // Arched heads are rings of individually projecting stones. Continue the
 // reveal through the arch so there is real depth from the street below.
 function voussoirs(x:number,d:number,y:number,r:number,dir:number,ring:number){
   const point=(a:number,q:number,v:number)=>[x+v*dir,y+q*Math.sin(a),d+q*Math.cos(a)];
   const n=9,uv=[[0,0],[ring,0],[ring,.26],[0,.26]];
   for(let i=0;i<n;i++){
     const a=i*Math.PI/n+.006,b=(i+1)*Math.PI/n-.006,key=i===4;
     const mid=(a+b)*.5,dy=Math.sin(mid),dz=Math.cos(mid),q=r+ring+(key?.09:0),v=key?.349:.273;
     const A=point(a,r,v),B1=point(b,r,v),C=point(b,q,v),D=point(a,q,v);
     const face=(pts:number[][],n:number[])=>{
       const [u,v,w]=pts,edge=v.map((p,j)=>p-u[j]),k=w.map((p,j)=>p-u[j]);
       if((edge[1]*k[2]-edge[2]*k[1])*n[0]+(edge[2]*k[0]-edge[0]*k[2])*n[1]+(edge[0]*k[1]-edge[1]*k[0])*n[2]<0)pts.reverse();
       B.quad(pts,uv,n,key||i%2===0?trim:chalk,STONE);
     };
     face([A,B1,C,D],[dir,0,0]);
     face([A,point(a,r,.03),point(b,r,.03),B1],[0,-dy,-dz]);
     face([D,C,point(b,q,.03),point(a,q,.03)],[0,dy,dz]);
     if(key)for(const [t,f] of [[a,-1],[b,1]])face([point(t,r,v),point(t,q,v),point(t,q,.25),point(t,r,.25)],[0,f*Math.cos(t),-f*Math.sin(t)]);
     // A fan of glass behind the deep stonework, one metre of UV per metre.
     const tri=[point(a,r+.015,.067),point(b,r+.015,.067),[x+dir*.067,y,d]];
     if(dir>0)tri.reverse();B.tri(tri,tri.map(([,h,z])=>[z-d+r,h-y]),[dir,0,0],ink,GLASS);
   }
 }
 function bay(x:number,d:number,y:number,dir:number,brackets:boolean){
   const spring=y+1.49,r=.512;
   block(x+dir*.041,d,.05,r*2,y,spring+.006,ink,GLASS);
   voussoirs(x,d,spring,r,dir,.177);
   block(x+dir*.139,d,.11,.068,y,spring+r,base);
   block(x+dir*.14,d,.105,1.065,spring-.08,spring+.003,base);
   block(x+dir*.124,d,.072,1.08,y+.612,y+.666,oak,WOOD);
   block(x+dir*.163,d,.497,1.73,y-.158,y,trim);
   block(x+dir*.12,d,.395,1.51,y-.221,y-.158,base);
   for(const side of [-1,1]){
     const u=d+side*.605;
     block(x+dir*.118,u,.28,.185,y,spring,trim);
     block(x+dir*.186,u,.31,.286,spring-.13,spring,base);
     if(brackets){
       block(x+dir*.073,u,.292,.197,y-.518,y-.217,base);
       block(x+dir*.129,u,.363,.25,y-.374,y-.223,trim);
     }
   }
 }
 function porch(x:number,d:number,y:number,dir:number){
   voussoirs(x,d,y+2.28,.85,dir,.26);
   for(const f of [-1,1]){
     block(x+dir*.126,d+f*.981,.332,.268,y,y+2.28,trim);
     for(const b of [0,2.076])block(x+dir*.16,d+f*.984,.414,.388,y+b,y+b+.216,base);
   }
   block(x+dir*.177,d,.16,1.73,y+2.19,y+2.32,oak,WOOD);
   block(x+dir*.301,d,.74,2.28,y-.14,y+.023,base);
 }
 function lantern(x:number,d:number,b:number){
   body.add(s+x,z+d,.398,.39,b,b+.542);
   body.add(s+x,z+d,.222,.231,b+.539,b+.605);
   body.add(s+x,z+d,.068,.067,b+.58,b+.814);
   block(x,d,.25,.26,b+.065,b+.466,[.77,.58,.26],GLOW);
   for(const h of [0,.46])block(x,d,.398,.39,b+h,b+h+.082,ink,WOOD);
   for(const f of [-1,1])for(const j of [-1,1])block(x+f*.132,d+j*.132,.036,.038,b,b+.535,oak,WOOD);
   block(x,d,.222,.231,b+.539,b+.605,base,WOOD);
   block(x,d,.068,.067,b+.58,b+.814,ink,METAL);
 }
 function spire(x:number,d:number,r:number,start:number,height:number,roof=slate,spire=true){
   // The short caps of ruined footings and the mill's pivot posts
   // are solid. A standing tower has a lantern floor above its shaft.
   const watch=r>=3&&height>=15;
   let e=start+height;
   const n=12;
   if(watch){
     // The courses dry towards the top, then darken below the overhang.
     // Carry the same metre coordinates through the changes in stone.
     const levels=[.18,.33,.69,.855,.95,1], values=[.43,.78,.96,1,.68,.44];
     for(let i=0;i<n;i++){
       const a=i*Math.PI/6,b=a+Math.PI/6,m=(a+b)/2;
       const normal=[Math.cos(m),0,Math.sin(m)];
       const wash=.947+.071*Math.sin(x+3*d+4.17*i);
       const edge=(angle:number,j:number)=>{
         const v=height*levels[j],light=values[j]*wash;
         return B.v(x+Math.cos(angle)*r,start+v,d+Math.sin(angle)*r,normal,
           [.672*light,.559*light,.393*light+.029],angle*r,v,stone);
       };
       let left=edge(b,0),right=edge(a,0);
       for(let j=1;j<levels.length;j++){
         const l=edge(b,j),q=edge(a,j);
         B.idx.push(left,right,q,left,q,l);left=l;right=q;
       }
     }
     body.add(s+x,z+d,2*r,2*r,start,e,true);
   }else shaft(x,d,r,start,e,chalk,true,n);
   taper(x,d,r*1.17,r,start,start+height*.21,base,n);
   for(const [f,k] of [[.17,1.025],[.67,1.04],[.9,1.09],[.99,1.15]])shaft(x,d,r*k,start+height*f-.19*r,start+height*f,trim);
   for(let k=0;k<n;k++){
     const a=(k+.5)*2*Math.PI/n;
     const u=Math.cos(a),v=Math.sin(a),a0=r*.973;
     const p=(q:number,y:number,out=0)=>[x+u*(a0+out)-v*q,y,d+v*(a0+out)+u*q];
     for(const f of (height>38?[.37,.56,.79]:[.42,.8])){
       const y=start+height*f, w=r*(watch&&f>.7?.124:.089);
       const point=(n:number,b:number)=>p(n*w,y+w*b);
       const color=rand()<.4?gold:ink;
       // The two low western towers start below the hearing pavement.
       // Their first lights would otherwise emerge at ankle height.
       if(s===seat.s&&x===78&&y-4*w<seat.h+.5)continue;
       // A splayed surround casts its own shadow into the upper light.
       if(watch&&f>.7){
         const corners=[[1,-4],[-1,-4],[-1,2],[0,3.6],[1,2]];
         for(let j=0;j<5;j++){
           const [q,h]=corners[j],[t,k]=corners[(j+1)%5];
           const len=Math.hypot(t-q,k-h),sn=(k-h)/len,cs=(q-t)/len;
           const c=(Q:number,H:number)=>p(Q*w*1.34,y+H*w*1.13,.057*r);
           const n=[.554*u-.832*v*sn,.832*cs,.554*v+.832*u*sn];
           B.quad([point(q,h),c(q,h),c(t,k),point(t,k)],[[0,0],[.46,0],[.46,len*w],[0,len*w]],n,j===0?trim:base,stone);
           const back=(Q:number,H:number)=>p(Q*w*1.34,y+H*w*1.13,-.016*r);
           B.quad([c(q,h),back(q,h),back(t,k),c(t,k)],[[0,0],[.52,0],[.52,len*w],[0,len*w]],
             [v*sn,-cs,-u*sn],trim,stone);
         }
       }
       B.quad([point(1,-4),point(-1,-4),point(-1,2),point(1,2)],[[0,0],[1,0],[1,3],[0,3]],[u,0,v],color,GLASS);
       B.tri([point(1,2),point(-1,2),point(0,3.6)],[[0,0],[1,0],[.5,1]],[u,0,v],color,GLASS);
     }
   }
   if(height>30){
     for(let j=0;j<12;j++){
       const a=j*Math.PI/6,u=x+r*.971*Math.cos(a),v=d+r*.971*Math.sin(a);
       shaft(u,v,r*.078,start+height*.207,e-.07*r,trim,false,5);
       // Terminate the cap under the lookout walk; a through-cap
       // used to poke out in front of the door on the larger towers.
       shaft(u,v,r*.104,e-.17*r,watch?e-.01:e+r*.055,base,false,5);
     }
     taper(x,d,r*.996,r*1.124,e-r*.793,e-r*.47,base);
     shaft(x,d,1.127*r,e-r*.47,e-r*.385,trim);
     taper(x,d,r*1.092,r*1.15,e-r*.385,e-r*.08,base);
   }
   if(watch&&s===seat.s){
     // Recessed blue courses between pale projecting cornices.
     for(const f of [.27,.672,.897]){
       const y=start+height*f;
       shaft(x,d,r*1.059,y,y+.157*r,[.046,.109,.171]);
       shaft(x,d,r*1.065,y+.157*r,y+.193*r,gold);
       shaft(x,d,r*1.091,y+.193*r,y+.258*r,trim);
     }
   }
   if(watch){
     const face=s===seat.s && Math.abs(d)>40 ? Math.sign(d)*Math.PI/2 : x<0?Math.PI:0;
     lanternRoom(B,body,s+x,z+d,r,e+.14,face);
     B.at(s,z,Math.PI/2);
     e+=CEILING+.32;
   }
   // The harbour lofts and the lower stairs shed water over a low
   // hipped cap. Reserve the tall standing seams for the high court.
   const low=s!==seat.s;
   if(watch&&spire&&low){
     const skirt=r*1.17,peak=e+r*.84;
     taper(x,d,r*.99,skirt,e-.12,e+.14,base);
     shaft(x,d,skirt,e+.14,e+.38,trim);
     body.add(s+x,z+d,skirt*2,skirt*2,e,e+.38,true);
     const profile=[[skirt,e+.38],[r*.87,e+.236*r],[r*.62,e+.568*r],[.01,peak]];
     for(let j=1;j<profile.length;j++){
       const [a,b]=profile[j-1],[c,t]=profile[j];
       taper(x,d,a,c,b,t,roof);
       const steps=Math.ceil((a-c)/.56);
       for(let i=0;i<steps;i++){
         const radius=a+(c-a)*(i+.5)/steps;
         body.add(s+x,z+d,radius*2,radius*2,b+(t-b)*i/steps,b+(t-b)*(i+1)/steps,true);
       }
     }
     shaft(x,d,.28,peak-.2,peak+.51,gold);
     taper(x,d,.28,0,peak+.51,peak+1.22,gold);
   }else if(spire){
     // Tapered contact follows the roof rather than an invisible shaft
     // running all the way to the finial.
     for(let i=0;i<12;i++){
       const radius=r*(1.09-i*.089);
       body.add(s+x,z+d,2*radius,2*radius,e+i*r*.21,e+(i+1)*r*.21,true);
     }
     // The stone cornice belongs above the lintel even on a wide cap.
     const soffit=(drop:number)=>e-(watch?Math.min(.82,r*drop):r*drop);
     taper(x,d,r*.988,r*1.20,soffit(.1)-.13,soffit(.1),base);
     taper(x,d,r*1.20,r*.89,soffit(.1),e+.32*r,roof);
     taper(x,d,r*.89,r*.53,e+.32*r,e+1.25*r,roof);
     taper(x,d,r*.55,.056*r,e+1.22*r,e+2.48*r,roof);
     for(const [h,rr] of [[.32,.92],[1.22,.56],[2.18,.184]])taper(x,d,r*rr,r*(rr-.034),e+r*h,e+r*(h+.087),h>1.4?gold:base);
     if(height>27)for(let j=0;j<12;j++){
       const a=j*Math.PI/6,u=Math.cos(a),v=Math.sin(a);
       // External copper standing seams meet at the finial.
       const pt=(q:number,h:number,f:number)=>[x+r*(f*u-q*v),e+r*h,d+r*(f*v+q*u)];
       B.quad([pt(.012,.32,.914),pt(-.012,.32,.914),pt(-.006,2.38,.102),pt(.006,2.38,.102)],[[0,0],[1,0],[1,1],[0,1]],[u*.93,.36,v*.93],[.154,.235,.232],METAL);
       const xx=x+u*r*1.082,zz=d+v*r*1.082;
       block(xx,zz,r*.172,r*.19,soffit(.49)-.29,soffit(.18),base);
       block(xx,zz,r*.202,r*.214,soffit(.18),soffit(.073),trim);
     }
     shaft(x,d,.105*r,e+2.39*r,e+2.58*r,gold);banner(x,d,e+2.54*r,Math.max(2.2,r*1.37));
   }else{
     taper(x,d,r*1.13,.01,e,e+.025,base);
     for(let k=0;k<n;k++)block(x+Math.cos(k*Math.PI/6)*r,d+Math.sin(k*Math.PI/6)*r,r*.29,r*.29,e-.4,e+r*.25,trim);
   }
 }
 // A radial voussoir arch with a closed soffit, tapered limestone trim and
 // masonry spandrels. Runs north-south in the unrolled world.
 function arch(x:number,d:number,span:number,depth:number,spring:number,rise:number,top:number,n=28){
   vault(B,x,d,span,depth,spring,rise,top,n);
 }
 // The aqueduct's 16 m bays and the street's 20 m bays coincide at
 // every fourth shop. Mirror those doors to the clear side of the pier.
 function bayOffset(x:number,d:number){
   const fromPier=d+3.84-Math.sign(d)*136+88;
   return x>0&&Math.abs(fromPier-16*Math.round(fromPier/16))<3?-3.84:3.84;
 }
 function hall(x:number,d:number,w:number,l:number,h:number,e:number,c=chalk,roof=slate){
   const street=s===12800&&Math.abs(x)===11.4;
   body.add(s+x,z+d,w+1.4,l+1.2,e-.08,e+w*.65,false,true,w*.65);
   block(x,d,.32,l+1.48,e+w*.65-.126,e+w*.65+.166,roof,cladding(roof));
   // Stepped flue and pot over the back hearth. Vary which end is occupied.
   const flue=x+(x>0?1:-1)*w*.216,fd=d+Math.sign(d||1)*l*.276,cap=e+w*.56+1.18;
   if(w<15){
     block(flue,fd,.814,.94,e,cap,base,WALL+16);
     block(flue,fd,1.076,1.14,cap-.366,cap-.126,trim);
     block(flue,fd,.96,1.06,cap,cap+.16,base);
     for(const q of [-1,1])B.cyl(flue,fd+q*.224,.172,cap+.123,cap+.49,9,oak,WALL+16);
   }
   const quay=s===1500&&z===-425,reed=s===22500,store=s===4500,cloister=s===16334;
   // Every roofed hall has a real ground storey. Foundations, terraces
   // and service machinery stay solid below it. Keep the public aisle in
   // line with the approach, including the two gable-end entrances.
   const mill=s===4467,abbey=s===16348,headland=s===1500&&!quay;
   const gallery=s===12800&&x< -65,keep=s===12800&&!street&&!gallery;
   const dir=cloister||abbey?1:gallery?-1:-Math.sign(x);
   const face=quay?Math.PI/2:mill?-Math.PI/2:dir<0?Math.PI:0;
   const level=mill?20.31:abbey?180.18:headland?(x<0?27.2:31.2):keep?272.22:h+(store?.125:gallery?.098:.047);
   const approach=store?floor(s+x+dir*(w/2+2),z+d):level-.16;
   if(level>h+.3)block(x,d,w+.094,l+.094,h,level-.21,c,stone,true,true);
   const trade=street?'bridge':reed?'boatyard':cloister||abbey?'cloister':mill?'mill':
     keep||headland?'keep':gallery?'gallery':'warehouse';
   shop(B,body,s+x,z+d,face,quay||mill?w:l,quay||mill?l:w,level,approach,
     Math.abs(Math.sin(x*161+d*31))*.999,trade,c,stone,street?-dir*bayOffset(x,d):0);
   B.at(s,z,Math.PI/2);
   block(x,d,w,l,level+CEILING,e,c,stone,true);
   block(x,d,w+.55,l+.55,e-.43,e+.08,trim);
   for(const sign of [-1,1]){
     const u=x+sign*(w/2+.7),high=e+w*.65;
     const p=[[u,e,d-l/2-.6],[u,e,d+l/2+.6],[x,high,d+l/2+.6],[x,high,d-l/2-.6]];
     const uv=[[0,0],[l+1.2,0],[l+1.2,w*.8],[0,w*.8]];
     if(sign>0){p.reverse();uv.reverse();}
     B.quad(p,uv,[sign*.79,.61,0],roof,cladding(roof));
     B.tri([[x-sign*w/2,e,d+sign*l/2],[x+sign*w/2,e,d+sign*l/2],[x,high,d+sign*l/2]],[[0,0],[w,0],[w*.5,w*.65]],[0,0,sign],c,stone);
     const wall=x+sign*w*.5;
     block(wall,d,.56,l+.29,e-1.11,e-.93,base);
     block(wall,d,.625,l+.49,e-.81,e-.73,trim);
     for(const end of [-1,1]){
       const z0=d+end*(l*.5-.143);
       block(wall,z0,.42,.64,h,e,base);
       block(wall,z0,.55,.75,e-1.12,e-.46,trim);
     }
     block(x,d+sign*l*.5,w+.24,.36,e-.57,e-.12,base);
     block(x,d+sign*l*.5,w*.13,.43,e+.06,e+.44*w,ink,GLASS);
     block(x,d+sign*l*.5,.14,.49,e+.06,e+.46*w,base);
     const front=street&&x*sign<0;
     block(u,d,.226,l+1.292,e-.226,e+.062,oak,WOOD);
     if(front){
       for(let j=-6;j<=6;j++)block(wall+sign*.35,d+j*1.031,.78,.194,e-.399,e-.091,oak,WOOD);
       // A low planked shopfront and a taller residential floor. The windows
       // sit between the awning rail and the roof instead of behind the door.
       const row=Math.max(h+3.32,e-3.86);
       for(const q of [-4.56,-1.5,1.5,4.56])bay(wall,d+q,row,sign,row-h>4.1);
       // Leave the old gate straps exposed beside the grocer’s door.
       for(const q of [-4.56,-1.5,1.23]){
         const a=d+q*Math.sign(bayOffset(x,d));
         if(x<0&&Math.abs(a+138)<2.8)continue;
         block(wall+sign*.042,a,.105,1.53,h+1.03,h+2.4,oak,WOOD);
         block(wall+sign*.099,a,.032,1.314,h+1.16,h+2.27,ink,GLASS);
         block(wall+sign*.141,a,.103,.083,h+1.16,h+2.28,oak,WOOD);
         block(wall+sign*.147,a,.107,1.32,h+1.804,h+1.876,oak,WOOD);
         for(const k of [-1,1]){
           const t=a+k*1.025;
           block(wall+sign*.144,t,.115,.584,h+1.091,h+2.372,x<0?jade:blue,WOOD);
           for(const v of [1.19,2.17])block(wall+sign*.209,t,.046,.603,h+v,h+v+.064,oak,WOOD);
         }
         block(wall+sign*.111,a,.411,1.82,h+.9,h+1.049,trim);
         block(wall+sign*.125,a,.31,1.86,h+2.399,h+2.56,base);
       }
       for(const q of [-5.95,-3.03,.03,3.07,5.97]){
         block(wall+sign*.041,d+q,.201,.19,h+.42,e-.4,base);
         block(wall+sign*.115,d+q,.238,.255,row-.29,row+.18,trim);
       }
       block(wall,d,.571,l+.08,row-.41,row-.253,trim);
       for(const [lo,hi] of [[-l/2,2.73],[4.95,l/2]])block(wall,d+Math.sign(bayOffset(x,d))*(lo+hi)/2,.38,hi-lo,h,h+.574,base);
       continue;
     }
     if(!quay&&!mill&&sign===dir){
       if(keep||gallery||headland){
         const bays=Math.max(3,Math.floor(l/4.8)),pitch=(l-1.2)/bays;
         const bottom=level+CEILING+.38,rows=Math.floor((e-bottom-1)/4);
         for(let i=0;i<rows;i++){
           const tier=(e-bottom-1)/rows,y=bottom+i*tier;
           block(wall,d,.91,l+.13,y-.28,y+.02,base);
           block(wall,d,1.07,l+.31,y+.02,y+.19,trim);
           for(let j=0;j<bays;j++){
             const z=d+(j-(bays-1)/2)*pitch;
             const a=wall+sign*.11,w=pitch*.53;
             block(a,z,.28,w,y+.24,y+tier-.46,base);
             block(a+sign*.11,z,.21,w*.83,y+.39,y+tier-.67,ink,GLASS);
             block(a+sign*.18,z,.22,.18,y+.35,y+tier-.54,trim);
             if(!i)block(wall,z+pitch/2,1.1,.64,y,e-.91,trim);
           }
         }
       }
       continue;
     }
     block(wall,d,.38,l+.07,h,h+Math.min(1,(e-h)*.15),base);
     for(let j=1;j<=(e-h)/5;j++){
       const y=e-j*4.7;
       if(y<h+.6)break;
       block(wall,d,.52,l+.29,y-.19,y+.05,base);
       block(wall,d,.59,l+.41,y+.05,y+.19,trim);
       if(y>h+3.6)for(let k=1;k<l/4;k++){
         const z=d-l/2+k*4;
         block(wall,z,.26,1.54,y-3.14,y-.63,base);
         block(wall,z,.29,1.18,y-2.99,y-.76,ink,GLASS);
         block(wall,z,.346,.12,y-2.99,y-.76,rand()<.4?base:trim,STONE);
         block(wall,z,.38,1.28,y-1.79,y-1.68,trim);
       }
     }
     for(let k=1;k<l/3;k++){
       const zz=d-l/2+k*3;
       block(x+sign*w/2,zz,.19,1,e-3.5,e-.94,ink,GLASS);
       block(x+sign*w/2,zz,.24,.12,e-3.5,e-1.05,base,WOOD);
       block(x+sign*w/2,zz,.26,1,e-2.15,e-2,base);
     }
   }
 }
 // A ribbed passenger boat, or the broad work barge with an open hold.
 // The sheer, chines and upturned stem are continuous over all twelve ribs.
 function boat(x:number,d:number,y:number,size:number,dye:number[],cargo=false){
   const L=(cargo?8:5.7)*size, W=(cargo?2.55:1.48)*size;
   const shape=(v:number,side:number,k:number)=>[x+side*W*(1-Math.abs(v)**(cargo?5:2.3)*.96)*(.6+k*.4),y+size*(.56*v**4-.52+1.16*k),d+v*L];
   for(let i=0;i<12;i++){
     const u=i/6-1,v=u+1/6;
     for(const side of [-1,1])for(const [a,b,c] of [[0,.64,oak],[.64,.87,dye],[.87,.93,trim],[.93,1,oak]] as const){
       const n=side*(u+v)*.25;
       B.quad([shape(u,side,a),shape(v,side,a),shape(v,side,b),shape(u,side,b)],[[0,0],[L/6,0],[L/6,b-a],[0,b-a]],[side*.9,-.31,n*side],c,WOOD);
     }
     B.quad([shape(u,-1,.55),shape(v,-1,.55),shape(v,1,.55),shape(u,1,.55)],[[0,0],[L/6,0],[L/6,W*2],[0,W*2]],[0,1,0],oak,6);
   }
   body.add(s+x,z+d,W*1.5,L*1.65,y-.52*size,y+.19*size,false,true);
   for(let i=-2;i<=2;i++){
     const u=i*.29,zz=d+u*L;
     if(!cargo)block(x,zz,1.82*W*(1-u*u),.31*size,y+.31*size,y+.42*size,oak,WOOD);
     else{
       // The bow narrows below the gunwale. Size both blocks to the
       // usable beam at the outer edge of this load, not at midships.
       const half=W*(1-.96*(Math.abs(u)+.13)**5)*.81;
       for(const k of [-1,1])block(x+k*half*.48,zz,half*.88,L*.26,y+.12*size,y+size*(.84+(i%2)*.21),i%2?base:chalk,stone,true);
     }
   }
   for(const k of [-1,1])block(x,d+k*L,.19*size,.19*size,y,y+size*1.4,dye,WOOD);
   if(cargo)return;
   const mz=d-1.6*size;
   block(x,mz,.15*size,.18*size,y,y+7.82*size,oak,WOOD);
   block(x+.18*size,mz,4.65*size,.14*size,y+6.94*size,y+7.08*size,oak,WOOD);
   // A square sail reefed on one side, with a contrasting panel sewn into it.
   for(let j=0;j<8;j++)for(let k=0;k<5;k++){
     const corner=(a:number,b:number)=>[x+size*((a/8-.5)*(4.33-1.72*b/5)+.16+.52*b/5),y+size*(7-b*(.82-.022*a)),mz+size*(.08+.54*Math.sin(b*Math.PI/5))];
     B.quad([corner(j,k),corner(j+1,k),corner(j+1,k+1),corner(j,k+1)],[[0,0],[.52,0],[.52,.82],[0,.82]],[0,-.22*Math.cos(k*.7),.97],j===1||j===2||k===4?dye:trim,LINEN);
   }
 }
 function pier(x:number,d:number,y:number,l:number,w:number){
   block(x,d,w,l,y-.37,y,oak,6,true,true);
   for(let j=0;j<=l/6;j++)for(const k of [-1,1]){
     const u=x+k*(w*.5-.14),v=d-l*.5+j*6;
     block(u,v,.29,.29,y-22,y+.53,oak,WOOD,true);
     block(u,v,.34,.34,y+.34,y+.43,base,WOOD);
     if(j%4===0)block(u,v,.23,.23,y+.53,y+.88,gold,GLOW);
   }
 }
 function timberFrame(x:number,d:number,h:number,w:number,l:number){
   for(let j=0;j<4;j++){
     const v=d+l*(j/3-.5);
     for(const sign of [-1,1]){
       block(x+sign*w*.49,v,.38,.37,h-2,h+4.73,oak,WOOD,true);
       block(x+sign*w*.49,v,.56,.53,h+4.18,h+4.56,base);
       const end=x+sign*w*.56;
       B.rake(end,h+4.6,x,h+7.62,v-.14,v+.14,.38,oak,WOOD);
       body.stairs(true,z+v,s+end,s+x,.28,h+4.6,h+7.62,0,h+4.22,.38);
     }
     block(x,v,w+.51,.41,h+4.45,h+4.78,oak,WOOD,true);
     block(x,v,.33,.34,h+4.76,h+7.5,oak,WOOD);
   }
   block(x,d,.52,l+1,h+7.32,h+7.72,oak,WOOD,true);
   for(const sign of [-1,1])block(x+sign*w*.5,d,.31,l+.5,h+4.32,h+4.64,oak,WOOD);
 }
 function logStack(x:number,d:number,h:number){
   block(x,d,3.6,8.7,h-1.2,h+.27,base,WOOD,true);
   for(let k=0;k<4;k++)for(let j=0;j<5-k;j++){
     // Stagger tangent courses. A shared cuboid formerly stopped short
     // of the longest ends and filled the air over the two shoulders.
     const r=.34,u=x+(j-(4-k)*.5)*2*r,y=h+.27+r+k*r*Math.sqrt(3),len=4.45+rand()*.58;
     body.add(s+u,z+d,r*2,len*2,y-r,y+r,false,false,r*(1-Math.SQRT1_2));
     const mark=(len-4.45)/.58;
     const grain=(q:number)=>[r*Math.cos(q),r*Math.sin(q)];
     const p=(q:number,side:number)=>[u+grain(q)[0],y+grain(q)[1],d+side*len];
     const cut=2*Math.PI/12;
     for(let i=0;i<12;i++){
       const a=i*cut,b=a+cut;
       B.quad([p(a,-1),p(b,-1),p(b,1),p(a,1)],[[r*a,0],[r*b,0],[r*b,2*len],[r*a,2*len]],
         [Math.cos(a+cut/2),Math.sin(a+cut/2),0],oak,WOOD,mark);
       // A thin outer rind wraps the cut. The pith shares one
       // continuous chart across all wedges, on both ends.
       for(const side of [-1,1]){
         const end=d+side*len,axis=[0,0,side];
         const sa=.926+.022*Math.sin(a*3+mark*11),sb=.926+.022*Math.sin(b*3+mark*11);
         const inner=(t:number,k:number)=>[u+r*k*Math.cos(t),y+r*k*Math.sin(t),end];
         const l=inner(a,sa),v=inner(b,sb);
         const la=[l[0]-u,l[1]-y],vb=[v[0]-u,v[1]-y];
         B.quad([p(a,side),p(b,side),v,l],[grain(a),grain(b),vb,la],axis,oak,ENDGRAIN,mark);
         B.tri([l,v,[u,y,end]],[la,vb,[0,0]],axis,[.47,.258,.122],ENDGRAIN,mark);
       }
     }
   }
 }
 function bench(x:number,d:number,h:number,face:1|-1=1){
   body.benches.push({s:s+x,z:z+d,h:h+.53,face});
   block(x,d,3.21,.59,h+.42,h+.53,oak,JOINERY,true);
   block(x,d-.27*face,3.21,.078,h+.75,h+1.19,oak,JOINERY,true);
   for(const k of [-1,1]){
     block(x+k*1.29,d,.16,.54,h-.3,h+.43,base);
     block(x+k*1.29,d-.28*face,.16,.16,h,h+1.24,oak,WOOD);
   }
   for(let j=0;j<6;j++)block(x-.26+j*.1,d-.224*face,.031,.02,h+.837,h+1.04-(j%3)*.041,gold,METAL);
 }
 // Road wards share a roof and a blue pennant. Each carpenter cuts a different
 // inlay on the backboard. The bench faces the road, clear of the lane.
 function refuge(p:Place){
   const x=-2.83,y=floor(p.s+x,p.z),e=y+2.56;
   bench(x,0,y);
   for(const k of [-1,1]){
     const u=x+k*1.82;
     block(u,-.36,.207,.207,y-1,e+.28,oak,WOOD,true);
     block(u,-.36,.367,.367,y-1,y+.41,base,stone,true);
     block(u,-.36,.303,.303,e-.31,e-.18,trim,WOOD);
     block(u,-.22,.173,2.23,e-.16,e+.04,oak,WOOD);
     const a=x-k*2.36,b=x+k*2.36,d=-.22+k*1.36;
     const roof=[[a,e+.82,-.22],[a,e,d],[b,e,d],[b,e+.82,-.22]];
     const uv=[[0,1.59],[0,0],[4.72,0],[4.72,1.59]];
     body.stairs(false,s+x,z+d,z-.22,4.72,e,e+.82,0,e-.092,.092);
     B.quad(roof,uv,[0,.856,.516*k],slate,ROOF+24);
     B.quad(roof.map(([u,h,z])=>[u,h-.092,z]).reverse(),uv,[0,-.856,-.516*k],oak,WOOD);
     block(x,d,4.85,.12,e-.15,e+.025,oak,WOOD);
     for(const side of [-1,1]){
       const q=x+side*2.36,edge=[[q,e-.095,d],[q,e,d],[q,e+.82,-.22],[q,e+.725,-.22]];
       B.quad(side===k?edge.reverse():edge,[[0,0],[0,.1],[1.59,.1],[1.59,0]],[side,0,0],oak,WOOD);
     }
   }
   block(x,-.22,4.96,.16,e+.72,e+.9,slate,ROOF+24);
   block(x,-.36,4.24,.32,e-.21,e+.02,oak,WOOD);
   block(x,-.39,3.58,.104,y+1.29,y+2.31,blue,WOOD,true);
   for(const h of [1.29,2.31])block(x,-.35,3.55,.145,y+h-.04,y+h+.04,oak,WOOD);
   // Shallow strips in the vertical plane. Heights are relative to the board.
   function stroke(a:number,b:number,c:number,d:number,w=.048,col=trim,depth=0){
     const l=Math.hypot(c-a,d-b),u=(d-b)*w/(2*l),v=(a-c)*w/(2*l);
     B.quad([[a+u,b+v],[c+u,d+v],[c-u,d-v],[a-u,b-v]].map(([s,h])=>[x+s,y+1.8+h,-.327+depth]),
       [[0,0],[l,0],[l,w],[0,w]],[0,0,1],col,WOOD);
   }
   function oval(u:number,v:number,r:number,h:number,col=trim){
     for(let i=0;i<12;i++){
       const a=i*Math.PI/6,b=a+Math.PI/6;
       stroke(u+r*Math.cos(a),v+h*Math.sin(a),u+r*Math.cos(b),v+h*Math.sin(b),.055,col);
     }
   }
   switch(shelters[p.id].inlay){
     case 'wings':for(const k of [-1,1]){stroke(0,-.22,k*.41,.21,.11);stroke(k*.41,.21,k*.91,.14,.088);}stroke(.22,-.12,.08,.06,.102,silk,.01);break;
     case 'nests':oval(0,-.04,.59,.174);stroke(-.43,-.03,.1,.24,.076,silk,.01);stroke(.1,.24,.41,.12,.076,silk,.01);break;
     case 'stones':for(const k of [-1,1])oval(0,.161*k,.532,.124);stroke(0,-.35,0,.35,.067,gold,.01);break;
     case 'loaves':for(let j=0;j<6;j++)oval((j-2.5)*.45,0,.17,.111,gold);break;
     case 'fork':stroke(0,-.33,0,.01,.105,jade);for(const k of [-1,1])stroke(0,0,k*.43,.33,.089,jade);break;
     case 'tally':for(const k of [-3,-1,1,3])stroke(k*.15,-.27,k*.15,.27,.072);stroke(-.61,-.3,.61,.3,.062,gold,.01);break;
     case 'gate':for(const k of [-1,1]){stroke(.05*k,-.29,.05*k,.29);stroke(.05*k,.29,k*.44,.29);stroke(k*.44,.29,k*.44,-.29);}break;
     case 'ford':stroke(-.95,-.21,.95,.21,.117,jade);for(const k of [-1,0,1])stroke(.24*k-.08,.26,.24*k+.08,-.26,.044,trim,.01);break;
     case 'honey':for(let j=0;j<5;j++)stroke(-.45+j*j*.018,j*.124-.23,.45-j*j*.018,j*.124-.23,.089,gold);break;
     case 'level':stroke(-.85,.17,.85,.17,.098,jade);stroke(-.45,-.17,.45,-.17,.098,gold);break;
     case 'runners':for(const b of [-.16,.16]){stroke(-.79,b,.63,b,.077);stroke(.63,b,.79,b+.133,.077);}break;
   }
 }
 // Crownbridge: a pair of river arches, bridge streets, an elevated aqueduct
 // and a village market on the natural pillar. Keep a clear axial passage.
 at(12800,0);
 for(const sign of [-1,1]){
   const mid=sign*136;
   arch(0,mid,170,32,164,97,270.2,44);
   // A 34 m chord rises through the plank floors at the shop doors.
   // Keep one continuous support but bend the paving at each 4.25 m seam.
   for(let j=0;j<8;j++)block((j-3.5)*4.25,mid,4.25,179,269.8,272.15,trim);
   body.add(s,z+mid,34,179,269.8,272.15,false,true);
   for(const side of [-1,1]){
     block(side*16.48,mid,1.05,179,272.1,273.45,trim,stone,true);
     // The arcade is open in front of a recessed, sheltered backing.
     block(side*16.08,mid,.22,175,261.6,269,[.157,.122,.089]);
     block(side*16.76,mid,1.57,179,268.84,269.44,base);
     block(side*16.89,mid,1.76,179,269.44,269.84,trim);
     for(let k=0;k<9;k++){
       const a=mid-80+k*20;
       // Stop at the arch extrados, including near the crown.
       const rib=97*.074,heel=164+(97+rib)*Math.sqrt(1-((a-mid)/(85+rib))**2);
       if(heel<260.4)block(side*16.56,a,1.44,1.78,heel-.24,260.4,base);
       if(k%3!==0)hall(side*11.4,a,7.6,13.85,272.13,279.55+rand()*3.45,side<0?chalk:[.48,.36,.24],k%2?slate:jade);
       else banner(side*7.5,a,272.14,8.4,sign>0?blue:silk);
       if(k%3){
         porch(side*7.59,a+bayOffset(side,a),272.15,-side);
         if(side<0)awning(-7.58,a-1.21,272.15,6,1,[silk,jade,blue,gold][(k+(sign>0?1:0))%4]);
         for(const q of [-1,1]){
           block(side*7.5,a+q*6.53,.68,.7,272.08,278.13,base);
           block(side*7.5,a+q*6.53,.87,.84,275.48,275.8,trim);
         }
         block(side*7.25,a+5.55,.99,.16,275.36,275.5,oak,WOOD);
         lantern(side*6.84,a+5.55,274.59);
       }
     }
   }
   for(let k=0;k<=11;k++){
     const a=mid-88+k*16;
     block(5.5,a,3,3,272.12,289,trim,stone,true);
     if(k<11)arch(5.5,a+8,13.2,2.85,281,6.4,289,10);
   }
   block(5.5,mid,3.65,180,288.9,290.6,base,stone,true,true);
   block(5.5,mid,2,180,290.59,290.67,[.074,.24,.245]);
   for(const side of [-1,1]){
     // Piers continue all the way into the living rock. The low walks let
     // people stand below the inhabited street, inside its silhouette.
     for(const end of [51,211]){
       const a=sign*end;
       block(side*11,a,14,24,143,266,base,stone,true);
       block(side*11,a,15,15,161,168,trim);
       block(side*15.6,a,6.6,6.7,148,244,chalk,stone,true);
     }
     for(let i=0;i<16;i++){
       const a=sign*(57.5+10.45*i),y=265;
       block(side*17.3,a,.74,.81,y-3.42,y+3.97,chalk);
       block(side*17.3,a,1.03,1.23,y-1.56,y-1.22,trim);
       arch(side*17.3,a+sign*5.23,9.77,.76,y-1.23,3.45,268.85,6);
     }
     block(side*17.2,mid,3.5,174,260.4,261.6,base,stone,true,true);
     block(side*18.69,mid,.49,171,261.58,262.72,trim,stone,true);
   }
   // Pairs of thin buttresses divide the dam into sluice bays.
   for(let k=0;k<7;k++){
     const d=sign*(12+22*k);
     block(199,d,23,22,144,264,base,stone,true,true);
     block(185,d,9,5,146,268,trim,stone,true);
     block(187,d+8,3,8,157,238,ink,WOOD);
   }
 }
 // Cut each stair landing to its actual storehouse apron. Their
 // centres vary by lot; a fixed length left two paving faces on top.
 const aprons:number[]=[];
 for(let j=-3;j<=3;j++){
   const d=j*13,x=-88+rand()*2, y=245-Math.abs(j)*6;
   block(x+8,d,36,15,139,y,base,stone,true);
   block(x+8,d,36.75,15.73,y-.6,y+.81,trim,stone,true,true);
   hall(x-2,d,10,13,y+1,y+13+rand()*9,chalk,j%2?jade:slate);
   aprons[j+3]=x-11.5;
   block(x-9,d,5,6,y-.9,y+.87,trim,stone,true,true);
   block(x-10.3,d,2.4,4,140,y-.9,base,stone,true);
   for(let k=0;k<4;k++)block(x-11.55,d,1.1,4.73,y-16*k-3,y-16*k-2,trim);
 }
 // Low trading houses face one another across the public way.
 hall(23,0,21,45,271.8,279.8,chalk,jade);hall(-24,0,22,40,271.8,281);
 for(const k of [-1,1]){
   walk(32,k*39,47,10,272.13);
   for(const x of [13,31,51])block(x,k*39,3,6,149,271.22,base,stone,true);
   rail(55.25,k*39,.35,10,272.13);
   for(const a of [-1,1])rail(32,k*39+a*4.8,46,.27,272.13);
   bench(50,k*39,272.13);
 }
 for(let k=0;k<5;k++)block(0,(k-2)*18,17,18,271.55,272.13,trim,stone,true,true);
 // The west front is an inhabited descent from the charter hall to the
 // receiving quay. Each screen is set back, so that the roofs of the one
 // below form a walk. A river pilot can recognise the gilt radial window.
 const grey=[.29,.277,.243],sand=[.485,.389,.277],patina=[.059,.145,.144];
 function rose(x:number,d:number,y:number,r:number){
   const p=(a:number,f:number,u:number)=>[x-u,y+r*Math.sin(a)*f,d+r*Math.cos(a)*f];
   // One continuous field of coloured panes sunk behind the limestone.
   // The radial ribs return to the wall. The inner bevel catches light
   // from below as the sun moves along the river.
   // Resolve the projecting rose in horizontal chords; leave
   // the outside corners of the gable clear.
   for(let j=-12;j<12;j++){
     const half=r*Math.sqrt(1.092**2-((j+.5)*1.092/12)**2);
     B.bearing(x-.19,d,.38,2*half,y+j*r*1.092/12,y+(j+1)*r*1.092/12);
   }
   const n=80,point=(a:number,t:number)=>[.5+.5*Math.cos(a)*t,.5+.5*Math.sin(a)*t];
   const moulding=[[.109,.147,.27,gold,METAL],[.369,.425,.224,trim,stone],
     [.844,.88,.16,gold,METAL],[.963,1.038,.38,trim,stone],[1.038,1.092,.21,sand,stone]] as const;
   for(let j=0;j<n;j++){
     const a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n,m=(a+b)*.5;
     B.tri([p(0,0,0),p(a,1,0),p(b,1,0)],[[.5,.5],point(a,1),point(b,1)],[-1,0,0],ink,ROSE);
     for(const [lo,hi,t,c,mat] of moulding){
       const u=r*m*hi,width=(hi-lo)*r,run=r*(b-a)*hi;
       const q=j%2===0||mat===METAL?c:c.map(t=>t*.938);
       B.quad([p(a,lo,t),p(a,hi,t),p(b,hi,t),p(b,lo,t)],
         [[u,0],[u,width],[u+run,width],[u+run,0]],[-1,0,0],q,mat);
       for(const k of [-1,1]){
         const f=k===1?hi:lo,A=k===1?a:b,D=k===1?b:a;
         const seat=hi>1.08&&k>0?-1.012:0;
         B.quad([p(A,f,seat),p(D,f,seat),p(D,f,t),p(A,f,t)],[[u,0],[u+run,0],[u+run,t],[u,t]],
           [0,k*Math.sin(m),k*Math.cos(m)],q,mat);
       }
     }
   }
   for(let i=0;i<12;i++){
     const a=i*Math.PI/6;
     const spoke=(y:number,t:number,k:number)=>p(a+.123*k/(y*r),y,t);
     const points=[spoke(.127,.288,-1),spoke(.983,.288,-1),spoke(.983,.288,1),spoke(.127,.288,1)];
     B.quad(points,[[0,0],[0,.856*r],[.246,.856*r],[.246,0]],[-1,0,0],trim,stone);
     for(const k of [-1,1]){
       const y=k>0?.983:.127,z=k>0?.127:.983;
       B.quad([spoke(y,0,k),spoke(z,0,k),spoke(z,.288,k),spoke(y,.288,k)],
         [[0,0],[0,.856*r],[.288,.856*r],[.288,0]],[0,k*Math.cos(a),-k*Math.sin(a)],sand,stone);
     }
   }
 }
 // A pointed arch with recessed glass and a pierced stone surround.
 function lancet(x:number,d:number,b:number,w:number,h:number){
   const y=b+h-w*.75,draw=(u:number,r:number,c:number[],mat:number)=>{
     const p=(v:number,t:number)=>[x-u,t,d+r*v];
     B.quad([p(-1,b),p(1,b),p(1,y),p(-1,y)],[[0,0],[w,0],[w,h],[0,h]],[-1,0,0],c,mat);
     B.tri([p(-1,y),p(1,y),p(0,y+1.77*r)],[[0,h],[w,h],[w/2,h+1.77*r]],[-1,0,0],c,mat);
   };
   // The belfry repeats these on four rotated fronts. Its street
   // origin is not the origin of a window in the upper builder frame.
   B.bearing(x-.16,d,.32,w*1.26,b,y);
   const trimBox=(u:number,W:number,D:number,lo:number,hi:number)=>
     B.solidBox(u-W/2,u+W/2,lo,hi,d-D/2,d+D/2,trim,stone);
   draw(.14,w*.63,trim,stone);draw(.27,w*.51,ink,METAL);draw(.31,w*.445,[.072,.118,.147],GLASS);
   trimBox(x-.37,.21,w*.059,b,y+w*.64);
   trimBox(x-.39,.27,w*.92,y-w*.17,y-w*.08);
   trimBox(x-.31,.84,w*1.47,b-.41,b+.06);
 }
 // The council chamber has a gable perpendicular to the lower halls.
 block(-61,0,39,45,251,272.21,sand,stone,true,true);
 block(-61,-24,7,4.5,244,272.21,trim,stone,true,true);
 shop(B,body,house.s,house.z,-Math.PI/2,39,45,house.h,272.21,.657,'council',sand,stone);
 B.at(s,z,Math.PI/2);
 block(-61,0,39,45,house.h+CEILING,285.35,sand,stone,true,true);
 charterFront(B,body,s,z);
 for(const k of [-1,1]){
   lantern(-61+k*2.62,-23.88,274.86);
   block(-61+k*2.62,-23.68,.451,.85,274.75,274.867,patina,METAL);
   const v=k*23.8;
   // One pitched contact per half, including the projecting copper eaves.
   // A long chord dips through the walking plane; bend the skin with it.
   body.stairs(false,s-61,z+v,z,44,285.3,295,0,285.15,.15);
   body.stairs(false,s-61,z+k*22.5,z,40.26,285.3+9.7*1.3/23.8,295,0,285.3);
   // Fold the actual roof skin, including the underside and the drip
   // edge. Mirror the seam coordinates at the ridge, not the weathering.
   const profile=[[0,0]];
   for(let i=0;i<=50;i++){
     const u=(44-50*COPPER_PAN)/2+i*COPPER_PAN;
     profile.push([u-.029,0],[u-.009,.035],[u+.009,.035],[u+.029,0]);
   }
   profile.push([44,0]);
   for(let i=1;i<profile.length;i++){
     const [l,a]=profile[i-1],[r,b]=profile[i],x=-61+k*(l-22),u=-61+k*(r-22);
     const dy=(b-a)/(r-l),w=Math.hypot(dy,1,9.7/23.8);
     const L=l-(44-50*COPPER_PAN)/2,R=r-(44-50*COPPER_PAN)/2;
     B.quad([[x,285.15,v],[u,285.15,v],[u,285.3+b,v],[x,285.3+a,v]],[[l,0],[r,0],[r,.15+b],[l,.15+a]],[0,0,k],gold,METAL);
     B.quad([[x,285.15,v],[x,294.85,0],[u,294.85,0],[u,285.15,v]],[[l,0],[l,25.702],[r,25.702],[r,0]],[0,-.925,-k*.38],base,stone);
     B.quad([[x,285.3+a,v],[u,285.3+b,v],[u,295+b,0],[x,295+a,0]],[[L,0],[R,0],[R,25.702],[L,25.702]],
       [-k*dy/w,1/w,k*9.7/23.8/w],patina,sheet,0,k>0?.27:.86);
   }
   for(const side of [-1,1]){
     const x=-61+side*22;
     B.quad([[x,285.15,v],[x,285.3,v],[x,295,0],[x,294.85,0]],[[0,0],[0,.15],[25.7,.15],[25.7,0]],[side,0,0],gold,METAL);
   }
   const end=-61+k*20,cap=285.15+9.7*1.3/23.8;
   B.box(end-.13,end+.13,285.3,cap,-22.5,22.5,sand,stone,true);
   B.tri([[end+k*.13,cap,k*22.5],[end+k*.13,cap,-k*22.5],[end+k*.13,294.85,0]],[[0,0],[45,0],[22,10]],[k,0,0],sand,stone);
   for(let j=0;j<4;j++){
     const d=k*(4+j*5.46);
     block(-81.8,d,3.24,1.48,245,281,trim,stone,true);
     block(-82,d,3.75,1.86,281,282.46,sand);
   }
   for(const j of [0,1,2])lancet(-80.75,k*(2.31+j*4.4),267.6,2.63,14);
 }
 rose(-81.4,0,288.8,3.36);
 block(-80.8,0,1.44,44,284.2,284.94,trim);
 // House of the Eight. A public bell, visible through four openings,
 // not a defensive keep. Its plinth cuts into both slopes of the roof.
 block(-61,0,21,21,290,303,sand,stone,true);
 for(const k of [-1,1]){
   const x=-61+k*9.2;
   for(const u of [-9.2,9.2]){
     block(x,u,3.38,3.38,289,319,base,stone,true);
     block(x,u,3.65,3.65,302,304,trim,stone,true);
     block(x,u,3.56,3.56,311,312,trim,stone,true);
     shaft(x,u,1.07,320,325,trim,true);
     taper(x,u,1.34,.15,325,328,patina,8);
     body.add(s+x,u,1.55,1.55,325,328,true);
   }
   vault(B,x,0,15.1,3.14,311,6,319,14);
   B.at(s-61,k*9.2,0);
   vault(B,0,0,15.1,3.14,311,6,319,14);
   B.at(s,z,Math.PI/2);
 }
 for(const y of [302,318.9]){
   block(-61,0,23,23,y,y+.84,trim,stone,true,true);
   block(-61,0,23.33,23.33,y+.84,y+1.12,patina,sheet,true);
 }
 for(let face=0;face<4;face++){
   B.at(house.s,house.z,face*Math.PI/2);
   seal(B,-10.54,298.5,0,2.81);
   for(const k of [-1,1])lancet(-10.52,k*5.61,295,1.64,5.87);
 }
 B.at(s,z,Math.PI/2);
 // Bell mouth, turned shoulders, yoke and clapper.
 block(-61,0,1.4,17,316.9,318.4,oak,WOOD,true);
 shaft(-61,0,.33,304.9,318.9,base,true);
 shaft(-61,0,.76,304.5,305.5,gold,true);
 for(const [b,t,r,a] of [[306,306.6,3.8,3.7],[306.6,308,3.7,2.54],[308,314,2.54,1.85],[314,315.1,1.85,.71],[315.1,317,.71,.62]]){
   taper(-61,0,r,a,b,t,b===306||b===314?gold:patina,16);
   body.add(s-61,0,2*r,2*r,b,t,true);
 }
 for(const [b,t,r,a] of [[320,321.1,15.2,13],[321.1,327,13,6],[327,327.6,6,6],[327.6,333,6,.34]]){
   taper(-61,0,r,a,b,t,b===327?gold:patina,8);
   for(let j=0;j<6;j++){
     const w=2*(r+(a-r)*j/6);
     body.add(s-61,0,w,w,b+(t-b)*j/6,b+(t-b)*(j+1)/6,true);
   }
 }
 banner(-61,0,332.8,6,blue);
 for(let j=0;j<3;j++){
   const x=-149+j*17,top=170+j*24,w=104-j*9,b=top-24;
   block(x+28,0,56,w,137,top,grey,stone,true,true);
   block(x+24,0,49.35,w+2,top-.64,top+.31,trim,stone,true,true);
   block(x-.5,0,1.25,w,b+4,b+5.16,trim);
   for(let q=-5;q<=5;q++){
     const d=q*(w/11);
     if(j===0&&q===0){lancet(x,d,b+4,6.7,16);continue;}
     lancet(x,d,top-16.45,3.63,13.6);
     const atWalk=j!==0||Math.abs(Math.abs(d-w/22)-43.3)<3.8;
     block(x-1.2,d-w/22,3.15,1.9,b,atWalk?top-.68:top+1.76,base,stone,true);
     block(x-1.2,d-w/22,3.61,2.37,top-.71,top+.45,trim);
     if(atWalk)block(x-1.2,d-w/22,2.95,1.72,top-1.78,top-1.37,trim);
     else block(x-1.2,d-w/22,2.95,1.72,top+1.78,top+2.44,trim);
   }
   for(const k of [-1,1]){

     if(j!==0)hall(x+7,k*21,10.57,30,top+.28,top+7.8,chalk,j===1?patina:slate);
     for(let q=0;q<3;q++){
       const z0=k*(9.17+q*12.5);block(x-1.45,z0,.42,3.3,top-10.7,top-.51,k>0?silk:blue,LINEN);
       block(x-1.69,z0,.16,3.41,top-9.78,top-9.42,gold,METAL);
     }
   }
 }
 // Emit only the exposed riser, never two opposing full-height walls
 // on the same plane. Keep the stone survey continuous across the run.
 function tread(across:boolean,centre:number,start:number,end:number,width:number,
   bottom:number,previous:number,top:number,c:number[],last:boolean){
   const side=Math.sign(end-start),a=width/2,run=Math.abs(end-start);
   const point=(u:number,y:number,v:number)=>across?[v,y,centre+u]:[centre+u,y,v];
   const normal=(u:number,v:number)=>across?[v,0,u]:[u,0,v];
   const u0=side*(across?-a:a),u1=-u0;
   const p=(u:number,v:number)=>point(u,top,v);
   // Unroll each slab along the exposed face. The same cut in the
   // quarry scan wraps around the bevel instead of restarting a wall
   // course on every riser. Keep the rear foundation in masonry.
   const seam=side*start, mark=across?B.saw(start,top,centre):B.saw(centre,top,start);
   // A worn nosing is one continuous cut, not a strip drawn over
   // the tread. Vary the cut by course without a per-frame sample.
   // Retain a wider, shallower bearing where the last stone keys into
   // the landing. A razor-thin high-contrast bevel aliases from above.
   const cut=Math.max(0,Math.min((last?.032:.016)+.003*Math.sin(start*6.71),run*.16,(top-previous)*.36));
   const drop=last?cut*.45:cut;
   const lip=start+side*cut,lower=top-drop;
   const bend=Math.hypot(cut,drop),edge=seam+cut-bend;
   B.quad([p(u0,lip),p(u1,lip),p(u1,end),p(u0,end)],
     [[0,seam+cut],[width,seam+cut],[width,seam+run],[0,seam+run]],[0,1,0],c,TREAD,0,mark);
   if(cut>0){
     const n=normal(0,-side*drop/bend);n[1]=cut/bend;
     B.quad([point(u0,lower,start),point(u1,lower,start),p(u1,lip),p(u0,lip)],
       [[0,edge],[width,edge],[width,seam+cut],[0,seam+cut]],n,c,TREAD,0,mark);
   }
   function riser(d:number,low:number,n:number){
     if(low>=top)return;
     const l=n===-side?u0:u1;
     const front=d===start,y=front?lower:top;
     const v=front?edge:y,b=v-(y-low);
     B.quad([point(l,low,d),point(-l,low,d),point(-l,y,d),point(l,y,d)],
       [[0,b],[width,b],[width,v],[0,v]],normal(0,n),c,front?TREAD:stone,0,front?mark:0);
   }
   riser(start,previous,-side);
   if(last)riser(end,bottom,side);
   for(const u of [-a,a]){
     const l=u===u0?end:start,r=u===u0?start:end;
     const n=normal(Math.sign(u),0);
     B.quad([point(u,bottom,l),point(u,bottom,r),point(u,lower,r),point(u,lower,l)],
       [[l,bottom],[r,bottom],[r,lower],[l,lower]],n,c,stone);
     if(cut>0){
       const a=l===start?lip:l,b=r===start?lip:r;
       B.quad([point(u,lower,l),point(u,lower,r),p(u,b),p(u,a)],
         [[l,lower],[r,lower],[b,top],[a,top]],n,c,stone);
     }
   }
 }
 // Open water landing. The first terrace is reached by two winding stairs.
 block(-155,0,17,51,137,153.12,grey,stone,true,true);
 for(const k of [-1,1]){
   pier(-163.45,15*k,153.23,18,4.53);
   body.stairs(false,s-153.15,z+k*2.08,z+k*(2.08+58*.68),4.95,153.18,170.31,58,148);
   for(let i=0;i<58;i++){
     const y=153.18+17.13*(i+1)/58;
     const d=k*(2.42+i*.68);
     tread(false,-153.15,d-k*.34,d+k*.34,4.95,148,i?y-17.13/58:148,y,chalk,i===57);
     // Stepped coping and square newels above the landing. Keep the centre
     // of the run clear; the two flights share the water-landing approach.
     block(-155.38,d,.54,.7,y-.32,y+.76,base,stone,true);
     block(-155.38,d,.66,.71,y+.74,y+.89,trim);
     if(i%8===0){
       block(-155.38,d,.73,.72,y-.36,y+1.19,base);
       block(-155.38,d,.89,.81,y+1.14,y+1.31,trim);
       if(i%16===0)lantern(-155.38,d,y+1.31);
     }
   }
   // The vaults under successive flights face the water. Each blind arch is
   // kept below the lowest tread above it, even at the foot of the stairs.
   for(let j=0;j<6;j++){
     const d=k*(12.1+j*5.14),spring=154.26+j*2.23;
     block(-155.657,d,.07,2.68,153.08,spring,ink,GLASS);
     voussoirs(-155.64,d,spring,1.34,-1,.323);
     block(-155.82,d,.21,.151,153.08,spring+1.32,base);
     for(const side of [-1,1]){
       block(-155.81,d+side*1.49,.39,.32,152.71,spring,trim);
       block(-155.8,d+side*1.49,.57,.49,spring-.19,spring,base);
     }
     block(-155.86,d,.65,3.81,152.88,153.18,base);
   }
   block(-148.65,k*43.33,13.6,4.32,137,170.31,trim,stone,true,true);
   for(let j=0;j<5;j++)block(-163.8,k*(2+4*j),.53,.54,152.7,155.03,oak,WOOD,true);
 }
 // A continuous switchback from the river landing to the eleven galleries.
 // Landings are level with their respective ledges. Keep each tread wider
 // than a boot, and stop the coping at the turns, not across the doors.
 function flight(x:number,d:number,end:number,lo:number,hi:number,width:number,across=false){
   // Public stairs should take a normal step. Keep a boot-length
   // going on steep returns, otherwise aim for an 18 cm rise.
   const count=Math.max(1,Math.min(Math.ceil((hi-lo)/.18),Math.floor(Math.abs(end-d)/.28)));
   const run=(end-d)/count;
   const origin=across?s:z;
   body.stairs(across,(across?z:s)+x,origin+d,origin+end,width,lo,hi,count,lo-.48);
   // The underside of a flight is visible from the return below.
   // Close it at the same height that stops the rising camera.
   const soffit=(u:number,v:number)=>across?[v,lo-.48,x+u]:[x+u,lo-.48,v];
   const half=width*.5*(across?-1:1)*Math.sign(run);
   B.quad([soffit(-half,d),soffit(half,d),soffit(half,end),soffit(-half,end)],
     [[0,0],[width,0],[width,Math.abs(end-d)],[0,Math.abs(end-d)]],[0,-1,0],base,stone);
   for(let i=0;i<count;i++){
     const p=d+(i+.5)*run,h=lo+(hi-lo)*(i+1)/count,l=Math.abs(run);
     tread(across,x,d+i*run,d+(i+1)*run,width,lo-.48,i?lo+(hi-lo)*i/count:lo-.48,h,i%5?chalk:trim,i===count-1);
     if(!across){
       block(x-width/2+.09,p,.18,l-.003,h,h+.96,base,stone,true);
       block(x-width/2+.09,p,.27,l-.003,h+.96,h+1.05,trim,stone,true);
     }else for(const side of [-1,1])block(p,x+side*(width/2-.09),l-.003,.18,h,h+.94,base,stone,true);
   }
 }
 function walk(x:number,d:number,w:number,l:number,h:number){
   block(x,d,w,l,h-.94,h,trim,stone,true,true);
   block(x,d,w-.19,l-.19,h-1.44,h-.94,base,stone,true,true);
 }
 function rail(x:number,d:number,w:number,l:number,h:number){
   // The parapet bears on the deck. Sinking it into the fascia
   // put two differently coloured faces on the same plane for 38 m.
   block(x,d,w,l,h,h+.97,base,stone,true);
   block(x,d,w+.095,l+.095,h+.97,h+1.08,trim,stone,true);
 }
 // Carry the stair loads into the previous terrace, leaving the landings
 // and the open lower passage clear beneath the upper return.
 for(const d of [-35,-25,-15,-5,5,15,25,35]){
   block(d>0?-136:-133.65,d,d>0?8.2:3.58,2.14,169.88,193.4,grey,stone,true);
   block(-116.8,d,4.7,2.07,194,217.5,grey,stone,true);
   block(-99.8,d,4.92,2.11,218,227.16,grey,stone,true);
 }
 for(const x of [-130,-122])block(x,0,2.64,3.3,194.12,217.45,base,stone,true);
 block(-140,0,2.84,3.4,169.95,193.42,base,stone,true);
 block(-137.25,-1.25,2.69,.9,194.31,217.41,base,stone,true);
 // The water stair finishes on the outer terrace at either end of the quay.
 // The first landing is entirely within the lower terrace cap.
 flight(-140,-37.5,-1.7,170.31,194.31,3.1);
 // Stop the cross landings at the side of the long walk, rather
 // than drawing two floors over the same square metres.
 walk(-138.685,0,5.83,3.4,194.31);
 // Stop the return walks at the edge of the terrace caps. The cap
 // itself carries the inboard half, including the rail at the turn.
 walk(-134.2225,-1.44,3.095,75.72,194.31);
 rail(-135.64,-20.4,.26,37.5,194.31);rail(-135.64,19,.26,34.6,194.31);
 rail(-133.22,-39,5,.28,194.31);
 for(const k of [-1,1])lantern(-135.64,k*22,195.39);
 walk(-135.7625,38,6.175,3.16,194.31);rail(-134.6,39.49,8.5,.25,194.31);
 flight(-137.25,36.48,1.72,194.31,218.31,2.93);
 walk(-128.675,0,20.25,3.44,218.31);
 rail(-138.61,-.02,.3,3.8,218.31);
 for(const k of [-1,1]){
   rail(-126.5,k*1.68,16,.22,218.31);
   walk(-117.1125,k*19,2.875,38,218.31);rail(-118.39,k*20,.27,36,218.31);
   rail(-115.9,k*37.83,5.27,.28,218.31);
   lantern(-118.39,k*19,219.39);
 }
 flight(0,-114,-102.28,218.31,227.87,3.1,true);
 function apronWalk(j:number,left:number,depth:number,h:number){
   const right=aprons[j+3];
   walk((left+right)*.5,j*13,right-left,depth,h);
 }
 // Outer passage goes to the ends; return by the rising inner stair.
 walk(-101.34,0,1.98,75,227.87);
 for(const k of [-1,1]){
   rail(-102.22,k*20.8,.18,38.4,227.87);
   apronWalk(3*k,-102.32,3,227.87);rail(-98,k*40.35,8.6,.22,227.87);
   for(let j=3;j>0;j--){
     const h=245.87-j*6;
     flight(-99.5,k*(j*13-1.45),k*((j-1)*13+1.45),h,h+6,1.86);
     if(j>1||k>0)apronWalk(k*(j-1),-100.43,2.9,h+6);
   }
 }
 // The chamber faces the south return, not a sheer drop above the water.
 walk(-61,-32.43,5.32,18.07,272.21);
 walk(-35.5,-43.58,55.75,4.23,272.21);
 rail(-63.46,-34,.34,22.87,272.21);rail(-58.54,-32,.34,18.72,272.21);
 rail(-35.52,-45.45,55.7,.32,272.21);rail(-46,-41.6,25.4,.28,272.21);
 for(const x of [-59,-52,-45,-38,-31])block(x,-43.58,2.52,3.44,216,271.1,base,stone,true);
 // Cross vaults use the same voussoirs as the water street. The local
 // rotation puts their spans parallel to the shore instead of the channel.
 function crossArch(x:number,d:number,span:number,depth:number,spring:number,rise:number,top:number){
   B.at(s+x,z+d,0);
   vault(B,0,0,span,depth,spring,rise,top,12);
   B.at(s,z,Math.PI/2);
 }
 // Paired abutments. The dark domes of the two water courts sit above
 // open colonnades and counterforts, one floor higher on the southern lip.
 at(12800,0);
 for(const k of [-1,1]){
   const x=-54,d=207*k,h=k>0?284:279;
   block(x,d,43,32,203,h,grey,stone,true,true);
   block(x,d,44,33,h-.66,h+.53,trim,stone,true,true);
   for(let j=-2;j<=2;j++){
     const u=x+j*9.1;
     block(u,d-16*k,3.05,4.7,195,h,grey,stone,true);
     block(u,d-17.9*k,3.52,4.8,195,h-16,base,stone,true);
     block(u,d-17*k,4.35,6.32,h-16,h-14.28,trim);
     if(j<2){
       crossArch(u+4.55,d-17*k,6.27,2.29,h-11,7.43,h-.55);
       block(u+4.55,d-16.1*k,5.95,.25,h-19,h-6,ink,GLASS);
     }
   }
   const roof=h+10;
   lanternRoom(B,body,s+x,z+d,11.68,h+.67,Math.PI/20,true);
   B.at(s,z,Math.PI/2);
   shaft(x,d,11.68,h+.67+CEILING,roof,chalk,true,24);
   for(let j=0;j<20;j++){
     const a=j*Math.PI/10,u=x+13.51*Math.cos(a),v=d+13.51*Math.sin(a);
     shaft(u,v,.51,h+.49,roof-2.43,trim,true,8);
     shaft(u,v,.8,roof-3.41,roof-2.39,sand,false,8);
     shaft(u,v,.94,h+.42,h+2.02,base,false,8);
     const px=Math.cos(a),pz=Math.sin(a);
     const edge=(w:number,y:number)=>[x+11.74*px-w*pz,y,d+11.74*pz+w*px];
     B.quad([edge(-1,h+4),edge(1,h+4),edge(1,roof-3),edge(-1,roof-3)],[[0,0],[2,0],[2,14],[0,14]],[px,0,pz],ink,GLASS);
   }
   taper(x,d,15.1,14.48,roof-2.47,roof,base,24);
   for(let j=0;j<6;j++){
     const angle=j*Math.PI/12,next=angle+Math.PI/12;
     taper(x,d,14.6*Math.cos(angle),Math.max(.34,14.6*Math.cos(next)),roof+10.3*Math.sin(angle),roof+10.3*Math.sin(next),patina,24);
   }
   shaft(x,d,.66,roof+10,roof+11.9,gold,false,8);
   // Descending vaulted flank beside the two monumental stairs.
   for(let j=0;j<3;j++){
     const f=-120+17*j,width=52-j*4,y=170+j*24;
     const v=k*(width+.38);
     for(let i=-1;i<=1;i++){
       const u=f+i*7.4;
       block(u,v,1.11,2.44,y-23,y+.43,base);
       if(i<1){
         block(u+3.7,v,5.7,.56,y-16.42,y-4.9,ink,GLASS,true);
         crossArch(u+3.7,v,6.51,2.04,y-9.6,5.14,y);
       }
     }
   }
 }
 // A single royal skyline. Buttressed watch chambers step up to the
 // paired east beacons; leave the westward approach to the well open.
 at(seat.s,seat.z);
 palace(B,body,flight,bench);
 for(const k of [-1,1]){
   for(const [x,d,r,height] of court.towers){
     const stagger=x===164&&k<0?10:0;
     spire(x,k*d,r,seat.h-17,height-stagger,k>0?jade:slate);
   }
   // The eastern towers grow from the same battered rear wall.
   for(let j=0;j<6;j++){
     const d=k*(1.5+3*j),h=seat.h+20+j*.85;
     block(162,d,6,3,seat.h-16,h,base,stone,true);
     block(162,d,6.55,3,h,h+.66,trim,stone,true);
     block(162,d,6.8,1.6,h+.66,h+2.17,chalk,stone,true);
     if(j%3!==0)block(165,d,.64,1.06,seat.h+3,seat.h+13,ink,GLASS);
     if(j%3===0)block(165,d,2.8,1.9,seat.h-16,h-.3,trim,stone,true);
   }
   // Side curtains with open gates below the parapet.
   for(const x of [103.5,132.5]){
     B.at(s+x,z+k*59,0);
     vault(B,0,0,17,4,seat.h-7,7,seat.h+9,14);
     at(seat.s,seat.z);
     for(const a of [-1,1])block(x+a*9.5,k*59,2.4,4.2,seat.h-16,seat.h+9,base,stone,true);
     block(x,k*59,20,4.55,seat.h+8.7,seat.h+9,trim,stone,true);
     for(let j=-3;j<=3;j++)block(x+j*3,k*59,1.54,4,seat.h+9,seat.h+10.36,trim,stone,true);
   }
 }

 // Lake-facing vaults sit on piles in the shallows. A boat can pass under
 // the arches; there is a separate walk over the roof for the shore cranes.
 at(1500,-425);
 for(const k of [-1,1]){
   const n=k<0?4:3,c=k<0?-55:55;
   for(let j=0;j<=n;j++){
     const x=c+(j-n/2)*13;
     block(x,0,2.42,19,-10,11.06,base,stone,true);
     block(x,9.48,2.81,1.88,-6,5.07,chalk,stone,true);
     block(x,9.49,3.23,2.39,4.68,5.23,trim);
     if(j<n){
       crossArch(x+6.5,0,10.65,18.98,4.98,5.19,11.12);
       if(j%2===0)boat(x+6.5,1,0,.84,oak,true);
     }
   }
   const w=n*13+3;
   block(c,0,w,20,11.04,11.62,trim,stone,true,true);
   block(c,9.74,w,.5,11.6,12.38,base,stone,true);
   for(let j=0;j<=n*3;j++)block(c+(j-n*1.5)*4.33,9.75,.78,.74,11.55,12.85,chalk);
   block(c,-16,w,14,-5,11.61,grey,stone,true,true);
   for(let j=0;j<n;j++){
     const x=c+(j-(n-1)*.5)*13;
     if((j===1&&k>0)||j===2&&k<0)continue;
     hall(x+(k<0&&j===1?-1.6:0),-12.2,10,18,11.62,16.34+(j%2)*1.5,chalk,j%2?[.311,.124,.058]:slate);
   }
   // A pair of stair streets joins the central pier, the vault roofs and
   // the alleys above the town. Keep the centre of the pier open for the expedition roll.
   const run=k<0?15.4:21.8;
   body.stairs(true,z+4,s+k*11.44,s+k*(11.44+run),4.6,4.1,11.62,40,-4);
   for(let i=0;i<40;i++){
     const x=k*(11.44+(i+.5)*run/40),y=4.1+(i+1)*7.52/40;
     tread(true,4,x-k*run/80,x+k*run/80,4.6,-4,i?y-7.52/40:-4,y,i%5?chalk:trim,i===39);
     for(const q of [-1,1]){
       block(x,4+q*2.14,run/40,.43,y-.1,y+.69,base,stone,true);
       if(i%8===0)block(x,4+q*2.14,.46,.57,y+.63,y+1.17,trim);
     }
   }
   block(k*(11.4+run+1),4,2.1,4.6,-4,11.62,chalk,stone,true,true);
   const u=52.8*k;
   block(u,-33,6.24,20.2,10.91,11.62,trim,stone,true,true);
   for(let i=0;i<=3;i++){
     const v=-23-i*6.6;
     block(u,v,5.95,1.12,-1,11,base,stone,true);
     if(i<3)arch(u,v-3.3,5.59,5.86,7.04,3.01,10.98,8);
   }
   // The banks step up at different rates. Two nearly level sections let
   // a walker cross the street between flights rather than jump parapets.
   const flights=[[468,11.62],[491,17.46],[516,19.32],[522,19.32],[543,26.61],[556,26.81]];
   for(let j=1;j<flights.length;j++){
     const [lo,h]=flights[j-1], [hi,t]=flights[j], n=Math.max(1,Math.ceil((t-h)/.19));
     const flight=n>1?body.stairs(false,s+u,z+425-lo,z+425-hi,5.17,h,t,n,h-1.4):null;
     for(let i=0;i<n;i++){
       const d=425-lo-(i+.5)*(hi-lo)/n,y=h+(t-h)*(i+1)/n;
       const foot=Math.min(y-1.4,floor(s+u,z+d)-1);
       // The cheek follows the bank down to its footing, rather than
       // becoming hollow 1.4 m below the first tread.
       if(flight)flight.bottom=Math.min(flight.bottom,foot);
       if(n===1)block(u,d,5.17,hi-lo,foot,y,trim,stone,true,true);
       else tread(false,u,425-lo-i*(hi-lo)/n,425-lo-(i+1)*(hi-lo)/n,5.17,foot,i?y-(t-h)/n:foot,y,i%7?chalk:trim,i===n-1);
       if(j===1||j===4)for(const side of [-1,1]){
         block(u+side*2.55,d,.57,(hi-lo)/n+.008,y-.18,y+.57,base,stone,true);
         if(i%7===0)block(u+side*2.55,d,.71,.71,y+.49,y+1.12,trim);
       }
     }
   }
   pier(k*32,14,1.52,33,3.9);boat(k*26.8,19,0,1.61,trim);
 }
 // The open belfry deliberately rises on only one side of the guesthouse.
 // Its neighbour kept the lower arcade and a planted roof. Sunlight and
 // mountain silhouettes are visible between the bells, even from the boats.
 at(1500,-619);
 for(const k of [-1,1]){
   const x=k*17,y=27;
   for(const q of [-1,1]){
     block(x+q*5.25,0,1.65,12.2,23,y+10,base,stone,true);
     block(x+q*5.25,5.94,2.22,1.91,24,y+4.79,trim,stone,true);
     block(x+q*5.25,5.99,2.49,2.43,y+4.69,y+5.01,grey);
   }
   crossArch(x,0,9.05,12.04,y+4.79,4.51,y+10.1);
   block(x,0,12.79,13,y+10,y+10.71,trim,stone,true,true);
   for(const q of [-1,1]){
     block(x+q*6,.1,.5,12.76,y+10.71,y+11.61,base,stone,true);
     for(let j=-5;j<=5;j++)block(x+j*1.14,q*6.1,.27,.31,y+10.71,y+11.6,chalk);
     block(x,q*6.1,12.54,.48,y+11.58,y+11.85,trim);
   }
   if(k<0)continue;
   const h=y+10.7;
   for(const q of [-1,1]){
     for(const j of [-1,0,1]){
       const u=x+j*5.41;
       block(u,q*5.2,1.22,1.37,h,h+11.3,chalk,stone,true);
       for(const b of [0,6.64,10.93])block(u,q*5.2,1.56,1.69,h+b,h+b+.46,trim);
       if(j!==1)crossArch(u+2.705,q*5.2,4.29,1.39,h+7.12,3.53,h+11.49);
     }
     arch(x+q*5.41,0,9.13,1.27,h+6.7,4.12,h+11.49,14);
     const u=x+q*2.71;
     block(u,0,.37,11,h+7.78,h+8.21,oak,WOOD);
     shaft(u,0,.123,h+5.91,h+7.86,oak);
     for(const [bottom,top,r0,r1] of [[3.64,3.88,1.72,1.72],[3.88,4.47,1.72,1.13],[4.47,5.91,1.13,.91],[5.91,6.31,.91,.15]]){
       taper(u,0,r0,r1,h+bottom,h+top,[.319,.181,.06],16);
       const cuts=Math.max(1,Math.ceil(Math.abs(r1-r0)/.132));
       for(let i=0;i<cuts;i++)B.spindle(u,0,h+bottom+(top-bottom)*i/cuts,
         h+bottom+(top-bottom)*(i+1)/cuts,r0+(r1-r0)*(i+.5)/cuts);
     }
     shaft(u,0,.17,h+3.27,h+3.81,base);
   }
   block(x,0,13.23,13.1,h+11.49,h+12.24,trim,stone,true,true);
   // Low hipped copper roof with an octagonal lantern, not a cone.
   for(const side of [-1,1])for(const across of [true,false]){
     const p=(v:number,t:number)=>[x+(across?v:side)*t,h+12.21+(7-t)*.48,(across?side:v)*t];
     B.quad([p(-1,7),p(1,7),p(1,.29),p(-1,.29)],[[0,0],[14,0],[7.29,7.48],[6.71,7.48]],across?[0,.9,side*.43]:[side*.43,.9,0],patina,sheet);
   }
   shaft(x,0,.23,h+15,h+17.88,gold,false,8);
 }
 // Bellhaven: net lofts stand above the spray on the two headlands.
 at(1500,-474);
 for(const i of [-1,1]){
   const cx=136*i,cz=-142,h=floor(s+cx,z+cz);
   hall(cx,cz,19,35,h-18,h+8,trim,i===1?jade:slate);
   for(let j=0;j<3;j++) {
     const d=22*j-81;const f=floor(s+i*49,z+d);
     for(const [centre,w] of [[31,37],[73.6,34.4]]){
       block(i*centre,d,w,1.73,f-16,f+.58,base,stone,true);
       block(i*centre,d,w+.18,1.99,f+.55,f+.84,trim);
       for(let q=-2;q<=2;q++){
         // Turn the last buttress out to the pier end. Its cap must
         // not project into the townhouse steps on the other side.
         const x=i*(centre+q*7.25+(q===2?1.38:0));
         block(x,d+1.02,1.17,1.38,f-14,f+.55,grey,stone,true);
         block(x,d+1.02,1.45,1.63,f-.42,f+.26,chalk);
       }
     }
     shaft(i*94,d,1.28,f-12,f+1.6,base,true);
   }
   for(let j=0;j<7;j++){
     const d=10*j-2;
     block(i*10,d,2.25,2.25,-18,4.1,base,stone,true);block(i*10,d,2.6,2.6,4.1,4.62,trim);
     if(j%3===0)banner(i*10,d,4.6,4.5,blue);
   }
   block(i*12,31,3.5,67,-2,3.6,base,stone,true,true);
   spire(i*16,3,3.85,-2,19.5,jade);
 }
 block(0,30,23,67,2.65,4.1,oak,WOOD,true,true);
 // Sleeping capsule: recessed brass keel, enamel shell and rings of the cradle.
 const landing=floor(1494,-474);
 block(-6,0,4.8,6.1,landing-5,landing+.15,base,stone,true,true);
 for(const k of [-1,1])block(-6+k*.9,0,.43,4.5,landing+.1,landing+.72,gold,METAL,true);
 for(let i=0;i<15;i++){
   const u=i/14,y=landing+.96,r=Math.sqrt(Math.max(.006,1-(2*u-1)**2));
   block(-6,u*4-2,2*r,.283,y-r*.63,y+.62*r,i===1||i===13?gold:i>3&&i<10?blue:trim,STONE,true);
 }
 // Landing roll, gilt inscription and a rack for the folded sails. The red
 // wing on the outer pegs is removable; a blue training sail stays behind.
 const roll=floor(s+2,z);
 block(2,.65,1.01,.076,roll+.43,roll+1.32,oak,WOOD);
 for(let i=0;i<8;i++)block(2,.702,.83-rand()*.22,.039,roll+.54+i*.092,roll+.565+i*.092,gold,METAL);
 const rack=floor(s,z-21)+.17;
 for(const post of [1.3,4.9]){
   block(post,-21,.23,.25,rack-1,rack+2.88,oak,WOOD,true);
   block(post,-21,.42,.43,rack+2.58,rack+2.71,gold,METAL);
 }
 block(3.1,-21,4.4,.32,rack+2.39,rack+2.58,oak,WOOD);
 block(3.1,-21,4,.29,rack+.31,rack+.54,oak,WOOD);
 block(4.04,-20.89,1.2,.19,rack+.6,rack+2.37,blue,WOOD);
 for(const i of [0,1,2,3])block(3.52+i*.33,-20.75,.054,.09,rack+.6,rack+2.48,trim,WOOD);
 // The centre steps follow the baked slope, leaving the cradle and rack clear.
 for(let j=0;j<125;j++){
   const d=-8.5-j*.5, h=floor(s,z+d)+.17;
   const before=floor(s,z+d+.25)+.17,after=floor(s,z+d-.25)+.17;
   const dir=after>=before?1:-1;
   body.stairs(false,s,z+d+.25*dir,z+d-.25*dir,7.91,Math.min(before,after),Math.max(before,after),0,h-.52);
   // One continuous quarry cut across the flight. Restarting the same
   // 50 cm of pavement on every tread stamped long stripes uphill.
   const c=j%8?[.458,.417,.331]:[.52,.478,.39],a=3.955,front=d+.25,back=d-.25;
   const v=j*.5;
   B.quad([[-a,h,front],[a,h,front],[a,h,back],[-a,h,back]],
     [[0,v],[2*a,v],[2*a,v+.5],[0,v+.5]],[0,1,0],c,stone);
   for(const side of [-1,1]){
     const edge=d+side*.25,w=a*side;
     B.quad([[-w,h-.52,edge],[w,h-.52,edge],[w,h,edge],[-w,h,edge]],
       [[0,h-.52],[2*a,h-.52],[2*a,h],[0,h]],[0,0,side],c,stone);
     B.quad([[w,h-.52,edge],[w,h-.52,d-side*.25],[w,h,d-side*.25],[w,h,d+side*.25]],
       [[v,0],[v+.5,0],[v+.5,.52],[v,.52]],[side,0,0],c,stone);
   }
 }
 for(let j=0;j<53;j++){
   const d=-10-j*1.65,g=floor(s,z+d);
   for(const side of [-1,1]){
     // Butt-jointed courses: a 50 mm lap used to expose two skins.
     block(side*4.1,d,.48,1.65,g-.91,g+.39,base,stone,true,true);
     const wear=.013*(1+Math.sin(7.16*j+side));
     block(side*4.1,d,.55,1.642,g+.39,g+.465+wear,j%3===0?sand:trim,stone,true,true);
     if(j%6===0){block(side*4.1,d,.65,.65,g-.7,g+1.05,trim,stone,true);block(side*4.1,d,.43,.43,g+1.05,g+1.45,gold,GLOW);}
   }
 }
 // Barleyford: raised timber storehouses at the far end of the shortcut.
 at(4500,0);
 for(const side of [-1,1])for(let i=0;i<3;i++){
   const x=side*16,d=68+i*18;
   let h=floor(s+x,d);
   for(const u of [-6,0,6])for(const v of [-7.5,0,7.5])h=Math.max(h,floor(s+x+u,d+v)-1.47);
   hall(x,d,12,15,h+1.65,h+7.8,oak,slate);
   for(const a of [-1,1])for(const b of [-1,0,1])shaft(x+a*5,d+b*6,.51,h-7,h+1.73,base,true);
   // Stop the bearer behind the sill instead of projecting it through
   // the first two risers. Keep the overhang on the rear of the store.
   block(x+side*.33,d,12.34,16,h+1.44,h+1.71,base,WOOD,true,true);
 }
 for(const d of [-50,50])for(const i of [-1,1]){
   block(i*3.1,d,.76,.76,14,27,oak,WOOD,true);block(i*3.1,d,.85,.88,26,26.59,trim,WOOD);
 }
 // Masonry cheeks flank each journal. Leave the middle of the river
 // clear, and keep the projecting capitals outside the movable rails.
 for(const side of [-1,1])for(const k of [-1,1]){
   const x=k*3.69,d=side*crossing.leaf,y=crossing.h;
   block(x,d,2.04,4.13,11,y+.59,base,stone,true);
   block(x,d,2.25,4.37,16,16.69,grey,stone,true);
   for(const [dy,width,depth] of [[-1.18,2.16,4.26],[.59,2.19,4.29],[.94,1.93,4.04]])
     block(x,d,width,depth,y+dy,y+dy+.35,trim,stone,true);
   for(const a of [-1,1]){
     block(x,d+side*a*1.64,.55,.55,y+1.29,y+2.18,base,stone,true);
     block(x,d+side*a*1.64,.65,.65,y+2.18,y+2.37,trim);
   }
   for(const station of crossing.winches){
     // Each spindle sits on a pile driven through the actual sloping bank.
     const foot=floor(s+k*2.93,side*station);
     block(k*2.93,side*station,.86,1.76,foot-1.7,foot+.44,base,stone,true);
     block(k*2.93,side*station,.58,1.46,foot+.42,y+.91,oak,WOOD,true);
     block(k*2.93,side*station,.66,1.53,y-.94,y-.74,ink,METAL);
     if(k===1)block(0,side*station,6.67,.61,y-.91,y-crossing.thickness,oak,WOOD,true);
     block(k*2.93,side*station,.21,.21,y+1.09,y+3.29,oak,WOOD,true);
     block(k*2.59,side*station,.98,.144,y+3.19,y+3.35,ink,METAL);
     pendant(B,k*2.23,y+3.19,side*station,.183,.72);
     block(k*2.93,side*station,.68,1.54,y+.91,y+1.09,base,stone,true);
   }
 }
 // The monastery follows the lip on the dry side of the river.
 at(16348,-121);
 for(let i=0;i<8;i++){
   const d=-62+i*12,h=floor(s,z+d);
   block(0,d,11,12,Math.min(145,h-30),208,base,stone,true,true);
   // Deep buttresses, weather courses and blind arches above the gorge path.
   const u=5.73;
   block(u,d,1.51,1.96,143,208,grey,stone,true);
   block(u+.59,d,1.47,2.43,144,188,base,stone,true);
   for(const y of [187,195,207])block(u,d,2.61,2.75,y-.36,y+.55,trim);
   if(i<7){
     arch(u,d+6,10.25,.86,193,8.84,207.82,12);
     block(u-.14,d+6,.3,7.52,185,195.6,grey);
     block(u,d+6,.7,12,183,184,base);
     block(u,d+6,1.39,12,207,208,trim);
     for(const q of [-1,0,1])block(u+.34,d+6+q*2,.37,.76,187,194,ink,GLASS);
   }
   for(const v of [-1,1]){block(v*4.55,d,1.3,1.3,208,222,trim,stone,true);arch(v*4.55,d+6,10.8,1.32,215.2,5.7,222,12);}
 }
 block(0,-17,13,99,222,223.15,trim,stone,true,true);
 for(const v of [-1,1])spire(0,-20+v*49,5.4,147,v<0?90:77,slate);
 hall(30,-46,17,60,145,202,trim,slate);
 // The lower gallery opens between the spray and the far wall. Its roof
 // supports the seven spillways and the stair emerges on the dry bank.
 at(16361,0);
 block(0,0,11,141,137,150,base,stone,true,true);
 const runCentre=(inlet+brink)/2-s;
 block(runCentre,0,brink-inlet,141,197.83,raceFloor,[.075,.099,.092],stone,true,true);
 B.box(inlet-s,brink-s,197.83,197.92,-70.5,70.5,grey,stone,true);
 for(let i=-4;i<=4;i++){
   const d=i*16;
   for(const x of [-4.32,4.32]){
     block(x,d,2.14,2.16,150,198,base,stone,true);
     block(x,d,2.72,2.7,150,153,trim,stone,true);
     block(x,d,.48,.46,153,154,gold,GLOW);
     if(i<4)arch(x,d+8,14,2.15,186,9,198,12);
   }
 }
 // Projecting stone lips between the channels. Low parapets define the
 // seven water races, with projecting corbels over the gallery piers.
 for(const [d,w] of dividers){
   block(runCentre,d,brink-inlet,w,raceFloor,201.35,grey,stone,true);
   block(runCentre,d,brink-inlet+.25,w+.12,201.35,201.66,moss,stone,true,true);
   block(inlet-s,d,.53,w+.14,199.73,201.36,trim,stone,true);
   for(const side of [-1,1]){
     block(runCentre,d+side*w*.5,brink-inlet,.08,199.91,200.19,base);
     block(runCentre,d+side*w*.5,brink-inlet,.14,201.16,201.34,trim);
   }
   block(6.64,d,1.3,w*.71,197.25,199.87,base);
 }
 // Upper arcade, divided by narrow strip windows behind the spillways.
 // Keep all the new supports on the outer faces of the original piers.
 for(let j=-4;j<=4;j++){
   const d=16*j;
   for(const f of [-1,1]){
     const x=f*4.94;
     block(x,d,2.15,2.74,151,185,grey);
     block(x,d,2.42,3.26,165.71,166.81,chalk);
     block(x,d,2.74,3.44,178.62,179.58,sand);
     if(j<4){
       arch(x,d+8,13.36,1.88,178.96,6.61,187.19,12);
       block(x,d+8,1.94,16,166.14,166.75,trim);
       for(let i=0;i<12;i++)block(x,d+i*1.29,.34,.34,166.72,168.37,chalk);
       block(x,d+8,.57,16,168.31,168.64,sand);
     }
   }
 }
 // The monastery steps back up the bank, behind the foot path. Deep
 // arcades keep the cloister in shade while the high tiled roof catches light.
 at(16334,-95);
 for(let j=0;j<3;j++){
   const d=-j*31;
   // The three courts step over the bank; the uphill end sets each deck.
   let y=212+j*6;
   for(let i=-10;i<=10;i+=2)for(let k=-15;k<=15;k+=2)y=Math.max(y,floor(s+i,z+d+k)+.22);
   block(0,d,20,30,177,y,base,stone,true,true);
   hall(-3,d,13,29,y,y+8.2,[.664,.551,.38],[.308,.123,.058]);
   for(let i=0;i<6;i++){
     const v=d-15+i*6;
     block(9,v,.85,.87,y,y+7.9,trim,stone,true);
     if(i<5)arch(9,v+3,5.28,.87,y+4.12,2.86,y+7.9,8);
   }
   block(6.71,d,6.52,31,y+7.88,y+8.39,[.296,.118,.055],ROOF+24);
 }
 // First well and the drowned quarter. The ring of homes follows the
 // double bend in the real survey, with paving continuing underwater.
 at(13500,-332);
 const g=floor(s,z);
 shaft(0,0,1.53,g-.47,g+1.17,base,true,20);shaft(0,0,1.69,g+1.07,g+1.34,trim,false,20);
 for(let i=0;i<28;i++){
   const d=-87+4*i,y=floor(s,z+d);
   block(0,d,5.6,4,y-1,y+.125,base,stone,true,true);
   if(i%4===0)for(const side of [-1,1])shaft(side*3.45,d,.39,y-1,y+1.75,trim,true);
 }
 for(const side of [-1,1])for(let i=0;i<10;i++){
   if(i===6)continue;
   const d=-70+11.5*i,f=floor(s,z+d),x=side*(11+rand()*4);
   block(x,d,12,8.65,f-2,f+.14,moss,stone,true,true);
   block(x+side*5.65,d,.83,8.6,f,f+1+rand()*5,base,stone,true);
   for(const k of [-1,1])block(x,d+k*4.05,11.5,.53,f-.6,f+.6+rand()*3.25,chalk,stone,true);
   if(i%3===0)spire(x,d,2.3,f-1,4+rand()*6,moss,false);
 }
 // The wet ends of the streets. Mooring cleats and the height of cargo decks
 // follow the three actual water levels, rather than the height of the green.
 at(1500,-474);
 for(const side of [-1,1]){
   pier(side*13.35,79,1.35,36,3.65);
   if(side>0)for(let i=0;i<4;i++){
     const top=1.17-i*.183;
     block(13.35,97.2+.4*i,2.86,.4,top-.29,top,oak,6,true,true);
     block(13.35,97.35+.4*i,2.86,.078,top,top+.012,trim,6);
   }
   for(let i=0;i<6;i++)block(side*13,63.66+i*.68,3.54,.7,1.2,3.56-i*.39,trim,stone,true,true);
   boat(side*17.37,79,0,1.32,side<0?silk:jade);
   boat(side*9.65,91,0,.84,blue);
 }
 at(1500,-580);bench(-5.8,3.94,27);bench(5.8,3.94,27);
 // A riverside mill on stone shoes. The wheel has its own axle and shadow
 // in works.ts; the outside bearing is carried by two rows of piles.
 at(4467,-19);
 hall(0,-13,13,14,14.6,28.4,[.45,.31,.18],slate);
 for(const j of [-1,1]){
   block(j*5.25,-6,.48,.66,13,28.74,oak,WOOD,true);
   block(j*2.42,2.46,.56,.68,12.5,21.6,oak,WOOD,true);
   block(j*2.42,2.46,.72,.79,20.42,20.81,trim,WOOD);
   block(j*4.5,-5.94,1.6,.32,23.82,26.28,ink,WOOD);
   block(j*4.5,-5.75,.12,.21,23.86,26.26,gold,GLOW);
 }
 block(0,2.46,5.8,.66,19.35,19.99,oak,WOOD,true);
 block(0,-2,1.16,10,19.77,20.93,base,WOOD,true);
 block(0,-5.95,6,.28,26.76,27.3,oak,WOOD);
 block(0,-5.76,3.44,.13,24.92,26.77,oak,WOOD);
 body.add(4467,-19,9.3,3.45,15.5,25.22);
 // The long green at Cedarholt ends in a set of full-sized bridge frames.
 at(seats[2].s,seats[2].z+80);
 for(const k of [-1,1]){
   timberFrame(k*10.2,3,91.4,10.5,21);
   logStack(k*11,-17,90);logStack(k*17.2,-18,90);
   block(k*10.2,3,12.2,22.5,85,91.47,base,stone,true,true);
   banner(k*4.8,-8,91.43,6.7,moss);
 }
 // A succession of dry-stone enclosures steps down the high moor.
 at(10500,-383);
 for(const sign of [-1,1]){
   for(let j=0;j<2;j++){
     const x=sign*(10+j*15);
     for(let i=-5;i<=5;i++){
       const d=i*2.9,xx=x+sign*(7.48+.58*Math.cos(d*.32)),h=floor(s+xx,z+d);
       block(xx,d,1.24,3.18,h-3,h+1.07,base,stone,true);
       block(xx,d,1.32,3.2,h+1,h+1.23,moss,stone,true);
       if(j===0&&Math.abs(i)>1){const g=floor(s+sign*3,z+d);block(sign*3,d,1.2,3.15,g-3,g+1.14,base,stone,true);}
     }
     for(const k of [-1,1])for(let i=0;i<5;i++){
       const xx=x+sign*(i-2)*3.05,h=floor(s+xx,z+k*16);
       block(xx,k*16,3.14,1.1,h-2,h+1.14,base,stone,true);
     }
   }
   for(const k of [-1,1])block(sign*3,k*4.15,.4,.4,199,204.1,oak,WOOD,true);
 }
 // A quarry quay with masonry cranes and loaded flat-bottomed barges.
 at(19500,-194);
 // A single 62 m chord rose above the rails in the middle. Follow
 // the bent walking surface while keeping one continuous support.
 for(let i=-5;i<5;i++)block((i+.5)*6.2,0,6.2,34,44,55.13,base,stone);
 body.add(s,z,62,34,44,55.13,false,true);
 // Replaceable fenders take a barge's impact above and below water.
 for(const x of [-29,-23,-15,-9,-3,3,9,15,23,29]){
   block(x,17.21,.49,.51,51.5,55.55,oak,WOOD,true);
   for(const y of [54.42,55.23])block(x,17.21,.55,.56,y,y+.13,slate,METAL);
   block(x,16.18,1.25,2.38,55.13,55.21,trim,stone);
 }
 for(const k of [-1,1]){
   const u=k*19;
   for(let j=0;j<5;j++)block(k*(7+j*4.24),2.48,.19,27,55.13,55.19,oak,WOOD);
   shaft(u,12,1.65,55,57.13,trim,true);
   block(u,12,1.02,1.1,57,70.32,oak,WOOD,true);
   // Paired jib cheeks carry the sheave. The long stay bears on the
   // mast head, the short one on the counterweight. Work in elevation.
   const iron=[.068,.067,.057],rope=[.238,.172,.088];
   B.at(s+u,z,Math.PI);
   for(const side of [-1,1]){
     const x=side*.39;
     B.rake(6,65.86,26,65.86,x-.18,x+.18,.73,oak);
     B.rake(12,70.03,25,65.76,x-.105,x+.105,.24,oak);
     B.rake(7,65.72,12,70.03,x-.098,x+.098,.26,oak);
     B.rake(12,60.48,18.8,65.31,x-.16,x+.16,.39,oak);
     body.add(s+u-x,z+16,.36,20,65.13,65.86);
     for(const [a,b,low,high,w,t] of [[12,25,70.03,65.76,.21,.24],[7,12,65.72,70.03,.196,.26],[12,18.8,60.48,65.31,.32,.39]])
       body.stairs(false,s+u-x,z+(low<high?a:b),z+(low<high?b:a),w,Math.min(low,high),Math.max(low,high),0,Math.min(low,high)-t,t);
   }
   B.at(s,z,Math.PI/2);
   for(const h of [57.21,58.01,60.36,65.1,69.93])
     block(u,12,1.24,1.25,h,h+.22,iron,METAL);
   for(const d of [7.2,11,13,18.9,24.25,25.78])
     block(u,d,1.22,.22,65.05,65.93,iron,METAL);
   block(u,7,2.2,2.2,62.3,65.14,base,stone);
   block(u,25,1.46,.24,65.37,65.6,gold,METAL);
   block(u,25,.74,.47,58.6,59.14,oak,WOOD);
   block(u,25,1.93,1.65,56.55,58.24,trim,stone,true);
   for(const side of [-1,1]){
     block(u,25+side*.29,.065,.065,59.07,65.54,rope,WOOD);
     block(u+side*.64,7,.141,2.28,62.21,65.92,iron,METAL);
     // The load rests in a cradle, not on the ends of two ropes.
     const d=25+side*.53;
     block(u,d,2.09,.16,56.4,56.57,iron,METAL);
     for(const sign of [-1,1]){
       const x=u+sign*.99;
       block(x,d,.083,.135,56.49,58.32,iron,METAL);
       B.rake(x,58.32,u,58.89,d-.051,d+.051,.095,rope,WOOD);
     }
     block(u,d,.25,.13,58.77,59.03,iron,METAL);
   }
   block(u,25,.24,1.35,58.82,59.04,iron,METAL);
   block(u,13.42,.24,2.0,60.22,60.44,oak,WOOD);
   pendant(B,u,60.23,14.1,.24,.84);
   boat(u,28,54,1.12,blue,true);
   banner(u,12,70.3,3.1,silk);
   for(let j=0;j<6;j++)block(k*(6+3.3*(j%3)),-7+Math.floor(j/3)*4,3.09,3.45,55.1,56.65+rand(),j%3?trim:chalk,stone,true);
 }
 // The boatbuilders live beyond the reed shelf. Timber walks turn off the
 // dry road into paired yards; the center channel stays open for swimmers.
 at(22500,-104);pier(0,-8,2.82,96,5.5);
 for(let i=0;i<3;i++)block(0,-56.5-i,4.45,1.14,1.16,2.67-i*.16,oak,6,true,true);
 for(const k of [-1,1]){
   for(let j=0;j<3;j++){
     const d=-26+j*25,x=k*(13.7+j*2.15);
     block(x*.51,d,Math.abs(x)-4,2.92,2.51,2.82,oak,6,true,true);
     pier(x,d,2.82,18,11.5);
     if(j!==1){hall(x,d,8,10,2.82,7.44,[.276,.14,.064],k===1?moss:slate);porch(x-k*4,d,2.83,-k);}
     else timberFrame(x,d,2.82,9,15);
     boat(x+k*9.73,d,1.5,.78+rand()*.27,j===1?jade:k===1?silk:gold);
   }
   boat(k*5.06,31,1.5,.82,blue);
 }
 // The pieces of evidence below are separate from their reading radius: a
 // visitor can find them by their shapes even with the bearings switched off.
 at(12800,0);
 for(const y of [272.48,273.14,274.47]){
   block(-7.32,-138,.73,2.86,y,y+.17,ink,WOOD);
   shaft(-6.91,-136.62,.18,y-.21,y+.34,gold);
   for(let i=0;i<4;i++)block(-6.92,-139+i*.62,.136,.09,y+.021,y+.135,gold,METAL);
 }
 block(4.1,64,.57,1.08,272.13,277.5,oak,WOOD,true);
 block(5.5,64,4.38,1.08,275.78,276.32,oak,WOOD);
 block(3.795,64,.034,.048,273.11,273.74,gold,METAL);
 for(const k of [-1,1])for(let j=1;j<7;j++)block(3.794,64+j*.034*k,.034,.061,273.64+j*.041,273.702+j*.041,gold,METAL);
 at(12988,-48);block(2.68,0,.78,3.86,264,266.5,trim,stone,true);
 for(let j=0;j<4;j++)block(2.22,j*.75-1.1,.19,.53,265,265.62,j===1?gold:silk,WOOD);
 at(16361,0);
 for(let j=-4;j<=4;j++){
   block(-2.92,j*16,.17,2.23,151.53,151.69,jade,WOOD);
   if(j%4===0)block(-2.92,j*16,.18,2.23,150.91,151.04,gold,METAL);
 }
 block(-3.6,-21,.42,1,150,153.2,oak,WOOD,true);
 for(let j=0;j<13;j++)block(-3.36,-21,.13,j%4?.37:.88,150.22+j*.22,150.28+j*.22,trim,WOOD);
 at(13487,-307);
 for(const k of [-1,0,1]){
   block(k*2.5,0,.42,.54,247.66,251.47,trim,stone,true);
   for(let j=0;j<6;j++)block(k*2.5,-.29,.25,.077,249.45+j*.084,249.479+j*.084,oak,WOOD);
 }
 block(0,0,5.8,.64,251.41,251.88,trim,stone,true);
 for(const p of sites){
   at(p.s,p.z);const h=p.h;
   if(p.kind==='oldtown')continue;
   if(p.kind==='hall'){
     timberFrame(0,0,h,10,25);logStack(8,-5,h);logStack(8,6,h);
     block(-2,0,1.45,.68,h-.12,h+1.52,trim,stone,true);
     block(-2,.35,.059,.04,h+.27,h+1.07,oak,WOOD);
     for(let k=0;k<8;k++)for(const j of [-1,1])block(-2+j*k*.045,.35,.094,.045,h+1+k*.044,h+1.07+k*.044,oak,WOOD);
   }
   if(p.kind==='hospice'){
     block(0,0,16,33,h-7,h+.11,base,stone,true,true);
     for(const k of [-1,1]){
       for(let i=0;i<7;i++)block(7.4*k,i*4.5-13.5,1.26,4.56,h,h+.91+rand()*4,base,stone,true);
       for(const j of [-1,1])block(4.8*k,j*15,5.3,1.63,h,h+4.9+rand(),chalk,stone,true);
       bench(4.7*k,4,h+.14);bench(4.7*k,-6,h+.14);
       block(-4,k*1.46,2.7,.68,h+.11,h+2.89,base,stone,true);
     }
     block(-4,0,3,3.6,h+2.66,h+4,base,stone,true);block(-4,0,1.65,2,h+4,h+11.5,base,stone,true);
     block(-4,0,2.14,2.55,h+11.3,h+11.78,trim,stone,true);
     block(-4,0,3.36,3.3,h+.11,h+.23,ink,stone);
   }
   if(p.kind==='gallery'||p.kind==='quarry'){
     const open=p.kind==='gallery';
     block(0,0,13,32,h-18,h+.15,base,stone,true,true);
     for(const side of [-1,1])for(let i=0;i<6;i++){
       const d=i*6-15;shaft(side*5,d,.76,h,h+8,trim,true);shaft(side*5,d,1.02,h+7.4,h+8.2,chalk);
       if(i<5)arch(side*5,d+3,4.5,1.34,h+5.45,2,h+8.12,10);
     }
     block(0,0,13.55,33,h+8.1,h+8.63,open?slate:oak,stone,true,true);
     if(open){
       for(let j=0;j<21;j++)block(0,-26+j*2,7.82,1.94,h-.22,h+.18,slate,stone,true,true);
       for(const k of [-1,1]){
         block(3.92*k,-6,.16,42,h+.18,h+.23,gold,GLOW);
         for(let j=0;j<5;j++)block(k*(3.54+j*.91),-19,1.04,3.1,h-2,h+10.42+j*2.08,slate,stone,true);
       }
     }else spire(-9,-10,3.6,h-7,23,slate,false);
   }
   if(p.kind==='quarry')for(let i=0;i<9;i++)for(const side of [-1,1])block(side*1.86,20+i*4,.31,4.2,h-8-i,h-.27-i*.96,oak,WOOD);
   if(p.kind==='spring'){
     for(const k of [-1,1]){
       for(let j=0;j<5;j++){
         const r=5-j*.52;block(k*r,-4,.86,10-j*.56,h-8,h+1.6+2*j,base,stone,true);
       }
       shaft(k*2.17,-6.27,1.29,h-4,h+11.45,trim,true);taper(k*2.17,-6.27,1.49,.32,h+11.45,h+14.3,jade);
     }
     block(0,-6.89,5.54,.58,h-3,h+10,ink,WOOD,true);
     for(let j=0;j<5;j++)block(0,-6.5,2.5,.33,h+j*2,h+j*2+.18,gold,GLOW);
   }
   if(p.kind==='rest')refuge(p);
   if(p.kind==='landing'||p.kind==='spring'||p.kind==='mews'||p.kind==='rest'){
     block(2,0,1.2,1.25,h-1.8,h+1.19,base,stone,true);
     block(2,0,1.35,1.36,h+1.17,h+1.27,trim,WOOD);banner(2,0,h+1.24,3.4,p.kind==='rest'?blue:silk);
     block(2,0,1.5,.18,h+2.2,h+2.5,oak,WOOD);
   }

 }
 for(const t of seats){
   at(t.s,t.z);
   // Market drives around the central well rather than across the door.
   for(const side of [-1,1]){
     const x=side*market.back,y=floor(t.s+x,t.z+market.z);
     awning(x,market.z,y,market.width,-side,side===1?blue:silk);
     block(x,market.z,.22,market.width+.14,y-.65,y+3.28,oak,WOOD,true);
     for(const k of [1,2]){
       const x=side*(6.4+k*1.65),d=4.6+k*.7,g=floor(t.s+x,t.z+d);
       shaft(x,d,.54,g-.24,g+.79,oak,true,9);
       for(const q of [.08,.67])shaft(x,d,.57,g+q,g+q+.075,base,false,9);
     }
   }
   // The deeper eaves reach 0.81 m into the green. Allow for the wind
   // at the free hem as well and turn the sheets out from the porch.
   for(const sign of [-1,1]){
     const u=sign*3.43,v=-11.32,h=floor(t.s+u,t.z+v);
     banner(u,v,h,4.1,sign>0?blue:silk,sign);
     block(u,v,.38,.38,h-.16,h+.27,base,stone);
     block(u,v,.284,.284,h+.27,h+.369,trim,STONE);
     block(u,v,.192,.192,h+.369,h+.521,ink,METAL);
     for(const k of [.543,3.57,3.846])block(u,v,.143,.143,h+k,h+k+.045,gold,METAL);
     body.add(t.s+u,t.z+v,.38,.38,h-.16,h+.369);
     body.add(t.s+u,t.z+v,.13,.13,h+.369,h+4.31,true);
   }
 }
}
