// Small work shown on a table, stacked within a storage footprint, or sold
// on the green. These pieces share the room batch, not individual meshes.
import { type Builder, WOOD, JOINERY, CLOTH, STONE, WALL } from './masonry-kit.ts';
import { hanging,threads } from './weavings.ts';
import { market } from '../ring/workday.ts';
import { mulberry } from '../ring/noise.ts';

const oak=[.163,.077,.033],ash=[.39,.203,.083],iron=[.057,.06,.055],flax=[.74,.606,.423],
  green=[.15,.233,.048],gilt=[.59,.319,.066],red=[.44,.062,.031],slate=[.202,.202,.19];
const tint=(c:number[],k:number)=>c.map(v=>v*k);

// Profile in radius and height, with optional oval section. Cap the ends
// with a triangle fan, rather than leaving a hole or a degenerate quad.
function turn(B:Builder,x:number,y:number,z:number,r:number,h:number,profile:number[][],c:number[],mat:number,n=10,aspect=1){
  const point=(j:number,a:number,b:number)=>[x+r*a*Math.cos(j*2*Math.PI/n),y+b*h,z+r*a*aspect*Math.sin(j*2*Math.PI/n)];
  for(let k=1;k<profile.length;k++){
    const [a,u]=profile[k-1],[b,v]=profile[k];
    for(let i=0;i<n;i++){
      const angle=(i+.5)*2*Math.PI/n,X=Math.cos(angle)*h*(v-u),Y=r*(a-b),Z=Math.sin(angle)*h*(v-u)/aspect;
      const len=Math.hypot(X,Y,Z),normal=[X/len,Y/len,Z/len],l=i*r*6.28/n,t=(i+1)*r*6.28/n;
      const p=point(i+1,a,u),q=point(i,a,u),s=point(i,b,v);
      const uv=[[t,u*h],[l,u*h],[l,v*h],[t,v*h]];
      if(!b)B.tri([p,q,s],[[r,0],[0,0],[r*.5,r]],normal,c,mat);
      else B.quad([p,q,s,point(i+1,b,v)],uv,normal,c,mat);
    }
  }
}

export function stock(B:Builder,trade:string,x:number,y:number,z:number,w:number,d:number,h:number,seed:number){
  const box=(u:number,v:number,t:number,width:number,height:number,depth:number,c:number[],mat=WOOD)=>
    B.box(x+u-width/2,x+u+width/2,y+v,y+v+height,z+t-depth/2,z+t+depth/2,c,mat);
  const rand=mulberry(seed),r=Math.min(w*.47,d*.226);
  if(trade==='truss'||trade==='stone'||trade==='byre'){
    const stone=trade==='stone',fleece=trade==='byre',rows=stone?3:fleece?4:5;
    for(let j=0;j<rows;j++){
      const tone=stone?slate:fleece?(j%3===1?threads[3]:flax):ash;
      box((rand()-.5)*.037,j*h/rows,(rand()-.5)*.08,w*(.83+.127*rand()),h/rows-.008,d*.95,
        tint(tone,.78+.48*rand()),stone?WALL+8:fleece?CLOTH:WOOD);
    }
    for(const k of [-1,1])box(0,0,k*d*.29,w,h+.006,.043,stone?oak:fleece?gilt:iron);
  }else for(const sign of [-1,1]){
    const Z=z+d*.245*sign;
    if(trade==='malt'||trade==='mill'){
      const s=.84+.16*rand(),H=h*s;
      turn(B,x,y,Z,r,H,[[.68,0],[1,.29],[.89,.7],[.26,.86],[.36,.98],[0,1]],tint(flax,.56+.46*rand()),CLOTH,9);
      turn(B,x,y,Z,r,H,[[.977,.38],[.956,.47]],threads[1],CLOTH,9);
      B.cyl(x,Z,r*.302,y+.841*H,y+.9*H,9,oak,WOOD);
    }else{
      turn(B,x,y,Z,r,h,[[.79,0],[1,.48],[.79,1],[0,1]],tint(ash,.73+.48*rand()),JOINERY,12);
      for(const v of [.102,.81])B.cyl(x,Z,r*.894,y+v*h,y+(v+.08)*h,12,iron,WOOD);
      box(.28*r,h,sign*d*.245,.074,.019,.078,oak);
    }
  }
}

