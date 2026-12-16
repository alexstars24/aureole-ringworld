// Closed upper walks and lower ceilings, cut from the same triangles as
// collision. They join the static terrain-facing batches, including shadows.
import { garden, orchard, vault, gallery, stream } from '../ring/formations.ts';
import type { Masonry } from '../ring/masonry.ts';
import { bridgeTop, caveCap, footbridge, seedBed, type Corner, type Stratum } from '../ring/strata.ts';
import { mulberry } from '../ring/noise.ts';
import { type Builder, STONE, WOOD, JOINERY, CALCITE, KARST, EARTH } from './masonry-kit.ts';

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

type Kind='cave'|'soil'|'plank';
function emit(b:Builder,body:Masonry,bed:Stratum,kind:Kind){
  body.strata.push(bed);
  b.at(bed.origin.s,bed.origin.z,Math.PI/2);
  const cave=kind==='cave',walk=kind==='plank';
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
    const earth=cave?[.281,.299,.126]:lawn;
    face(points.map(top),walk?heartwood:tone(earth,strata),walk?WOOD:cave||Math.abs(z)>=4?EARTH:STONE);
    face(points.map(bottom).reverse(),walk?heartwood:tone(cave?[.412,.419,.365]:verdigris,strata),walk?WOOD:cave?KARST:STONE);
    if(cut){
      const [a,c]=cut;
      face([bottom(a),bottom(c),top(c),top(a)],cave?tone(bone,strata):walk?heartwood:bone,walk?WOOD:cave?KARST:STONE,true);
      if(!walk&&!cave){
        spar(b,top(a),top(c),.179,.179,brass,JOINERY);
        spar(b,bottom(a),bottom(c),.186,.186,metal,JOINERY);
      }
    }
  });
}

function vaults(b:Builder,body:Masonry,ground:(s:number,z:number)=>number){
  const cap=caveCap(),pick=mulberry(27233);
  emit(b,body,cap,'cave');
  // Calcite follows joints at either bank. Keep the dry line through,
  // open the central crosscuts and preserve three shafts of daylight.
  for(let k=0;k<168;k++){
    const x=pick()*340-170,bank=k%2?gallery(x):stream(x);
    const z=bank+(k%4<2?-1:1)*(7.7+6.9*pick()),s=vault.s+x,d=vault.z+z;
    const bed=cap.at(s,d),floor=ground(s,d);
    if(!bed||bed.edge<2||bed.low-floor<4.8||Math.abs(gallery(x)-z)<5)continue;
    const scale=pick()**2,fall=2+scale*4,root=bed.low+.85;
    const c=tone([.512,.47,.367],.6+.52*pick());
    spar(b,[x,root,z],[x-.15,root-fall,z],.38+1.6*scale,.06,c,KARST,7);
    for(let j=0;j<4;j++){
      const a=pick()*6.28,r=pick()*2.2,l=fall*(.47+.66*pick());
      const u=x+r*Math.sin(a),w=z+r*Math.cos(a),y=cap.at(vault.s+u,vault.z+w);
      if(!y||y.edge<.6)continue;
      spar(b,[u,y.low+.25,w],[u,y.low-l*.71,w],.24+.34*pick(),.009,tone(c,.81+.49*pick()),KARST,5);
    }
    if(k%3||floor>bed.low-6)continue;
    const h=1.7+scale*3,r=.52+.57*scale;
    body.add(s,d,2*r,2*r,floor-.61,floor+h*.92,true);
    body.chimes.push({s,z:d,h:floor+Math.min(1.23,h*.6),r,length:h});
    for(let j=0;j<6;j++){
      const a=pick()*6.28,l=h*(j?.28+.6*pick():1),u=r*Math.cos(a),v=r*Math.sin(a);
      const size=j?.16+.18*pick():r*.61;
      const frost=tone([.168,.553,.492],.59+.56*pick());
      const tip=[x+(j?1.24:.12)*u,floor+l*.76,z+(j?1.24:.12)*v];
      spar(b,[x+u*.28,floor-.68,z+v*.28],tip,size,size*.8,frost,CALCITE);
      spar(b,tip,[tip[0]+u*.1,floor+l,tip[2]+v*.1],size*.81,.006,tone(frost,1.39),CALCITE);
    }
  }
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
