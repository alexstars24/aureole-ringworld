import { rainShadow } from '../ring/rain-shadow.ts';
import { CIRC,HW,NX,NZ } from '../ring/const.ts';
import { offset, seats, wrap, type Point, type Pose } from '../ring/country.ts';
import { roadAt } from '../ring/trails.ts';
import type { WorldData } from '../ring/field.ts';
import type { RecordBook } from './shelf.ts';

const width=1800,height=800,zoom=2*HW/height;
export function detailPoint(x:number,y:number,centre:number):Point{
 return {s:wrap(centre+(x-width/2)*zoom),z:(y-height/2)*zoom};
}

export function relief(w:WorldData){
 const c=document.createElement('canvas');c.width=NX/2;c.height=NZ/2;
 const ctx=c.getContext('2d')!,im=ctx.createImageData(c.width,c.height);
 const {height:H,wet,water}=w;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   const i=(y*2+1)*NX+x*2+1,j=(y*c.width+x)*4,h=H[i];
   const shade=Math.max(-.7,Math.min(.7,(H[i-1]-H[i]+H[i-NX]-H[i])*.115));
   const green=Math.max(0,1-Math.abs(h-86)/142)*.4;
   const contour=h%24<Math.abs(H[i-1]-h)*.84?.82:1;
   const pool=wet[i];
   const shore=pool&&(!wet[i-1]||!wet[i-NX]);
   const dry=rainShadow(x*8+6,y*8+6-HW);
   const rgb=pool?[45,101,105]:[217-green*74-dry*9,195-green*26-dry*54,144-green*17-dry*57];
   const k=pool?((shore?1.8:1.29)-Math.min(.43,(water[i]-h)*.021)):(1+shade*.61)*contour;
   for(let n=0;n<3;n++)im.data[j+n]=rgb[n]*k+(Math.sin(i*1.781)*3.5);im.data[j+3]=255;
 }
 ctx.putImageData(im,0,0);return c;
}
export function drawMap(canvas:HTMLCanvasElement,base:HTMLCanvasElement,b:RecordBook,st:Pose,select:Point,phi:number){
 const W=canvas.width=width,H=canvas.height=height;
 const ctx=canvas.getContext('2d')!,mid=wrap(select.s),span=zoom*W;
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
 for(const [i,p] of seats.entries()){dot(p,11,b.towns.includes(i)?'#952e17':'#1c393d');text(p,p.name,35,-26);}
 for(const q of b.sightings)dot(q,5,'#a34b24');
 if(b.pin)dot(b.pin,12,'#b53711');
 ctx.save();ctx.translate(X(st.s),Y(st.z));ctx.rotate(st.yaw);ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(-12,-12);ctx.lineTo(-6,0);ctx.lineTo(-12,12);ctx.closePath();ctx.fillStyle='#fff5d0';ctx.fill();stroke('#19282e',4);ctx.restore();
 ctx.beginPath();ctx.arc(W/2,Y(select.z),20,0,Math.PI*2);stroke('#fbebbf',6);stroke('#1c3233',2.5);
 ctx.fillStyle='#292b27';ctx.fillRect(42,H-55,500/zoom,4);ctx.font='24px Georgia';ctx.fillText('500 m',92,H-66);
}

// Whole-ring sheet: two transects from the landing to the opposite shore.
export const ink='#3e392d',lake='#245f65',red='#8c361e',paper='#e1d1a9';
type Pen=CanvasRenderingContext2D;
export function leaf(c:HTMLCanvasElement,w:number,h:number){
 c.width=w;c.height=h;const p=c.getContext('2d')!;
 p.fillStyle=paper;p.fillRect(0,0,w,h);
 let salt=9751;const rand=()=>{salt=salt*16807%2147483647;return salt/2147483647;};
 for(let i=0;i<9000;i++){p.fillStyle=i%2?'#7f59240c':'#fff2c82b';p.fillRect(rand()*w,rand()*h,rand()*6+1,rand()*2+.3);}
 p.strokeStyle='#937c51';p.lineWidth=1.5;p.strokeRect(13,13,w-26,h-26);p.strokeRect(19,19,w-38,h-38);
 return p;
}
export function text(p:Pen,str:string,x:number,y:number,size=23,color=ink,align:CanvasTextAlign='center'){
 p.textAlign=align;p.fillStyle=color;p.font=`italic ${size}px Georgia,serif`;p.fillText(str,x,y);
}
export function mark(p:Pen,x:number,y:number,r:number,color=red){
 p.lineWidth=2;p.strokeStyle=color;p.fillStyle=paper;p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.fill();p.stroke();
 p.fillStyle=color;p.beginPath();p.arc(x,y,r*.47,0,Math.PI*2);p.fill();
}
// Drawing and picking use the same two strips. Margins and captions are
// outside the map, and both directions run from the landing to the far shore.
const left=98, stripWidth=1340, stripHeight=188, start=seats[0].s, half=CIRC/2;
const strips=[{dir:1,y:83},{dir:-1,y:382}];

export function circuitPoint(x:number,y:number):Point|null{
  const row=strips.find(r=>y>=r.y&&y<=r.y+stripHeight);
  if(!row||x<left||x>left+stripWidth)return null;
  return {s:wrap(start+row.dir*(x-left)/stripWidth*half),z:((y-row.y)/stripHeight-.5)*2*HW};
}

export function circuit(c:HTMLCanvasElement,base:HTMLCanvasElement,b:RecordBook,pose:Point,phi:number){
 const p=leaf(c,1536,650),w=stripWidth;
 for(const {dir,y} of strips){
   // At the nominal walking scale both settlements at the fold are drawn
   // twice. Do not stretch the low lake when an arc crosses the map seam.
   p.save();p.beginPath();p.rect(left,y,w,stripHeight);p.clip();
   p.translate(left,y);p.scale(dir,1);
   for(const seam of [-CIRC,0,CIRC])p.drawImage(base,(seam-start)/half*w,0,w*2,stripHeight);
   p.restore();
   const X=(s:number)=>left+wrap(dir*(s-start))/half*w;
   const Y=(z:number)=>y+(.5+z/(2*HW))*stripHeight;
   p.fillStyle='#0d252d39';
   for(let j=0;j<w;j+=4)if(Math.sin(phi-(start+dir*j*half/w)*Math.PI*2/CIRC)<0)p.fillRect(left+j,y,4,stripHeight);
   p.lineWidth=2;p.strokeStyle='#8f7446';p.strokeRect(left,y,w,stripHeight);
   text(p,dir>0?'Forest river':'Long lakes',left,y-21,30,dir>0?red:lake,'left');
   text(p,'12 km',left+w,y-21,24,ink,'right');
   const dot=(q:Point,r:number,color:string)=>{const x=X(q.s);if(x<=left+w)mark(p,x,Y(q.z),r,color);};
   for(const q of seats){const x=X(q.s);if(x>left+w)continue;dot(q,7,ink);text(p,q.name,x,y+222,24);}
   for(const [s,z] of b.paths){const x=X(s);if(x>left+w)continue;p.fillStyle=red;p.fillRect(x-1.8,Y(z)-1.8,3.6,3.6);}
   if(b.pin)dot(b.pin,12,red);
   dot(pose,10,'#11242b');
 }
}
