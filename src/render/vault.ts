// Section of a bridge in the local building frame. The radial moulding
// turns back into the wall on both edges and never intrudes into the bore.
import {Builder,WALL} from './masonry-kit.ts';

const ashlar=WALL+8;
const reveal=[.232,.185,.134], lime=[.812,.677,.462], honey=[.617,.465,.311];
const great=[
  [0,0],[0,1.42],[.13,1.42],[.19,.81],[.24,.81],[.29,1.10],
  [.73,1.10],[.79,1.64],[.92,1.64],[1,1.32],[1,0]
];
const small=[[0,0],[0,.167],[.83,.167],[1,.108],[1,0]];

export function vault(B:Builder,x:number,d:number,span:number,depth:number,spring:number,rise:number,top:number,n:number,
  support?:(centre:number,width:number,bottom:number,halfRise:number,skirt:number)=>void){
  const radius=span/2, grand=span>32,section=grand?great:small;
  const band=Math.min(top-spring-rise,Math.max(.28,rise*.074));
  const l=x-depth/2,r=x+depth/2;
  let run=0;
  for(let i=0;i<n;i++){
    const A=Math.PI*i/n,C=Math.PI*(i+1)/n;
    const z0=d-radius*Math.cos(A),z1=d-radius*Math.cos(C);
    const b=spring+rise*Math.sin(A),t=spring+rise*Math.sin(C);
    const dist=Math.hypot(z1-z0,t-b);
    const colour=i%3===1?honey:i%3===0?[.695,.555,.372]:[.766,.632,.464];
    for(const side of [-1,1]){
      const u=x+side*depth/2;
      const wall=[[u,b,z0],[u,t,z1],[u,top,z1],[u,top,z0]];
      if(side>0)wall.reverse();
      // Keep a continuous, level course even across a steep haunch.
      B.quad(wall,wall.map(([,y,z])=>[z-d,y-spring]),[side,0,0],grand?[.412,.346,.274]:[.601,.515,.399],ashlar);
      const point=(angle:number,[f,h]:number[])=>[u+side*h,spring+(rise+band*f)*Math.sin(angle),d-(radius+band*f)*Math.cos(angle)];
      let v=0;
      for(let j=1;j<section.length;j++){
        const a=section[j-1],c=section[j],p=[point(A,a),point(C,a),point(C,c),point(A,c)];
        const dx=c[1]-a[1],dr=band*(c[0]-a[0]),len=Math.hypot(dr,dx);
        const uv=[[run,v],[run+dist,v],[run+dist,v+len],[run,v+len]];
        if(side>0){p.reverse();uv.reverse();}
        const normal=[side*dr/len,-dx*(z1-z0)/(len*dist),dx*(t-b)/(len*dist)];
        B.quad(p,uv,normal,dr===0||j===4?reveal:j===2||j===8?lime:colour,ashlar,-1-i*.617);
        v+=len;
      }
    }
    B.quad([[l,b,z0],[r,b,z0],[r,t,z1],[l,t,z1]],[[0,run],[depth,run],[depth,run+dist],[0,run+dist]],
      [0,-(z1-z0)/dist,(t-b)/dist],reveal,ashlar,-1-i*.617);
    const skirt=-band*Math.cos(i<n/2?A:C);
    const centre=(z0+z1)/2,width=z1-z0,mid=(b+t)/2,halfRise=(t-b)/2;
    if(support)support(centre,width,mid,halfRise,skirt);
    else{
      // The soffit, two projecting mouldings and bearing wall share
      // the same local frame in straight streets and circular galleries.
      B.arch(x,centre,width,depth,mid,halfRise,top);
      const lip=grand?1.64:.167;
      for(const side of [-1,1])B.arch(x+side*(depth+lip)/2,centre,width,lip,
        mid,halfRise,Math.max(b,t)+band,skirt);
    }
    run+=dist;
  }
}
