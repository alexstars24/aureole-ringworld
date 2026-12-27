// One metre in the tree's frame. Only replace twigs by sprays as
// the eye recedes; do not move an elbow or pick a different leader.
import * as THREE from 'three/webgpu';
import type {Limb,Joint} from '../game/scenery.ts';
import {mulberry} from '../ring/noise.ts';
import {broadPlan,thornSeeds,firPlan,between,sum,turn,type Point} from './branching.ts';

export const WALK=0,BANK=1,RIDGE=2;
export const foliageLayers=5; // four cut-outs and a solid blade with a rib
type Geo = { wood:Limb[]; pos: number[]; nrm: number[]; col: number[]; uvc: number[]; idx: number[]; curl?: boolean; fixed?: boolean; detail?: 0|1|2 };
const newGeo = (): Geo => ({ wood:[], pos: [], nrm: [], col: [], uvc: [], idx: [] });
/** uvc: UV, foliage layer + 1 (0 = wood) and anchoring: +1 fixed, 0 shared, -1 walk-only, -2 bank detail. */
const pushV = (g: Geo, p: number[], n: number[], c: number[], uvc = [0, 0, 0]) => { g.pos.push(...p); g.nrm.push(...n); g.col.push(...c); g.uvc.push(...uvc,g.fixed?1:g.detail?-g.detail:0); return g.pos.length / 3 - 1; };
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const BARK = [.121, .086, .061];

