// Sections from buried base to crown. Three charts share the same outline;
// only the upper one opens out flat. Keep the original sun silhouette.
import * as T from 'three/webgpu';
import { ss } from '../ring/noise.ts';

export const bellBands=[68,19,4.9] as const; // eye distance in body heights
const TAU=Math.PI*2;
const section=[
  [.135,-.09],[.108,.045],[.076,.197],[.069,.381],[.074,.449],
  [.093,.428],[.123,.374],[.127,.379],[.099,.47],[.086,.538],[.089,.602],
  [.122,.65],[.212,.612],[.38,.539],[.472,.506],
  [.513,.509],[.531,.538],[.492,.672],[.389,.831],[.231,.948],[.098,.994],[0,1],
];
const parts=[0,11,15,section.length-1];
const along=[0];
for(let i=1;i<section.length;i++){
  const [r,y]=section[i],p=section[i-1];
  along.push(along[i-1]+Math.hypot(r-p[0],y-p[1]));
}
function sample(step:number,a:number){
  const k=Math.min(Math.floor(step),section.length-2),t=step-k;
  function hermite(axis:number){
    const p=section[k][axis],q=section[k+1][axis],d=along[k+1]-along[k];
    const slope=(i:number)=>{
      const l=Math.max(0,i-1),r=Math.min(section.length-1,i+1);
      return (section[r][axis]-section[l][axis])*d/(along[r]-along[l]);
    };
    return p+(q-p)*t*t*(3-2*t)+t*(1-t)*((1-t)*slope(k)-t*slope(k+1));
  }
  const radius=hermite(0),height=hermite(1),bell=ss(9,11,step);
  const lip=ss(.13,.53,radius),crest=ss(.04,.31,radius);
  const buttress=ss(.29,-.014,height);
  const wave=(n:number,f:number)=>Math.sin(a*n+f);
  const fold=.021*wave(2,.61)+.028*wave(3,-.32)+.019*wave(5,.73)+.011*wave(8,1.1);
  const tear=ss(.84,1,wave(5,.3)+.21*wave(9,.43))*ss(.34,.5,radius);
  const scroll=wave(19,.4)+.49*wave(33,.5)+.32*wave(41,4.9);
  const hem=lip*(.055*fold+.006*scroll-.027*tear);
  const flare=buttress*(.094*wave(6,.39)+.047*wave(12,.93));
  // What remains of the veil curls out from the stem. Lift both
  // surfaces together at a tear so the thin fold never turns inside out.
  const skirt=ss(4,6,step)*ss(10,7,step);
  const ridge=.008*wave(12,1.6)+.006*wave(7,1.3)+.004*wave(22,.9);
  const rip=.02*wave(4,1.11)+.032*wave(1,.82)+.015*scroll+.029*wave(14,2.7);
  const r=radius*(1+fold*(bell+.21)+flare+.01*wave(7,height*6))+hem+skirt*ridge;
  const y=height+crest*(fold*.42+.019*wave(1,1.17))+.007*lip*scroll+.031*tear+.58*skirt*rip;
  return new T.Vector3(r*Math.sin(a),y,r*Math.cos(a));
}

function bell(n:number,band:number,parent?:T.InstancedBufferGeometry){
  const g=new T.InstancedBufferGeometry();
  const pos:number[]=[],norm:number[]=[],uv:number[]=[],panel:number[]=[],idx:number[]=[];
  const rest:number[]=[],smooth:number[]=[];
  const count=16*n,first:number[]=[];
  for(let part=0;part<3;part++){
    const lo=parts[part],hi=parts[part+1],rows=Math.ceil((hi-lo)*n);
    first.push(pos.length/3);
    for(let j=0;j<=rows;j++)for(let i=0;i<=count;i++){
      const turn=i/count,a=i===count?0:turn*TAU,step=Math.min(hi,lo+j/n);
      const p=sample(step,a);
      const tangent=sample(step,a+TAU/count).sub(sample(step,a-TAU/count));
      const forward=sample(Math.min(step+1/n,parts[3]),a).sub(p).normalize();
      const back=p.clone().sub(sample(Math.max(0,step-1/n),a)).normalize();
      const rise=forward.add(back);
      const normal=step===parts[3]?new T.Vector3(0,1,0):tangent.cross(rise).normalize();
      const arc=along[Math.floor(step)]+(step%1)*((along[Math.ceil(step)]??0)-along[Math.floor(step)]);
      const v=(arc-along[lo])/(along[hi]-along[lo]),r=.468*(1-v);
      const x=part===2?.5+Math.sin(a)*r:turn*3;
      const y=part===2?.5+Math.cos(a)*r:(part===0?.52:.02)+.46*v;
      const id=pos.length/3;
      pos.push(...p);norm.push(...normal);uv.push(x,y);panel.push(part,band);
      if(!parent){
        rest.push(...p,x);smooth.push(...normal,y);
      }else{
        const q=n/(parent.userData.n as number),w=count/q;
        // Odd row counts end with a short interval in the skyline cut.
        // Its last point must coincide with the next chart, not its midpoint.
        const col=Math.min(w-1,Math.floor(i/q)),row=Math.min(Math.ceil(rows/q)-1,Math.floor(j/q));
        const u=i/q-col,f=(j-row*q)/Math.min(q,rows-row*q),l=parent.userData.first[part]+row*(w+1)+col;
        // Diagonal from bottom right to top left. Project the new vertices
        // back to this specific triangle, not to the parametric curve.
        const read=(attr:string,ch:number)=>{
          const m=parent.getAttribute(attr),v=(k:number)=>m.array[k*m.itemSize+ch];
          const right=v(l+1),top=v(l+w+1);
          return u+f<=1?v(l)*(1-u-f)+right*u+top*f:
            v(l+w+2)*(u+f-1)+right*(1-f)+top*(1-u);
        };
        for(let k=0;k<3;k++){rest.push(read('position',k));smooth.push(read('normal',k));}
        rest.push(read('uv',0));smooth.push(read('uv',1));
      }
      if(i&&j){
        const l=id-count-2;
        idx.push(l,l+1,id-1);
        if(step!==parts[3])idx.push(l+1,id,id-1);
      }
    }
  }
  g.userData={n,first};
  g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('panel',new T.Float32BufferAttribute(panel,2));
  g.setAttribute('rest',new T.Float32BufferAttribute(rest,4));
  g.setAttribute('smoothBell',new T.Float32BufferAttribute(smooth,4));
  return g;
}

export function bellCuts(){
  const skyline=bell(.5,0),far=bell(1,bellBands[0],skyline),stand=bell(2,bellBands[1],far);
  return [skyline,far,stand,bell(4,bellBands[2],stand)];
}
