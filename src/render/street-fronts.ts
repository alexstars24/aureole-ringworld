// Street sections, all measurements in the outward-facing frame of the door.
// The brackets on the houses hang from the wall. The much deeper arcades
// under the water offices actually stand on the street.
import { Builder, JOINERY, WOOD, STONE, WALL, LINEN, METAL, LANTERN, GLAZE, nearKey } from './masonry-kit.ts';
import type { Masonry } from '../ring/masonry.ts';
import type { House } from '../ring/villages.ts';
import { hash, mulberry } from '../ring/noise.ts';
import { craftAt, rakeBox } from '../ring/rooms.ts';

const oak=[.163,.086,.043],cream=[.62,.524,.37],lime=[.56,.492,.375],slate=[.238,.22,.186];
const stone=WALL+8;
const sides=[-1,1];

// In the frame of the ridge, not necessarily the door. A slate overhang
// has a broken lip; a metal one folds over the fascia. Both drain towards
// the same return at the corner. Nothing projects into the opening.
export function eaves(B:Builder,q:House,heading:number,w:number,d:number,y:number,o:number,pat:number,c:number[]){
  if(q.stilts||pat!==0&&pat!==3&&pat!==5)return;
  const r=w*.5+o,z=d*.5+o;
  const low=q.seed>.5?1:-1,x=low*(w*.5-.15);
  const metal=q.seed*73%1>.43?[.079,.138,.119]:[.154,.105,.063],edge=[.092,.075,.062];
  B.at(q.s,q.z,heading,nearKey(q.s,q.z));
  for(const k of sides){
    const front=k*z;
    if(pat!==5){
      const n=Math.round(2*r/(pat===3?.269:.304)),pitch=2*r/n;
      for(let i=0;i<n;i++){
        const l=i*pitch-r,a=l+pitch-.006,v=Math.sin(i*431+q.seed*17);
        const F=front+k*(.082+.024*v),Y=y-.032+v*.011;
        const p=[[l,Y,F],[a,Y,F],[a,y+.009,F],[l,y+.009,F]];
        const uv=[[l,0],[a,0],[a,.047],[l,.047]];
        const tint=c.map(h=>h*(.81+.17*v));
        if(k<0){p.reverse();uv.reverse();}
        B.quad(p,uv,[0,0,k],tint,pat===3?STONE:WALL+16);
        B.quad([[l,y+.009,F],[a,y+.009,F],[a,y+.009,front],[l,y+.009,front]],
          [[l,0],[a,0],[a,.083],[l,.083]],[0,1,0],tint,pat===3?STONE:WALL+16);
      }
    }
    if(pat!==5&&q.seed*23%1<.24)continue;
    // A folded open gutter and an elbow to the wall, in connected pieces.
    const section=[[.069,-.05],[.082,-.157],[.182,-.182],[.239,-.117],[.239,-.023]];
    const pitch=(u:number)=>.061*(low*u/r+1)*.5;
    for(let j=1;j<section.length;j++){
      const point=(u:number,i:number)=>[u,y+section[i][1]-pitch(u),k*(z+section[i][0])];
      const a=section[j][0]-section[j-1][0],b=section[j][1]-section[j-1][1],h=Math.hypot(a,b);
      const p=[point(-r,j-1),point(-r,j),point(r,j),point(r,j-1)];
      if(k<0)p.reverse();
      B.quad(p,[[0,0],[h,0],[h,2*r],[0,2*r]],[0,a/h,-k*b/h],metal,METAL);
    }
    const top=y-.214,t=k*(d*.5+.083),h=top-.25,foot=q.floor+.092;
    B.cyl(x,t,.064,foot,h+.043,8,metal,METAL);
    B.spindle(x,t,foot,h+.043,.064);
    for(const level of [foot+.162,h-.21,h-.72])B.cyl(x,t,.081,level,level+.063,8,edge,METAL);
    const start=k*(z+.148);
    // Fit the pitch of the return; no disconnected or floating spout.
    for(let i=0;i<8;i++){
      const point=(j:number,Y:number,Z:number)=>[x+.063*Math.cos(j*Math.PI/4),Y+.063*Math.sin(j*Math.PI/4),Z];
      const u=(i+.5)*Math.PI/4;
      B.quad([point(i,h,t),point(i+1,h,t),point(i+1,top,start),point(i,top,start)],
        [[0,0],[.05,0],[.05,o+.11],[0,o+.11]],[Math.cos(u),Math.sin(u),0],metal,METAL);
    }
    B.cyl(x,start,.087,top-.053,top+.06,8,metal,METAL);
    B.box(x-.135,x+.135,q.floor-.073,foot-.01,t-.132,t+.132,slate,STONE);
  }
  B.at(q.s,q.z,heading);
}

