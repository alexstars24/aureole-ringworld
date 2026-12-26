import { shade } from './street-fronts.ts';
import { berth, CEILING, streetLight, craftAt, household, stairPlan, isPublicRoom, isStore, runnerHalfWidth } from '../ring/rooms.ts';
import type { House } from '../ring/villages.ts';
import type { Masonry } from '../ring/masonry.ts';
import { hanging,threads,RUNNER } from './weavings.ts';
import { stock,sill } from './workshop.ts';
import { Builder, nearKey, WALL, JOINERY, STONE, EMBER, WICK, LINEN, PAPER, GLAZE, METAL, WOOD } from './masonry-kit.ts';

const oak=[.177,.092,.044],ash=[.343,.195,.083],cream=[.74,.601,.4],stone=[.352,.325,.284],iron=[.059,.055,.05];
const dyes=[[.35,.07,.032],[.045,.146,.139],[.091,.121,.239],[.47,.265,.062],[.169,.19,.084]];

// Reserve the well before fitting any furniture to the shared ground plan.
export function shop(B:Builder,body:Masonry,s:number,z:number,heading:number,w:number,d:number,
  floor:number,approach:number,seed:number,trade:string,wall:number[],code:number,doorX=0,levels=1,rise=CEILING){
  const q:House={s,z,heading,w,d,floor,seed,round:false,loft:false,ground:approach,stilts:0};
  q.room=household(q,trade,approach,undefined,doorX);body.rooms.push(q);
  stairPlan(q,levels,rise);
  furnish(B,q,wall,code);
  return q;
}

