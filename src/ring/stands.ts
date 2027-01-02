// One survey for the trunks underfoot, the far crowns and the light reaching
// the forest floor. The eye chooses a representation, never a planting site.
import { CIRC, HW, DX, NX, NZ, R } from './const.ts';
import { sampleField, type WorldData } from './field.ts';
import { growingRegion } from './regions.ts';
import { fbm, hash, ss } from './noise.ts';
import { cinder, floodwood, glade, springBank } from './habitats.ts';
import { granite, rainShadow, savanna, dryWash } from './rain-shadow.ts';
import { RootSites } from './root-sites.ts';
import { groves } from './groves.ts';
import type { Stratum } from './strata.ts';
import type { Village } from './villages.ts';
import { patchBounds } from './tile-bounds.ts';

const COLS = Math.round(CIRC/9), ROWS = Math.round(2*HW/9);
const DS = CIRC/COLS, DZ = 2*HW/ROWS;
const BLOCK = 150;
export const STRIDE = 8; // s, z, root, height, heading, width, tint, form
export const FIR=0, BROAD=1, ALDER=2;
// The same crown line drives the branching height, tint and silhouette
// at every range. Width scales the whole tree; flare widens only boughs
// near the top. A bent crown leans along its individual heading.
export const THORN=7, BROKEN_THORN=10;
export const forms=[
  // family     width lift  flare  lean      foliage
  {kind:FIR,   w:.92,  y: .04,f: .09,b: .037,leaf:[.94,1,1.03]}, // cedar
  {kind:FIR,   w:.51,  y:-.05,f: .06,b: .015,leaf:[.84,.91,1.16]}, // spire
  {kind:FIR,   w:.82,  y: .39,f: .51,b:-.077,leaf:[1.44,1.21,.83]}, // high pine
  {kind:FIR,   w:1.04, y: .25,f: .28,b: .173,leaf:[1.18,1.09,1.15]}, // wind flag
  {kind:BROAD, w:1,    y:-.07,f: .04,b: .057,leaf:[1,1,.93]}, // oak
  {kind:BROAD, w:.49,  y:-.17,f:-.17,b:-.024,leaf:[1.24,1.27,.97]}, // column
  {kind:BROAD, w:1.19, y: .23,f: .14,b:-.104,leaf:[1.33,1.08,.81]}, // wide fork
  {kind:BROAD, w:1.38, y: .09,f: .13,b: .063,leaf:[1.94,1.21,.76]}, // open umbrella
  {kind:ALDER, w:.91,  y: .04,f: .09,b:-.124,leaf:[1.22,1.13,1.18]}, // alder
  {kind:ALDER, w:1.07, y:-.15,f:-.06,b: .094,leaf:[1.37,1.35,1.02]}, // hanging sprays
  {kind:BROAD, w:1.24, y:-.06,f: .19,b:-.118,leaf:[1.67,1.07,.79]}, // broken thorn
] as const;
export const PLANTED=forms.length;
export const profile=(form:number)=>form%PLANTED;
export const treeForm=(form:number)=>forms[profile(form)].kind;

// Windthrow leaves long gaps. Seedlings establish along their ragged
// margins before the crowns meet. The same openings feed the fern bed.
export function canopyGap(s:number,z:number){
  const bend=fbm(s,z,119,2,702);
  const cut=fbm(s+.42*z,z*2.27+39*bend,177,3,733);
  return ss(.095,.44,cut+.37*bend);
}

export function habit(fir:boolean,wet:boolean,spring:boolean,exposure:number,age:number,roll:number) {
  if(wet)return roll<.41?8:9;
  if(spring)return roll<.24?5:roll<.42?8:roll<.86?THORN:BROKEN_THORN;
  if(fir){
    if(roll<.17+.27*exposure&&age>.35)return exposure>.67?3:2;
    if(roll>.68+.15*exposure||age<.18)return 1;
    return 0;
  }
  return roll<.31-.16*exposure?5:roll>.79-.32*exposure&&age>.27?6:4;
}

