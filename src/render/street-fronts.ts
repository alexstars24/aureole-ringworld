// Street sections, all measurements in the outward-facing frame of the door.
// The brackets on the houses hang from the wall. The much deeper arcades
// under the water offices actually stand on the street.
import { Builder, JOINERY, WOOD, STONE, WALL, LINEN, METAL, nearKey } from './masonry-kit.ts';
import type { Masonry } from '../ring/masonry.ts';
import type { House } from '../ring/villages.ts';
import { craftAt } from '../ring/rooms.ts';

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
  B.at(q.s,q.z,q.heading,-1000-48*Math.floor(q.s/75)-Math.floor((q.z+1200)/75));
  const reach=stall?1.66:timber?1.15:1.02+lot*.42;
  const width=timber?a-.07:Math.min(a-.09,door+.64+lot*2.48);
  const h=y+2.76,F=t+reach;
  const arm=width-.17;
  // A pair of triangular knees, face board and an unbroken fascia.
  for(const k of sides){
    const x=k*arm;
    B.box(x-.062,x+.062,h-.11,h+.021,t,F+.03,oak,JOINERY,true);
    B.box(x-.063,x+.063,h-.559,h+.081,t,t+.134,oak,JOINERY,true);
    for(const j of sides){
      const X=x+j*.042;
      B.quad([[X,h-.56,t+.09],[X,h-.116,F-.13],[X,h-.087,F-.32],[X,h-.44,t+.09]],
        [[0,0],[0,reach],[.12,reach],[.12,0]],[j,0,0],oak,WOOD);
    }
  }
  B.box(-width,width,h-.089,h+.025,F-.08,F+.031,oak,JOINERY,true);
  const bays=timber?Math.ceil(width*6):2*Math.floor(width*2.6)+1;
  for(let i=0;i<bays;i++){
    const l=width*(2*i/bays-1),r=width*(2*(i+1)/bays-1);
    const tint=timber?oak.map(x=>x*(1.3+.27*Math.sin(i*7))):i%2?cream:colour;
    const H=h+.018+(timber?.014*Math.sin(i*7):0),depth=reach+.075;
    const sag=timber?0:.114;
    const point=(x:number,f:number)=>[x,H+.417*(1-f)-sag*Math.sin(f*Math.PI),t+depth*f];
    for(let j=0;j<(timber?1:3);j++){
      const start=timber?0:j/3,end=timber?1:(j+1)/3;
      B.quad([point(l,start),point(l,end),point(r,end),point(r,start)],
        [[l,start*depth],[l,end*depth],[r,end*depth],[r,start*depth]],[0,.94,.34],tint,timber?WOOD:LINEN);
    }
    const hem=timber?.075:.155+Math.sin(i*2.76)*.028;
    B.quad([point(l,1),point(r,1),[r,H-hem,t+depth],[l,H-hem,t+depth]],
      [[0,l],[0,r],[hem,r],[hem,l]],[0,0,1],tint,timber?WOOD:LINEN);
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
  solid(0,b+depth*.5,w,depth+.77,cap,top);
  for(let i=0;i<=3;i++){
    const x=-A+i*span;
    B.cyl(x,outer,pier,foot,spring,10,lime,stone);
    solid(x,outer,.56,.56,foot,spring);
    for(const [lo,hi,size] of [[foot,y+.31,.32],[y+.31,y+.413,.29],[spring-.18,spring-.095,.267],[spring-.095,spring+.05,.34]]){
      B.box(x-size,x+size,lo,hi,outer-size,outer+size,slate,stone,true);
    }
    // The vault lands on a transverse rib and a pilaster at the back.
    B.box(x-.154,x+.154,spring+.035,cap,b,outer,slate,stone,true);
    B.box(x-.226,x+.226,spring-.095,spring+.07,b,outer,lime,STONE,true);
    B.box(x-.19,x+.19,y-.31,spring,b,b+.16,lime,stone,true);
    B.box(x-.32,x+.32,spring-.204,spring+.02,b,b+.357,slate,stone,true);
    B.box(x-.247,x+.247,top,top+.28,outer-.22,outer+.24,lime,stone,true);
  }
  for(let i=0;i<3;i++){
    const middle=-A+(i+.5)*span,steps=13;
    for(let j=0;j<steps;j++){
      const p=(k:number,f:number,high=false)=>{
        const a=Math.PI*k/steps;
        return [middle-.5*span*Math.cos(a),high?cap:spring+1.18*Math.sin(a),outer+f];
      };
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
