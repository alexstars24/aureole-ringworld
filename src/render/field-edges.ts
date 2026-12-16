// Long stretches of human land between the greens. Keep the edges broken:
// low walls and railings return into the hill, with actual gaps to walk through.
import { type Builder, WALL, WOOD, STONE } from './masonry-kit.ts';
import type { Masonry } from '../ring/masonry.ts';
import { mulberry } from '../ring/noise.ts';
import { roadAt } from '../ring/trails.ts';

const oak=[.194,.101,.046], worn=[.324,.245,.144], slate=[.184,.191,.182], lime=[.412,.376,.286];
export function fieldEdges(B:Builder,body:Masonry,ground:(s:number,z:number)=>number){
  const random=mulberry(9044);
  for(const [origin,end,k] of [[4664,4786,-1],[4825,4920,1],[9410,9522,1],[9712,9816,-1],
      [10300,10386,-1],[10625,10730,1],[10840,11008,1],[11103,11185,-1],[19211,19329,-1]]){
    const wood=origin<6000, step=wood?2.68:1.38;
    const edge=(s:number)=>roadAt(s)+k*(5.63+.96*Math.sin(s*.125)+1.26*Math.cos(s*.068));
    function section(s:number,z:number,w:number,d:number,gate:boolean){
      const y=ground(s,z),height=gate?.99:.68+random()*.16;
      B.at(s,z,Math.PI/2,-20000-origin);
      if(wood){
        B.box(-.075,.075,y-.55,y+1.16,-.11,.11,oak,WOOD);
        const rise=ground(s+w,z+d)-y;
        for(const h of [.42,.83])for(const side of [-1,1]){
          const p=(f:number,n:number)=>[w*f,y+h+rise*f+n,d*f+side*.06];
          B.quad([p(0,0),p(1,0),p(1,.126),p(0,.126)],[[0,0],[0,w],[.13,w],[.13,0]],[0,0,side],worn,WOOD);
        }
        body.add(s+w*.5,z+d*.5,w,.13+Math.abs(d),y-.23,y+.96);
      }else{
        const a=w*.5+.042,b=d*.5+.044;
        B.box(-a,a,y-.68,y+height,-b,b,random()<.5?slate:lime,WALL+8);
        // A narrow crest of rough coping stones follows the grade.
        const along=w>d;
        for(const side of [-1,1]){
          const u=along?side*w*.25:0,v=along?0:side*d*.25;
          const x=along?w*.25:a+.05,t=along?b+.05:d*.25;
          B.box(u-x,u+x,y+height-.045,y+height+.14+.096*random(),v-t,v+t,random()<.62?slate:lime,STONE);
        }
        body.add(s,z,2*a,2*b,y-.68,y+height+.17);
      }
    }
    const gap=Math.floor((end-origin)/step*.42);
    for(let i=0;origin+i*step<end;i++){
      if(i>=gap&&i<gap+4)continue;
      const s=origin+i*step,z=edge(s),gate=i===gap-1||i===gap+4;
      if(wood)section(s,z,step,edge(s+step)-z,gate);
      else{
        section(s,z,step,.54+Math.abs(edge(s+step)-z),gate);
        if(i===0||gate)for(let j=1;j<12;j++)section(s,z+j*step*k,.63,step,j===11);
      }
    }
  }
}
