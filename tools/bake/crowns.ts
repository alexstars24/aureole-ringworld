import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import {readHerbarium,treeSpecimen} from '../../src/render/herbarium.ts';
import {projectTree} from '../../art/plants/project.ts';

import {mulberry,ss} from '../../src/ring/noise.ts';
import {ALDER,FIR,forms} from '../../src/ring/stands.ts';
import {broadPlan,thornIndex,thornSeeds,firPlan,alderSeed,oakSeed,spruceSeed,turn,sidebearing,crownSpan,plateSpan,projections} from '../../src/render/branching.ts';
// Each dot represents a leaf group or a side shoot. Bake ao, two components
// of a local normal and coverage, not lit colour. The actual moving sun
// can then rake across the lobes beyond the last three-dimensional fork.
const SHEET=256;
const library=readHerbarium(inflateSync(await readFile('src/assets/surfaces/plants.bin')));
const sprays=await sharp('src/assets/surfaces/sprays.png').ensureAlpha().raw().toBuffer();
const bark=await sharp('src/assets/surfaces/rind.jpg').flip().resize(64,64).extractChannel('blue').raw().toBuffer();
const under=(x:number,y:number)=>bark[(x&63)+64*(y&63)]/255-.5;
function crownPrint(id:number,view:number){
  const top=view===projections-1;
  const form=forms[id],fir=form.kind===FIR;
  const roll=mulberry(331+id*127);
  const size=SHEET;
  const ink=new Uint8Array(size*size*4);
  const depth=new Float32Array(size*size).fill(-2);
  const bearing=sidebearing(id)+(view===1?Math.PI*.5:0),cs=Math.cos(bearing),sn=Math.sin(bearing);
  const width=crownSpan(id);
  const lift=(y:number)=>y+form.y*ss(.01,fir?.17:.286,y)*(1-y);
  function map([x,y,z]:number[]){
    const f=(1+form.f*y)*.5/width,q=lift(y);
    const u=x*cs-z*sn,v=x*sn+z*cs;
    return [size*(.5+u*f),size*(.5+(top?v*f:(q-.5)/plateSpan)),top?q:v];
  }
  const specimen=treeSpecimen(id);
  if(specimen)return projectTree(library[specimen][1],sprays,size,map,cs,sn,top);
  // A feathered one-pixel edge is only for coverage. Store premultiplied
  // channels so smaller mip levels preserve both hue and normal.
  function dab(x:number,y:number,d:number,rx:number,ry:number,a:number,red:number,nx:number,ny:number,stem=false){
    const radius=Math.ceil(Math.max(rx,ry)+.45);
    const left=Math.max(0,Math.floor(x)-radius),right=Math.min(size-1,Math.floor(x)+radius);
    const low=Math.max(0,Math.floor(y)-radius),high=Math.min(size-1,Math.floor(y)+radius);
    const c=Math.cos(a),s=Math.sin(a),edge=Math.max(1,Math.min(rx,ry))*.59;
    for(let j=low;j<=high;j++)for(let i=left;i<=right;i++){
      const k=i+j*size;
      const t=4*k,front=d+.00001>=depth[k];
      if(!front&&ink[t+3]===255)continue;
      const u=i+.5-x,v=j+.5-y,dx=(u*c+v*s)/rx,dy=(v*c-u*s)/ry;
      const e=1-dx*dx-dy*dy;
      const f=Math.min(1,.5+e*edge)*(front?1:1-ink[t+3]/255);
      if(f<=0)continue;
      const b=front?1-f:1;
      // The round front of the stem survives when its ridges merge.
      // Reserve blue near zero for bark; no sun direction is baked in.
      const fluting=stem?under(i+13*id,j):0;
      const pigment=red*(.88+.18*e+fluting*2.3);
      const side=.5+.42*nx+(stem?.414:.11)*u/rx+fluting*.31;
      const rise=stem?.018:.56+.377*ny+.061*v/ry;
      ink[t]=Math.max(0,Math.min(255,ink[t]*b+255*f*pigment));
      ink[t+1]=Math.max(0,Math.min(255,ink[t+1]*b+255*f*side));
      ink[t+2]=Math.max(0,Math.min(255,ink[t+2]*b+255*f*rise));
      ink[t+3]=Math.round(ink[t+3]*b+255*f);
      if(f>.42&&front)depth[k]=d;
    }
  }
  function branch(a:number[],b:number[],base:number,tip:number){
    const [x,y,d]=map(a),[u,v,z]=map(b);
    const n=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)));
    for(let j=0;j<=n;j++){
      const f=j/n,w=(base*(1-f)+tip*f)*size/(2*width);
      dab(x+(u-x)*f,y+(v-y)*f,d+(z-d)*f-.011,Math.max(w,.55),Math.max(w,.65),0,(.521+.077*roll())*(top?1:.59+.41*ss(0,31,y+(v-y)*f)),0,0,true);
    }
  }
  if(fir){
    branch([0,-.037,0],[0,.984,0],.022,.003);
    // A tuft of new needles turns upright beyond the old leader.
    for(let i=0;i<71;i++){
      const a=i*2.4,t=roll(),p=turn(a,.036*(1-t)*roll(),.899+t*.098);
      const [x,y,d]=map(p);
      dab(x,y,d,1.24+roll(),1.45+1.72*roll(),a,.71+.19*roll(),Math.cos(a)*.69,.58);
    }
    const rows=firPlan(spruceSeed[id%2]);
    for(const {arms,f} of rows)for(const {root,elbow,tip,angle,length,dye,long} of arms){
      if((id===2||id===3)&&!long&&f<.61)continue;
      branch(root,elbow,.0056,.0029);branch(elbow,tip,.003,.0017);
      const steps=Math.ceil(length*53)+4;
      const side=turn(angle+Math.PI*.5,1,0);
      for(let j=0;j<=steps;j++){
        const t=j/steps,e=t<.56?t/.56:(t-.56)/.44,p=t<.56?root:elbow,q=t<.56?elbow:tip;
        const spray=length*(.28-.185*t)*(.74+.58*roll())+.006;
        for(const k of [-1,1]){
          const spread=spray*k*(.37+.68*roll()),sag=spray*(.215+.975*roll())*(1-.42*f);
          const x=p[0]+(q[0]-p[0])*e,y=p[1]+(q[1]-p[1])*e,z=p[2]+(q[2]-p[2])*e;
          const [a,b,h]=map([x,y,z]);
          const [u,v,w]=map([x+side[0]*spread,y-sag,z+side[2]*spread]);
          const tilt=Math.atan2(v-b,u-a);
          const lateral=Math.cos(angle+bearing),front=Math.sin(angle+bearing);
          const value=(.49+.21*f+.21*t+.19*(roll()-.5))*dye;
          for(let l=0;l<4;l++){
            const g=(l+roll())*.25,r=1.11+(1.57+.64*roll())*(1-f*.54)*(1-.37*g);
            dab(a+(u-a)*g,b+(v-b)*g,h+(w-h)*g,r*1.68,r*.77,tilt+(roll()-.5)*.83,
              value*(.78+.35*g+.19*roll()),lateral*.91+.28*(roll()-.5),top?front*.86:.57-g*.53+.39*(roll()-.5));
          }
        }
      }
    }
  }else{
    const thorn=thornIndex(id);
    const {head,arms,leader,elbow}=broadPlan(thorn>=0?thornSeeds[thorn]:form.kind===ALDER?alderSeed:oakSeed[id%2]);
    branch([0,-.037,0],head,.035,.024);
    if(elbow){
      branch(head,elbow,.023,.012);branch(elbow,leader,.013,.003);
    }else branch(head,leader,.021,.006);
    const spray=(p:number[],radius:number,tone:number)=>{
      const [x,y,d]=map(p),r=radius*size/(width*2);
      const ratio=top?1:thorn>=0?.38:Math.max(.49,.81*(1-form.y));
      for(let j=0;j<13;j++){
        const a=j*2.4+.73*roll(),q=Math.sqrt(j/13)*(.61+.32*roll());
        const sx=Math.cos(a)*q,sy=Math.sin(a)*q;
        const size=r*(.215+roll()*.233);
        const hue=tone*(.59+.21*roll()+.16*sy);
        for(let b=0;b<49;b++){
          const t=b*2.4+.7*roll(),k=Math.sqrt(roll()),u=k*Math.cos(t),v=k*Math.sin(t);
          const dx=sx*r+u*size,dy=(sy*r+v*size)*ratio;
          const lift=(x+dx-128)/126,alt=top?(y+dy-128)/128:(p[1]-.525)/.39;
          const value=hue*(.73+.46*roll()+.13*v);
          const length=(.036+.048*roll())*r+.68;
          const z=d+radius*(1-.66*q*q-.33*k*k+.1*roll());
          const hanging=id===9&&sy<-.26;
          const fall=hanging&&!top?Math.max(0,-sy*r*roll()*1.29):0;
          dab(x+dx,y+dy-fall,z,length*(hanging?2.87:1.6),length*.86,hanging?-1.52:t*.84,value,
            .48*lift+.44*sx+.47*u,.49*alt+.43*sy+.37*v);
        }
      }
    };
    for(const {from,shoulder,fork,pair} of arms){
      branch(from,shoulder,.018,.014);branch(shoulder,fork,.014,.01);
      for(const {end,heart,size,dye} of pair){
        if(thorn>=0){branch(fork,heart,.011,.006);branch(heart,end,.006,.002);}
        else branch(fork,end,.011,.003);
        spray(heart,size*(thorn>=0?.61:.74),dye*.71);
        spray(end,size,dye);
      }
    }
    spray(leader,.128,1.05);
    if(thorn<0)spray([head[0],.644,head[2]],.15,.78);
  }
  return ink;
}

// Rows are continuous in memory, one projection after another. A common
// palette keeps the projected brushwork compact; do not dither normals.
const count=projections*forms.length,n=SHEET*SHEET*4;
const pixels=Buffer.alloc(n*count);
for(let k=0;k<count;k++)pixels.set(crownPrint(k%forms.length,Math.floor(k/forms.length)),k*n);
const out=await sharp(pixels,{raw:{width:SHEET,height:SHEET*count,channels:4}})
  .png({palette:true,colours:256,dither:0,compressionLevel:9}).toFile('src/assets/surfaces/branching.png');
console.log('Branch profiles:',out.size);