// Dapple is a footprint, not a colour baked over the whole forest polygon.
// Record it in the spare green channel of the terrain's 4 m material survey.
export function shadeRoot(ground:Uint8Array,s:number,z:number,radius:number){
  const u=s/DX-.5,v=(z+HW)/DX-.5,r=radius/DX;
  for(let j=Math.max(0,Math.ceil(v-r));j<=Math.min(NZ-1,v+r);j++){
    for(let i=Math.ceil(u-r);i<=u+r;i++){
      const f=1-((i-u)**2+(j-v)**2)/(r*r);
      if(f<=0)continue;
      const k=4*(j*NX+(i+NX)%NX)+1;
      ground[k]+=Math.round((255-ground[k])*f*f*.88);
    }
  }
}

// Broken shelter belts develop along shallow folds. Evaluate only
// candidates in otherwise open country; never seed by camera position.
export function shelter(s:number,z:number,grass:number){
  const fold=fbm(s,z,93,3,641);
  const edge=ss(.122,.014,Math.abs(fold));
  if(!edge)return 0;
  const patch=ss(-.22,.17,fbm(s,z,172,2,753));
  return edge*patch*(grass>0?1-grass*(.91-.91*dryWash(s,z).fringe):1);
}

// Placement is evaluated once, before either the shadow field or the
// distance batches are populated. Never hide an intersecting tree only
// in the walking mesh.
export type FitsTimber=(s:number,z:number,h:number,height:number,heading:number,width:number,tint:number,form:number,scrub?:boolean)=>boolean;
export function surveyStands(world:WorldData, villages:Village[], beds:Stratum[],
  density:(s:number,z:number)=>number, detailAt:(s:number,z:number)=>number,
  allow:(s:number,z:number,rnd:number)=>boolean, ground:Uint8Array,fits?:FitsTimber,dryAt:(s:number,z:number)=>number=rainShadow){
  const bins=new Map<number,{x:number;y:number;lo:number;hi:number;items:number[]}>();
  let total=0;
  const roots=new RootSites();
  function plant(s:number,z:number,h:number,height:number,heading:number,width:number,tint:number,form:number){
    const collar=height*width*(treeForm(form)===FIR?.036:.061);
    if(fits&&!fits(s,z,h,height,heading,width,tint,form))return;
    if(!roots.claim(s,z,h-.1,h+height,collar))return;
    const x=Math.floor(s/BLOCK),y=Math.floor((z+HW)/BLOCK);
    const id=y*CIRC/BLOCK+x;
    let bin=bins.get(id);
    if(!bin){bin={x,y,lo:Infinity,hi:-Infinity,items:[]};bins.set(id,bin);}
    bin.lo=Math.min(h,bin.lo);bin.hi=Math.max(h+height,bin.hi);
    bin.items.push(s,z,h,height,heading,width,tint,form);
    total++;
    // No shadow on the valley floor from roots on the nursery or a roof.
    if(form<PLANTED||h-sampleField(world.height,s,z)<1)
      shadeRoot(ground,s,z,2.7+height*width*(treeForm(form)===FIR?.39:.49));
  }
  // Reserve planted avenues before natural recruitment.
  const gardens=groves(world,villages,beds);
  for(const p of gardens)if(p.kind!==2){
    const roll=hash(Math.floor(p.s*8),Math.floor(p.z*8),527)/4294967296;
    // Keep clipped avenues slim and orchard trees within their plots.
    const form=p.kind===FIR?(p.width<.57?1:roll<.36?2:0):roll<.17?5:roll<.45?6:4;
    const width=p.width*(form===1?1:Math.min(1,forms[form].w));
    plant(p.s,p.z,p.h,p.height,p.heading,width,p.tint,form+PLANTED);
  }
  // Keep planted leaf clusters out of masonry and rock. Reserving a
  // planting site does not make it a movement obstacle.
  const shrubs=gardens.filter(p=>p.kind===2&&
    (!fits||fits(p.s,p.z,p.h,p.height,p.heading,p.width,p.tint,0,false))&&roots.claim(p.s,p.z,p.h-.15,p.h+p.height,.11*p.width*p.height));
  for(let row=0;row<ROWS;row++)for(let col=0;col<COLS;col++){
    const a=hash(col,row,501), b=hash(col,row,502);
    const s=(col+(a&65535)/65536)*DS,z=(row+(a>>>16)/65536)*DZ-HW;
    // On the abraded side of the gorge, small trees establish
    // in ledges below the crags. Keep the exposed point bars open.
    const bank=ss(7410,7670,s)*ss(8500,8210,s)*ss(-119,-36,z)*ss(420,226,z);
    const belt=bank*ss(23,103,z);
    const cover=density(s,z);
    const f=belt?cover+belt*(1-cover)*(.39+.38*fbm(s,z,413,3,539)):cover;
    const chance=(b&65535)/65536;
    if(chance>Math.max(f+.012,.205)||Math.abs(z)>HW-4)continue;
    const gap=f>.09?canopyGap(s,z):0;
    const grass=savanna(s,z);
    const isolated=.012*(1-.87*grass);
    const copse=chance>f*(.96-.87*gap)+isolated;
    if(copse&&(f>.13||chance>.205*shelter(s,z,grass)))continue;
    if(grass>0&&granite(s,z)>.32)continue;
    if(dryAt(s,z)>.68||glade(s,z)>.72||cinder(s,z)>.71)continue;
    const alder=floodwood(s,z)>.43;
    const spring=s>14300&&s<15060&&springBank(s,z)<201;
    const h=sampleField(world.height,s,z);
    if(sampleField(world.water,s,z)>h+(alder?.58:-.3)||h<2||h>401||s>80&&s<2820&&h<9.8)continue;
    const grade=Math.hypot(sampleField(world.height,s+3,z)-sampleField(world.height,s-3,z),
      sampleField(world.height,s,z+3)-sampleField(world.height,s,z-3))/6;
    const c=hash(col,row,503);
    if(grade>(f<.05?.64:1.24)||!allow(s,z,(c>>>20)/4096))continue;
    const {climate:region,cedar}=growingRegion(s,z), cold=region.cold+Math.max(0,(h-200)/250);
    if(copse){
      // A few older stools with a tapering skirt of young growth.
      // Follow the terrain tangent, keeping each individual root on
      // surveyed soil, outside buildings, water and stone.
      if(grade>.34||h>302-115*cold||region.arid>.54||alder||spring)continue;
      const along=Math.atan2(sampleField(world.height,s+9,z)-sampleField(world.height,s-9,z),
        sampleField(world.height,s,z-9)-sampleField(world.height,s,z+9));
      const age=(c&255)/255;
      const spread=grass>.45,form=spread?BROKEN_THORN:cedar>.54?0:4;
      for(let j=0;j<4;j++){
        const seed=hash(col,row,637+j),v=(seed&65535)/65536;
        const reach=j?(2.4+j*1.91)*(j===1?-1:1):0,across=j?((seed>>>16)/65536-.5)*8:0;
        const x=(s+Math.cos(along)*reach-Math.sin(along)*across+CIRC)%CIRC;
        const y=z+Math.sin(along)*reach+Math.cos(along)*across;
        const bed=sampleField(world.height,x,y);
        if(j&&(Math.abs(y)>HW-4||Math.abs(bed-h)>.34*Math.hypot(reach,across)
          ||sampleField(world.water,x,y)>bed-.55||!allow(x,y,v)||grass>0&&granite(x,y)>.25))continue;
        const size=(j?1.56+v*2.87:3.72+age*5.3)*(1-grass*.26);
        plant(x,y,bed+detailAt(x,y)-.18-.31*grade,size,v*6.28,
          (j?1.28:1.02)+v*.55,(seed>>>16)/65536,form);
      }
      continue;
    }
    const cohort=fbm(s,z,244,2,531);
    // Mature, grazed trees branch above browsing height. Leave the
    // ground open between broad, spreading crowns even at long range.
    const spread=grass>0&&hash(col,row,505)/4294967296<grass;
    const fir=!spread&&!alder&&!spring&&(c&255)/255<(.19+.47*cedar)+.55*Math.min(1,cold)+cohort*.49+bank*.154;
    const size=((c>>>8)&4095)/4096,turn=(c>>>24)/255;
    const extra=hash(col,row,504),roll=(extra&1023)/1024;
    const open=Math.max(0,Math.min(1,1-f+.38*grade-.27*cohort));
    const form=spread?(roll<.39+.26*size?THORN:BROKEN_THORN):habit(fir,alder,spring,open,size,roll+bank*(fir?.18:.044)*(1-roll));
    // Old isolated trees can carry a high umbrella. Young trees
    // growing side by side in wash margins form low broken thickets.
    const mature=cedar*ss(.31,.83,f)*(1-gap);
    // In closed stands the shaded saplings lose out first. Keep old
    // leaders and the younger generation at the edge of a gap.
    if(size<.32*mature&&chance>.36*f)continue;
    const age=(spread?.18+size*size*(1.09-.89*f):.46+size*.94)*(1-.42*gap);
    const pocket=bank?ss(-.28,.34,fbm(s,z,408,2,537)):0;
    const scale=1+bank*((.32+size*.74+pocket*.36)*(1-.36*ss(.3,1.15,grade))-1);
    const height=scale*(fir?(17+6.7*cedar):alder?10:spring?8.7:13)*
      (age+.15*mature)*(.78+.34*f+.18*cohort)*(form===5?1.33:form===3?.87:1);
    const base=h+detailAt(s,z)-.25-grade*.41;
    const width=(1-bank*(fir?.31:.09)*ss(.17,.77,size))*forms[form].w*(1+cedar*(fir?.38:.18)*(1-.56*mature))*(.76+.32*((extra>>>11)&1023)/1024+.15*open)*(spread?.94+.42*size:1);
    const heading=form===3?.31+(turn-.5)*1.34:turn*6.283;
    plant(s,z,base,height,heading,width,(b>>>16)/65536,form);
    // Light reaches the edge of a clump, not the foot of every tree.
    // A few open-grown trees recruit younger neighbours. Use real
    // roots in the shared survey so their silhouettes survive retreat.
    const opening=bank*ss(.19,.64,pocket)*ss(112,36,z);
    if(f>.23+.37*opening||height<6||grade>.36||spring||alder||roll>.36+.21*opening||cohort<-.16)continue;
    const count=1+((extra>>>14)&3);
    for(let i=0;i<count;i++){
      const seed=hash(col,row,554+i),angle=heading+.53*i+.61*(seed&255)/255;
      const reach=5.3+((seed>>>8)&255)*.037;
      const x=(s+Math.cos(angle)*reach+CIRC)%CIRC,y=z+Math.sin(angle)*reach;
      if(Math.abs(y)>HW-5||!allow(x,y,(seed>>>20)/4096))continue;
      const groundH=sampleField(world.height,x,y);
      if(Math.abs(groundH-h)>.32*reach||sampleField(world.water,x,y)>groundH-.58||
        (grass>0&&granite(x,y)>.28)||dryAt(x,y)>.65||cinder(x,y)>.64)continue;
      const age=(seed>>>16)/65536;
      plant(x,y,groundH+detailAt(x,y)-.2,2.4+age*Math.min(height*.46,4.8),
        angle,width*(.78+.29*age),age,form);
    }
  }
  const stands=Array.from(bins.values(),({x,y,lo,hi,items})=>{
    const bound=patchBounds(x*BLOCK,y*BLOCK-HW,BLOCK,lo-3,hi+4);
    // On a distant ridge a lone tree, a windbreak or the tallest trees
    // of a stand still count. Remove the small interior stems first.
    const n=items.length/STRIDE;
    const ranks=Array.from({length:n},(_,k)=>{
      const i=k*STRIDE;
      const priority=items[i+7]>=PLANTED?2.2:n<38?1.74:1;
      const height=items[i+3]*(.53+.49*items[i+5])*(.83+.32*items[i+6]);
      return {i,score:priority*height};
    }).sort((a,b)=>b.score-a.score);
    const trees=new Float32Array(items.length),scores=new Float32Array(n);
    ranks.forEach(({i,score},k)=>{
      scores[k]=score;
      for(let j=0;j<STRIDE;j++)trees[k*STRIDE+j]=items[i+j];
    });
    return {...bound,radius:bound.radius+27,trees,scores};
  });
  return {stands,total,roots,shrubs};
}

// Exact chord on the cylinder, not the distance walked along its floor.
// A traveller high over a tree sees the same cut as one across the valley.
export function range2(s:number,z:number,h:number,eyeS:number,eyeZ:number,eyeH:number){
  const chord=2*Math.sin((eyeS-s)/R*.5);
  return (h-eyeH)**2+(z-eyeZ)**2+(R-h)*(R-eyeH)*chord*chord;
}

// Fixed angular size, independent of the dynamic rendering resolution.
// Changes of sun angle must not replant the forest.
export function crownCount(scores:Float32Array,distance:number,fov:number){
  const limit=Math.max(0,distance-330)*Math.tan(fov*Math.PI/360)*.0061;
  let a=0,b=scores.length;
  while(a<b){
    const i=(a+b)>>>1;
    if(scores[i]>=limit)a=i+1;
    else b=i;
  }
  return a;
}