export function furnish(B:Builder,q:House,wall:number[],code:number){
  const {w,d,s,z,heading,floor:f,seed}=q,plan=q.room!,fit=plan.fit!,a=w/2,b=d/2;
  const {front,door,doorX,trade}=fit,cottage=trade==='cottage';
  const joineryCount=plan.trim.length;
  const local=nearKey(s,z),area=Math.floor(s/3000)%8,regional=threads[area];
  const pigment=dyes[Math.floor(seed*419+area)%5];
  const wash=area===0?[.176,.267,.246]:area===3?[.206,.108,.066]:regional;
  const dye=wash.map((tone,i)=>tone*.66+pigment[i]*.22+stone[i]*.12);
  const light=streetLight(q);
  const storage=isStore(trade),publicRoom=isPublicRoom(trade);
  const block=(x:number,y:number,t:number,width:number,height:number,depth:number,c=oak,m=c===iron?METAL:JOINERY)=>
    B.box(x-width/2,x+width/2,f+y,f+y+height,t-depth/2,t+depth/2,c,m,true);
  B.at(s,z,heading);B.room=q;
  if(q.round){
    // Cut a chord out of the reed wall. The floor, lintel and steps meet
    // the chord, not the frontmost point of an uncut cylinder.
    const start=Math.asin(door/a),arc=2*Math.PI-2*start;
    for(const y of [0,CEILING])B.tri([[-door,f+y,front],[door,f+y,front],[0,f+y,0]],
      [[-door,front],[door,front],[0,0]],[0,y?-1:1,0],ash,JOINERY);
    const count=publicRoom?32:16;
    for(let i=0;i<count;i++){
      const v=start+arc*i/count,u=v+arc/count;
      const P=(ang:number,y:number)=>[Math.sin(ang)*a,f+y,Math.cos(ang)*a];
      const panel=(low:number,high:number,c:number[],mat:number)=>{
        // The outer reed coat faces the weather. The thin inner lining
        // catches the home lamp, including behind a row of open windows.
        const n=[Math.sin((v+u)/2),0,Math.cos((v+u)/2)];
        const shell=[P(v,low),P(u,low),P(u,high),P(v,high)],uv=[[a*v,low],[a*u,low],[a*u,high],[a*v,high]];
        B.room=undefined;B.quad(shell,uv,n,c,mat);
        B.room=q;
        const inner=shell.map(([x,y,t])=>[x*(1-.065/a),y,t*(1-.065/a)]);
        B.quad(inner.reverse(),uv.reverse(),n.map(k=>-k),c,mat);
      };
      if(publicRoom&&i%3!==0&&Math.abs(i-15.5)>3&&i>0&&i<count-1){
        panel(0,1.06,wall,code);panel(1.06,1.18,ash,JOINERY);
        panel(2.6,2.77,oak,JOINERY);panel(2.77,CEILING,wall,code);
        const [x,,t]=P(v,0);
        B.cyl(x,t,.065,f+1.18,f+2.6,6,oak,JOINERY);
      }else panel(0,CEILING,wall,code);
      for(const y of [0,CEILING]){
        const p=[P(v,y),P(u,y),[0,f+y,0]];if(y)p.reverse();
        B.tri(p,p.map(v=>[v[0],v[2]]),[0,y?-1:1,0],ash,JOINERY);
      }
    }
  }else{
    // Recess the timber deck behind the masonry plinth. The ceiling
    // is carried between the four inner faces, not through the facade.
    B.box(-a+.028,a-.028,cottage&&!q.stilts?f-.098:f-.21,f,-b+.028,b-.028,ash,JOINERY,true);
    if(!plan.stairs)block(0,CEILING-.07,0,w-.31,.07,d-.31,oak);
    // Continuous metre UVs on both skins. A deeper sill and a wood reveal
    // close the edges, leaving clear lights between the bars, not blue paint.
    const lime=wall.map((c,i)=>c*.46+[.35,.29,.23][i]);
    for(const k of [-1,1]){
      const panel=(start:number,end:number,y:number,top:number)=>{
        for(const outside of [true,false]){
          const x=k*(a-(outside?0:.16)),normal=outside?k:-k;
          const [l,r]=normal>0?[end,start]:[start,end];
          B.quad([[x,f+y,l],[x,f+y,r],[x,f+top,r],[x,f+top,l]],[[l,y],[r,y],[r,top],[l,top]],
            [normal,0,0],outside?wall:lime,outside?code:WALL+48);
        }
      };
      // The front and rear boxes already own the last 16 cm.
      // A second skin at the same depth flickers on a grazing view.
      let edge=-b+.16;
      for(const t of fit.windows){
        panel(edge,t-.56,0,CEILING);panel(t-.56,t+.56,0,1.03);panel(t-.56,t+.56,2.39,CEILING);
        edge=t+.56;
        // Keep the aperture and shutters in the silhouette, not the thin
        // crosspieces, side reveals and inner sill at the opposite shore.
        const x=k*(a-.08);
        if(cottage)for(const side of [-1,1]){
          const shutter=k*(a+.0475),centre=t+side*.846;
          block(shutter,1.066,centre,.095,1.284,.35,dye);
          plan.trim.push([shutter-.0475,shutter+.0475,1.066,2.35,centre-.175,centre+.175]);
        }
        B.at(s,z,heading,local);
        for(const h of [.956,2.35]){
          block(x,h,t,.36,.11,1.32,ash);
          plan.trim.push([x-.18,x+.18,h,h+.11,t-.66,t+.66]);
        }
        for(const side of [-1,1]){
          block(x,1.05,t+side*.56,.215,1.31,.077,oak);
        }
        block(x,1.06,t,.09,1.29,.057,oak);
        block(x,2.014,t,.1,.052,1.14,ash);
        B.at(s,z,heading);
      }
      panel(edge,b-.16,0,CEILING);
      block(k*(a-.174),.72,0,.047,.074,d-.32,ash);
    }
  }
  for(const [i,bounds] of plan.walls.entries()){
    if(bounds===fit.stove||(!q.round&&i<2))continue;
    const [l,r,lo,hi,back,end]=bounds;
    if(i===3&&light){
      const {left,right,low,high}=light;
      B.box(l,left,f,f+hi,back,end,wall,code);
      B.box(right,r,f,f+hi,back,end,wall,code);
      B.box(left,right,f,f+low,back,end,wall,code);
      B.box(left,right,f+high,f+hi,back,end,wall,code,true);
      continue;
    }
    if(i>=6){
      const x=(l+r)*.5,t=(back+end)*.5;
      B.at(s,z,heading,local);
      block(x,0,t,.42,hi,.42,stone,WALL+8);
      for(const y of [0,2.82])block(x,y,t,.58,.19,.58,ash);
      block(x,3,t,.79,.22,.73,stone,WALL+8);
      block(x,.19,t,.506,.081,.506,ash);
      block(x,2.72,t,.497,.1,.497,oak);
      // Knee braces at the aisle. The hanging is on the face toward the
      // entrance, clear of the aisle and below the beam.
      if(Math.abs(x)<4){
        const k=-Math.sign(x);
        const low=Math.max(-b+.17,t-2.45),high=Math.min(b-.17,t+2.45);
        block(x,3.04,(low+high)/2,.47,.231,high-low,oak);
        B.rake(x,2.67+f,x+k*1.14,3.18+f,t-.124,t+.124,.196,ash,WOOD);
        if(publicRoom){
          const row=Math.round((t+b-2.65)/4.9);
          const emblem=trade==='council'?(2*row+(x>0?1:0))%8:area;
          block(x,2.777,t+.317,.934,.07,.105,ash);
          hanging(B,x,f+2.8,t+.345,.795,1.6,emblem);
        }
      }
      B.at(s,z,heading);
    }else B.box(l,r,f+lo,f+hi,back,end,wall,code,true);
  }
  B.room=undefined;
  for(const [l,r,lo,hi,back,end] of fit.steps)B.box(l,r,f+lo,f+hi,back,end,stone,STONE);
  // A single sill bridges the stone and the sawn ends of the floor.
  // Recess the post feet into it; do not lay end grain flush on a floor.
  block(doorX,-.101,front-.036,door*2+.19,.113,.255,ash);
  for(const [l,r,y,top,u,v] of plan.trim.slice(0,joineryCount))
    B.box(l,r,f+y-(y===0?.018:0),f+top,u,v,y===0?oak:ash,JOINERY,true);
  // Register the stone after emitting the timber trim: the same boxes
  // define the collision, but must never be rendered as a second wood skin.
  if(!q.round&&cottage&&!q.stilts&&q.ground-.35<f-.098){
    const base=q.ground-.35-f;
    const foundation=(l:number,r:number,u:number,v:number)=>{
      plan.trim.push([l,r,base,-.098,u,v]);
      B.box(l,r,q.ground-.35,f-.098,u,v,stone,WALL+8);
    };
    // Seat the treads in the reveal between two masonry shoulders.
    foundation(-a-.039,a+.039,-b-.039,b-.37);
    foundation(-a-.039,doorX-door,b-.37,b+.039);
    foundation(doorX+door,a+.039,b-.37,b+.039);
  }
  // A raised lintel, strapped plank door swung against the front wall.
  if(!q.round&&a>door+1.08&&trade!=='bridge'&&trade!=='council'){
    const x=doorX+door+.56;
    block(x,.04,front+.062,.95,2.53,.1,dye);
    plan.trim.push([x-.475,x+.475,.04,2.57,front,front+.157]);
    for(const y of [.37,1.96])block(x,y,front+.133,.92,.076,.048,iron);
  }
  if(doorX===0)shade(B,q,area===3?regional:dye);
  // Share nearby detail batches in 40 m cells. Beds, shelves, pots and
  // blankets do not add hundreds of individual draw calls at street level.
  B.at(s,z,heading,local);
  // Trim on the exposed face remains in daylight, not in the hearth pool.
  if(!q.round&&doorX===0&&trade!=='council'){
    // Different ways of finishing the entrance: pegged cedar uprights,
    // dressed quoins or painted boards. No post narrows the clear opening.
    if(cottage||trade==='terrace'||trade==='loft'||trade==='court'){
      const cut=Math.floor(seed*191)%3,fin=front+.185;
      if(a>door+1.15)for(const k of [-1,1]){
        const X=k*(a-.083);
        if(cut===0){
          for(let i=0;i<9;i++)block(X-k*(i%2)*.056,.008+i*.332,front+.022,i%2?.365:.235,.316,.136,i%2?stone:wall,WALL+8);
        }else{
          block(X,0,front+.032,.158,3,.146,cut===2?dye:oak);
          for(const y of [.13,2.44,2.56])block(X,y,front+.061,.215,.063,.185,ash);
        }
      }
      if(a>2.12){
        const X=door+.56;
        for(const h of [.41,2])for(const j of [-1,0,1])block(X+.34*j,h-.016,front+.162,.038,.035,.013,ash,METAL);
        block(X+.28,1.12,front+.14,.088,.208,.06,iron);
        block(X+.19,1.21,fin,.21,.041,.052,ash,METAL);
      }
      if(area===4||area===6){
        // Alternating courses and a cut keystone above the square reveal.
        for(const j of [-1,1])for(let i=0;i<7;i++)block(j*(door+.14),.012+i*.373,front+.074,
          .187+.036*(i%2),.36,.226,i%2?stone:wall,WALL+8);
        block(0,2.55,front+.271,.346,.349,.12,stone,STONE);
      }else if(area===0||area===5){
        // Salt-laden spray: a painted skirt and a fan of overlapping weatherboards.
        for(let j=0;j<4;j++)block(-a*.5-door*.5,.022+j*.154,front+.077,a-door,.158,.109+j*.012,dye);
        for(const j of [-1,1])block((a-.11)*j,0,front+.132,.177,2.86,.18,dye);
      }else if(area===2||area===3){
        for(const j of [-1,1])for(let i=0;i<5;i++){
          const X=j*(a-.26-.145*i);
          if(Math.abs(X)>door+.16)block(X,2.13+.155*i,front+.189,.145,.316,.212,oak);
        }
      }
      if(cut!==0&&area!==4&&area!==6){
        const width=Math.min(a-.09,door+.42+seed*.41);
        block(0,2.745,front+.173,width*2,.115,.33,dye);
        for(const k of [-1,1])block(k*(door+.091),2.42,front+.125,.14,.306,.24,ash);
        for(let i=-3;i<=3;i++)block(i*.165,2.776,front+.349,.073,.06,.035,cream,WOOD);
      }
    }
    if(light){
      const {x,w,low,high,bar}=light;
      plan.trim.push([x-w/2-.1225,x+w/2+.1225,low-.125,low-.003,front-.296,front+.262]);
      for(const j of [-1,1]){
        block(x+j*w*.5,low-.012,front-.057,.078,high-low+.016,.29,oak);
        block(x+j*(w*.5+.026),high-.16,front+.065,.135,.17,.17,ash);
      }
      block(x,low,front-.083,.064,high-low,.155,oak);
      block(x,bar-.033,front-.082,w,.066,.151,oak);
      block(x,high-.011,front-.027,w+.293,.14,.371,oak);
      block(x,high+.132,front+.117,w+.384,.056,.217,dye);
      block(x,low-.125,front-.017,w+.245,.122,.558,stone,STONE);
      if(seed<.57)sill(B,x,f+low,front+.11,w,Math.floor(seed*8061));
      else if(area===0||area===3){
        // The folded edge drapes over the outside of the deep work sill.
        for(let k=0;k<4;k++){
          const tone=k===2?dye:cream.map(a=>a*(.78+.057*k));
          const z=front+.18+k*.018;
          block(x+.029*Math.sin(k),low+k*.075,z-.13,w*(.79-.052*k),.07,.32,tone,LINEN);
        }
        block(x+.09,low-.393,front+.282,w*.473,.39,.041,dye,LINEN);
      }
    }else if(a>3){
      block(-1.93,2.73,front+.106,1.14,.064,.144,ash);
      hanging(B,-1.93,f+2.77,front+.144,.934,1.79,area);
    }
  }
  B.room=q;
  // Turned vessels: a sloping shoulder, a raised rim and a dark inset.
  function vessel(x:number,t:number,y:number,r:number,c:number[]){
    const p=(i:number,rad:number,h:number)=>[x+r*rad*Math.cos(i*Math.PI/4),f+y+h*r,t+r*rad*Math.sin(i*Math.PI/4)];
    for(let i=0;i<8;i++){
      const v=(i+.5)*Math.PI/4;
      for(const [lower,lo,upper,hi] of [[.63,0,1,1.18],[1,1.18,.56,1.7],[.56,1.7,.64,1.98],[.64,1.98,.44,1.98]]){
        const slope=Math.atan2(lower-upper,hi-lo);
        B.quad([p(i+1,lower,lo),p(i,lower,lo),p(i,upper,hi),p(i+1,upper,hi)],[[0,0],[r,0],[r,r],[0,r]],
          [Math.cos(v)*Math.cos(slope),Math.sin(slope),Math.sin(v)*Math.cos(slope)],lo>=1.7?ash:c,GLAZE);
      }
      B.tri([p(i+1,.45,1.97),p(i,.45,1.97),p(0,0,1.8)],[[0,0],[.1,0],[0,.1]],[0,1,0],iron,STONE);
    }
  }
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
    const x=a*.56,t=-b+.242,width=Math.min(a*.42,publicRoom?1.23:.961),height=width*(1.67+seed*.18);
    block(x,2.65,t,width+.245,.07,.084,ash);
    hanging(B,x,f+2.66,t,width,height,area,publicRoom?regional:dye);
    // A framed, limewashed interior rather than raw exterior stone up to
    // the ceiling. Keep the rail behind the cloth and the hearth.
    for(const k of [-1,1]){
      block(k*(a-.216),0,0,.12,.159,d-.34,oak);
      block(k*(a-.27),2.976,0,.179,.19,d-.32,ash);
      block(k*(a-.271),.136,-b+.26,.218,2.879,.201,oak);
    }
    block(0,2.95,-b+.24,w-.32,.242,.158,ash);
  }
  const runner=fit.runner,y=f+.017,frontEdge=.23+runner/2,sections=Math.ceil(runner/5);
  const half=runnerHalfWidth(trade,w),repeat=Math.max(1,Math.round(runner/(2*half)))/runner;
  for(let i=0;i<sections;i++){
    const u=i*runner/sections,v=(i+1)*runner/sections,t1=frontEdge-u,t0=frontEdge-v;
    B.quad([[-half,y,t1],[half,y,t1],[half,y,t0],[-half,y,t0]],[[0,u*repeat],[1,u*repeat],[1,v*repeat],[0,v*repeat]],
      [0,1,0],publicRoom?regional:dye,RUNNER,runner);
    if(publicRoom&&a>8)for(const k of [-1,1])for(const t of [1.65,1.78]){
      block(t*k,.008,(t0+t1)*.5,.041,.006,t1-t0,cream,WOOD);
    }
  }
  if(!q.round)for(const k of [-1,1]){
    const x=k*(a-.21);
    for(const [j,t] of fit.windows.entries()){
      if((j+(k>0?1:0)+Math.floor(seed*4))%3===0){
        vessel(x,t+.27,1.066,.092,dye);
        for(let i=0;i<5;i++){
          const u=Math.cos(i*2.4)*.12,v=Math.sin(i*2.4)*.18;
          B.tri([[x-.03,1.23+f,t+.27],[x+.03,1.23+f,t+.31],[x+u,1.43+f+.06*i,t+.27+v]],
            [[0,0],[.04,0],[.03,.27]],[0,1,0],i%2?[.13,.23,.06]:[.26,.34,.11],STONE);
        }
      }
    }
  }
  const cut=plan.stairs?a-plan.stairs.edge:0;
  // Keep the stairwell open. Each joist seats into the ceiling above it.
  for(let z=-b+1;z<b-.2&&!q.round;z+=2.6){
    block(-cut*.5,CEILING-.23,z,w-.32-cut,.17,.18,ash);
    plan.trim.push([.16-a,a-.16-cut,CEILING-.23,CEILING-.06,z-.09,z+.09]);
  }
  if(!cottage){
    for(let j=-b+2;j<b-1;j+=5){
      block(0,2.68,j,.038,CEILING-2.68,.038,iron);
      plan.trim.push([-.019,.019,2.68,CEILING,j-.019,j+.019],
        [-.107,.107,2.41,2.68,j-.105,j+.105]);
      for(const h of [2.36,2.68])plan.trim.push([-.165,.165,h,h+.057,j-.165,j+.165]);
      block(0,2.41,j,.214,.27,.21,cream,EMBER);
      for(const h of [2.36,2.68])block(0,h,j,.33,.057,.33,iron);
    }
  }
  for(const [i,[l,r,,h,u,v]] of plan.furniture.entries()){
    const x=(l+r)*.5,t=(u+v)*.5,width=r-l,len=v-u;
    if(i===0&&!storage&&!publicRoom){
      if(plan.stairs)chest(B,l,r,f,f+h,u,v);
      else B.bays.set(q,dye);
    }else if(i===2){
      for(const j of [l+.046,r-.046])block(j,0,t,.092,h-.08,len);
      for(const y of [.12,.76])block(x,y,t,width-.184,.08,len-.034,ash);
      block(x,h-.08,t,width,.08,len,ash);
      for(const k of [-1,1]){
        const X=x+width*k*.24;
        if(publicRoom||seed>.64&&k>0){
          for(let j=0;j<4;j++)block(X-.15+.098*j,.84,t,.09,.31+.069*((j+Math.floor(seed*5))%3),.29,j%2?dye:oak);
        }else vessel(X,t,.84,k>0?.14:.163,k<0?dye:cream);
      }
      block(x,1.49,t,.22,.08,.22,iron);block(x,1.57,t,.136,.22,.14,cream,WICK);
      block(x,1.79,t,.21,.055,.22,iron);
      for(const k of [-1,1])block(x+k*.078,1.565,t+.074,.014,.225,.014,ash);
      block(x,1.84,t,.083,.063,.084,ash);
    }else if(storage&&(i===0||i>=4)){
      stock(B,trade,x,f,t,width,len,h,Math.floor(seed*10423)+i*29);
    }else{
      block(x,h-.09,t,width,.09,len,ash);
      for(const X of [l+.09,r-.09])for(const Z of [u+.11,v-.11])block(X,0,Z,.1,h-.09,.12);
      if(publicRoom&&i!==3){
        // Work surfaces in the archive rooms: bound bundles and loose paper.
        const sign=i%2?1:-1,count=2+Math.floor(seed*7+i*1.31)%4;
        for(let j=0;j<count;j++){
          const X=x+.034*Math.cos(i+j),Y=h+j*.072,Z=t-.36*sign;
          block(X,Y,Z,.385,.07,.482,dyes[(i+j)%5],LINEN);
          block(X,Y+.012,Z+.015*sign,.39,.044,.42,cream,PAPER);
        }
        block(x,h,t+.207*sign,.46,.018,.471,cream,PAPER);
        for(let j=0;j<5;j++)block(x-.02,h+.019,t+(.102+.041*j)*sign,.238+.039*(j%3),.002,.008,iron,PAPER);
        block(x-.14,h+.02,t+.38*sign,.091,.102,.091,iron,GLAZE);
        if(i%3===1&&len>2)vessel(x,t+.82*sign,h,.113,regional);
      }else if(i===1&&cottage){
        const craft=craftAt(q),k=Math.sign(x);
        if(craft==='weave'){
          // Upright back rail, taut warp and a partly finished length.
          for(const j of [-1,1])block(x+.13*k,h,t+j*.39,.068,.58,.061,oak);
          block(x+.13*k,h+.54,t,.08,.058,.92,ash);
          block(x+.13*k,h,t,.038,.268,.709,dye,LINEN);
          for(let j=-6;j<=6;j++)block(x+.13*k,h+.268,t+j*.052,.012,.272,.013,cream,LINEN);
          for(const y of [.081,.143])block(x+.108*k,h+y,t,.013,.026,.702,cream,LINEN);
          block(x-.106*k,h+.004,t,.41,.019,.7,dye,LINEN);
        }else if(craft==='bind'){
          for(let j=0;j<3;j++){
            const z0=t+len*.25+.019*j;
            block(x,h+j*.066,z0,.37,.06,.285,j%2?dye:oak,LINEN);
            block(x-.013*k,h+.011+j*.066,z0,.369,.037,.265,cream,PAPER);
          }
          block(x,h+.003,t-.23,.47,.016,.385,cream,PAPER);
          for(let j=-2;j<=2;j++)block(x-.026*k*j,h+.021,t-.23,.009,.003,.218+seed*.072,iron,PAPER);
          vessel(x+.237*k,t+.045,h,.072,iron);
        }else if(craft==='turn'){
          B.cyl(x,t,.238,f+h,f+h+.057,16,ash,JOINERY);
          vessel(x,t,h+.057,.163,regional);
          for(const j of [-1,1])vessel(x-.117*k,t+j*.465,h,.105+j*.011,j>0?dye:cream);
        }else{
          block(x,h,t,.497,.015,.858,cream,PAPER);
          block(x+.041*k,h+.016,t,.089,.028,1.13,ash);
          for(let j=-5;j<=5;j++)block(x+.033*k,h+.045,t+j*.1,.056,.005,.012,oak,WOOD);
          for(let j=-1;j<=1;j++)B.cyl(x-.137*k,t+j*.17,.08,f+h+.016,f+h+.122+j*.036,8,stone,STONE);
        }
      }else if(i!==3){
        block(x,h+.008,t,width*.6,.014,len*.63,dye,LINEN);
        vessel(x,t-.1,h+.022,.102,cream);
        block(x,h+.021,t+len*.26,.28,.049,.18,cream,LINEN);
      }
    }
  }
  B.room=undefined;B.at(s,z,heading);
}