/** Tapered tube along a straight segment (branches and trunks). */
function limb(g: Geo, a: number[], b: number[], r0: number, r1: number, sides: number, col = BARK) {
  if(r0>=.0038){
    const joint=(p:number[],r:number)=>({x:p[0],y:p[1],z:p[2],r,fixed:!!g.fixed});
    g.wood.push([joint(a,r0),joint(b,r1)]);
  }
  const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm([d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const base = g.pos.length / 3;
  const rise=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),phase=a[0]*4+a[2]*6;
  for (let k = 0; k <= sides; k++) {
    const t = k / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
    pushV(g, [a[0] + n[0] * r0, a[1] + n[1] * r0, a[2] + n[2] * r0], n, col.map(x => x * 0.83),[k/sides+phase,a[1],0]);
    pushV(g, [b[0] + n[0] * r1, b[1] + n[1] * r1, b[2] + n[2] * r1], n, col,[k/sides+phase,a[1]+rise,0]);
  }
  for (let k = 0; k < sides; k++) { const q = base + k * 2; g.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
}

// Carry one bark seam through the elbow. The common axis is normal to
// the plane of the branch, so the collar does not twist as the wood turns.
function bough(g:Geo,from:Point,shoulder:Point,fork:Point,scale:number,cut:number,stub:boolean){
  const p=(a:Point)=>new THREE.Vector3(...a);
  const a=p(from),b=p(shoulder),c=p(fork);
  const first=b.clone().sub(a),last=c.clone().sub(b);
  const l=first.length(),m=last.length();
  first.normalize();last.normalize();
  const axis=first.clone().cross(last);
  if(axis.lengthSq()<1e-9)axis.set(0,0,1).cross(first);
  axis.normalize();
  const turn=first.clone().add(last).normalize();
  const near=cut===WALK,sides=near?9:4;
  const phase=from[1]*41+fork[0]*17+fork[2]*14;
  const joint=(pt:THREE.Vector3,r:number)=>({x:pt.x,y:pt.y,z:pt.z,r:r*scale,fixed:false});
  const tip=joint(c,.01);
  let prev:Joint|undefined;
  const ring=(centre:THREE.Vector3,tangent:THREE.Vector3,r:number,run:number,collar=0)=>{
    const j=joint(centre,r);
    if(prev)g.wood.push([prev,j]);
    const base=g.pos.length/3,other=tangent.clone().cross(axis);
    for(let i=0;i<=sides;i++){
      const angle=(i%sides)*Math.PI*2/sides;
      const n=axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other,Math.sin(angle));
      const flute=.58*Math.sin(3*angle+phase)+.42*Math.cos(5*angle-phase);
      const width=j.r*(1-(.032+.068*collar)*(1+flute));
      const v=centre.clone().addScaledVector(n,width);
      const light=.91+.11*flute+.07*n.y-.08*collar;
      n.addScaledVector(tangent,.045+collar*.2).normalize();
      const k=pushV(g,v.toArray(),n.toArray(),BARK.map(x=>x*light),
        [i/sides+phase*.053,from[1]+run+.005*collar*flute,0]);
      if(prev&&i<sides){
        const u=k-sides-1;
        g.idx.push(u,u+1,k,k,u+1,k+1);
      }
    }
    prev=j;
    return base;
  };
  const root=ring(a,first,.018,0);
  const foot=pushV(g,a.clone().addScaledVector(first,-.01*scale).toArray(),
    first.clone().negate().toArray(),BARK,[.5,from[1]-.01,0]);
  for(let i=0;i<sides;i++)g.idx.push(root+i+1,root+i,foot);
  if(near){
    const t=Math.min(.43,.025/l);
    ring(a.clone().lerp(b,t),first,.0215,t*l,1);
    ring(a.clone().lerp(b,.72),first,.0152,.72*l,.23);
  }
  ring(b,turn,.014,l);
  if(near)ring(b.clone().lerp(c,.32),last,.0128,l+.32*m);
  const end=ring(c,last,.01,l+m);
  // A broken thorn has a visible cut end. Close the other forks too:
  // outgoing shoots do not necessarily cover every side of the joint.
  const tipPoint=c.clone().addScaledVector(last,tip.r*(stub?.23:.71));
  const cap=pushV(g,tipPoint.toArray(),last.toArray(),stub?[.28,.17,.088]:BARK,[.5,from[1]+l+m+.01,0]);
  for(let i=0;i<sides;i++)g.idx.push(end+i,end+i+1,cap);
}

// A closed seam needs two identical samples at 0 and 1. Leave the
// fluting in the surface as well as the outline of the foot.
function bole(g:Geo,seed:number,top:Point,rad:number,neck:number,cut:number){
  const fir=top[1]>.7,r=mulberry(seed*7);
  const low=cut===WALK?[-.084,.012,.045,.093,.144]:[-.056,.061];
  const rings=cut===RIDGE?[-.032,.19,top[1]]:low.concat(fir?[.218,.371,.642,top[1]]:[.244,top[1]]);
  const sides=cut===WALK?13:cut===BANK?7:5,stride=sides+1;
  const folds=Array.from({length:sides},(_,i)=>Math.sin(4.22*i)*.086+.133*(r()-.5));
  let last:Joint|undefined;
  for(const y of rings){
    const t=y/top[1],a=seed*.7+.26*t,base=g.pos.length/3;
    const foot=Math.max(0,1-y/.118);
    const thick=(1-.07*t)*((1-t)*rad+t*neck)*(1+.43*foot*foot);
    const bend=Math.sin(t*Math.PI)*rad;
    const x=top[0]*t+bend*.22,z=top[2]*t-bend*.163;
    g.fixed=y<=.093;
    const joint={x,y,z,r:thick,fixed:g.fixed,trunk:true};
    if(last)g.wood.push([last,joint]);
    last=joint;
    for(let i=0;i<=sides;i++){
      const f=folds[i%sides],angle=a+Math.PI*2*(i%sides)/sides;
      const width=thick*(1+f*(.43+.95*foot)),ca=Math.cos(angle),sa=Math.sin(angle);
      joint.r=Math.max(joint.r,width);
      const bark=BARK.map(c=>c*Math.max(.23,1.02-.42*foot+f*1.87-.14*t));
      pushV(g,[x+width*ca,y,z+width*sa],norm([ca,foot*.19+.035,sa]),bark,[i/sides,y,0]);
      const k=base+i;
      if(base&&i<sides)g.idx.push(k-stride,k,k+1-stride,k,k+1,k+1-stride);
    }
  }
  g.fixed=false;
}

// Roots taper into the soil rather than ending at a horizontal cut. Keep
// these below the low spray; they belong only to the walking-height cut.
function rootFlare(g:Geo,seed:number,rad:number,scale:number) {
  const r=mulberry(seed+805);
  g.fixed=true;
  for(let i=0;i<6;i++){
    const a=i*2.4+.37*r(),run=rad*(1.84+1.97*r()),x=run*Math.cos(a),z=run*Math.sin(a);
    // The root and knee used to be two open-ended tubes with different
    // frames at the join. Sweep one fluted section along the buttress.
    const knee=.009+r()*.006,lift=(.034+r()*.036)*scale;
    const path=[[0,lift,0,.72],[x*.29,lift*.52,z*.29,.51],
      [x*.54,knee,z*.54,.367],[x*.81+z*.1,-.007,z*.81-x*.08,.26],
      [x+z*.28,-.052,z-x*.22,.137]];
    const cross=new THREE.Vector3(-Math.sin(a),0,Math.cos(a)),sides=7;
    let last:Joint|undefined,length=0;
    for(const [k,[x,y,z,w]] of path.entries()){
      const before=path[Math.max(0,k-1)],after=path[Math.min(k+1,path.length-1)];
      const along=new THREE.Vector3(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize();
      const up=cross.clone().cross(along).normalize(),side=along.clone().cross(up);
      const j={x,y,z,r:rad*w,fixed:true};
      if(last){
        g.wood.push([last,j]);
        length+=Math.hypot(x-last.x,y-last.y,z-last.z);
      }
      for(let m=0;m<=sides;m++){
        const t=(m%sides)*Math.PI*2/sides;
        const n=side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up,Math.sin(t));
        const groove=.94+.06*Math.cos(t*3+a);
        const pt=n.clone().multiplyScalar(j.r*groove).add(new THREE.Vector3(x,y,z));
        const v=pushV(g,pt.toArray(),n.toArray(),BARK.map(c=>c*groove*(1-.092*k)),[m/sides+i*.17,lift+length,0]);
        if(k&&m<sides)g.idx.push(v-sides-1,v,v-sides,v,v+1,v-sides);
      }
      last=j;
    }
  }
  g.fixed=false;
}

// Leaves on exposed shoots need their own outline when seen from below.
// A lifted midrib, dipped edges and turned tip, in the twig frame. All
// blades share one opaque vein layer; never turn a blade to face the eye.
function flush(g:Geo,from:Point,tip:Point,a:number,size:number,colour:number[]){
  for(let j=0;j<5;j++){
    const start=between(from,tip,.26+j*.184),angle=a+(j%2?-1:1)*(1.31-j*.19);
    // Alternate sun and shade leaves; rotate the midrib, not a flat print.
    const variation=Math.sin(31*tip[0]+17*tip[1]-53*tip[2]+2.43*j);
    const l=size*(.82+.21*variation),slope=.24+.31*Math.sin(a*4+j);
    const breadth=.25+.058*variation,bank=.36*Math.cos(a+j*2+tip[1]*49);
    const peak=.45+.09*Math.sin(a*3+j+tip[2]*37);
    const at=(u:number,v:number,y:number)=>sum(sum(start,turn(angle,l*u,l*(y+slope*u))),turn(angle+Math.PI/2,l*v,0));
    const point=(u:number,v:number,y:number)=>{
      const tilt=turn(angle+Math.PI/2,v*1.8-bank,1);
      const n=norm(sum(tilt,turn(angle,-slope+u*.41,0)));
      return pushV(g,at(u,v,y+bank*v),n,colour.map(c=>c*(.74+.46*u+v*.3)),[u,.5+v*1.7,foliageLayers]);
    };
    const stem=point(0,0,0),left=point(peak-.04,-breadth,0),rib=point(peak,0,.094+variation*.031);
    const right=point(peak+.037,breadth*.94,-.018),end=point(1,bank*.22,-.1+.078*variation);
    g.idx.push(stem,rib,left,left,rib,end,stem,right,rib,rib,right,end);
  }
}

// Keep broad fans further inside the crown; the low conifer fans fold
// down either side of the shoot instead of disappearing at grazing angles.
function card(g: Geo, c: number[], ax: number[], ay: number[], col: number[], layer: number, normalAt: (p: number[]) => number[], aoAt: (p: number[]) => number) {
  const base = g.pos.length / 3;
  if(layer===1||layer===3&&g.curl){
    const drop=Math.hypot(...ay)*(layer===3?.31:.22);
    for(const u of [0,1])for(const v of [0,.5,1]){
      const p=c.map((x,i)=>x+ax[i]*(u-.5)+ay[i]*(v-.5));
      const side=2*v-1;
      p[1]-=drop*side*side*(.68+u*.62)+drop*u*side*.42;
      const n=norm(normalAt(p).map((x,i)=>x+ay[i]*side*.09/drop));
      pushV(g,p,n,col.map(x=>x*aoAt(p)),[u,v,layer+1]);
    }
    for(let k=base;k<base+2;k++)g.idx.push(k,k+3,k+1,k+1,k+3,k+4);
    return;
  }
  // Curl terminal sprays about their supporting twig. A shoot seen
  // from the path should not vanish into a single edge on a side step.
  const bent=layer===2||g.curl&&layer===0&&g.detail!==2;
  const rake=bent?Math.sin(c[0]*39+c[2]*27+c[1]*63):0;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const P = [c[0] + ax[0] * (u - 0.5) + ay[0] * (v - 0.5), c[1] + ax[1] * (u - 0.5) + ay[1] * (v - 0.5), c[2] + ax[2] * (u - 0.5) + ay[2] * (v - 0.5)];
    if(bent){
      // Twist the four corners in opposite pairs around the branch.
      const lift=(u-.5)*(v-.5)*rake*.41;
      P[1]+=lift*Math.hypot(...ax);
      for(let i=0;i<3;i++)P[i]+=ay[i]*lift*(u?1:-.4);
    }
    pushV(g, P, normalAt(P), col.map(x => x * aoAt(P)), [u, v, layer + 1]);
  }
  if(bent){
    // An outside spray bulges toward the light. Seen edge-on, a flat
    // cross would draw straight bright swords through a rounded tree.
    const up=normalAt(c),depth=(layer===0?.23:.14)*(1+.29*rake)*Math.hypot(...ax);
    const heart=c.map((x,i)=>x+up[i]*depth);
    const m=pushV(g,heart,normalAt(heart),col.map(x=>x*aoAt(heart)),[.5,.5,layer+1]);
    for(let j=0;j<4;j++)g.idx.push(base+j,base+(j+1)%4,m);
  }else g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function build(g: Geo) {
  const b = new THREE.InstancedBufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  b.setAttribute('branchStep',new THREE.BufferAttribute(new Float32Array(g.pos.length),3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  b.setAttribute('vcol', new THREE.Float32BufferAttribute(g.col, 3));
  b.setAttribute('uvc', new THREE.Float32BufferAttribute(g.uvc, 4));
  b.setIndex(g.idx);
  b.userData.wood=g.wood;
  return b;
}


// Cross the pair above each end with a nearly horizontal spray. A
// returning traveller sees the same gap between neighbouring forks.
export function broadleaf(seed:number,cut:number,alder=false){
  const g=newGeo(),{head,arms,leader,elbow}=broadPlan(seed),r=mulberry(seed*103);
  g.curl=cut===WALK;
  const thorn=thornSeeds.includes(seed);
  bole(g,seed,head,.037,.026,cut);
  if(elbow){
    limb(g,head,elbow,.023,.012,cut===WALK?7:4);
    limb(g,elbow,leader,.013,.003,cut===WALK?6:3);
  }else limb(g,head,leader,.022,.004,cut===WALK?7:4);
  if(cut===WALK&&!alder)rootFlare(g,seed,.04,1);
  if(alder&&cut!==RIDGE){
    const w=mulberry(seed*17);
    g.fixed=true;
    for(let i=0;i<8;i++){
      const a=i*2.4,l=.069+.069*w(),knee=turn(a,l,.038+.054*w());
      limb(g,[0,.115+.106*w(),0],knee,.022,.013,5);
      limb(g,knee,turn(a,l*1.25,-.062),.013,.007,5);
      if(i%2)limb(g,knee,turn(a-.83,l*1.09,-.039),.008,.005,4);
    }
    g.fixed=false;
  }
  const colour=alder?[.061,.102,.049]:[.066,.097,.034];
  let sprayIndex=0;
  function spray(p:Point,radius:number,dye:number,core=false){
    const angle=6.283*r(),leaf=colour.map(c=>c*dye);
    const size=radius*2.32,sy=size*(thorn?.487:.772);
    // Light the envelope of the branch, not each intersecting leaf.
    // A thorn table is flatter than an alder spray.
    const outward=(q:number[])=>norm([p[0]*2.7+(q[0]-p[0])/radius,
      (p[1]-(thorn?.71:.54))*2.7+(q[1]-p[1])/(radius*(thorn?.51:.86)),p[2]*2.7+(q[2]-p[2])/radius]);
    const ao=(q:number[])=>Math.min(1.32,.18+.64*q[1]+1.18*Math.hypot(q[0],q[2]));
    // Even the coarsest bough has the breadth of its terminal fan.
    const n=core?2:3;
    for(let j=0;j<n;j++){
      const a=angle+2.09*j,tilt=(j===2?.17:j===1?1.02:-1.09)+(r()-.5)*.46;
      card(g,p,turn(a,size,sy*(r()-.5)*.51),turn(a+1.571,size*Math.cos(tilt),sy*Math.sin(tilt)),leaf,2,outward,ao);
    }
    if(cut===RIDGE)return;
    // Keep the same outer four shoots in both cuts. Consuming random
    // numbers for a near-only twig must not rearrange the next bough.
    const fine=mulberry(seed+611+sprayIndex++*131);
    const count=cut===BANK?(core?0:4):(core?3:thorn?14:10);
    for(let i=0;i<count;i++){
      const a=angle+i*2.4,tilt=fine()*1.88-.94;
      const tip=sum(p,turn(a,radius*.86*Math.cos(tilt),radius*(thorn?.35:.705)*Math.sin(tilt)));
      const h=radius*(.91+fine()*.58),b=a+fine()*1.22,lean=fine()*1.13-.84;
      const tint=leaf.map(v=>v*(.96+.25*fine()));
      g.detail=!core&&i<4?2:1;
      if(cut===WALK&&!core&&i%2===0){
        limb(g,p,tip,.0036,.0011,3);
        if(i===4||i===6||i===8){
          flush(g,p,tip,b,thorn?.019:.027,tint);
          continue;
        }
      }
      card(g,tip,turn(b+.9,h,.17*h),turn(b-.64,h*Math.sin(lean),h*Math.cos(lean)),
        tint,0,outward,ao);
    }
    g.detail=0;
  }
  for(const {from,shoulder,fork,pair} of arms){
    const heavy=thorn&&from[1]>head[1] ? .74 : 1;
    bough(g,from,shoulder,fork,heavy,cut,pair.length===0);
    for(const {end,heart,size,dye} of pair){
      if(thorn){
        limb(g,between(fork,heart,-.052),heart,.011,.006,cut===WALK?5:3);
        limb(g,heart,end,.006,.002,cut===WALK?4:3);
      }else limb(g,between(fork,end,-.043),end,.01,.003,cut===WALK?5:3);
      if(cut===WALK){
        // Leave a lateral spur exposed between the two flushes.
        const endAngle=Math.atan2(end[2]-fork[2],end[0]-fork[0]);
        const twig=sum(heart,turn(endAngle+.87,.073,.039));
        limb(g,heart,twig,.005,.0014,4);
        flush(g,heart,twig,endAngle+.87,.03,colour.map(x=>x*dye));
      }
      if(thorn&&cut!==RIDGE){
        const t=between(fork,heart,.46),a=Math.atan2(end[2]-fork[2],end[0]-fork[0]);
        const spur=sum(t,turn(a-1.21,.061,.013));
        limb(g,t,spur,.006,.003,4);
        const shoot=sum(spur,turn(a-.87,.049,.073));
        limb(g,spur,shoot,.003,.0008,3);
        if(cut===WALK){
          flush(g,spur,shoot,a-.87,.014,colour.map(x=>x*dye));
          const last=sum(spur,turn(a-1.77,.039,.026));
          limb(g,spur,last,.0021,.0006,3);
          flush(g,spur,last,a-1.77,.011,colour.map(x=>x*dye*.84));
        }
      }
      spray(heart,size*(thorn?.61:.81),dye*.74,true);
      spray(end,size,dye);
      if(!alder)continue;
      const a=Math.atan2(end[2],end[0]),length=.19+.115*r();
      for(const k of [-1,1]){
        const b=a+.56*k;
        card(g,sum(end,turn(b,.066,-.39*length)),turn(b+1.57,.128,0),turn(b,-.08,length),
          colour,0,()=>turn(b,1,.22),p=>p[1]*.81+.52);
      }
    }
  }
  spray(leader,.128,1.05);
  if(!thorn)spray([head[0],.644,head[2]],.151,.78,true);
  return build(g);
}

// A cedar branch folds down either side of its midrib. The outside
// drops furthest; the fresh spray at the very tip curls back up.
export function conifer(seed:number,cut:number){
  const g=newGeo(),r=mulberry(seed*389);
  g.curl=cut===WALK;
  bole(g,seed,[0,.986,0],.022,.003,cut);
  if(cut===WALK){
    rootFlare(g,seed,.023,.73);
    for(let i=0;i<7;i++){
      const a=i*2.4+.26*r(),y=.126+r()*.326,l=.019+.034*r();
      limb(g,[0,y,0],turn(a,l,y+.038*r()),.005,.0012,5);
    }
  }
  const needle=[.046,.079,.039];
  for(const {arms,f} of firPlan(seed)){
    for(const {root,elbow,tip,angle,length,drop,long,dye} of arms){
      if(cut===RIDGE&&!long)continue;
      const reach=length+.013,wide=length*.476+.016;
      const twigs=needle.map(v=>v*dye*(.96+.24*f));
      const outward=(p:number[])=>norm([p[0]*4,.55+f*.12,p[2]*4]);
      const ao=(p:number[])=>.45+Math.min(.96,.97*Math.hypot(p[0],p[2])/reach);
      if(cut===WALK&&f<.67){
        limb(g,root,elbow,.0042,.0019,4);
        if(long)limb(g,elbow,between(elbow,tip,.65),.0021,.0008,3);
      }
      const side=angle+Math.PI*.5;
      // The full-length print includes side-shoots and their smaller
      // needles. A second view of a hanging spray breaks the flat edge.
      const c=between(root,tip,.514);
      c[1]+=.009*(1-f);
      const tilt=Math.sin(angle*4.3);
      g.detail=long?0:2;
      card(g,c,turn(angle,reach,-drop),turn(side,wide,wide*(tilt*.56-.14)),twigs,3,outward,ao);
      if(cut===RIDGE)continue;
      const q=between(elbow,tip,.08);
      q[1]-=wide*.138;
      g.detail=2;
      card(g,q,turn(angle,reach*.87,-drop*.8),turn(side,-wide*.43*tilt,wide*.68),twigs,3,outward,ao);
      if(cut!==WALK||!long||f>.71)continue;
      g.detail=1;
      for(let j=0;j<6;j++){
        const t=(j+.65+r()*.61)/7;
        const sag=wide*(.25+.42*r())*(1-.49*t),outer=(j%2?1:-1)*wide*(.39+.25*r())*(1.23-.56*t);
        const on=t<.56?between(root,elbow,t/.56):between(elbow,tip,(t-.56)/.44);
        const tuft=sum(on,turn(side,.5*outer,-sag*.5));
        const hue=1.08+r()*.18;
        card(g,tuft,turn(side,outer,-sag),turn(angle,wide*.59,.031),
          twigs.map(x=>x*hue),1,outward,ao);
      }
    }
  }
  g.detail=0;
  for(let i=0;i<5;i++){
    const a=i*2.4,t=i/5;
    card(g,turn(a,.009,.919+.053*t),turn(a,.062-.042*t,.094-.036*t),
      turn(a+1.57,.1-.061*t,.011),needle,3,()=>norm(turn(a,1,.85)),()=>1.27);
  }
  return build(g);
}

// Basal sprays overlap the soil and the outer whorls in both cuts.
// Woody saplings use tree skeletons; soft brush has no timber at all.
export function bush(seed:number,cut:number,twig=false){
  const g=newGeo(),r=mulberry(seed),fine=mulberry(seed*2);
  g.curl=cut===WALK;
  const leaf=twig?[.045,.069,.036]:[.071,.108,.037];
  const nrm=(p:number[])=>norm([p[0],p[1]-.29,p[2]]);
  const ao=(p:number[])=>.47+.59*p[1]+.31*Math.hypot(p[0],p[2]);
  for(let i=0;i<10;i++){
    const a=i*2.4+.43*r(),l=.142+.314*r();
    const foot=turn(a,.06+.12*r(),-.105),tip=turn(a,l,.903-l*.66-.18*r());
    const rise=tip.map((v,j)=>v-foot[j]);
    g.detail=0;
    card(g,between(foot,tip,.5),turn(a+1.57,.41+l*.43,0),rise,leaf,twig?3:2,nrm,ao);
    const sz=.4+.26*r(),tint=.67+.79*r(),c=leaf.map(x=>x*tint);
    for(const k of [-1,1])card(g,tip,turn(a+1.54+k*.32,sz,.084),
      turn(a,sz*k*.62,-sz*.76),c,twig?3:2,nrm,ao);
    if(cut!==WALK)continue;
    g.detail=1;
    for(let j=0;j<6;j++){
      const b=a+j*2.4,q=sum(tip,turn(b,.181,.25*fine()-.121));
      const v=.23+fine()*.23;
      if(j%3===0){
        flush(g,tip,q,b,v*(twig?.24:.31),c);
        continue;
      }
      card(g,q,turn(b,v,.15*fine()),turn(b+1.57,v*(fine()-.5),v),c,twig?1:0,nrm,ao);
    }
  }
  return build(g);
}

// A light texel covers many twigs. Cluster actual sprays in the plant's
// local frame, not screen space: the shadow must not change with eye LOD.
export function canopyCaster(walk:THREE.InstancedBufferGeometry,far:THREE.InstancedBufferGeometry,fir:boolean){
  const g=newGeo(),scale=fir?10:7;
  const {position:p,uvc:uv}=far.attributes;
  const groups=new Map<number,THREE.Box3>(),point=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    if(!uv.getZ(i))continue;
    point.fromBufferAttribute(p,i);
    const key=Math.floor(scale*point.x)+32*Math.floor(scale*point.z)+1024*Math.floor(scale*point.y);
    let b=groups.get(key);
    if(!b){b=new THREE.Box3();groups.set(key,b);}
    b.expandByPoint(point);
  }
  const r=mulberry(520),centre=new THREE.Vector3(),size=new THREE.Vector3();
  for(const box of groups.values()){
    box.getCenter(centre);box.getSize(size);
    const width=Math.max(.41/scale,size.x,size.z)*1.83;
    const height=Math.max(.41/scale,size.y)*1.62;
    const angle=2*Math.PI*r();
    // Opening the pair exposes patches of light at low and high sun.
    for(const sign of [-1,1]){
      const a=angle+sign*.83;
      card(g,centre.toArray(),turn(a,width,.17*height),turn(a+1.571,width*.63,sign*height*.86),
        BARK,0,()=>[0,1,0],()=>1);
    }
  }
  for(const [a,b] of walk.userData.wood as Limb[]){
    if(!a.trunk&&a.r<.009)continue;
    limb(g,[a.x,a.y,a.z],[b.x,b.y,b.z],a.r,b.r,a.trunk?5:3);
  }
  // Use the same height-driven wind as the visible crown, including wood.
  for(let i=3;i<g.uvc.length;i+=4)g.uvc[i]=4;
  const geo=build(g);
  geo.name=walk.name.slice(0,-1)+'shade';
  return geo;
}
