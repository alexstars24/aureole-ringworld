import { blueIce, garden, mineral, vault } from '../ring/formations.ts';
import { cinder, landmarks } from '../ring/habitats.ts';
import { rainShadow, saltPan, savanna } from '../ring/rain-shadow.ts';
import { CIRC,DX,HW,NX,NZ } from '../ring/const.ts';
import { offset, seats, wrap, type Point, type Pose } from '../ring/country.ts';
import { roadAt } from '../ring/trails.ts';
import type { WorldData } from '../ring/field.ts';
import { crossing, type Masonry } from '../ring/masonry.ts';
import { market } from '../ring/workday.ts';
import { DOOR,isPublicRoom } from '../ring/rooms.ts';
import type { House,Village } from '../ring/villages.ts';
import type { RecordBook } from './shelf.ts';

// One projection for drawing, hit testing and dragging. Near a rim the
// selected point can move away from the centre without showing empty paper.
const width=1800,height=800,scales=[500,250,100,50,25,15];
export type Cursor=Point & {level:number};
const across=(z:number)=>Math.max(-HW,Math.min(HW,z));
const metresPerPixel=(level:number)=>2*HW/height/2**level;
export function panMap(cursor:Cursor,x:number,y:number,dt:number){
  const step=dt*560*metresPerPixel(cursor.level)/Math.max(1,Math.hypot(x,y));
  cursor.s=wrap(cursor.s+x*step);
  cursor.z=across(cursor.z-y*step);
}
export function mapView({s,z,level}:Cursor){
  const unit=metresPerPixel(level);
  const limit=HW-height*unit/2,mid=Math.max(-limit,Math.min(limit,z));
  const X=(u:number)=>width/2+offset(u-s)/unit;
  const Y=(v:number)=>height/2+(v-mid)/unit;
  const at=(x:number,y:number)=>({s:wrap(s+(x-width/2)*unit),z:across(mid+(y-height/2)*unit)});
  return {unit,X,Y,at};
}

export function changeScale(cursor:Cursor,step:number,anchor?:[number,number]){
  const level=Math.max(0,Math.min(scales.length-1,cursor.level+step));
  if(level===cursor.level)return;
  // Wheel zoom keeps the ground under the pointer. Buttons zoom on the mark.
  if(anchor){
    const [x,y]=anchor,p=mapView(cursor).at(x,y);
    const unit=metresPerPixel(level);
    cursor.s=wrap(p.s-(x-width/2)*unit);
    cursor.z=across(p.z-(y-height/2)*unit);
  }
  cursor.level=level;
}

export function mapPointer(canvas:HTMLCanvasElement,cursor:Cursor,redraw:()=>void,whole?: (point:Point)=>void){
  function pixel(e:MouseEvent):[number,number]{
    const r=canvas.getBoundingClientRect();
    return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];
  }
  if(whole){
    canvas.onclick=e=>{const p=circuitPoint(...pixel(e));if(p)whole(p);};
    return;
  }
  let wheel=0,last=0;
  canvas.onwheel=e=>{
    e.preventDefault();
    if(!e.deltaY)return;
    if(e.timeStamp-last>200||wheel*e.deltaY<0)wheel=0;
    last=e.timeStamp;
    wheel+=e.deltaY*(e.deltaMode===0?1:40);
    if(Math.abs(wheel)<36)return;
    changeScale(cursor,-Math.sign(wheel),pixel(e));wheel=0;redraw();
  };
  canvas.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    const [x,y]=pixel(e),{s,z}=cursor,{unit}=mapView(cursor);
    let dragging=false;
    canvas.onpointermove=move=>{
      if(move.pointerId!==e.pointerId)return;
      if(!dragging&&Math.hypot(move.clientX-e.clientX,move.clientY-e.clientY)<4)return;
      dragging=true;
      const [u,v]=pixel(move);
      cursor.s=wrap(s+(x-u)*unit);cursor.z=across(z+(y-v)*unit);redraw();
    };
    canvas.onpointerup=up=>{
      if(up.pointerId===e.pointerId&&!dragging){
        Object.assign(cursor,mapView(cursor).at(...pixel(up)));redraw();
      }
    };
    canvas.onlostpointercapture=()=>{canvas.onpointerup=canvas.onpointermove=null;};
  };
}

