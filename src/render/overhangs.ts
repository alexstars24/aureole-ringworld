// Closed upper walks and lower ceilings, cut from the same triangles as
// collision. They join the static terrain-facing batches, including shadows.
import { talus } from '../ring/talus.ts';
import { mineralGrowth } from './dripstone.ts';
import { garden, orchard, vault, throat } from '../ring/formations.ts';
import type { Masonry } from '../ring/masonry.ts';
import { bridgeTop, caveCap, upperPassage, footbridge, seedBed, type Corner, type Stratum } from '../ring/strata.ts';
import { mulberry } from '../ring/noise.ts';
import { type Builder, STONE, WOOD, JOINERY, KARST, EARTH } from './masonry-kit.ts';

const brass=[.619,.331,.076],verdigris=[.072,.241,.222],bone=[.73,.686,.522],
  heartwood=[.255,.112,.04],metal=[.071,.107,.115];
const tone=(c:number[],v:number)=>c.map(k=>k*v);
const cross=(a:number[],b:number[])=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(v:number[])=>tone(v,1/(Math.hypot(...v)||1));
const delta=(p:number[],q:number[])=>p.map((k,i)=>k-q[i]);

// A strip of tapering sapwood, wire, or mineral. Metres along the axis
// are also the long direction of the grain. End rings can meet a fork.
function spar(b:Builder,p:number[],q:number[],r:number,t:number,col:number[],code=WOOD,n=6){
  const d=delta(q,p),h=Math.hypot(...d),axis=unit(d);
  const u=unit(cross(axis,Math.abs(axis[1])<.93?[0,1,0]:[1,0,0])),v=cross(axis,u);
  const dir=(k:number)=>u.map((c,i)=>Math.cos(k*6.2831853/n)*c+Math.sin(k*6.2831853/n)*v[i]);
  const point=(base:number[],k:number,w:number)=>dir(k).map((c,i)=>base[i]+c*w);
  for(let k=0;k<n;k++){
    const arc=6.283*r/n,normal=unit(dir(k+.5).map((c,i)=>c+axis[i]*(r-t)/h));
    b.quad([point(p,k,r),point(p,k+1,r),point(q,k+1,t),point(q,k,t)],
      [[k*arc,0],[(k+1)*arc,0],[(k+1)*arc,h],[k*arc,h]],normal,col,code);
  }
}

type Kind='soil'|'plank';
function emit(b:Builder,body:Masonry,bed:Stratum,kind:Kind){
  body.strata.push(bed);
  b.at(bed.origin.s,bed.origin.z,Math.PI/2);
  const walk=kind==='plank';
  const face=(p:number[][],col:number[],code:number,side=false)=>{
    const n=unit(cross(delta(p[1],p[0]),delta(p[2],p[0])));
    const uv=p.map(([x,y,z])=>side?[Math.abs(n[0])>.65?z:x,y]:[x+y*.21,z+y*.11]);
    if(p.length===3)b.tri(p,uv,n,col,code);
    else b.quad(p,uv,n,col,code);
  };
  const bottom=(p:Corner)=>[p.x,p.low,p.z],top=(p:Corner)=>[p.x,p.high,p.z];
  bed.faces((points,cut)=>{
    const x=points.reduce((a,p)=>a+p.x,0)/points.length,z=points.reduce((a,p)=>a+p.z,0)/points.length;
    const strata=.91+.12*Math.sin(x/13+z/18)+.065*Math.sin(.41*z-.2*x);
    const lawn=Math.abs(z)<4?[.603,.449,.283]:[.247,.289,.092];
    face(points.map(top),walk?heartwood:tone(lawn,strata),walk?WOOD:Math.abs(z)>=4?EARTH:STONE);
    face(points.map(bottom).reverse(),walk?heartwood:tone(verdigris,strata),walk?WOOD:STONE);
    if(cut){
      const [a,c]=cut;
      face([bottom(a),bottom(c),top(c),top(a)],walk?heartwood:bone,walk?WOOD:STONE,true);
      if(!walk){
        spar(b,top(a),top(c),.179,.179,brass,JOINERY);
        spar(b,bottom(a),bottom(c),.186,.186,metal,JOINERY);
      }
    }
  });
}

