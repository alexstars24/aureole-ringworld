// An original architectural kit. The silhouette is built from the same piers,
// vaults and stairs that the player can stand on, not a painted distant city.
import { Builder, STONE, WALL, WOOD, GLOW, ROOF } from './villages.ts';
import { Masonry } from '../ring/masonry.ts';
import { seats } from '../ring/country.ts';
import type { Place } from '../ring/places.ts';
import { mulberry } from '../ring/noise.ts';
const chalk=[.61,.55,.43], base=[.27,.245,.21], trim=[.75,.655,.48], slate=[.052,.096,.135], jade=[.06,.235,.211], oak=[.21,.103,.05], gold=[.76,.434,.096],
 ink=[.025,.033,.042], silk=[.48,.048,.027], moss=[.20,.236,.158],blue=[.05,.127,.20];
const stone=WALL+8;
export function kingdom(B:Builder, floor:(s:number,z:number)=>number,sites:Place[],body:Masonry) {
 const rand=mulberry(633);
 let s=0,z=0;
 function at(x:number,y:number){s=x;z=y;B.at(x,y,Math.PI/2);}
 function block(x:number,d:number,w:number,l:number,b:number,t:number,color=chalk,material=stone,solid=false,deck=false){
   if(t<=b)return;
   B.box(x-w/2,x+w/2,b,t,d-l/2,d+l/2,color,material);
   if(solid) body.add(s+x,z+d,w,l,b,t,false,deck);
 }
 function shaft(x:number,d:number,r:number,b:number,t:number,color=chalk,solid=false,n=12){
   B.cyl(x,d,r,b,t,n,color,stone);
   if(solid)body.add(s+x,z+d,2*r,2*r,b,t,true);
 }
 function taper(x:number,d:number,r:number,r2:number,y:number,t:number,c:number[],sides=12){
   const slope=(r-r2)/(t-y),norm=Math.hypot(1,slope);
   for(let i=0;i<sides;i++){
     const a=2*Math.PI*i/sides,b=2*Math.PI*(i+1)/sides,m=(a+b)*.5;
     const p=(a:number,r:number,y:number)=>[x+r*Math.cos(a),y,d+r*Math.sin(a)];
     B.quad([p(b,r,y),p(a,r,y),p(a,r2,t),p(b,r2,t)],[[0,0],[r*(b-a),0],[r2*(b-a),t-y],[0,t-y]],[Math.cos(m)/norm,slope/norm,Math.sin(m)/norm],c,ROOF+8*3);
   }
 }
 function banner(x:number,d:number,y:number,H:number,col=silk){
    block(x,d,.11,.11,y,y+H,oak,WOOD);shaft(x,d,.145,y+H,y+H+.27,gold);
    block(x+H*.126,d,H*.27,.042,y+H*.9,y+H*.93,gold);
    block(x+H*.132,d,H*.23,.045,y+H*.28,y+H*.9,col,WOOD);
    for(const f of [.34,.81])block(x+H*.132,d,H*.23,.06,y+H*f,y+H*(f+.025),gold,WOOD);
 }
 function spire(x:number,d:number,r:number,start:number,height:number,roof=slate,spire=true){
   const e=start+height,n=12;
   shaft(x,d,r,start,e,chalk,true,n);
   taper(x,d,r*1.17,r,start,start+height*.21,base,n);
   for(const [f,k] of [[.17,1.025],[.67,1.04],[.9,1.09],[.99,1.15]])shaft(x,d,r*k,start+height*f-.19*r,start+height*f,trim);
   for(let k=0;k<n;k++){
     const a=(k+.5)*2*Math.PI/n;
     const u=Math.cos(a),v=Math.sin(a),a0=r*.973;
     const p=(q:number,y:number)=>[x+u*a0-v*q,y,d+v*a0+u*q];
     for(const f of [.42,.8]){
       const y=start+height*f, w=r*.089;
       const point=(n:number,b:number)=>p(n*w,y+w*b);
       const color=rand()<.4?gold:ink;
       B.quad([point(1,-4),point(-1,-4),point(-1,2),point(1,2)],[[0,0],[1,0],[1,3],[0,3]],[u,0,v],color,color===gold?GLOW:WOOD);
       B.tri([point(1,2),point(-1,2),point(0,3.6)],[[0,0],[1,0],[.5,1]],[u,0,v],color,WOOD);
     }
   }
   if(spire){
     taper(x,d,r*1.20,r*.89,e-.1*r,e+.32*r,roof);
     taper(x,d,r*.89,.07,e+.32*r,e+2.29*r,roof);
     shaft(x,d,.12*r,e+2.14*r,e+2.37*r,gold);banner(x,d,e+2.34*r,Math.max(2.2,r*.92));
   }else{
     taper(x,d,r*1.13,.01,e,e+.025,base);
     for(let k=0;k<n;k++)block(x+Math.cos(k*Math.PI/6)*r,d+Math.sin(k*Math.PI/6)*r,r*.29,r*.29,e-.4,e+r*.25,trim);
   }
 }
 // A radial voussoir arch with a closed soffit, tapered limestone trim and
 // masonry spandrels. Runs north-south in the unrolled world.
 function arch(x:number,d:number,span:number,depth:number,spring:number,rise:number,top:number,n=28){
   const a=span/2,l=x-depth/2,r=x+depth/2;
   const band=Math.max(.28,rise*.074);
   const poly=(p:number[][],norm:number[],color:number[],u:number,v:number)=>B.quad(p,[[0,0],[u,0],[u,v],[0,v]],norm,color,stone);
   for(let i=0;i<n;i++){
     const A=Math.PI*i/n,C=Math.PI*(i+1)/n;
     const z0=d-a*Math.cos(A),z1=d-a*Math.cos(C),b=spring+rise*Math.sin(A),t=spring+rise*Math.sin(C),dist=Math.hypot(z1-z0,t-b);
     const color=i%2?[.64,.55,.405]:trim;
     for(const side of [-1,1]){
       const u=side===-1?l:r;
       const face=(u:number,b0:number,b1:number,h0:number,h1:number,c:number[])=>{
         const p=[[u,b0,z0],[u,b1,z1],[u,h1,z1],[u,h0,z0]];if(side>0)p.reverse();
         poly(p,[side,0,0],c,z1-z0,h0-b0);
       };
       face(u,b,t,top,top,chalk);face(u+side*.115,b,t,b+band,t+band,color);
     }
     poly([[l,b,z0],[r,b,z0],[r,t,z1],[l,t,z1]],[0,-(z1-z0)/dist,(t-b)/dist],base,depth,dist);
     if(span>32)body.add(s+x,z+(z0+z1)/2,depth,z1-z0,(b+t)/2,top,false,true);
   }
 }
 function hall(x:number,d:number,w:number,l:number,h:number,e:number,c=chalk,roof=slate){
   block(x,d,w,l,h,e,c,stone,true);block(x,d,w+.55,l+.55,e-.43,e+.08,trim);
   for(const sign of [-1,1]){
     const u=x+sign*(w/2+.7),high=e+w*.65;
     const p=[[u,e,d-l/2-.6],[u,e,d+l/2+.6],[x,high,d+l/2+.6],[x,high,d-l/2-.6]];
     if(sign>0)p.reverse();
     B.quad(p,[[0,0],[l,0],[l,w*.8],[0,w*.8]],[sign*.79,.61,0],roof,ROOF+24);
     B.tri([[x-w/2,e,d+sign*l/2],[x+w/2,e,d+sign*l/2],[x,high,d+sign*l/2]],[[0,0],[w,0],[w*.5,w*.65]],[0,0,sign],c,stone);
     for(let k=1;k<l/3;k++){
       const zz=d-l/2+k*3;
       block(x+sign*w/2,zz,.19,1,e-3.5,e-.94,ink,WOOD);
       block(x+sign*w/2,zz,.24,.12,e-3.5,e-1.05,gold,GLOW);
       block(x+sign*w/2,zz,.26,1,e-2.15,e-2,base);
     }
   }
 }
 // Crownbridge: a pair of river arches, bridge streets, an elevated aqueduct
 // and a palace grown around the natural pillar. Keep a clear axial passage.
 at(12800,0);
 for(const sign of [-1,1]){
   const mid=sign*136;
   arch(0,mid,170,32,164,97,270.2,44);
   block(0,mid,34,179,269.8,272.15,trim,stone,true,true);
   for(const side of [-1,1]){
     block(side*16.48,mid,1.05,179,272.1,273.45,trim,stone,true);
     block(side*16.61,mid,.87,179,266,269,base);
     for(let k=0;k<9;k++){
       const a=mid-80+k*20;
       block(side*16.56,a,.9,1,261.1-Math.abs(k-4)**2*3.1,270.7,base);
       if(k%3!==0)hall(side*11.4,a,7.6,13.85,272.13,278+rand()*5,side<0?chalk:[.48,.36,.24],k%2?slate:jade);
       else banner(side*7.5,a,272.14,8.4,sign>0?blue:silk);
     }
   }
   for(let k=0;k<=11;k++){
     const a=mid-88+k*16;
     block(5.5,a,3,3,272.12,289,trim,stone,true);
     if(k<11)arch(5.5,a+8,13.2,2.85,281,6.4,289,10);
   }
   block(5.5,mid,3.65,180,288.9,290.6,base,stone,true,true);
   block(5.5,mid,2,180,290.59,290.67,[.074,.24,.245]);
   for(const x of [-13,13])spire(x,sign*211,6.3,244,57,slate);
   for(const k of [0,1,2])spire(-21+k*20,sign*(36-k*4),6.9,252,48+k*6,k===1?slate:jade);
   // Pairs of thin buttresses divide the dam into sluice bays.
   for(let k=0;k<7;k++){
     const d=sign*(12+22*k);
     block(199,d,23,22,144,264,base,stone,true,true);
     block(185,d,9,5,146,268,trim,stone,true);
     block(187,d+8,3,8,157,238,ink,WOOD);
   }
 }
 hall(23,0,21,45,271.8,321,chalk,jade);hall(-24,0,22,40,271.8,311);
 spire(24,3,11,301,68,jade);spire(-25,9,9,304,39);spire(-30,-17,7.2,287,43,jade);
 for(const dir of [-1,1])for(let i=0;i<3;i++)spire(dir*43,(i-1)*19,6.7,245,46+rand()*20,i%2?jade:slate);
 for(let k=0;k<5;k++)block(0,(k-2)*18,17,18,271.55,272.13,trim,stone,true,true);
 // Bellhaven. Crowns on the two headlands, quays stepping into the lake,
 // with the remains of the expedition set among later ashlar.
 at(1500,-474);
 for(const i of [-1,1]){
   const cx=136*i,cz=-142,h=floor(s+cx,z+cz);
   hall(cx,cz,19,35,h-18,h+24,trim,i===1?jade:slate);
   for(const t of [-1,1])for(const u of [-1,1])spire(cx+t*10,cz+u*18,6.1,h-23,h+35+rand()*18-(h-23),slate,u===1);
   for(let j=0;j<3;j++) {
     const d=22*j-81;const f=floor(s+i*49,z+d);
     block(i*49,d,73,2,f-15,f+.65,base,stone,true);
     spire(i*86,d,3.7,f-18,30+4*j,slate,j===1);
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
 for(const k of [-1,1])block(-6+k*.9,0,.43,4.5,landing+.1,landing+.72,gold,WOOD,true);
 for(let i=0;i<15;i++){
   const u=i/14,y=landing+.96,r=Math.sqrt(Math.max(.006,1-(2*u-1)**2));
   block(-6,u*4-2,2*r,.283,y-r*.63,y+.62*r,i===1||i===13?gold:i>3&&i<10?blue:trim,STONE,true);
 }
 // The monastery follows the lip on the dry side of the river.
 at(16356,-121);
 for(let i=0;i<8;i++){
   const d=-62+i*12,h=floor(s,z+d);
   block(0,d,11,12,h-30,208,base,stone,true,true);
   for(const v of [-1,1]){block(v*4.55,d,1.3,1.3,208,222,trim,stone,true);arch(v*4.55,d+6,10.8,1.32,215.2,5.7,222,12);}
 }
 block(0,-17,13,99,222,223.15,trim,stone,true,true);
 for(const v of [-1,1])spire(0,-20+v*49,6,153,88,jade);
 hall(13,-46,17,60,145,202,trim,slate);
 // First well and the drowned quarter. The ring of homes follows the
 // double bend in the real survey, with paving continuing underwater.
 at(13500,-332);
 const g=floor(s,z);
 shaft(0,0,1.53,g-.47,g+1.17,base,true,20);shaft(0,0,1.69,g+1.07,g+1.34,trim,false,20);
 for(let i=0;i<28;i++){
   const d=-87+4*i,y=floor(s,z+d);
   block(0,d,5.6,4,y-1,y+.125,base,stone);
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
 for(const p of sites){
   at(p.s,p.z);const h=p.h;
   if(p.kind==='oldtown')continue;
   if(p.kind==='gallery'||p.kind==='hall'||p.kind==='hospice'||p.kind==='quarry'){
     const open=p.kind==='gallery';
     block(0,0,13,32,h-18,h+.15,base,stone,true,true);
     for(const side of [-1,1])for(let i=0;i<6;i++){
       const d=i*6-15;shaft(side*5,d,.76,h,h+8,trim,true);shaft(side*5,d,1.02,h+7.4,h+8.2,chalk);
       if(i<5)arch(side*5,d+3,4.5,1.34,h+5.45,2,h+8.12,10);
     }
     block(0,0,13.55,33,h+8.1,h+8.63,open?slate:oak,stone,true,true);
     if(!open)spire(-9,-10,3.6,h-7,23,slate,p.kind!=='hospice');
   }
   if(p.kind==='quarry')for(let i=0;i<9;i++)for(const side of [-1,1])block(side*1.86,20+i*4,.31,4.2,h-8-i,h+.3-i,oak,WOOD);
   if(p.kind==='landing'||p.kind==='crossing'||p.kind==='spring'||p.kind==='mews'||p.kind==='rest'){
     block(2,0,1.2,1.25,h-1.8,h+1.19,base,stone,true);
     block(2,0,1.35,1.36,h+1.17,h+1.27,trim,WOOD);banner(2,0,h+1.24,3.4,p.kind==='rest'?blue:silk);
     block(2,0,1.5,.18,h+2.2,h+2.5,oak,WOOD);
   }
   if(p.kind==='crossing')for(const dir of [-1,1]){
      const d=47+dir*28;for(const x of [-1,1])spire(4*x,d,1.6,9,17,slate,false);
   }
 }
 for(const t of seats){
   at(t.s,t.z);
   // All public doors share the same ochre pennant and a pair of lanterns.
   for(const sign of [-1,1]){
     banner(sign*3.6,-12.32,t.h,4.1,sign>0?blue:silk);
     block(sign*1.9,-12.66,.32,.29,t.h+2.02,t.h+2.56,gold,GLOW);
   }
 }
}