type Cover=(s:number,z:number)=>number;
function relief(w:WorldData,canopy:Cover){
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
   const s=(x*2+1.5)*DX,z=(y*2+1.5)*DX-HW;
   const dry=rainShadow(s,z),wood=canopy(s,z),ash=cinder(s,z);
   const hay=savanna(s,z)*(1-dry);
   const salt=saltPan(s,z)>.55&&h<282;
   const rgb=pool?h>360||mineral(s,z)>.45?[81,142,154]:[45,101,105]:blueIce(s,z)>.45?[176,215,217]:salt||h>412?[242,226,194]:
     [217-green*74-dry*9-wood*121-ash*86+hay*24,195-green*26-dry*54-wood*63-ash*95-hay*5,144-green*17-dry*57-wood*57-ash*55-hay*33];
   const k=pool?((shore?1.8:1.29)-Math.min(.43,(water[i]-h)*.021)):(1+shade*.61)*contour;
   for(let n=0;n<3;n++)im.data[j+n]=rgb[n]*k+(Math.sin(i*1.781)*3.5);im.data[j+3]=255;
 }
 ctx.putImageData(im,0,0);return c;
}
// At walking scale use the 4 m survey itself for the shoreline and contours,
// not the coarser shaded illustration. Only visit cells under the sheet.
function contours(ctx:Pen,view:ReturnType<typeof mapView>,w:WorldData){
  const {unit,at,X,Y}=view,corner=at(0,0),step=DX/unit;
  const x0=Math.floor(corner.s/DX-.5),y0=Math.max(0,Math.floor((corner.z+HW)/DX-.5));
  const land=new Path2D(),shore=new Path2D();
  function trace(path:Path2D,x:number,y:number,a:number,b:number,c:number,d:number){
    let first=true;
    function edge(u:number,v:number){
      if(first)path.moveTo(u,v);else path.lineTo(u,v);
      first=!first;
    }
    if((a<0)!==(b<0))edge(x+step*a/(a-b),y);
    if((b<0)!==(c<0))edge(x+step,y+step*b/(b-c));
    if((c<0)!==(d<0))edge(x+step*d/(d-c),y+step);
    if((d<0)!==(a<0))edge(x,y+step*a/(a-d));
  }
  const H=w.height,W=w.water;
  for(let j=y0;j<NZ-1&&j<=y0+height/step+1;j++){
    const y=Y((j+.5)*DX-HW);
    for(let i=x0;i<=x0+width/step+1;i++){
      const x=X((i+.5)*DX),k=j*NX+(i+NX)%NX,l=j*NX+(i+1)%NX;
      const a=H[k],b=H[l],c=H[l+NX],d=H[k+NX];
      const low=Math.min(a,b,c,d),high=Math.max(a,b,c,d);
      if(w.wet[k]||w.wet[l]||w.wet[l+NX]||w.wet[k+NX]){
        trace(shore,x,y,a-W[k],b-W[l],c-W[l+NX],d-W[k+NX]);
      }else for(let t=Math.floor(low/12)*12+12;t<=high;t+=12)trace(land,x,y,a-t,b-t,c-t,d-t);
    }
  }
  ctx.lineWidth=1.8;ctx.strokeStyle='#70462065';ctx.stroke(land);
  ctx.lineWidth=7;ctx.strokeStyle='#ede1bc';ctx.stroke(shore);
  ctx.lineWidth=2;ctx.strokeStyle=lake;ctx.stroke(shore);
}