export function shade(B:Builder,q:House,colour:number[]){
  const {seed,w,floor:y}=q,{trade,front:t,door}=q.room!.fit!;
  const area=Math.floor(q.s/3000),a=w*.5,lot=seed*179%1;
  const stall=trade==='terrace'||trade==='loft';
  const wool=trade==='cottage'&&craftAt(q)==='weave';
  if(!stall&&trade!=='cottage'||q.round||a<1.96)return;
  const timber=wool||area===2||area===3;
  if(!timber&&lot>(area===0||stall?.81:.34))return;
  const key=-1000-48*Math.floor(q.s/75)-Math.floor((q.z+1200)/75);
  B.at(q.s,q.z,q.heading,key);
  const reach=stall?1.66:timber?1.15:1.02+lot*.42;
  const width=timber?a-.07:Math.min(a-.09,door+.64+lot*2.48);
  const h=y+2.76,F=t+reach;
  const depth=reach+.075,sag=timber?0:.114;
  const height=(u:number)=>2.778+.417*(1-u)-sag*Math.sin(u*Math.PI);
  const spans=timber?1:3;
  for(let j=0;j<spans;j++){
    const u=j/spans,v=(j+1)/spans;
    q.room!.trim.push(rakeBox([-width,width,height(u)-(timber?.068:.016),height(u),t+depth*u,t+depth*v],2,height(v)-height(u)));
  }
  q.room!.trim.push([-width,width,2.671,2.785,F-.08,F+.031]);
  if(!timber)q.room!.trim.push([-width,width,2.623,2.778,t+depth-.015,t+depth]);
  const arm=width-.17;
  // A pair of triangular knees, face board and an unbroken fascia.
  B.at(q.s,q.z,q.heading+Math.PI/2,key);
  for(const k of sides){
    const x=k*arm;
    q.room!.trim.push(rakeBox([x-.042,x+.042,2.201,2.311,t+.09,F-.13],2,.404));
    B.rake(t+.09,h-.449,F-.13,h-.045,-x-.042,-x+.042,.11,oak,WOOD);
  }
  B.at(q.s,q.z,q.heading,key);
  for(const k of sides){
    const x=k*arm;
    B.box(x-.062,x+.062,h-.11,h+.021,t,F+.03,oak,JOINERY,true);
    B.box(x-.063,x+.063,h-.559,h+.081,t,t+.134,oak,JOINERY,true);
    q.room!.trim.push([x-.063,x+.063,2.201,2.841,t,t+.134]);
    q.room!.trim.push([x-.062,x+.062,2.65,2.781,t,F+.03]);
  }
  B.box(-width,width,h-.089,h+.025,F-.08,F+.031,oak,JOINERY,true);
  const bays=timber?Math.ceil(width*6):2*Math.floor(width*2.6)+1;
  for(let i=0;i<bays;i++){
    const l=width*(2*i/bays-1),r=width*(2*(i+1)/bays-1);
    const tint=timber?oak.map(x=>x*(1.3+.27*Math.sin(i*7))):i%2?cream:colour;
    const H=h+.018;
    // A timber bay is a sawn plank, including its underside and cut
    // ends. Rotate the rafter frame once for the whole row.
    if(timber){
      if(!i)B.at(q.s,q.z,q.heading+Math.PI/2,key);
      B.rake(t,y+height(0),t+depth,y+height(1),-r+.002,-l-.002,.068,tint,WOOD);
      continue;
    }
    const point=(x:number,f:number)=>[x,y+height(f),t+depth*f];
    for(let j=0;j<spans;j++){
      const start=j/spans,end=(j+1)/spans;
      B.quad([point(l,start),point(l,end),point(r,end),point(r,start)],
        [[l,start*depth],[l,end*depth],[r,end*depth],[r,start*depth]],[0,.94,.34],tint,LINEN);
    }
    const hem=.155+Math.sin(i*2.76)*.028;
    B.quad([point(l,1),point(r,1),[r,H-hem,t+depth],[l,H-hem,t+depth]],
      [[0,l],[0,r],[hem,r],[hem,l]],[0,0,1],tint,LINEN);
  }
  B.at(q.s,q.z,q.heading);
  if(!wool||width<door+1)return;
  // Cloth outside a dyer's shop: pleats hang over a second rail at
  // the blind corner; the open door and the aisle stay in use.
  B.at(q.s,q.z,q.heading,nearKey(q.s,q.z));
  const cloth=Math.min(.92,width-door-.39);
  B.box(-width,-width+cloth+.21,h-.25,h-.199,F-.079,F-.018,oak,WOOD);
  for(let j=0;j<12;j++){
    const p=(i:number,d:number)=>[-width+.11+cloth*i/12,h-.19-d,F-.012+Math.sin(i*1.73)*.038];
    const len=1.37+.21*lot;
    B.quad([p(j,0),p(j,len),p(j+1,len),p(j+1,0)],[[.08*j,0],[.08*j,len],[.08*(j+1),len],[.08*(j+1),0]],
      [.5*Math.cos(j*1.73),0,.87],colour,LINEN,len);
  }
  B.at(q.s,q.z,q.heading);
}