// No dummy mattresses on shop floors. Keep the same obstacle and aisle
// when a bay holds the tools of the trade rather than a household.
function chest(B:Builder,l:number,r:number,y:number,h:number,u:number,v:number){
  B.box(l+.018,r-.018,y,h-.088,u+.018,v-.018,oak,JOINERY);
  B.box(l,r,h-.088,h,u,v,ash,JOINERY,true);
  for(const z of [u+.18,v-.18])B.box(l+.009,r-.009,y+.06,h-.088,z,z+.052,iron,METAL);
  const x=Math.abs(l)<Math.abs(r)?l:r;
  B.box(x-.023,x+.023,h-.186,h-.024,(u+v)/2-.047,(u+v)/2+.047,iron,METAL);
}

export function fitBeds(B:Builder,homes:ReadonlyMap<House,unknown>){
  for(const [q,dye] of B.bays){
    const [l,r,b,t,u,v]=berth(q),f=q.floor+b,h=q.floor+t;
    B.at(q.s,q.z,q.heading,nearKey(q.s,q.z));
    if(!b)B.room=q;
    if(!homes.has(q))chest(B,l,r,f,h,u,v);
    else{
      // Join the base to the headboard, not through its end grain.
      B.box(l,r,f,h-.24,u+.068,v,oak,JOINERY);
      B.box(l+.009,r-.009,h-.24,h-.052,u+.071,v,cream,LINEN);
      B.box(l,r,f,h+.17,u,u+.068,ash,JOINERY);
      B.box(l+.068,r-.068,h-.052,h+.039,u+.098,u+.496,cream,LINEN,true);
      // The cover turns over the mattress. Weave stripes into the same
      // surface rather than stacking nearly coplanar strips on top.
      const rows=[u+.51,v-.29,v-.264,v-.198,v-.154,v-.015];
      const points=[[l-.009,h-.17],[l-.009,h-.028],[l+.041,h],[r-.041,h],[r+.009,h-.028],[r+.009,h-.17]];
      let edge=0;
      for(let i=1;i<points.length;i++){
        const [a,y]=points[i-1],[x,Y]=points[i],len=Math.hypot(x-a,Y-y);
        const n=[(y-Y)/len,(x-a)/len,0];
        for(let j=1;j<rows.length;j++){
          const z=rows[j-1],end=rows[j];
          B.quad([[a,y,z],[a,y,end],[x,Y,end],[x,Y,z]],[[edge,z],[edge,end],[edge+len,end],[edge+len,z]],n,j%2?dye:cream,LINEN);
        }
        edge+=len;
      }
      for(const z of [rows[0],rows.at(-1)!])
        B.quad([[l+.041,h,z],[r-.041,h,z],[r,h-.052,z],[l,h-.052,z]],
          [[l,0],[r,0],[r,.052],[l,.052]],[0,0,z===rows[0]?-1:1],dye,LINEN);
    }
    B.room=undefined;
  }
  B.bays.clear();
}
