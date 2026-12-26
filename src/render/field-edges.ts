// Long stretches of human land between the greens. Keep the edges broken:
// low walls and railings return into the hill, with actual gaps to walk through.
import { type Builder, WALL, WOOD, STONE } from './masonry-kit.ts';
import type { Masonry } from '../ring/masonry.ts';
import { mulberry } from '../ring/noise.ts';
import { roadAt } from '../ring/trails.ts';

// Narrow hand-broken arrises catch the sun without drawing a mortar
// line across the upper face. Keep the underside under the overhang.
function coping(B:Builder,u:number,v:number,x:number,t:number,low:number,top:number,c:number[]){
  const cut=-1-B.saw(u,top,v),bevel=.024+.021*(-1-cut);
  const corners=(y:number,inset:number)=>[[-1,-1],[1,-1],[1,1],[-1,1]]
    .map(([a,b])=>[u+a*(x-inset),y,v+b*(t-inset)]);
  const base=corners(low,0),rim=corners(top-bevel,0),cap=corners(top,bevel);
  const uv=[[0,0],[2*x,0],[2*x,2*t],[0,2*t]];
  B.quad(base,uv,[0,-1,0],c,STONE,cut);
  B.quad(cap,uv,[0,1,0],c,STONE,cut);
  for(const [i,[a,b]] of [[0,-1],[1,0],[0,1],[-1,0]].entries()){
    const j=(i+1)%4,d=i%2?2*t:2*x;
    const side=(height:number)=>[[0,0],[d,0],[d,height],[0,height]];
    B.quad([base[i],base[j],rim[j],rim[i]],side(top-bevel-low),[a,0,b],c,STONE,cut);
    const k=Math.SQRT1_2;
    B.quad([rim[i],rim[j],cap[j],cap[i]],side(bevel/k),[a*k,k,b*k],c,STONE,cut);
  }
}

const oak=[.194,.101,.046], worn=[.324,.245,.144], slate=[.184,.191,.182], lime=[.412,.376,.286];
export function fieldEdges(B:Builder,body:Masonry,ground:(s:number,z:number)=>number){
  const random=mulberry(9044);
  for(const [origin,end,k] of [[4664,4786,-1],[4825,4920,1],[9410,9522,1],[9712,9816,-1],
      [10300,10386,-1],[10625,10730,1],[10840,11008,1],[11103,11185,-1],[19211,19329,-1]]){
    const wood=origin<6000, step=wood?2.68:1.38;
    const edge=(s:number)=>roadAt(s)+k*(5.63+.96*Math.sin(s*.125)+1.26*Math.cos(s*.068));
    function section(s:number,z:number,w:number,d:number,gate:boolean,terminal=false){
      const y=ground(s,z),height=gate?.99:.68+random()*.16;
      B.at(s,z,Math.PI/2,-20000-origin);
      if(wood){
        B.box(-.075,.075,y-.55,y+1.16,-.11,.11,oak,WOOD);
        body.add(s,z,.15,.22,y-.55,y+1.16);
        const rise=ground(s+w,z+d)-y;
        if(terminal){
          B.box(w-.075,w+.075,y+rise-.55,y+rise+1.16,d-.11,d+.11,oak,WOOD);
          body.add(s+w,z+d,.15,.22,y+rise-.55,y+rise+1.16);
        }
        // Use the same inclined member for the cut ends, top, underside,
        // sideways contact and landing. The space below it stays open.
        const run=Math.hypot(w,d);
        B.at(s,z,Math.PI/2+Math.atan2(d,w),-20000-origin);
        for(const h of [.42,.83]){
          B.rake(0,y+h+.126,run,y+h+rise+.126,-.06,.06,.126,worn,WOOD);
          body.rail(s,z,y+h,w,d,rise,.12,.126);
        }
      }else{
        const a=w*.5+.042,b=d*.5+.044;
        B.box(-a,a,y-.68,y+height,-b,b,random()<.5?slate:lime,WALL+8);
        body.add(s,z,2*a,2*b,y-.68,y+height);
        // A narrow crest of rough coping stones follows the grade.
        const along=w>d;
        for(const side of [-1,1]){
          const u=along?side*w*.25:0,v=along?0:side*d*.25;
          const x=along?w*.25:a+.05,t=along?b+.05:d*.25;
          const top=y+height+.14+.096*random();
          coping(B,u,v,x,t,y+height-.045,top,random()<.62?slate:lime);
          body.add(s+u,z+v,2*x,2*t,y+height-.045,top);
        }
      }
    }
    const gap=Math.floor((end-origin)/step*.42);
    for(let i=0;origin+i*step<end;i++){
      if(i>=gap&&i<gap+4)continue;
      const s=origin+i*step,z=edge(s),gate=i===gap-1||i===gap+4;
      if(wood)section(s,z,step,edge(s+step)-z,gate,i===gap-1||s+step>=end);
      else{
        section(s,z,step,.54+Math.abs(edge(s+step)-z),gate);
        if(i===0||gate)for(let j=1;j<12;j++)section(s,z+j*step*k,.63,step,j===11);
      }
    }
  }
}
