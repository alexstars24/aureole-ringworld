import { CEILING, LINTEL, household } from '../ring/rooms.ts';
import type { House } from '../ring/villages.ts';
import type { Masonry } from '../ring/masonry.ts';
import { Builder, WALL, JOINERY, GLASS, STONE, EMBER, CLOTH, WOOD } from './masonry-kit.ts';

const oak=[.177,.092,.044],ash=[.343,.195,.083],cream=[.74,.601,.4],stone=[.352,.325,.284],iron=[.059,.055,.05];
const dyes=[[.35,.07,.032],[.045,.146,.139],[.091,.121,.239],[.47,.265,.062],[.169,.19,.084]];

// A street building can have several upper storeys but only its ground storey
// is occupied. Use the same collision plan and local joinery as the cottages.
export function shop(B:Builder,body:Masonry,s:number,z:number,heading:number,w:number,d:number,
  floor:number,approach:number,seed:number,trade:string,wall:number[],code:number,doorX=0){
  const q:House={s,z,heading,w,d,floor,seed,round:false,loft:false,ground:approach,stilts:0};
  q.room=household(q,trade,approach,undefined,doorX);body.rooms.push(q);
  furnish(B,q,wall,code);
}

export function furnish(B:Builder,q:House,wall:number[],code:number){
  const {w,d,s,z,heading,floor:f,seed}=q,plan=q.room!,fit=plan.fit!,a=w/2,b=d/2;
  const {front,door,doorX,trade}=fit,dye=dyes[Math.floor(seed*5)%5],cottage=trade==='cottage';
  const block=(x:number,y:number,t:number,width:number,height:number,depth:number,c=oak,m=JOINERY)=>
    B.box(x-width/2,x+width/2,f+y,f+y+height,t-depth/2,t+depth/2,c,m,true);
  B.at(s,z,heading);
  if(q.round){
    // Cut a chord out of the reed wall. The floor, lintel and steps meet
    // the chord, not the frontmost point of an uncut cylinder.
    const start=Math.asin(door/a),arc=2*Math.PI-2*start;
    for(const y of [0,CEILING])B.tri([[-door,f+y,front],[door,f+y,front],[0,f+y,0]],
      [[-door,front],[door,front],[0,0]],[0,y?-1:1,0],ash,JOINERY);
    for(let i=0;i<16;i++){
      const v=start+arc*i/16,u=v+arc/16;
      const P=(ang:number,y:number)=>[Math.sin(ang)*a,f+y,Math.cos(ang)*a];
      B.quad([P(v,0),P(u,0),P(u,CEILING),P(v,CEILING)],[[a*v,0],[a*u,0],[a*u,CEILING],[a*v,CEILING]],
        [Math.sin((v+u)/2),0,Math.cos((v+u)/2)],wall,code);
      for(const y of [0,CEILING]){
        const p=[P(v,y),P(u,y),[0,f+y,0]];if(y)p.reverse();
        B.tri(p,p.map(v=>[v[0],v[2]]),[0,y?-1:1,0],ash,JOINERY);
      }
    }
  }else{
    // Only the outer faces get the patterned windows. No painted doorway
    // spans the entry; the light seen from the lane comes from inside.
    B.box(-a,a,cottage&&!q.stilts?q.ground-.35:f-.21,f,-b,b,ash,JOINERY,true);
    block(0,CEILING-.07,0,w,.07,d,oak);
    for(const k of [-1,1]){
      const count=Math.max(1,Math.floor(d/3.1));
      for(let i=0;i<count;i++){
        const t=(i-(count-1)*.5)*d/count;
        block(k*(a-.073),1.04,t,.198,1.02,.86,iron,GLASS);
        block(k*(a-.073),1.02,t,.215,1.07,.065,oak);
        for(const h of [.945,2.056])block(k*(a-.07),h,t,.31,.1,1.04,ash);
        if(cottage)for(const side of [-1,1])block(k*(a+.08),1.04,t+side*.586,.085,1.02,.263,dye);
      }
    }
  }
  for(const bounds of plan.walls){
    if(bounds===fit.stove)continue;
    const [l,r,lo,hi,back,end]=bounds;
    B.box(l,r,f+lo,f+hi,back,end,wall,code,true);
  }
  for(const [l,r,lo,hi,back,end] of fit.steps)B.box(l,r,f+lo,f+hi,back,end,stone,STONE);
  for(const k of [-1,1])block(doorX+k*(door+.01),0,front,.14,LINTEL,.36);
  block(doorX,LINTEL-.05,front,door*2+.4,.18,.48,ash);
  // A raised lintel, strapped plank door swung against the front wall.
  if(!q.round&&a>2.12&&trade!=='bridge'){
    const x=doorX+door+.56;
    block(x,.04,front+.062,.95,2.53,.1,dye);
    for(const y of [.37,1.96])block(x,y,front+.133,.92,.076,.048,iron,WOOD);
  }
  // Share nearby detail batches in 40 m cells. Beds, shelves, pots and
  // blankets do not add hundreds of individual draw calls at street level.
  B.at(s,z,heading,-1000000-Math.floor(s/40)*64-Math.floor((z+1200)/40));B.room=q;
  const storage=['malt','byre','truss','stone','warehouse'].includes(trade);
  if(fit.stove){
    const [l,r,,,,v]=fit.stove,x=(l+r)*.5;
    block(x,.94,v-.42,.87,CEILING-.94,.56,stone,WALL+8);
    block(x,0,v-.37,.97,.21,.74,stone,STONE);
    block(x,.21,v-.52,.84,.73,.34,iron,STONE);
    for(const k of [-1,1])block(x+.41*k,.21,v-.315,.16,.76,.63,stone,WALL+16);
    block(x,.93,v-.34,1.04,.14,.69,ash);
    for(const k of [-1,0,1])block(x+k*.168,.224,v-.254,.123,.058+.055*(k===0?1:0),.188,[.32,.04,.012],EMBER);
    block(x,.39,v-.246,.35,.19,.21,iron,STONE);
    block(x,.58,v-.246,.413,.038,.24,stone,STONE);
  }
  if(!q.round&&a>2.25){
    // Woven wall hangings, suspended from a wooden rail, are cut to the bay.
    const x=a*.56,t=-b+.215,width=Math.min(a*.44,1.82),height=.96+.9*seed;
    block(x,2.65,t,width+.245,.07,.084,ash);
    block(x,2.65-height,t,width,height,.037,dye,CLOTH);
    for(const k of [.08,.16,height-.12])block(x,2.65-k,t+.026,width,.033,.018,cream,CLOTH);
    for(let i=-3;i<=3;i++)block(x+i*width*.09,2.65-height*.68+Math.abs(i)*.068,t+.031,width*.091,.07,.016,cream,CLOTH);
  }
  const runner=Math.min(storage?2.3:5.3,d-1.52);
  block(0,.007,.23,1.04,.012,runner,dye,CLOTH);
  for(const k of [-1,1])block(.453*k,.021,.23,.036,.008,runner-.04,cream,CLOTH);
  for(let z=-b+1;z<b-.2&&!q.round;z+=2.6)block(0,CEILING-.23,z,w-.32,.15,.18,ash);
  if(!cottage){
    for(let j=-b+2;j<b-1;j+=5){
      block(0,2.68,j,.038,.59,.038,iron);
      block(0,2.41,j,.214,.27,.21,cream,EMBER);
      for(const h of [2.36,2.68])block(0,h,j,.33,.057,.33,iron);
    }
  }
  for(const [i,[l,r,,h,u,v]] of plan.furniture.entries()){
    const x=(l+r)*.5,t=(u+v)*.5,width=r-l,len=v-u;
    if(i===0&&!storage){
      block(x,0,t,width,.33,len);block(x,.33,t,width,.19,len,cream,CLOTH);
      block(x,.52,t+len*.11,width+.012,.05,len*.77,dye,CLOTH);
      block(x,.52,u+.22,width*.81,.111,.32,cream,CLOTH);
      for(const k of [.17,.26])block(x,.571,v-k,width,.007,.035,cream,CLOTH);
    }else if(i===2){
      for(const j of [l+.047,r-.047])block(j,0,t,.092,h,len);
      for(const y of [.12,.76,h-.08])block(x,y,t,width,.08,len,ash);
      for(const k of [-1,1]){
        const X=x+width*k*.24;
        B.cyl(X,t,.13,f+.84,f+1.14,8,k<0?dye:cream,STONE);
        B.cyl(X,t,.092,f+1.14,f+1.2,8,ash,STONE);
      }
      block(x,1.49,t,.22,.08,.22,iron);block(x,1.57,t,.136,.22,.14,cream,EMBER);
      block(x,1.79,t,.21,.055,.22,iron);
    }else if(storage&&(i===0||i>=4)){
      for(const side of [-1,1]){
        const Z=t+len*.241*side;
        block(x,0,Z,width,h,len*.45,trade==='stone'?stone:ash,trade==='stone'?STONE:JOINERY);
        for(const k of [-1,1])block(x,0,Z+k*len*.128,width+.012,h+.015,.045,iron);
      }
    }else{
      block(x,h-.09,t,width,.09,len,ash);
      for(const X of [l+.09,r-.09])for(const Z of [u+.11,v-.11])block(X,0,Z,.1,h-.09,.12);
      if((trade==='court'||trade==='cloister')&&i!==3){
        // Work surfaces in the archive rooms: bound bundles and loose paper.
        for(let j=0;j<4;j++)block(x,h+j*.071,t-.37,.36,.07,.47,j%2?dye:oak);
        block(x,h,t+.18,.46,.02,.47,cream,CLOTH);
        block(x-.16,h+.02,t+.38,.12,.13,.12,iron,STONE);
      }else if(i!==3){
        block(x,h+.008,t,width*.6,.014,len*.63,dye,CLOTH);
        B.cyl(x,t,.111,f+h+.025,f+h+.14,9,cream,STONE);
        block(x,h+.021,t+len*.26,.28,.049,.18,cream,CLOTH);
      }
    }
  }
  B.room=undefined;B.at(s,z,heading);
}