// A spill of leaves and four-petalled flowers, all rooted in one trough.
export function sill(B:Builder,x:number,y:number,z:number,w:number,seed:number){
  const r=mulberry(seed),flower=seed%3===0?flax:seed%3===1?red:[.705,.37,.062];
  B.box(x-w/2,x+w/2,y-.22,y,z-.125,z+.125,ash,WOOD,true);
  B.box(x-w/2-.02,x+w/2+.02,y-.07,y+.01,z-.145,z+.145,oak,WOOD);
  for(let i=0;i<11;i++){
    const X=x+w*(i/11-.45),H=y+.095+r()*.22,Z=z+r()*.1;
    const c=tint(green,.55+1.03*r());
    for(const k of [-1,1]){
      const t=i%4===0&&k===1?y-.29:H;
      B.tri([[X-.061,y,Z],[X+.061,y,Z],[X+k*.134,t,Z+.11]],[[0,0],[.12,0],[.07,.2]],[0,.6,.8],c,CLOTH);
    }
    if(i%3===1)continue;
    const a=X-.085,b=H-.046;
    for(const k of [-1,1])B.quad([[a-.082,b-k*.032,Z+.12],[a-.034,b-k*.08,Z+.12],[a+.082,b+k*.032,Z+.12],[a+.034,b+k*.08,Z+.12]],
      [[0,0],[.06,0],[.06,.13],[0,.13]],[0,.32,.947],flower,CLOTH);
  }
}

// The shop's front edge is X. The goods are kept inside the counter;
// hanging samples sit at the back, away from the lane and the shop door.
export function wares(B:Builder,x:number,y:number,z:number,width:number,side:number,area:number,seed:number){
  const rand=mulberry(seed),paint=threads[area],back=x-side*.4;
  const box=(X:number,Y:number,Z:number,w:number,h:number,d:number,c:number[],m=WOOD)=>
    B.box(X-w/2,X+w/2,Y,Y+h,Z-d/2,Z+d/2,c,m,true);
  const modes=['jars','bread','bowls','cloth','cloth','books','bowls','jars'];
  const layout=side===1?modes[area]:area===1?'fruit':area===0?'bread':area===4?'books':'fruit';
  const staffed=side<0;
  const gap=staffed?.64:0,end=width*.405;
  for(const k of [-1,1])box(back,y+.59,z+k*(end+gap)/2,.21,.063,end-gap,ash);
  for(const k of [-1,1]){
    box(back,y,z+width*.38*k,.12,1.69,.126,oak);
    box(back,y+1.61,z+width*.38*k,.18,.104,.392,gilt);
    // Short lengths handed over the counter and caught under a batten.
    hanging(B,x+.527*side,y-.045,z+width*.282*k,.597,.77,area,paint,0,-side);
    box(x+.53*side,y-.082,z+width*.282*k,.064,.072,.66,ash);
  }
  box(back,y+1.62,z,.088,.076,width*.79,oak);
  for(let j=-2;j<=2;j++){
    const Z=z+j*.157*width,dye=[paint,flax,red,green,gilt][j+2],c=rand()>.5?dye:paint;
    if(Math.abs(j)===2){
      // Keep a real patch of the worktop free for today's deliveries.
      const end=z+Math.sign(j)*market.rack;
      box(x,y,end,.66,.027,.56,ash);
      for(const t of [-1,1])box(x,y+.027,end+t*.255,.664,.045,.031,oak);
      continue;
    }
    // The merchant works in the gap between the two racks. Keep their
    // head, elbows and work surface free through the whole animation.
    if(staffed&&!j){
      box(x,y,Z,.624,.036,.703,ash);
      box(x+side*.192,y+.037,Z,.162,.006,.337,flax,CLOTH);
      continue;
    }
    const jar=(X:number,Y:number,T:number,r:number,H:number,col:number[])=>{
      turn(B,X,Y,T,r,H,[[.55,0],[1,.39],[.91,.66],[.46,.81],[.48,.95],[.61,1],[.39,1],[.36,.86]],col,CLOTH);
      B.cyl(X,T,r*1.02,Y+.37*H,Y+.455*H,10,flax,CLOTH);
    };
    if(layout==='cloth'||layout==='books'){
      const books=layout==='books';
      for(let i=0,count=3+Math.floor(rand()*3);i<count;i++){
        const h=y+i*.082,W=.44-.023*i,D=(books?.45:.59)-i*.011;
        box(x,h,Z,W,.079,D,i%2?c:dye,books?WOOD:CLOTH);
        box(x+side*W*.5,h+.014,Z,.008,.047,D-.023,flax,CLOTH);
        if(!books)box(x,h,Z,W+.016,.084,.053,gilt);
      }
      if(j%2===0)hanging(B,back+.09*side,y+1.64,Z,.48,.89,area,dye,0,-side);
    }else if(layout==='fruit'||layout==='bread'){
      box(x,y,Z,.631,.078,.662,ash);
      for(const k of [-1,1]){
        box(x+.305*k,y+.067,Z,.035,.127,.656,oak);box(x,y+.067,Z+.317*k,.608,.133,.035,ash);
      }
      if(layout==='fruit'){
        for(let i=0;i<13;i++){
          const count=i<9?3:2,a=i%count-(count-1)*.5,b=Math.floor((i<9?i:i-9)/count)-(count-1)*.5;
          turn(B,x+a*.183,y+(i<9?.08:.206),Z+b*.188,.093,.178,[[.57,0],[1,.48],[.82,.87],[0,1]],tint([red,green,gilt][(j+2)%3],.76+.48*rand()),CLOTH,6);
        }
      }else for(const k of [-1,0,1]){
        const X=x+k*.185;
        turn(B,X,y+.108,Z,.099,.179,[[.78,0],[1,.55],[.74,.86],[0,1]],tint([.58,.26,.068],.79+.32*rand()),CLOTH,9,2.81);
        for(const q of [-1,0,1])box(X,y+.257,Z+.093*q,.083,.027,.021,flax,CLOTH);
      }
    }else if(layout==='bowls'){
      for(let k=0;k<3+j%2;k++)turn(B,x,y+.093*k,Z,.26,.21,[[.54,0],[1,.94],[.93,1],[.6,.24],[0,.24]],k%2?flax:dye,CLOTH,12);
    }else{
      jar(x,y,Z,.218,.52+.14*rand(),dye);
      jar(x+side*.22,y,Z+.24,.101,.25,c);
    }
    if(layout!=='cloth'&&layout!=='books'){
      jar(back,y+.653,Z,.128,.29+.21*rand(),j%2?paint:flax);
      if(j%2===0){
        box(back,y+1.493,Z,.037,.143,.049,gilt);
        turn(B,back,y+1.214,Z,.105,.286,[[1,0],[.66,.22],[.54,.72],[.22,.95],[0,1]],gilt,WOOD);
      }
    }
  }
}