export function arcade(B:Builder,body:Masonry,q:House){
  const {s,z,w,d,floor:y,heading,seed}=q;
  const b=d*.5,A=w*.5-.38,span=A*2/3,depth=1.82,outer=b+depth;
  const foot=y-1.35,cap=y+3.93,spring=y+2.38,top=cap+.26;
  const pier=seed<.5?.214:.251;
  B.at(s,z,heading);
  const solid=(x:number,t:number,width:number,length:number,lo:number,hi:number)=>
    body.add(s+x*Math.sin(heading),z+t*Math.sin(heading),width,length,lo,hi);
  B.box(-A-.38,A+.38,cap,top,b,outer+.39,slate,STONE,true);
  solid(0,b+(depth+.39)*.5,w,depth+.39,cap,top);
  for(let i=0;i<=3;i++){
    const x=-A+i*span;
    B.shaft(x,outer,pier,foot,spring,10,lime,stone);
    solid(x,outer,2*pier,2*pier,foot,spring);
    solid(x,outer,.64,.64,foot,y+.413);
    solid(x,b+.08,.38,.16,y-.31,spring);
    solid(x,b+depth/2,.31,depth,spring-.095,cap);
    for(const [lo,hi,size] of [[foot,y+.31,.32],[y+.31,y+.413,.29],[spring-.18,spring-.095,.267],[spring-.095,spring+.061,.34]]){
      B.box(x-size,x+size,lo,hi,outer-size,outer+size,slate,stone,true);
    }
    // The vault lands on a transverse rib and a pilaster at the back.
    B.box(x-.154,x+.154,spring+.035,cap,b,outer,slate,stone,true);
    B.box(x-.226,x+.226,spring-.081,spring+.07,b,outer,lime,STONE,true);
    B.box(x-.19,x+.19,y-.31,spring,b,b+.16,lime,stone,true);
    B.box(x-.32,x+.32,spring-.204,spring+.02,b,b+.357,slate,stone,true);
    B.box(x-.247,x+.247,top,top+.28,outer-.22,outer+.24,lime,stone,true);
  }
  for(let i=0;i<3;i++){
    const middle=-A+(i+.5)*span,steps=13;
    // The arch soffit extends all the way to the back wall. Preserve
    // the opening under the crown, not a solid lintel across the aisle.
    for(let j=0;j<steps;j++){
      const p=(k:number,f:number,high=false)=>{
        const a=Math.PI*k/steps;
        return [middle-.5*span*Math.cos(a),high?cap:spring+1.18*Math.sin(a),outer+f];
      };
      const left=p(j,0),right=p(j+1,0);
      solid((left[0]+right[0])*.5,b+(depth+.216)*.5,right[0]-left[0],depth+.216,
        (left[1]+right[1])*.5,cap);
      const col=j%3===0?[.485,.418,.307]:lime;
      const uv=[[0,0],[.46,0],[.46,1],[0,1]];
      for(const k of sides){
        const f=k*.216;
        B.quad([p(j,f),p(j+1,f),p(j+1,f,true),p(j,f,true)],uv,[0,0,k],col,stone);
      }
      const a=Math.PI*(j+.5)/steps;
      const normal=[Math.cos(a),-Math.sin(a),0];
      B.quad([p(j,-depth),p(j,.216),p(j+1,.216),p(j+1,-depth)],
        [[0,0],[depth+.216,0],[depth+.216,.43],[0,.43]],normal,lime,stone);
      // Cut individual wedge stones around the mouth, sharing the
      // spring and crown of the vault. A proud key locks the centre.
      const key=j===6,H=key?.339:.246,F=key?.381:.312;
      const arch=(u:number,v:number,t:number)=>{
        const q=Math.PI*u/steps;
        return [middle-(span*.5-.154+v*.15)*Math.cos(q),spring+(1.18+v*H)*Math.sin(q),outer+t];
      };
      const l=j+.018,r=j+.982;
      const block=key?cream:lime.map(c=>c*(.78+.21*Math.sin(2.42*j+seed*7)));
      B.quad([arch(l,0,F),arch(r,0,F),arch(r,1,F),arch(l,1,F)],
        [[0,0],[.46,0],[.46,H],[0,H]],[0,0,1],block,STONE);
      B.quad([arch(l,0,.205),arch(l,0,F),arch(r,0,F),arch(r,0,.205)],uv,normal,block,STONE);
      B.quad([arch(l,1,.205),arch(l,1,F),arch(r,1,F),arch(r,1,.205)],uv,normal.map(c=>-c),block,STONE);
    }
    for(const sign of sides){
      const u=middle+sign*span*.386;
      B.box(u-.098,u+.098,cap-.27,cap,outer+.219,outer+.398,slate,STONE,true);
    }
  }
  B.box(-A-.41,A+.41,cap+.021,cap+.116,outer+.35,outer+.472,cream,STONE,true);
  B.at(s,z,Math.PI/2);
}

