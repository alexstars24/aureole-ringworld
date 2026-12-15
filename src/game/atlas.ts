import { rainShadow } from '../ring/rain-shadow.ts';
import { CIRC,HW,NX,NZ } from '../ring/const.ts';
import { offset, seats, wrap } from '../ring/country.ts';
import { roadAt } from '../ring/trails.ts';
import type { WorldData } from '../ring/field.ts';
import type { RecordBook,Pose,Point,Stop } from './journey.ts';
import { has } from './journey.ts';

// Relief is derived from the same quads as the walking surface; the only
// change on the old sheet is the upper basin, prior to the impoundment.
export function relief(w:WorldData,old=false){
 const c=document.createElement('canvas');c.width=NX/2;c.height=NZ/2;
 const ctx=c.getContext('2d')!,im=ctx.createImageData(c.width,c.height);
 const {height:H,wet,water}=w;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   const i=(y*2+1)*NX+x*2+1,j=(y*c.width+x)*4,h=H[i];
   const shade=Math.max(-.7,Math.min(.7,(H[i-1]-H[i]+H[i-NX]-H[i])*.115));
   const green=Math.max(0,1-Math.abs(h-86)/142)*.4;
   const contour=h%24<Math.abs(H[i-1]-h)*.84?.82:1;
   const pool=wet[i]&&!(old&&x*8>13000&&x*8<14370);
   const shore=pool&&(!wet[i-1]||!wet[i-NX]);
   const dry=rainShadow(x*8+6,y*8+6-HW);
   const rgb=pool?[45,101,105]:[217-green*74-dry*9,195-green*26-dry*54,144-green*17-dry*57];
   const k=pool?((shore?1.8:1.29)-Math.min(.43,(water[i]-h)*.021)):(1+shade*.61)*contour;
   for(let n=0;n<3;n++)im.data[j+n]=rgb[n]*k+(Math.sin(i*1.781)*3.5);im.data[j+3]=255;
 }
 ctx.putImageData(im,0,0);return c;
}
export function drawMap(canvas:HTMLCanvasElement,base:HTMLCanvasElement,b:RecordBook,st:Pose,stops:Stop[],select:Point,old:boolean,phi:number){
 const W=canvas.width=1800,H=canvas.height=800;
 const ctx=canvas.getContext('2d')!,mid=wrap(select.s),zoom=2*HW/H,span=zoom*W;
 ctx.fillStyle='#ccb48b';ctx.fillRect(0,0,W,H);
 const X=(s:number)=>W/2+offset(s-mid)/zoom,Y=(z:number)=>H/2+z/zoom;
 for(const s of [-CIRC,0,CIRC])ctx.drawImage(base,W/2+(s-mid)/zoom,0,CIRC/zoom,H);
 const stroke=(c:string,width:number)=>{ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke();};
 ctx.beginPath();for(let s=mid-span/2;s<=mid+span/2;s+=10)ctx.lineTo(X(s),Y(roadAt(s)));
 stroke('rgba(241,219,160,.84)',7);stroke('#7f4c32',2.3);
 ctx.fillStyle='#0d242e29';
 for(let x=0;x<W;x+=4){const s=mid+(x-W/2)*zoom;if(Math.sin(phi-s*Math.PI*2/CIRC)<0)ctx.fillRect(x,0,4,H);}
 for(const [s,z] of b.paths){ctx.fillStyle='#963117';ctx.fillRect(X(s)-2,Y(z)-2,4,4);}
 function dot(p:Point,r:number,color:string){ctx.beginPath();ctx.arc(X(p.s),Y(p.z),r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();stroke('#f4dfa8',3);}
 function text(p:Point,str:string,size:number,y:number){
   ctx.font=`${size}px Georgia`;ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=6;ctx.strokeStyle='#eadbb7';ctx.fillStyle='#1b3030';
   ctx.strokeText(str,X(p.s),Y(p.z)+y);ctx.fillText(str,X(p.s),Y(p.z)+y);
 }
 if(!old)for(const [i,p] of seats.entries()){dot(p,11,b.towns.includes(i)?'#952e17':'#1c393d');text(p,p.name,35,-26);}
 else for(const p of [{s:13500,z:-330,name:'Upper springs'},{s:1500,z:-474,name:'Landing'}])text(p,p.name,34,-24);
 for(const p of stops)if((has(b,p.id)||b.heard.includes(p.id))&&!p.id.startsWith('house'))dot(p,has(b,p.id)?5:6,has(b,p.id)?'#284537':'#aa6f31');
 for(const q of b.sightings)dot(q,5,'#a34b24');
 if(b.pin)dot(b.pin,12,'#b53711');
 ctx.save();ctx.translate(X(st.s),Y(st.z));ctx.rotate(st.yaw);ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(-12,-12);ctx.lineTo(-6,0);ctx.lineTo(-12,12);ctx.closePath();ctx.fillStyle='#fff5d0';ctx.fill();stroke('#19282e',4);ctx.restore();
 ctx.beginPath();ctx.arc(W/2,Y(select.z),20,0,Math.PI*2);stroke('#fbebbf',6);stroke('#1c3233',2.5);
 ctx.fillStyle='#292b27';ctx.fillRect(42,H-55,500/zoom,4);ctx.font='24px Georgia';ctx.fillText('500 m',92,H-66);
}