// The little roofs use the same local axes and offset doors as the houses.
function roof(ctx:Pen,q:House,unit:number){
  const a=q.w/(2*unit),b=q.d/(2*unit),fit=q.room!.fit;
  const hall=fit?isPublicRoom(fit.trade):!q.room!.domestic;
  ctx.rotate(q.heading-Math.PI/2);
  ctx.beginPath();
  if(q.round)ctx.arc(0,0,a,0,2*Math.PI);else ctx.rect(-a,-b,2*a,2*b);
  ctx.fillStyle=hall?'#365451':'#91492f';
  ctx.fill();ctx.lineWidth=1.9;ctx.strokeStyle='#493728';ctx.stroke();
  if(unit>=.4)return;
  ctx.fillStyle=hall?'#758779':'#c28059';
  ctx.beginPath();
  if(q.round)ctx.arc(0,0,a,Math.PI,2*Math.PI);
  else{
    const end=q.room!.hip?Math.min(a*.72,b):0;
    ctx.moveTo(-a,-b);ctx.lineTo(a,-b);ctx.lineTo(a-end,0);ctx.lineTo(-a+end,0);
  }
  ctx.fill();
  ctx.beginPath();ctx.moveTo(-a*.65,0);ctx.lineTo(a*.65,0);
  ctx.strokeStyle='#f7cf89';ctx.stroke();
  const u=(fit?.doorX??0)/unit,v=(fit?.front??q.d/2)/unit,r=(fit?.door??DOOR)/unit;
  ctx.fillStyle='#fff3bd';ctx.fillRect(u-r,v-.74/unit,2*r,1.55/unit);
  ctx.fillStyle=ink;ctx.fillRect(u-r,v+.62/unit,2*r,2);
}

// The map uses the same room list as the walking collision index. No
// independent layout of the towns, no second copy of their floor plans.
type Plan={
  world:WorldData; base:HTMLCanvasElement; book:RecordBook;
  launches:(Point&{yaw:number})[];
  stock:Point[];
  upper:{origin:Point;radius:number;outline:Path2D;soil:boolean;hollow:boolean}[];
  villages:Village[]; houses:House[]; masonry:Masonry; decks:ReturnType<Masonry['decks']>;
};
function streets(ctx:Pen,{X,Y,unit}:ReturnType<typeof mapView>,{villages,houses,masonry,decks,launches,stock}:Plan){
  const inside=(x:number,y:number,r:number)=>x+r>=0&&x-r<=width&&y+r>=0&&y-r<=height;
  for(const village of villages){
    const {site,half,lanes,well}=village;
    if(!inside(X(site.s),Y(site.z),half/unit))continue;
    const u=X(site.s),v=Y(site.z);
    ctx.beginPath();ctx.arc(u,v,village.green/unit,0,Math.PI*2);
    ctx.fillStyle='#72835777';ctx.fill();
    ctx.beginPath();
    for(const lane of lanes)for(const [i,[s,z]] of lane.entries()){
      if(!i)ctx.moveTo(X(s),Y(z));else ctx.lineTo(X(s),Y(z));
    }
    ctx.lineJoin=ctx.lineCap='round';
    ctx.lineWidth=2.8/unit+2;ctx.strokeStyle='#86613893';ctx.stroke();
    ctx.lineWidth=2.5/unit;ctx.strokeStyle='#fae8b7';ctx.stroke();
    if(unit<.4){
      for(const side of [-1,1]){
        const x=u+side*market.counter/unit;
        for(let j=0;j<7;j++){
          ctx.fillStyle=j%2?'#fff0c2':'#9d3527';
          ctx.fillRect(x-1/unit,v+(market.z+market.width*(j/7-.5))/unit,2/unit,market.width/(7*unit));
        }
      }
      ctx.beginPath();ctx.arc(X(well[0]),Y(well[1]),1.15/unit,0,2*Math.PI);
      ctx.fillStyle=lake;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=paper;ctx.stroke();
    }
  }
  // Stone landings, stair treads and quays read as one continuous wash.
  ctx.beginPath();
  for(const q of decks){
    const x=X(q.x),y=Y(q.z);
    if(inside(x,y,Math.max(q.a,q.b)/unit))ctx.rect(x-q.a/unit,y-q.b/unit,2*q.a/unit,2*q.b/unit);
  }
  const {s,z,width:w,leaf,approach}=crossing;
  const gap=leaf*(1-Math.cos(masonry.leafAngle));
  for(const side of [-1,1]){
    ctx.rect(X(s-w/2),Y(z+(side<0?-leaf-approach:gap)),w/unit,(leaf+approach-gap)/unit);
  }
  ctx.fillStyle='#b89b70';ctx.fill();
  // Six sewn loops on the saddle pad, at the actual waiting place.
  for(const q of stock){
    const x=X(q.s),y=Y(q.z),l=Math.max(6,1.5/unit);
    if(!inside(x,y,l*2))continue;
    ctx.save();ctx.translate(x,y);
    ctx.fillStyle='#622f20';ctx.strokeStyle='#fff1bc';ctx.lineWidth=1.7;
    ctx.beginPath();ctx.moveTo(0,-l*1.48);ctx.lineTo(l,0);ctx.lineTo(0,l*1.48);ctx.lineTo(-l,0);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff1bc';
    for(const k of [-1,1])for(const j of [-1,0,1]){
      ctx.beginPath();ctx.arc(k*l*.25,j*l*.43,l*.139,0,2*Math.PI);ctx.fill();
    }
    ctx.restore();
  }
  // The launch itself is the mark. It stays where the visitor tied up.
  for(const q of launches){
    const x=X(q.s),y=Y(q.z),l=Math.max(12,2.55/unit);
    if(!inside(x,y,l))continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(q.yaw);
    ctx.beginPath();ctx.moveTo(l,0);
    ctx.quadraticCurveTo(0,-.68*l,-l,-.17*l);
    ctx.lineTo(-l,.17*l);ctx.quadraticCurveTo(0,.68*l,l,0);
    ctx.fillStyle='#174847';ctx.fill();
    ctx.lineWidth=2;ctx.strokeStyle='#ffe9b6';ctx.stroke();
    ctx.fillStyle='#ffe9b6';ctx.fillRect(-1,-.36*l,2,.72*l);
    ctx.restore();
  }
  for(const q of houses){
    const x=X(q.s),y=Y(q.z),a=q.w/(2*unit),b=q.d/(2*unit);
    if(!inside(x,y,a+b))continue;
    ctx.save();ctx.translate(x+4,y+6);
    ctx.fillStyle='#4d342742';ctx.rotate(q.heading-Math.PI/2);
    if(!q.round)ctx.fillRect(-a,-b,2*a,2*b);
    ctx.restore();
    ctx.save();ctx.translate(x,y);roof(ctx,q,unit);ctx.restore();
  }
}

