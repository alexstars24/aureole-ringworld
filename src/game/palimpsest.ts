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
// A comparison of street order, not a scale map. The fold is between two
// different towns. Follow the red leaders to the same six doors on either side.
export function pairedPage(c:HTMLCanvasElement,b:RecordBook){
 const p=leaf(c,1440,574),signed=households(b);
 const line=(pts:number[][],color=ink,w=1.7)=>{
   p.beginPath();for(const [x,y] of pts)p.lineTo(x,y);p.strokeStyle=color;p.lineWidth=w;p.stroke();
 };
 const oval=(x:number,y:number,a:number,d:number,angle:number,fill:string)=>{
   p.beginPath();p.ellipse(x,y,a,d,angle,0,Math.PI*2);p.fillStyle=fill;p.fill();p.strokeStyle=ink;p.lineWidth=1.6;p.stroke();
 };
 const roof=(x:number,y:number,w:number,d:number,angle:number,named=false)=>{
   p.save();p.translate(x,y);p.rotate(angle);p.lineWidth=1.8;p.strokeStyle='#60492e';
   p.fillStyle='#80603242';p.fillRect(4-w/2,5-d/2,w,d);
   p.fillStyle=named?'#c37547':'#c4ad7d';p.fillRect(-w/2,-d/2,w,d);
   p.fillStyle=named?'#eab07d':'#f3e1b7';p.fillRect(-w/2,-d/2,w,d/2);
   p.strokeRect(-w/2,-d/2,w,d);line([[-w/2,0],[w/2,0]],'#60492e');
   for(let i=-w/2+5;i<w/2;i+=6)line([[i,0],[i-4,d/2]],'#7b583c',1);
   p.fillStyle=named?red:ink;p.fillRect(-4,d/2,8,4);p.restore();
 };
 p.lineJoin='round';line([[717,20],[717,554]],'#a3844e');line([[723,20],[723,554]],'#a3844e');
 for(const port of [false,true]){
   p.save();p.translate(port?1079:361,286);
   text(p,port?'Bellhaven · Maren':'Linden · Elin',0,-203,39);
   text(p,port?'Harbor register':'Before the impoundment',0,-167,23,red);
   p.beginPath();p.rect(-320,-146,640,381);p.clip();
   const ys=[-105,-57,-9,57,105,153];
   const road=(y:number)=>port?65+35*Math.sin((y+14)/78):49+5*Math.cos(y/69);
   const shore=(x:number)=>port?203-21*Math.sin((x+40)*.013):15+23*Math.sin(x*.013)-x*.07;
   // Engraved slope lines end at the margin reserved for the household book.
   for(let j=0;j<9;j++){
     const edge=Array.from({length:40},(_,i)=>[244+j*12+23*Math.sin(i*.22+j*.11),i*9-145]);
     line(edge,'#92733875',1.35);
   }
   const street=[[-138,-142],...Array.from({length:39},(_,i)=>[road(i*9-142),i*9-142])];
   for(const [col,w] of [['#866942',27],['#f1dfb5',23]] as const){
     line(street,col,w);line([[-166,17],[86,20],[233,10],[311,-17]],col,w*.65);
   }
   const wx=road(20);
   oval(wx,20,38,27,0,'#eddbac');
   for(const [i,y] of ys.entries()){
     const x=road(y),tilt=port?-.25*Math.cos((y+14)/78):.02;
     roof(x-70,y,55,26,tilt,signed);
     roof(x-136,y+2,36+(i%2)*8,23,tilt*.35);
     roof(x+61,y+2,42,23+i%3*4,tilt);
     if(i!==2&&i!==3)roof(x+126,y-3,58-i%3*6,31,-tilt);
     for(let k=0;k<3;k++){
       const tx=x+170+k*14,ty=y+3+Math.sin(k*7+i)*8;
       oval(tx,ty,7,9,.2,'#a3a370');line([[tx-3,ty+2],[tx,ty-4]],'#64643e');
     }
   }
   const coast=Array.from({length:67},(_,i)=>[i*10-330,shore(i*10-330)]);
   line(coast,lake,3);p.lineTo(330,245);p.lineTo(-330,245);p.fillStyle=port?'#367b817c':'#1d748555';p.fill();
   for(const [x,y] of coast)for(let i=0;i<3;i++){
     const u=y+8+i*6+Math.sin(x*.08+i);line([[x,u],[x+8,u-1]],'#285d646b',1.45);
   }
   if(port){
     for(const k of [-1,1]){
       const u=road(196)+k*16;line([[u,176],[u,231]],ink,9);line([[u,176],[u,231]],'#af8559',6);
       oval(u+k*18,212,6,17,-.13,paper);line([[u+k*18,198],[u+k*18,225]],ink,1);
     }
   }
   mark(p,wx,20,10,ink);text(p,'Well',wx+53,26,20);
   if(signed)for(const [i,y] of ys.entries()){
     const x=road(y)-70;
     line([[-229,y+3],[-181,y+3],[-157,y+20],[x,y+20]],'#f6e4b9',5);
     line([[-229,y+3],[-181,y+3],[-157,y+20],[x,y+20]],red,2);mark(p,x,y+20,5);
     p.fillStyle=paper;p.fillRect(-316,y-16,86,35);
     text(p,['Wren','Ash','Tam','Fenn','Lowe','Linn'][i],-274,y+10,27,red);
     if(i===5&&has(b,'way7')){
       // The ferrier's complaint makes sense of the bee by Linn's door.
       for(const k of [-1,1])oval(-201+k*8,y-13,6,10,k*.64,paper);
       oval(-201,y-5,6,11,0,'#dea441');
       for(const dy of [-8,-2])line([[-207,y+dy],[-195,y+dy]],ink,3);
     }
   }
   p.restore();
 }
}