// Shared lips are sampled once per corner. Splitting the lower skin into
// short batches keeps a folded passage from drawing both distant ends.
function limestone(b:Builder,body:Masonry,bed:Stratum,shelf:boolean){
  body.strata.push(bed);
  const {s,z}=bed.origin,top=new Map<Corner,number>(),bottom=new Map<Corner,number>();
  const height=(p:Corner,y:'low'|'high',u:number,v:number)=>bed.at(s+p.x+u,z+p.z+v)?.[y]??p[y];
  const corner=(p:Corner,above:boolean)=>{
    const map=above?top:bottom,known=map.get(p);
    if(known!==undefined)return known;
    const y=above?'high':'low',d=bed.step*.65,e=above?1:-1;
    const n=unit([(height(p,y,-d,0)-height(p,y,d,0))*e,2*d*e,(height(p,y,0,-d)-height(p,y,0,d))*e]);
    const grass=above&&!shelf;
    const hue=.91+.094*Math.sin(p.x/13+p.z/18)+.065*Math.sin(.41*p.z-.2*p.x);
    const weather=grass?Math.max(0,1-p.edge/3.8):0;
    const col=tone(grass?[.109+weather*.121,.124+weather*.063,.035+weather*.066]:
      above?[.321,.254,.172]:[.319,.278,.225],hue);
    const id=b.v(p.x,p[y],p.z,n,col,p.x+p[y]*.28,p.z+p[y]*.36,grass?EARTH:KARST);
    map.set(p,id);return id;
  };
  const tiles=new Map<number,number[]>();
  const skin=(points:Corner[],up:boolean,key:number)=>{
    const [a,c,d,e]=points.map(p=>corner(p,up));
    let group=tiles.get(key);
    if(!group){group=[];tiles.set(key,group);}
    if(up)group.push(a,c,d);else group.push(a,d,c);
    if(e!==undefined){if(up)group.push(a,d,e);else group.push(a,e,d);}
  };
  // A breach exposes alternating ledges and undercuts. Both neighbours
  // sample the same cross-section at a cut. Vary the thickness by
  // elevation, not by triangle, so breaks turn around a corner.
  const section=(p:Corner)=>{
    const at=(u:number,v:number)=>bed.at(s+p.x+u,z+p.z+v)?.edge??0;
    const out=unit([at(-.8,0)-at(.8,0),0,at(0,-.8)-at(0,.8)]);
    const lip=Math.sin(.313*p.z-.11*p.x)+.76*Math.cos(.734*p.z+.397*p.x);
    const rift=Math.max(0,Math.cos(.934*p.z+.74*p.x))**5;
    return (t:number)=>{
      const bend=Math.sin(Math.PI*t);
      const y=p.low+(p.high-p.low)*t;
      const layer=y+.271*p.z-.087*p.x;
      const split=Math.sin(layer*1.37)+.41*Math.cos(layer*4.05)+.56*Math.sin(layer*2.33);
      // Only recess deep seams; the outside lip stays inside the
      // physical clearance of a person crossing a well in flight.
      const chip=split>0?.136*split:.284*split;
      const bevel=bend*(shelf?.37:1)*Math.min(.19,chip+.21*lip-.71*rift-.14);
      return [p.x+bevel*out[0],y,p.z+bevel*out[2]];
    };
  };
  b.at(s,z,Math.PI/2);
  bed.faces((points,cut)=>{
    const patch=Math.floor((points[0].x+225)/62);
    const skinKey=shelf?-18100-patch:211000+patch;
    skin(points,true,skinKey);
    skin(points,false,shelf?skinKey:-18200-patch);
    if(!cut)return;
    const [a,c]=cut,first=section(a),last=section(c);
    const levels=shelf?4:21;
    b.at(s,z,Math.PI/2,skinKey);
    let v=first(0),w=last(0);
    for(let i=1;i<=levels;i++){
      const u=first(i/levels),j=last(i/levels);
      const norm=unit(cross(delta(w,v),delta(u,v)));
      const l=v[1]+.271*v[2]-.087*v[0];
      const frost=.16*Math.sin(1.67*l)+.11*Math.cos(l*3.34)+.22*norm[1];
      const patina=.85+frost-.19*Math.max(0,Math.cos(v[2]*1.58+v[0]*.64))**6;
      b.quad([v,w,j,u],[[0,0],[1,0],[1,1],[0,1]],norm,tone([.377,.341,.287],patina),KARST);
      v=u;w=j;
    }
  });
  // Avoid allocating a draw range for each of the layer's triangles.
  for(const [key,index] of tiles){
    b.at(s,z,Math.PI/2,key);
    for(const i of index)b.idx.push(i);
  }
}