// The contour lines are cut from the walkable layers. Draw the outside
// edges and openings, but keep the watercourse readable through the rock.
function overhead(bodies:Masonry){
  return bodies.strata.map(b=>{
    const outline=new Path2D();
    b.faces((_,side)=>{
      if(!side)return;
      const [a,c]=side;
      outline.moveTo(a.x,a.z);outline.lineTo(c.x,c.z);
    });
    return {origin:b.origin,outline,radius:b.step*b.cols/2,soil:b.origin===garden,hollow:b.origin===vault};
  });
}

export function fieldAtlas(world:WorldData,book:RecordBook,villages:Village[],houses:House[],masonry:Masonry,canopy:Cover,launches:Plan["launches"],stock:Point[]=[]){
  let plan:Plan|undefined;
  return (canvas:HTMLCanvasElement,eye:Pose,cursor:Cursor|null,phi:number)=>{
    plan??={world,launches,stock,upper:overhead(masonry),base:relief(world,canopy),book,villages,houses,masonry,decks:masonry.decks()};
    if(cursor)drawMap(canvas,plan,eye,cursor,phi);
    else circuit(canvas,plan.base,book,eye,phi);
  };
}
function drawMap(canvas:HTMLCanvasElement,plan:Plan,st:Pose,cursor:Cursor,phi:number){
  const {base,world,book:b}=plan;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext('2d')!,view=mapView(cursor),{X,Y,unit}=view;
  const mid=cursor.s,span=unit*width;
  ctx.save();
  for(const seam of [-CIRC,0,CIRC]){
    const x=Math.round(width/2+(seam-mid)/unit);
    if(x<width&&x+CIRC/unit>0)ctx.drawImage(base,x,Y(-HW),CIRC/unit,2*HW/unit);
  }
  const stroke=(c:string,w:number)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();};
  ctx.fillStyle='#0d242e29';
  for(let x=0;x<width;x+=4){
    const s=mid+(x-width/2)*unit;
    if(Math.sin(phi-s*Math.PI*2/CIRC)<0)ctx.fillRect(x,0,4,height);
  }
  if(cursor.level>=3){
    ctx.fillStyle='#f7e3b755';ctx.fillRect(0,0,width,height);
    contours(ctx,view,world);
  }
  ctx.beginPath();
  for(let s=mid-span/2-DX;s<=mid+span/2+DX;s+=DX)ctx.lineTo(X(s),Y(roadAt(s)));
  ctx.lineJoin='round';
  stroke('#936840',Math.max(7,4.2/unit+3));stroke('#ffe9b6',Math.max(4,4.2/unit));
  if(cursor.level>=1)for(const {origin:p,outline,radius,soil,hollow} of plan.upper){
    const x=X(p.s),y=Y(p.z),r=radius/unit;
    if(x+r<0||x-r>width||y+r<0||y-r>height)continue;
    ctx.save();ctx.translate(x,y);ctx.scale(1/unit,1/unit);
    ctx.strokeStyle=hollow?'#5847379c':soil?'#f2c379':'#783f29';
    ctx.lineWidth=(hollow?2.3:3.8)*unit;ctx.lineCap='round';ctx.stroke(outline);
    ctx.restore();
  }
  if(cursor.level>=2)streets(ctx,view,plan);
  ctx.fillStyle=red;
  for(const [s,z] of b.paths){
    const x=X(s),y=Y(z);
    if(x>=0&&x<=width&&y>=0&&y<=height)ctx.fillRect(x-3,y-3,6,6);
  }
  function dot(p:Point,r:number,color:string){
    ctx.beginPath();ctx.arc(X(p.s),Y(p.z),r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();stroke('#f4dfa8',3);
  }
  if(cursor.level<2)for(const [i,p] of seats.entries()){
    const x=X(p.s),y=Y(p.z);
    if(x<0||x>width||y<0||y>height)continue;
    dot(p,11,b.towns.includes(i)?red:lake);
    const label=Math.max(51,y-38);
    ctx.font='44px Georgia';ctx.textAlign='center';ctx.strokeStyle='#f0dfb9';ctx.lineWidth=8;ctx.fillStyle='#1b3030';
    const edge=ctx.measureText(p.name).width/2+15,u=Math.max(edge,Math.min(width-edge,x));
    ctx.strokeText(p.name,u,label);ctx.fillText(p.name,u,label);
  }
  if(cursor.level===1)for(const {p,name} of landmarks){
    const x=X(p.s),y=Y(p.z);
    if(x<160||x>width-160||y<66||y>height-71||Math.hypot(x-width/2,y-height/2)<126)continue;
    ctx.font='italic 32px Georgia';ctx.textAlign='center';
    ctx.strokeStyle='#efe2bf';ctx.lineWidth=6;ctx.fillStyle='#304438';
    ctx.strokeText(name,x,y);ctx.fillText(name,x,y);
  }
  for(const q of b.sightings)dot(q,6,'#a34b24');
  if(b.pin)mark(ctx,X(b.pin.s),Y(b.pin.z),18,red);
  ctx.save();ctx.translate(X(st.s),Y(st.z));ctx.rotate(st.yaw);
  ctx.beginPath();ctx.moveTo(22,0);ctx.lineTo(-14,-14);ctx.lineTo(-7,0);ctx.lineTo(-14,14);ctx.closePath();
  ctx.fillStyle='#fff5d0';ctx.fill();stroke('#19282e',4);ctx.restore();
  ctx.beginPath();ctx.arc(X(cursor.s),Y(cursor.z),29,0,Math.PI*2);stroke('#fbebbf',7);stroke('#1c3233',3);
  const metres=scales[cursor.level],len=metres/unit;
  ctx.translate(44,height-41);
  ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(0,0);ctx.lineTo(len,0);ctx.lineTo(len,-10);
  stroke('#fff0ce',8);stroke(ink,3);
  ctx.font='32px Georgia';ctx.textAlign='center';ctx.strokeStyle='#fff0ce';ctx.lineWidth=6;ctx.fillStyle=ink;
  ctx.strokeText(metres+' m',len/2,-16);ctx.fillText(metres+' m',len/2,-16);
  ctx.restore();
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

function circuit(c:HTMLCanvasElement,base:HTMLCanvasElement,b:RecordBook,pose:Point,phi:number){
 const p=leaf(c,1536,650),w=stripWidth;
 for(const {dir,y} of strips){
   // At the nominal walking scale both settlements at the fold are drawn
   // twice. Do not stretch the low lake when an arc crosses the map seam.
   p.save();p.beginPath();p.rect(left,y,w,stripHeight);p.clip();
   p.translate(left,y);p.scale(dir,1);
   for(const seam of [-CIRC,0,CIRC])p.drawImage(base,Math.round((seam-start)/half*w),0,w*2,stripHeight);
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
