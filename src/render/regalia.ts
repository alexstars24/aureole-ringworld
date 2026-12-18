// The public seal and reading stands belong to both buildings.
import { type Builder, JOINERY, METAL, PAPER, STONE } from './masonry-kit.ts';
import type { Masonry } from '../ring/masonry.ts';
import { registers } from '../ring/dispatch.ts';

const gold=[.92,.51,.114],milk=[.87,.72,.46],lapis=[.023,.067,.132],oak=[.168,.074,.025];

// Viewed from the west. Eight ivory petals, eight villages. The narrow
// outer rays and the boss pick up the sun even when the wall is shaded.
export function seal(B:Builder,x:number,y:number,z:number,r:number){
  const point=(a:number,d:number,f:number)=>[x-r*f,y+r*d*Math.sin(a),z+r*d*Math.cos(a)];
  function tile(p:number[][],colour:number[],mat=METAL){
    const uv=p.map(([,h,v])=>[v-z,h-y]);
    if(p.length===3)B.tri(p,uv,[-1,0,0],colour,mat);
    else B.quad(p,uv,[-1,0,0],colour,mat);
  }
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=a+Math.PI/16;
    for(const [inner,outer,f,c] of [[0,1,.01,lapis],[.87,.91,.038,gold],[.98,1.08,.06,milk],[0,.23,.079,gold]] as const){
      const face=[point(b,inner,f),point(b,outer,f),point(a,outer,f)];
      if(inner)face.unshift(point(a,inner,f));
      tile(face,c,c===gold?METAL:STONE);
    }
    if(i%2===0){
      const reach=i%4===0?.86:.64;
      tile([point(a,.15,.044),point(a-.166,.41,.055),point(a,reach,.044),point(a+.166,.41,.055)],i%4===0?milk:gold);
    }
  }
}

export function readingStands(B:Builder,body:Masonry){
  for(const q of registers){
    B.at(q.s,q.z,q.yaw);
    const f=q.h;
    const bar=(x:number,z:number,w:number,d:number,y:number,h:number,c=oak,m=JOINERY)=>
      B.box(x-w/2,x+w/2,f+y,f+y+h,z-d/2,z+d/2,c,m,true);
    const dye=q.reply?[.41,.035,.016]:lapis;
    body.add(q.s,q.z,q.upper?.74:1.28,q.upper?1.28:.74,f,f+1.08);
    for(const k of [-1,1]){
      bar(k*.47,0,.16,.59,0,.1);
      bar(k*.47,0,.105,.44,.1,.84);
      bar(k*.47,0,.15,.47,.79,.06,gold,METAL);
    }
    bar(0,0,.94,.09,.23,.14);
    bar(0,0,1.31,.76,.93,.097);
    bar(0,0,1.34,.78,1.027,.02,gold,METAL);
    bar(0,0,1.29,.74,1.047,.035);
    bar(0,0,.86,.59,1.082,.025,dye);
    for(const k of [-1,1]){
      bar(k*.196,0,.371,.536,1.107,.031,milk,PAPER);
      for(let i=0;i<7;i++)bar(k*.196,-.17+i*.044,i%3===1?.21:.28,.008,1.138,.002,oak,STONE);
    }
    bar(.27,.225,.067,.27,1.14,.004,dye,STONE);
    B.cyl(.27,.18,.052,f+1.144,f+1.161,10,dye,STONE);
    bar(.27,.18,.067,.067,1.161,.003,gold,METAL);
    B.cyl(-.525,0,.064,f+1.082,f+1.19,10,lapis,METAL);
    B.cyl(-.525,0,.071,f+1.19,f+1.21,10,gold,METAL);
  }
}
