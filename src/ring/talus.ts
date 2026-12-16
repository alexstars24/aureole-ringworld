// Fractures at the mouth and debris on the floor. A lodged wedge sits
// against its parent; smaller flakes run out downslope. A second wedge
// never rests on the centre of the first. All positions use the same
// survey as the walking and swimming routes.
import type { Masonry } from './masonry.ts';
import { vault, gallery, stream, hollow, returnPool, balcony, passage } from './formations.ts';
import type { Stratum } from './strata.ts';
import { mulberry } from './noise.ts';

export interface Fragment {
  s:number; z:number; h:number;
  scale:number; yaw:number; k:number; rake:number; chalk:number; kind:number;
}
export function talus(body:Masonry,ground:(s:number,z:number)=>number,cap:Stratum,shelf:Stratum){
  const r=mulberry(79243),rock=body.fragments;
  const add=(s:number,z:number,h:number,scale:number,k:number,yaw:number,rake:number,chalk:number)=>{
    rock.push({s,z,h,scale,k,yaw,rake,kind:Math.floor(r()*6),chalk});
  };
  // Keep a generous passage even across the bed of an oblique fissure.
  const fall=(x:number,z:number,radius:number,thick:number,angle:number,tilt:number)=>{
    const s=vault.s+x,v=vault.z+z;
    const floor=ground(s,v);
    const roof=cap.at(s,v);
    const half=radius*(.61*thick*Math.cos(tilt)+.81*Math.abs(Math.sin(tilt)));
    const h=floor-half*(.11+r()*.32);
    const top=h+half;
    if(roof&&roof.edge>0&&roof.low<floor+.16||floor<8.2)return;
    add(s,v,h,radius,thick,angle,tilt,-.14-.57*r());
    if(top>floor+.43)body.add(s,v,radius*1.36,radius*1.36,h-half,top,true);
  };
  // Buttresses fractured away from the two outer lips; one slab leans
  // out of the bank on the approach, with a fan of its own fragments.
  for(const [x,side,size,thick,yaw,tilt] of [
    [-181,5.35,4.61,.67,-1.79,-.71],[-185,6.6,2.79,.44,.93,.45],
    [-189,3.73,3.42,.76,-1.81,-.66],[-192,4.5,1.56,.48,-2.01,-.4],
    [-181,-5.36,3.18,.86,1.09,-.49],[-185,-6.24,2.8,.94,.99,-.32],[-198,-4.6,1.58,.94,.89,-.73],[-195,-4.96,2.67,.91,.91,-.27],
    [-204,6.4,1.43,.51,.77,.37],[-204,5,.93,.58,-1.22,-.47],
    [-179,-8.3,3.89,.92,.83,-.57],[-194,-7.2,1.32,.61,2.43,-.38],
    [185,7.6,3.43,.71,-.89,-.59],[186,-5.6,2.83,.57,1.05,-.61],
    [189,-7.5,2.34,.66,-.63,.8],
  ])fall(x,gallery(x)+side,size,thick,yaw,tilt);
  // Water has winnowed mud out of the open reach. Collect fragments
  // on the inside bend and in the seam at each foot of the bank.
  for(const side of [-1,1])for(let i=0;i<875;i++){
    const x=side*(158+60*r()),along=gallery(x);
    const v=r()<.62?(.42+2.8*r())*(i%2?1:-1):(r()-.5)*19;
    const u=v+Math.sin(x/6)*1.37;
    const s=vault.s+x,z=vault.z+along+u,h=ground(s,z);
    const weight=Math.min(1,Math.abs(u)*.33);
    const scale=(.028+r()**3*(.103+weight*.26))*(.56+.49*Math.abs(Math.sin(.19*x+.23*v)));
    const tilt=Math.atan2(ground(s+.28,z)-ground(s-.28,z),.56);
    const adz=Math.atan2(ground(s,z+.28)-ground(s,z-.28),.56);
    if(Math.hypot(tilt,adz)>.89)continue;
    const azimuth=Math.atan2(adz,tilt)+.51*(r()-.5);
    add(s,z,h-.041*scale,scale,.24+r()*.44,azimuth,Math.hypot(tilt,adz)+.2*(r()-.5),-.62*r());
  }
  for(const [line,a,b] of [[gallery,-211,211],[stream,-191,193],[balcony,-147,-6],[hollow,19,144],[returnPool,31,132]] as const){
    for(let x=a;x<b;x+=2.34+3.91*r())for(const sign of [-1,1]){
      const bank=3.15+2.6*r(),y=line(x)+sign*bank;
      const s=vault.s+x,z=vault.z+y,roof=cap.at(s,z),deck=shelf.at(s,z);
      const floor=ground(s,z);
      const raised=line===balcony;
      if(raised&&(!deck||deck.edge<0))continue;
      const h=raised&&deck?Math.max(deck.high,floor):floor;
      const {distance}=passage(x,y);
      const breadth=Math.min(2.06,(distance-1.26)*.73);
      if(breadth<.38)continue;
      const exposed=!roof||roof.edge<0;
      const angle=Math.atan2(line(x+1)-line(x-1),2);
      const pitch=angle+r()*1.7-.88;
      const chalk=-.11-.64*r();
      if(!raised&&r()<(exposed?.11:.62))fall(x,y,breadth*(.54+.41*r()),.58+.59*r(),pitch,(r()-.5)*1.42);
      if(!exposed&&!raised&&roof.edge>1.8&&roof.low>h+2.7&&r()<.42){
        // Anchor in the roof, not at an arbitrary offset over the floor.
        const size=breadth*(.64+.26*r()),thickness=.39+.67*r();
        const centre=roof.low+size*thickness*.18;
        add(s,z,centre,size,thickness,angle,.27*(r()-.5),chalk);
        if(size>.69)body.add(s,z,size*1.39,size*1.39,centre-.61*thickness*size,roof.low+.42+size,true);
      }
      // Follow a single broken seam to the trail. Scatter across the
      // footway only at boot-sole height. Large flakes sit in the bank.
      const n=4+Math.floor(r()*7);
      const lead=(r()-.5)*4,run=bank*(.37+.64*r());
      for(let j=0;j<n;j++){
        const t=r(),u=s+(r()-.5)*2.13+lead*t,v=z-sign*t*run;
        const chip=(.044+r()**2*.51)*(1-t*.72);
        const base=ground(u,v),platform=raised?shelf.at(u,v):undefined;
        if(raised&&(!platform||platform.edge<.45))continue;
        const bottom=Math.max(base,platform?.high??0);
        const sl=raised?.21:Math.hypot(ground(u+.22,v)-base,ground(u,v+.22)-base)/.22;
        if(sl>.86||bottom<8.1)continue;
        add(u,v,bottom-chip*(.046+.31*sl),chip,.24+.41*r(),pitch+2*r()-.9,(r()-.5)*.4,chalk);
      }
    }
  }
}