// The exposed roots follow only broken skylight edges, inside the damp
// half of the cut. Start in the solid seam, bend out into the opening,
// then descend freely. Keep the long strands above head height.
function rootlets(b:Builder,cap:Stratum,ground:(s:number,z:number)=>number){
  const r=mulberry(5198),umber=[.127,.061,.019],flax=[.235,.165,.069];
  b.at(vault.s,vault.z,Math.PI/2,-18271);
  cap.faces((_,cut)=>{
    if(!cut||r()>.24)return;
    const [a,c]=cut;
    const x=(a.x+c.x)*.5,z=(a.z+c.z)*.5;
    const opening=throat(x,z)<5;
    if(!opening&&(Math.abs(x)<168||r()<.45))return;
    const out=unit([a.z-c.z,0,c.x-a.x]);
    const side=cap.at(vault.s+x+out[0],vault.z+z+out[2])!.edge;
    if(side>0)for(let k=0;k<3;k++)out[k]*=-1;
    const base=(a.high+c.high)*.5;
    const floor=ground(vault.s+x,vault.z+z);
    const length=Math.min(base-floor-2.8,(base-a.low)*(opening?.91:.53))*(.39+.61*r());
    if(length<1.54) return;
    for(let j=0;j<4;j++){
      const long=length*(j?.72*r():1),h=.028+.047*r(),phase=j*3.5+x;
      let p=[x-out[0]*.39,base-.12,z-out[2]*.39];
      const color=tone(j?flax:umber,.64+.57*r());
      for(let i=0;i<=8;i++){
        const t=i/8,w=(1-.7*t)*Math.sin(phase+4.6*t)*(.068+.37*r());
        const d=.33+.12*Math.sin(5*t)+r()*.24;
        const q=[x+out[0]*d-out[2]*w,base-.26-t*long,z+out[2]*d+out[0]*w];
        spar(b,p,q,h*(1-t)+.008,h*(.88-.86*t),color,WOOD,4);
        if(!j&&r()<.53)spar(b,q,[q[0]+.26*r(),q[1]-.23-r()*.82,q[2]-.36*r()],h*.46,.004,color,WOOD,4);
        p=q;
      }
    }
  });
}

function vaults(b:Builder,body:Masonry,ground:(s:number,z:number)=>number){
  const cap=caveCap(),bridge=upperPassage();
  limestone(b,body,cap,false);
  limestone(b,body,bridge,true);
  rootlets(b,cap,ground);
  mineralGrowth(b,body,cap,bridge,ground);
  talus(body,ground,cap,bridge);
}

function nursery(b:Builder,body:Masonry,ground:(s:number,z:number)=>number){
  const soil=seedBed(),ramp=footbridge();
  emit(b,body,soil,'soil');emit(b,body,ramp,'plank');
  b.at(garden.s,garden.z,Math.PI/2);
  // A scarfed timber way on wire stays. Both rails have finger-width
  // return strips. The stanchions start under, not on top of, the deck.
  for(let x=-300;x< -76;x+=4){
    const h=bridgeTop(x),y=bridgeTop(x+4);
    for(const sign of [-1,1]){
      const z=sign*2.29;
      spar(b,[x,h-.66,z],[x+4,y-.66,z],.27,.27,metal,JOINERY,5);
      spar(b,[x,h-.21,z],[x,h+1.15,z],.087,.079,heartwood);
      spar(b,[x,h+1.13,z],[x+4,y+1.13,z],.083,.083,brass,JOINERY);
      spar(b,[x,h+.62,z],[x+4,y+.62,z],.036,.036,metal,JOINERY);
      body.add(garden.s+x,garden.z+z,.18,.18,h-.22,h+1.15,true);
    }
    for(let j=0;j<8;j++){
      const u=x+.5*j;
      b.rake(u,bridgeTop(u)+.024,u+.48,bridgeTop(u+.48)+.024,-2.54,2.54,.08,
        tone([.391,.232,.118],.88+.134*Math.cos(u*29)),WOOD);
    }
  }
  // Stays lead back to the load-bearing rim. A pair of raking counter-
  // masts beside the pond hold the other edge. Curved ribs carry soil
  // around the open drain, leaving the centre clear for the fall of rain.
  for(const sign of [-1,1]){
    const x=sign*52,foot=x*2.18,z=-119,h=ground(garden.s+foot,garden.z+z)-2;
    const apex=[x*1.67,175,-92],peg=[x,110,-22],cap=[x*2.94,997,408];
    spar(b,[x,109.9,22],cap,.38,.28,bone,STONE,7);
    spar(b,[sign*12,109.9,34],cap,.27,.22,brass,JOINERY);
    for(const side of [-1,1]){
      const X=foot+side*9;
      const g=ground(garden.s+X,garden.z+z)-1;
      spar(b,[X,g,z],apex,2.73,.52,verdigris,STONE,8);
      body.add(garden.s+X,garden.z+z,5,5,g,h+9,true);
    }
    spar(b,apex,peg,.4,.29,bone,STONE);
    spar(b,apex,[foot*1.22,ground(garden.s+foot*1.22,garden.z-188),-188],.26,.21,brass,JOINERY);
    for(const j of [0,1,2])spar(b,[x,105+j*1.4,-22],[x,105+j*1.4,22],.38,.38,metal,JOINERY);
    for(let j=0;j<3;j++){
      const u=-106-j*43;
      spar(b,[u,bridgeTop(u)-.38,2.3*sign],[sign*8,995,408],.096,.081,metal,JOINERY);
    }
    for(let j=-6;j<=6;j++){
      const u=j*10;
      let last:number[]|null=null;
      for(let dz=0;dz<40;dz+=2){
        const t=soil.at(garden.s+u,garden.z+dz*sign);
        if(!t||t.edge<0){last=null;continue;}
        const p=[u,t.low-.12,dz*sign];
        if(last)spar(b,last,p,.22,.22,brass,JOINERY,5);
        last=p;
      }
    }
  }
  // Grafted divisions, two channels, copper foot loops and a sight of
  // the water far beneath. An opening in the kerb carries the runoff.
  for(const sign of [-1,1]){
    for(let x=-70;x<56;x+=2){
      const z=sign*3.86,bed=soil.at(garden.s+x,garden.z+z);
      if(!bed||bed.edge<2.5)continue;
      b.box(x-1,x+.985,109.96,110.09,z-.16,z+.16,verdigris,STONE);
      for(const side of [-1,1]){
        const v=z+side*.19;
        b.box(x-1,x+.985,109.96,110.16,v-.04,v+.04,brass,JOINERY);
      }
    }
  }
}