// Coping stones, a windlass with rope and handle, and a hooped stave
// bucket below it. The wall, roof and axle posts stay in the far batch.
export function windlass(B:Builder,y:number,part:(n:number)=>void){
  const p=(i:number,r:number,h:number)=>[Math.cos(i*Math.PI/8)*r,y+h,Math.sin(i*Math.PI/8)*r];
  for(let j=0;j<16;j++){
    const a=j+.016,b=j+.984,h=.914+.009*Math.sin(j*35),c=tint([.43,.397,.337],.86+Math.cos(j*3.2)*.16);
    const uv=[[0,0],[.39,0],[.39,.32],[0,.32]];
    B.quad([p(a,.724,h),p(b,.724,h),p(b,1.065,h),p(a,1.065,h)],uv,[0,1,0],c,STONE);
    for(const k of [-1,1]){
      const r=k>0?1.065:.724,d=(j+.5)*Math.PI/8;
      B.quad([p(b,r,.72),p(a,r,.72),p(a,r,h),p(b,r,h)],uv,[k*Math.cos(d),0,k*Math.sin(d)],c,STONE);
    }
  }
  B.cyl(0,0,.724,y+.15,y+.74,16,slate,WALL+8);
  turn(B,0,y+.42,0,.731,.02,[[1,1],[0,1]],[.021,.049,.052],CLOTH,16);
  function drum(x:number,r:number,len:number,c:number[]){
    const P=(i:number,X:number)=>[X,y+1.828+r*Math.sin(Math.PI*i/5),r*Math.cos(Math.PI*i/5)];
    for(let i=0;i<10;i++){
      const a=(i+.5)*Math.PI/5;
      B.quad([P(i,x),P(i,x+len),P(i+1,x+len),P(i+1,x)],[[0,0],[len,0],[len,r*.63],[0,r*.63]],[0,Math.sin(a),Math.cos(a)],c,WOOD);
    }
  }
  part(0);
  drum(-1.057,.082,2.224,oak);drum(-.69,.157,1.38,ash);
  for(let i=0;i<12;i++)drum(-.24+i*.04,.18,.041,i%2?ash:flax);
  B.box(1.101,1.172,y+1.46,y+1.933,-.053,.053,iron,WOOD,true);
  B.box(1.102,1.371,y+1.47,y+1.534,-.042,.042,ash,WOOD,true);
  part(1);
  B.cyl(.06,.175,.017,y+1.23,y+1.839,6,flax,CLOTH);
  part(2);
  turn(B,.06,y+.722,.175,.226,.374,[[.81,0],[1,.98],[.897,1],[.762,.21],[0,.21]],ash,JOINERY);
  for(const k of [-1,1]){
    B.cyl(.06,.175,.213+k*.015,y+.889+k*.12,y+.924+k*.12,12,iron,WOOD);
    B.box(.06+k*.19-.012,.06+k*.19+.012,y+1.065,y+1.245,.16,.19,iron,WOOD);
  }
  B.box(-.149,.27,y+1.232,y+1.257,.156,.2,iron,WOOD,true);
}