// A section through a turned vessel or folded metal hood. The last
// half-open course can face back into the pot, down to the earth.
type Course=[radius:number,rise:number,dye:number[],code:number];
function vessel(b:Builder,x:number,y:number,z:number,n:number,base:number,start:number,profile:Course[]){
  for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n,t=(j+1)*2*Math.PI/n,m=(a+t)/2;
    const point=(r:number,h:number,q:number)=>[x+Math.cos(q)*r,y+h,z+Math.sin(q)*r];
    let r=base,h=start;
    for(const [w,v,dye,code] of profile){
      const dr=w-r,dy=v-h,inv=1/Math.hypot(dr,dy);
      const normal=[Math.cos(m)*dy*inv,-dr*inv,Math.sin(m)*dy*inv];
      const p=[point(r,h,t),point(r,h,a),point(w,v,a),point(w,v,t)];
      const u=[[t*r,h],[a*r,h],[a*w,v],[t*w,v]];
      if(!w){p.pop();u.pop();}
      if(!r){p.shift();u.shift();}
      if(p.length===3)b.tri(p,u,normal,dye,code);
      else b.quad(p,u,normal,dye,code);
      r=w;h=v;
    }
  }
}

// A square taper of smoke-coloured glass below a folded hood. The
// hanging point is the end of the bracket, not the centre of the light.
export function pendant(b:Builder,x:number,top:number,z:number,size:number,power=0){
  if(power)b.lamp(x,top-2.11*size,z,power);
  const iron=[.075,.063,.045],brass=[.347,.182,.047],horn=[.491,.332,.162];
  const r=size,h=top-3.46*r;
  // Share the local frame with the mesh, including rotated balconies.
  b.spindle(x,z,h,h+2.41*r,1.16*r);
  b.spindle(x,z,h+2.41*r,h+2.58*r,1.39*r);
  b.spindle(x,z,h+2.58*r,top,.34*r);
  const cap:Course[]=[[1.1*r,.27*r,iron,METAL],[.96*r,.39*r,brass,METAL],
    [1.16*r,2.41*r,horn,LANTERN],[1.39*r,2.48*r,brass,METAL],
    [1.37*r,2.58*r,iron,METAL],[.34*r,3.11*r,iron,METAL],[.16*r,3.12*r,brass,METAL],[0,3.24*r,iron,METAL]];
  vessel(b,x,h,z,4,0,0,cap);
  for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const corner=(level:number,reach:number,k:number)=>[x+r*(u*reach-v*k),h+level*r,z+r*(v*reach+u*k)];
    b.quad([corner(.29,1.01,.083),corner(.29,1.01,-.083),corner(2.51,1.21,-.083),corner(2.51,1.21,.083)],
      [[0,0],[.026,0],[.026,r*2.22],[0,r*2.22]],[u,0,v],iron,METAL);
  }
  b.box(x-.021,x+.021,top-.461*r,top+.023,z-.021,z+.021,brass,METAL,true);
}