function whiteOrchard(b:Builder,body:Masonry,ground:(s:number,z:number)=>number){
  const r=mulberry(9182);
  // Pollards planted on buried ridges. Dark cambium below the new water
  // line, pale wind-polished forks above. A few still carry old grafts.
  for(let j=-4;j<=4;j++)for(let i=-15;i<=15;i++){
    const x=i*17+3*r(),z=39*j-.32*x-12*Math.sin(x/65)+2*r();
    if(Math.hypot(.54*x,z)>147||Math.abs(x+133+z*.43)<20||r()<.23)continue;
    const s=orchard.s+x,d=orchard.z+z,y=ground(s,d)-.34;
    const k=.47+r()*.84,h=y+5.2*k,lean=(r()-.5)*.88;
    b.at(s,d,Math.PI/2);
    const fork=[lean,h,.14],chest=[0,Math.max(y+.47,25.05),0];
    spar(b,[0,y,0],chest,.59*k,.38*k,[.108,.087,.053]);
    spar(b,chest,fork,.4*k,.28*k,tone(bone,.93+r()*.33));
    body.add(s,d,.81*k,.81*k,y,h+.12,true);
    for(let a=0;a<5;a++){
      const t=a*2.41+Math.sin(i)+r()*.63,u=k*Math.cos(t),v=k*Math.sin(t);
      const p=[lean+u*(.8+2*r()),h+(.38+1.9*r())*k,v*(.86+1.56*r())];
      const l=tone(bone,.75+.47*r());
      spar(b,fork,p,.19*k,.09*k,l,WOOD,5);
      spar(b,p,[p[0]+u*.57,p[1]+k*(.79+r()*2),p[2]+v*.87],.107*k,.018,l,WOOD,5);
      if(r()<.77)spar(b,p,[p[0]+v*.87,p[1]+k*.62,p[2]-u*.67],.066*k,.006,l,WOOD,4);
      spar(b,[0,y+1.02,0],[u*1.77,y-.4,v*1.77],.204*k,.064,heartwood,WOOD,5);
    }
    if(r()<.29){
      for(let k=0;k<4;k++)b.cyl(lean,.14,.65+k*.1,h+.13*k,h+.135*(k+1),9,heartwood,WOOD);
    }
  }
}

export function upperGround(b:Builder,body:Masonry,ground:(s:number,z:number)=>number){
  vaults(b,body,ground);
  nursery(b,body,ground);
  whiteOrchard(b,body,ground);
}
