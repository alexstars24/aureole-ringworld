// Field drawings use the same compass, paper, type and pigments as the atlas.
// The first sheet is a pair of 12 km transects from the landing to the springs.
import { offset,seats,wrap } from '../ring/country.ts';
import { CIRC,HW } from '../ring/const.ts';
import { has,households,matched,type Point,type RecordBook } from './journey.ts';
const ink='#3e392d',lake='#245f65',red='#8c361e',paper='#e1d1a9';
type Pen=CanvasRenderingContext2D;
function leaf(c:HTMLCanvasElement,w:number,h:number){
 c.width=w;c.height=h;const p=c.getContext('2d')!;
 p.fillStyle=paper;p.fillRect(0,0,w,h);
 let salt=9751;const rand=()=>{salt=salt*16807%2147483647;return salt/2147483647;};
 for(let i=0;i<9000;i++){p.fillStyle=i%2?'#7f59240c':'#fff2c82b';p.fillRect(rand()*w,rand()*h,rand()*6+1,rand()*2+.3);}
 p.strokeStyle='#937c51';p.lineWidth=1.5;p.strokeRect(13,13,w-26,h-26);p.strokeRect(19,19,w-38,h-38);
 return p;
}
function text(p:Pen,str:string,x:number,y:number,size=23,color=ink,align:CanvasTextAlign='center'){
 p.textAlign=align;p.fillStyle=color;p.font=`italic ${size}px Georgia,serif`;p.fillText(str,x,y);
}
function mark(p:Pen,x:number,y:number,r:number,color=red){
 p.lineWidth=2;p.strokeStyle=color;p.fillStyle=paper;p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.fill();p.stroke();
 p.fillStyle=color;p.beginPath();p.arc(x,y,r*.47,0,Math.PI*2);p.fill();
}
export function circuit(c:HTMLCanvasElement,base:HTMLCanvasElement,b:RecordBook,pose:Point,old:boolean,phi:number){
 const p=leaf(c,1536,650),w=1340,left=98;
 for(const dir of [1,-1]){
   const y=dir===1?83:382,centre=y+94;
   // At the nominal walking scale both settlements at the fold are drawn
   // twice. Do not stretch the low lake when an arc crosses the map seam.
   p.save();p.beginPath();p.rect(left,y,w,188);p.clip();
   p.translate(left,y);p.scale(dir,1);
   for(const start of [-CIRC,0,CIRC])p.drawImage(base,(start-1500)/12000*w,0,w*2,188);
   p.restore();
   const X=(s:number)=>left+(dir>0?wrap(s-1500):wrap(1500-s))/12000*w;
   const Y=(z:number)=>centre+z/HW*94;
   p.fillStyle='#0d252d39';
   for(let j=0;j<w;j+=4)if(Math.sin(phi-(1500+dir*j*12000/w)*Math.PI*2/CIRC)<0)p.fillRect(left+j,y,4,188);
   p.lineWidth=2;p.strokeStyle='#8f7446';p.strokeRect(left,y,w,188);
   text(p,dir>0?'Maren  /  the river through the trees':'Elin  /  the long lakes',left,y-21,30,dir>0?red:lake,'left');
   text(p,'12 km',left+w,y-21,24,ink,'right');
   const dot=(q:Point,r:number,color:string)=>{const x=X(q.s);if(x<=left+w)mark(p,x,Y(q.z),r,color);};
   if(!old){
     for(const q of seats){const x=X(q.s);if(x>left+w)continue;dot(q,7,ink);text(p,q.name,x,y+222,24);}
     for(const [s,z] of b.paths){const x=X(s);if(x>left+w)continue;p.fillStyle=red;p.fillRect(x-1.8,Y(z)-1.8,3.6,3.6);}
     if(b.pin)dot(b.pin,12,red);dot(pose,10,'#11242b');
   }else{
     text(p,'Landing',left,y+222,24);text(p,'Meet here',left+w-12,y+222,24,red);
     p.setLineDash([6,7]);p.strokeStyle=dir>0?red:lake;p.lineWidth=3;p.beginPath();
     p.moveTo(left,centre-30);p.bezierCurveTo(422,centre-8,968,centre-52,left+w,centre-24);p.stroke();p.setLineDash([]);
   }
   mark(p,left+w,centre-24,8,red);
 }
}
// A town survey lives in metres, not percentages of the quest. One fixed mark
// pins the paper; two fix its rotation, revealing where the new waterline lies.
export function surveySheet(c:HTMLCanvasElement,b:RecordBook,shore:boolean){
 const p=leaf(c,1240,540),bend=has(b,'bend'),well=has(b,'well');
 const x=(s:number)=>522+offset(s-13500)*4.05;
 const y=(z:number)=>245+(z+362)*2.83;
 p.fillStyle='#7867371f';for(let i=0;i<19;i++)p.fillRect(60+i*45,30,1,478);
 p.fillStyle='#ad8e5f30';p.fillRect(850,20,369,500);
 p.strokeStyle=ink;p.lineWidth=2;
 for(const side of [-1,1]){
   for(let i=0;i<10;i++){
     if(i===6)continue;
     const a=x(13500+side*(11+Math.sin(i*4)**2*4))-24,d=y(-402+11.5*i)-12;
     p.fillStyle=i===1?'#a87e483f':'#8a69311a';p.fillRect(a,d,48,24);p.strokeRect(a,d,48,24);
     p.fillStyle=ink;p.fillRect(a+(side<0?46:-2),d+8,4,8);
   }
   p.beginPath();p.moveTo(302,y(-414)+side*8);p.lineTo(522+side*12,y(-414)+side*8);p.lineTo(522+side*12,485);p.lineWidth=2;p.stroke();
 }
 if(shore){p.fillStyle='#2674836b';p.strokeStyle=lake;p.lineWidth=3;p.beginPath();p.moveTo(25,303);p.bezierCurveTo(263,303,387,234,522,248);p.bezierCurveTo(619,266,710,191,847,212);p.stroke();p.lineTo(847,516);p.lineTo(25,516);p.fill();}
 for(const [on,xx,yy,label] of [[bend,522,y(-414),'Turn of Upper Street'],[well,522,y(-332),'First well']] as const){
   const c=on?red:ink;mark(p,xx,yy,9,c);p.strokeStyle=c;p.beginPath();p.moveTo(xx-9,yy);p.lineTo(386,yy-21);p.lineTo(91,yy-21);p.stroke();text(p,label,95,yy-34,25,c,'left');
   text(p,on?'Maren · field mark':'Elin · first survey',95,yy+7,21,c,'left');
 }
 text(p,'Linden',1033,94,49);text(p,shore?'The new shore':'The first register',1033,136,25,lake);
 text(p,bend?'Bend   ·   fixed':'Bend   ·   unmarked',1033,230,26,bend?red:ink);
 text(p,well?'Well   ·   fixed':'Well   ·   unmarked',1033,280,26,well?red:ink);
 text(p,matched(b)?'82 m apart':'Upper Street',1033,340,27);text(p,shore?'Maren, after Elin':'E.   /   sheet 2',1033,467,25,red);
 p.lineWidth=4;p.strokeStyle=ink;p.beginPath();p.moveTo(78,466);p.lineTo(159,466);p.stroke();text(p,'20 m',118,452,18);
}
export function pairedPage(c:HTMLCanvasElement,b:RecordBook){
 const p=leaf(c,1440,574);p.lineWidth=1.8;p.strokeStyle='#896132';p.strokeRect(716,20,7,534);
 for(const side of [0,1]){
   const x=359+side*718;p.save();p.translate(x,286);p.lineWidth=2;
   text(p,side?'Bellhaven · Maren':'Linden · Elin',0,-202,39);
   text(p,side?'Harbor register':'Before the impoundment',0,-166,22,red);
   p.save();p.beginPath();p.rect(-324,-147,648,375);p.clip();
   for(let i=0;i<6;i++){
     const y=i*51-113,curve=side?26*Math.sin(.67*i):6*Math.cos(i);
     for(const j of [-1,1])for(let k=0;k<4;k++){
       const xx=curve+j*(76+k*62)-(j<0?45:0),yy=y-16+Math.sin(i+j+k)*3;
       p.fillStyle=i%2?'#a877463a':'#7455241a';p.fillRect(xx,yy,46,31);p.strokeStyle='#69513b';p.strokeRect(xx,yy,46,31);
       p.beginPath();p.moveTo(xx,yy+31);p.lineTo(xx+45,yy);p.stroke();
     }
     if(households(b))text(p,['Wren','Ash','Tam','Fenn','Lowe','Linn'][i],curve,y+7,24,red);
   }
   p.fillStyle='#19565c57';p.strokeStyle=lake;p.lineWidth=3;p.beginPath();p.moveTo(-330,side?178:-14);p.bezierCurveTo(-88,side?182:-81,93,side?165:62,333,side?136:4);p.stroke();p.lineTo(330,230);p.lineTo(-330,230);p.fill();p.restore();
   mark(p,side?-57:49,43,10,red);text(p,'Well',side?-54:57,76,17);p.restore();
 }
}
