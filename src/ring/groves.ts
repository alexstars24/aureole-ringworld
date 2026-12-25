// Planted rows, courtyard trees and stands on the talus. Positions use
// strip metres like the building plots, never the position of the viewer.
import { type WorldData, sampleField } from './field.ts';
import { garden, vault, openRock } from './formations.ts';
import type { Stratum } from './strata.ts';
import { PILOT_ISLANDS, garden as bedsPlan, courtClearing, poolSection } from './sky-islands.ts';
import { mulberry } from './noise.ts';
import { onPlot, quarters } from './quarters.ts';
import { seats } from './country.ts';
import { villageMaskAt, type Village } from './villages.ts';
import { roadAt } from './trails.ts';

interface Tree {s:number; z:number; h:number; height:number; kind:number; width:number; heading:number; tint:number}
export function groves(world:WorldData, villages:Village[], beds:Stratum[]=[]) {
  const items:Tree[]=[], r=mulberry(5443);
  const ground=(s:number,z:number)=>sampleField(world.height,s,z);
  function tree(s:number,z:number,height:number,kind=0,width=1,roof?:number) {
    const town=Math.floor(s/3000), h=ground(s,z);
    if(roof===undefined){
      if(openRock(s,z)>.3)return;
      if(town===0&&Math.abs(Math.abs(s-1500)-52.8)<6&&z> -561) return;
      if(h<2 || h<sampleField(world.water,s,z)+.45)return;
      const grade=Math.hypot(ground(s+3,z)-ground(s-3,z),ground(s,z+3)-ground(s,z-3))/6;
      if(grade>1.36)return;
      const spread=width*height*(kind===0?.16:.33);
      if(quarters[town].some(p=>onPlot(p,s,z,.6+spread)))return;
      if(villages[town].houses.some(p=>Math.hypot(p.s-s,p.z-z)<Math.hypot(p.w,p.d)/2+spread))return;
    }
    items.push({s,z,h:(roof??h)-.32,height,kind,width,heading:r()*6.28,tint:r()});
  }
  function copse(s:number,z:number,dx:number,dz:number,n:number,size:number){
    for(let i=0;i<n;i++){
      const a=r()*6.28, t=Math.sqrt(r()), fir=r()<.79;
      tree(s+dx*Math.cos(a)*t,z+dz*Math.sin(a)*t,(.39+r()*.79)*size,fir?0:1,.61+.38*r());
    }
  }
  for(const k of [-1,1]){
    for(let j=0;j<7;j++){
      const x=1500+k*(16+j*11.8);
      tree(x,-561-r()*3,8+r()*5,1,.77);
      tree(x,-598+r()*2,12+r()*10,0,.51);
      tree(x,-475+r()*5,8+r()*5,1,.82);
      tree(x,-453-r()*3,10+r()*7,0,.55);
    }
    for(let i=0;i<4;i++)tree(1500+k*10,-508-i*12,7+r()*3,1,.77);
    for(const z of [-671,-614,-539,-482])copse(1500+k*110,z,16,29,13,20);
    copse(1500+k*158,-608,11,64,23,24);
    copse(1500+k*69,-713,52,17,21,22);
    // Narrow cypresses frame the rotundas. Keep the bridge, stairs and
    // horizontal sightline through the rose window completely open.
    for(let j=-2;j<=2;j++)tree(12746+j*8,188*k,10+r()*9,0,.48);
    for(let j=0;j<6;j++){
      copse(12630+j*18,k*(124+9*j),22,28,17,27);
      copse(12897+j*17,k*(146+12*j),21,35,12,23);
    }
    for(const z of [245,292,-215,-316,-410]){
      for(let j=0;j<6;j++)tree(12800+k*(31+17*j),z+r()*4,11+12*r(),0,.49);
    }
    for(let j=0;j<4;j++){
      copse(16385+j*32,k*(75+j*7),17,21,19,19+3*j);
      copse(16313-j*23,k*(89+j*9),15,19,16,21);
    }
    if(k>0)for(let j=0;j<7;j++)tree(16340,k*(70+j*7),12+r()*12,0,.53);

    // Windbreaks behind byres and seasoning sheds, orchard trees beside
    // the kilns, willows along the approaches to the reed channels.
    for(const i of [1,2,3,5,6,7]){
      const t=seats[i], broad=i===1||i===7;
      for(let j=0;j<8;j++){
        const z=t.z+[-1,-79,-84,-75,0,-77,93,146][i]+r()*5;
        tree(t.s+k*(14+11*j),z,(i===2?21:i===3?8:12)*(.7+r()*.62),broad?1:0,broad?.98:.69);
      }
      copse(t.s+k*87,t.z+(i===7?80:i===6?49:-36),18,31,i===3?6:15,i===2?25:16);
    }
  }
  for(const z of [-64,-59,-44,-25,5,17,37,57,62])tree(16364,z,2.21+r()*3,1,.86,201.66);
  for(const x of [1480,1486])tree(x,-619,6.7,1,.8,37.71);
  // Copses did not grow up in rectilinear spaces. Start at a sheltered
  // point between a lane and a wall and fan out, stopping at worn ground.
  for(const [i,t] of seats.entries()){
    const shrubs=i===0||i===4?37:72;
    for(let j=0;j<shrubs;j++){
      const s=t.s+(r()-.5)*t.r*1.83,z=t.z+(r()-.5)*t.r*1.4;
      for(let k=0;k<5;k++){
        const u=s+r()*5,v=z+r()*3;
        if(Math.abs(roadAt(u)-v)<4.3||Math.abs(u-t.s)<13)continue;
        const m=villageMaskAt(villages,u,v);
        if(!m||m[0]>16||m[1]>115||m[2]||m[3])continue;
        if(k===0&&r()<(i===3?.12:.43))tree(u,v,4.8+7*r(),i===2||r()<.23?0:1,.72+r()*.25);
        else tree(u,v,1.1+r()*1.38,2,1.15+r()*.7);
      }
    }
  }
  // Orchard rows on the outside of the towpath, broken by the mill leat.
  for(const k of [-1,1])for(let j=0;j<15;j++){
    const s=4500+k*(96+9*j);
    for(let i=0;i<4;i++){
      const z=roadAt(s)+7+i*8.2+r();
      if(r()<.11||villageMaskAt(villages,s,z)?.[0])continue;
      tree(s+r(),z,5+2.1*r(),1,1.08);
    }
  }
  // Saplings are pricked out in rows on the suspended, walkable bed;
  // roots on the limestone stop at the actual lips of the skylights.
  for(const bed of beds){
    if(bed.origin===garden){
      for(const sign of [-1,1])for(let j=0;j<3;j++)for(let i=-7;i<=7;i++){
        const s=garden.s+i*9.2+2*r(),z=garden.z+sign*(8+8.3*j+1.7*r());
        const section=bed.at(s,z);
        if(!section||section.edge<3)continue;
        const bush=j===0&&i%3!==0;
        tree(s,z,(bush?2.6:7+j*3)*(.73+.51*r()),bush?2:i%4===0?0:1,.85+r()*.2,section.high);
      }
    }
    if(bed.origin===vault)for(let i=0;i<158;i++){
      const s=vault.s+332*r()-166,z=vault.z+99*r()-50,section=bed.at(s,z);
      if(!section||section.edge<4||ground(s,z)>section.high-.6||Math.abs(z-vault.z+18)<5)continue;
      tree(s,z,r()<.82?2.7:7,i%5?2:1,.74+r()*.39,section.high);
    }
  }
  // Exposed roots follow the two valley mouths, not the lower
  // field. The tallest, most widely spaced crowns grow on the shoulder.
  const lip=beds.find(b=>b.origin===vault);
  if(lip){
    for(const side of [-1,1])for(let i=0;i<47;i++){
      const x=(148+r()*31)*side,v=r()*92-48,s=vault.s+x,z=vault.z+v;
      const q=lip.at(s,z);
      if(!q||q.edge<1.7||q.edge>13)continue;
      const y=Math.max(q.high,ground(s,z)),pine=i%8===1,oak=i%6===3;
      tree(s,z,pine?6+5*r():oak?4.7+r()*1.6:1.17+1.03*r(),pine?0:oak?1:2,pine?.68+.26*r():1.24,y);
    }
    for(const [x,v,h,kind] of [[-162,-21,6,0],[-161,-4,7.8,1],[-167,9,8.1,1],[-164,12,7,0],
       [-159,-27,5,1],[-188,-27,2.5,2],[-183,-25,2.8,2],[-171,-33,3.2,2],
       [-187,3,2.2,2],[-183,5,4.7,1],[-188,-3,1.37,2],[-186,-24,1.48,2]]){
      const s=vault.s+x,z=vault.z+v,q=lip.at(s,z);
      tree(s,z,h,kind,kind===0?.85:1,Math.max(ground(s,z),q&&q.edge>0?q.high:0));
    }
  }
  // Screen the final planted positions as well as wild vegetation. Filtering
  // after drawing the seeds preserves unrelated groves when a path moves.
  const valley=items.filter(t=>Math.abs(roadAt(t.s)-t.z)>3.5 &&
    !(villageMaskAt(villages,t.s,t.z)?.[0]));
  return valley.concat(islandGroves(beds));
}

