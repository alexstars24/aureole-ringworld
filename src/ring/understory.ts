// Runtime survey, independent of the camera, sun and drawing cut.
// Keep both occupied and empty sites. A 20 m step only exposes five
// new columns, not another 192 m disc of slope and drainage queries.
import {CIRC,DX,HW,NX} from './const.ts';
import {sampleField,type WorldData} from './field.ts';
import {fbm,hash,ss} from './noise.ts';
import {cinder,glade} from './habitats.ts';
import {granite,dryWash,rainShadow,savanna} from './rain-shadow.ts';
import {growingRegion} from './regions.ts';
import type {RootSites} from './root-sites.ts';
import {canopyGap} from './stands.ts';
import {offset} from './country.ts';

export const brushRadius=192;
const pitch=4,cols=CIRC/pitch,span=100; // divides cols, wider than one diameter
// Dry scrub, moist-shade fern, grass at an open edge, fruiting brush elsewhere.
// Reuse surveyed sites: never add a second population around the camera.
export function understoryForm(scrub:boolean,cover:number,wet:number,dry:number,gap:number,roll:number){
  if(!scrub && dry<.23 && roll<Math.min(.74,.72*cover*(1-gap*.63)+.56*wet))return 2;
  if(roll>.61+.25*cover-.13*dry)return 3;
  return scrub?1:0;
}
type Bush={kind:number;s:number;z:number;h:number;height:number;angle:number;width:number;tint:number;scrub:boolean;grass:number};
type Sample=(s:number,z:number)=>number;
export function brushSurvey(world:Pick<WorldData,'height'|'water'|'flow'>,cover:Sample,detail:Sample,
    allow:(s:number,z:number,roll:number)=>boolean,roots?:RootSites,fits?:import('./stands.ts').FitsTimber,dryAt:Sample=rainShadow){
  const tags=new Int32Array(span*span).fill(-1),plants=new Array<Bush|undefined>(tags.length);
  function grow(x:number,y:number):Bush|undefined{
    const seed=hash(x,y,521),choice=hash(x,y,522),roll=(choice&65535)/65536;
    const s=(x+(seed&65535)/65536)*pitch,z=(y+(seed>>>16)/65536)*pitch-HW;
    if(Math.abs(z)>HW-4)return;
    const f=cover(s,z);
    const edge=f>.02&&f<.65?1-Math.abs(f-.3)/.35:0;
    const thicket=Math.max(0,fbm(s,z,480,2,531)*2.2-.25);
    // Fingers of scrub around a canopy gap, not uniform extra scatter.
    const patch=.36*thicket+.22*edge;
    const grass=savanna(s,z);
    const shelter=grass>0?dryWash(s,z).fringe:0;
    const rock=grass>0?granite(s,z):0;
    if(rock>.31)return;
    const vale=ss(5830,6250,s)*ss(8890,8250,s);
    const grove=vale*ss(.055,.53,f)*ss(-.21,.28,fbm(s+.34*z,z,672,3,292));
    const base=grove*.105+(.009+.24*edge+.083*f+.16*thicket)*(1-grass)
      +grass*(.002+.48*f+.19*thicket*(.22+shelter)+.26*shelter);
    const extra=grove*.14+(.187+.39*edge)*(1-grass)+grass*(.114+.57*shelter+.64*rock);
    if(roll>(base+extra)*2.2)return;
    const nursery=ss(.09,.49,fbm(s,z,1220,2,843)+patch);
    const chance=base+extra*nursery;
    if(roll>chance*2.2)return;
    const h=sampleField(world.height,s,z),water=sampleField(world.water,s,z);
    if(water>h-.25||h<1.5)return;
    // A damp, well-lit opening grows a thicket; a closed crown
    // suppresses it. Give the wet margin its own chance before rejecting.
    const flow=world.flow[Math.floor((z+HW)/DX)*NX+Math.floor(s/DX)]/12;
    const wet=ss(5,9,flow)*ss(5,.5,h-water);
    const region=growingRegion(s,z).climate;
    if(h>380-region.cold*150||roll>chance*(1+1.2*wet)*(1-.65*region.arid))return;
    const light=f>.12?canopyGap(s,z):1;
    if(roll>chance*(1+1.2*wet)*(1-.65*region.arid)*(1-.97*dryAt(s,z))*(.48+.52*light)
        ||cinder(s,z)>.67||glade(s,z)>.66)return;
    const form=hash(x,y,523);
    if(!allow(s,z,(form>>>20)/4096))return;
    const H=world.height;
    const slope=(Math.abs(sampleField(H,s+4,z)-sampleField(H,s-4,z))+
      Math.abs(sampleField(H,s,z+4)-sampleField(H,s,z-4)))/8;
    if(slope>.9)return;
    const scrub=(form&255)/255<.15+.5*Math.min(1,region.cold+region.arid)+.72*grass;
    const age=((form>>>8)&65535)/65536;
    // Low spreading plants, not scaled-down trees. The taller end is
    // confined to older clumps in sheltered, moist openings.
    const height=.33+.29*age*age+.12*nursery*age+.06*wet+.04*f+grove*(.26+.69*age);
    const width=1.09+.68*hash(x,y,524)/4294967296+.35*grass;
    if(roots&&!roots.clear(s,z,h-.35,h+height,.11*height*width))return;
    const foot=h+detail(s,z)-.055-slope*height*.26,angle=(form>>>24)/255*6.283;
    const tint=Math.min(1,(choice>>>16)/65536*.7+region.arid*.6+grass*.32);
    if(fits&&!fits(s,z,foot,height,angle,width,tint,0,scrub))return;
    const kind=understoryForm(scrub,f,wet,grass,light,hash(x,y,525)/4294967296);
    return {s,z,h:foot,height,scrub,grass,angle,width,tint,kind};
  }
  return (s:number,z:number,h:number,visit:(p:Bush,d2:number)=>void)=>{
    const bottom=Math.max(0,Math.floor((z-brushRadius+HW)/pitch));
    const top=Math.min(2*HW/pitch-1,Math.floor((z+brushRadius+HW)/pitch));
    const left=Math.floor((s-brushRadius)/pitch),right=Math.floor((s+brushRadius)/pitch);
    for(let row=bottom;row<=top;row++)for(let i=left;i<=right;i++){
      const col=(i+cols)%cols,key=row*cols+col,slot=(row%span)*span+col%span;
      if(tags[slot]!==key){plants[slot]=grow(col,row);tags[slot]=key;}
      const p=plants[slot];
      if(!p)continue;
      const d2=offset(s-p.s)**2+(z-p.z)**2+(h-p.h)**2;
      if(d2<Math.min(brushRadius,110+32*p.height)**2)visit(p,d2);
    }
  };
}