// The same local glaze returns on the lip, but the plants have been
// separated and re-potted at different ages. Leave the glass behind them.
export function sillGarden(b:Builder,q:House,x:number,front:number,paint:number[]){
  const r=mulberry(hash(Math.round(q.s+x),Math.round(q.z),501));
  const count=3+Math.floor(r()*3),soil=[.046,.028,.013],terra=[.312,.105,.042];
  const y=q.floor+.962;
  const key=-1000-48*Math.floor(q.s/75)-Math.floor((q.z+1200)/75);
  b.at(q.s,q.z,q.heading,key);
  for(let i=0;i<count;i++){
    const u=x+(i-(count-1)*.5)*1.27/count+.03*(r()-.5),d=front+.18+.02*(r()-.5);
    const radius=.086+.034*r(),h=radius*(1.27+.57*r());
    const c=i%2&&r()>.26?paint:terra.map(v=>v*(.71+.56*r())),bead=r()>.51?cream:c;
    vessel(b,u,y,d,9,radius*.67,0,[
      [.92*radius,.79*h,c,GLAZE],[radius,.806*h,bead,GLAZE],[radius,h,c,GLAZE],
      [.819*radius,h,bead,GLAZE],[.8*radius,.887*h,c,GLAZE],[0,.887*h,soil,GLAZE]]);
    const rot=r()*6,leaves=9+Math.floor(r()*9),length=.107+r()*.174;
    const leaf=r()>.34?[.098,.19,.049]:[.049,.159,.114];
    for(let j=0;j<leaves;j++){
      const a=j*2.4+rot,reach=radius*(.64+.87*r()),l=.014+.013*r();
      const height=length*(.39+.57*r()),t=y+h*.84;
      const p=(s:number,k:number,m:number)=>[u+reach*s*Math.cos(a)-l*k*Math.sin(a),t+height*m,d+reach*s*Math.sin(a)+l*k*Math.cos(a)];
      const tail=p(.17,0,0),tip=p(1,0,.46+height*2),crease=p(.63,0,.71);
      for(const k of sides){
        const tint=leaf.map((v,i)=>v*(.69+r()*.27+.24*k)+(i===0?.04:0));
        b.quad([p(.61,k,.62),tip,crease,tail],[[l,h],[0,h*1.7],[0,h],[0,0]],
          [k*.61*Math.sin(a),.797,-k*.61*Math.cos(a)],tint,LINEN);
      }
    }
  }
  b.at(q.s,q.z,q.heading);
}