// The upper bed of each island is registered before its lower chamber.
// No village or road on the valley floor can veto a root on the shelf.
export function islandGroves(beds:Stratum[]){
  const trees:Tree[]=[];
  for(const spec of PILOT_ISLANDS){
    if(spec.archetype==='fragment'&&spec.fragmentKind!=='pad')continue;
    const p=spec.anchorPose,bed=beds.find(b=>b.origin===p);
    if(!bed)continue;
    const rand=mulberry(7319+Math.round(p.s*3+p.z)),roots:number[][]=[];
    if(spec.archetype==='oculus'){
      // Pairs mark the ascent. Keep the processional diagonals clear,
      // and set the transverse rows back from the crown of each bank.
      const g=bedsPlan;
      for(const side of [-1,1])for(let x=g.start;x<=g.end;x+=g.spacing){
        for(const lane of [g.inner,g.outer]){
          const y=side*(lane===g.inner?Math.max(lane,(x+110)*.4+5):lane);
          if(courtClearing(x,y))continue;
          const s=p.s+x,z=p.z+y,q=bed.at(s,z);
          if(!q||q.edge<6)continue;
          roots.push([x,y]);
          const height=(lane===g.inner?13:18)+.081*(x-g.start)+rand()*1.8;
          trees.push({s,z,h:q.high-.29,height,kind:0,width:.49+.07*rand(),heading:rand()*6.28,tint:.16+.26*rand()});
          for(let i=-1;i<=1;i++){
            const u=s+i*2.3,v=z+side*2.9,foot=bed.at(u,v);
            if(foot)trees.push({s:u,z:v,h:foot.high-.16,height:1.4+rand()*.69,kind:2,width:1.39,heading:rand()*6.28,tint:.37});
          }
        }
      }
    }
    const target=spec.pool?142:spec.archetype==='oculus'?92:11;
    for(let i=0;i<target*16&&roots.length<target;i++){
      const r=spec.radius*(.25+.68*Math.sqrt(rand())),a=rand()*Math.PI*2;
      const x=Math.cos(a)*r,y=Math.sin(a)*r,s=p.s+x,z=p.z+y;
      const q=bed.at(s,z),e=bed.at(s+2,z),n=bed.at(s,z+2);
      if(!q||!e||!n||q.edge<6.5)continue;
      if(spec.archetype==='oculus'&&(courtClearing(x,y)||Math.abs(y)<71||x< -105&&y< -65))continue;
      if(Math.hypot(e.high-q.high,n.high-q.high)>(spec.pool?1.44:.76))continue;
      if(spec.pool&&spec.cascade){
        const dx=x-spec.pool.localS,dz=y-spec.pool.localZ,f=spec.cascade;
        const u=dx*f.dirS+dz*f.dirZ,v=dz*f.dirS-dx*f.dirZ-poolSection(spec,u).centre;
        if(q.high<p.h+spec.dropOffset+poolSection(spec,u).h+.93||u>28&&v>0&&v<14)continue;
      }
      if(roots.some(([u,v])=>(x-u)**2+(y-v)**2<12))continue;
      roots.push([x,y]);
      const scale=rand(),height=4.6+scale*(spec.pool?10:6.4);
      trees.push({s,z,h:q.high-.29,height,kind:0,width:.72+.49*rand(),heading:rand()*6.28,tint:rand()});
      if(!spec.pool)continue;
      for(let j=0;j<4;j++){
        const a=rand()*6.28,d=.95+rand()*3.6,l=s+Math.cos(a)*d,w=z+Math.sin(a)*d;
        const near=bed.at(l,w);
        if(!near||near.edge<3||Math.abs(near.high-q.high)>1.1)continue;
        const f=spec.cascade!,u=(l-p.s-spec.pool.localS)*f.dirS+(w-p.z-spec.pool.localZ)*f.dirZ;
        if(near.high<p.h+spec.dropOffset+poolSection(spec,u).h+.1)continue;
        trees.push({s:l,z:w,h:near.high-.16,height:.57+rand()*1.46,kind:2,width:.84+.72*rand(),heading:a,tint:rand()});
      }
    }
  }
  // Low shrubs take hold on the protected benches below the tree line.
  // Keep the fast chute open and reject roots on unsupported faces.
  for(const spec of PILOT_ISLANDS){
    if(!spec.cascade||!spec.pool)continue;
    const f=spec.cascade,p=spec.anchorPose,b=beds.find(q=>q.origin===p);
    if(!b)continue;
    const rnd=mulberry(673);
    for(let i=0;i<220;i++){
      const u=-32-33*rnd(),cut=poolSection(spec,u),v=cut.centre+(rnd()<.67?1:-1)*(2.6+4.5*rnd());
      const s=p.s+spec.pool.localS+u*f.dirS-v*f.dirZ,z=p.z+spec.pool.localZ+u*f.dirZ+v*f.dirS;
      const q=b.at(s,z),e=b.at(s+.7,z),n=b.at(s,z+.7);
      if(!q||!e||!n||q.high<p.h+cut.h+.16||Math.hypot(e.high-q.high,n.high-q.high)>.62)continue;
      trees.push({s,z,h:q.high-.13,height:.51+.92*rnd(),kind:2,width:.75+.6*rnd(),heading:rnd()*6.28,tint:rnd()});
    }
  }
  return trees;
}
