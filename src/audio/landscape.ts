// Listen to the same ground and rooms as the walker. The camera can move
// outside while the person is still in a doorway, so use the feet for this.
import { saddleHeight } from '../ring/bridle.ts';
import { windDeposit } from '../ring/dunes.ts';
import { vault as cap, mineral, garden, blueIce, stream, returnPool, rockMargin, vaultRidge } from '../ring/formations.ts';
import { seats, offset } from '../ring/country.ts';
import { homes } from '../ring/homes.ts';
import { rainShadow, saltPan, savanna } from '../ring/rain-shadow.ts';
import { cinder, quarry } from '../ring/habitats.ts';
import { roadAt } from '../ring/trails.ts';
import { ss } from '../ring/noise.ts';
import type { Body } from '../game/player.ts';

import type { roomAt } from '../ring/rooms.ts';

export type GroundProbe=(s:number,z:number,h:number)=>{interior?:ReturnType<typeof roomAt>;canopy:number; bank?:number; ground:number; paved:boolean; soffit?:number};
export function acoustics(st:Pick<Body,'s'|'z'|'h'|'mode'|'groundS'|'groundZ'>,area:number,probe?:GroundProbe){
  const {s,z}=st,h=st.h-(st.mode==='ride'?saddleHeight:0), t=seats[area], cottage=homes[area], land=probe?.(s,z,h),interior=land?.interior;
  const inHouse=(x:number,d:number)=>Math.abs(offset(s-x))<4.88&&Math.abs(z-d)<3.91&&h>t.h-.2&&h<t.h+3.4;
  const hearth=interior===undefined?(inHouse(cottage.s,cottage.z)?{s:cottage.s-3.51,z:cottage.z-3.22,h:t.h+.5}:null):interior?.hearth;
  const domestic=!!hearth,room=interior===undefined?domestic||inHouse(t.s,t.z-17):!!interior;
  const vault=Math.abs(s-12800)<23&&Math.abs(z)<228&&Math.abs(h-272)<6;
  const gallery=Math.abs(s-16361)<6&&Math.abs(z)<69&&h>=149&&h<166;
  const pier=Math.abs(s-1500)<13&&z> -477&&z< -410&&Math.abs(h-4.1)<.48;
  const x=s-cap.s,y=z-cap.z;
  const nearCave=Math.abs(x)<205&&Math.abs(y)<86;
  const ceiling=land?.soffit??(nearCave&&rockMargin(x,y)>0&&h<vaultRidge(x,y)-2?34:Infinity);
  const cave=nearCave&&ceiling>h&&ceiling<54;
  const headroom=cave?Math.max(0,ceiling-h):0;
  const river=nearCave?cap.z+stream(x):Infinity,pool=nearCave?cap.z+returnPool(x):Infinity;
  const channel=Math.abs(river-z)<=Math.abs(pool-z)?river:pool;
  const torrent=cave?ss(157,144,Math.abs(x))/(1+((channel-z)/12)**2+((h-10)/8)**2):0;
  const arid=rainShadow(s,z);
  const {mobile:drift,bare}=windDeposit(s,z,arid>.5?1:0);
  const grit=bare>.48;
  const stairs=st.h>53&&s>garden.s-300&&s<garden.s-76&&Math.abs(z-garden.z)<2.53;
  const boards=stairs||pier||Math.abs(s-4500)<3&&Math.abs(z)<53&&h>21||Math.abs(s-22500)<24&&Math.abs(z+111)<52&&h>2;
  const road=Math.abs(roadAt(s)-z)<2.45, steps=Math.abs(s-1500)<4&&z< -481&&z> -548;
  const canopy=land?.canopy??0, ground=land?.ground??h, height=Math.max(0,h-ground);
  const rock=cave||mineral(s,z)>.35||land?.paved||road||steps||vault||gallery||arid<.42&&Math.hypot(st.groundS,st.groundZ)>.53;
  const rug=interior?.rug??(room&&Math.abs(s-(domestic?cottage.s:t.s))<.65);
  const soft=(land?.bank??Infinity)<2.6?'mud':(land?.bank??Infinity)<6?'sand':grit||cinder(s,z)>.4||quarry(s,z)>.45||saltPan(s,z)>.5?'grit':
    arid>.56?'sand':canopy>.17?'needles':'grass';
  const surface=st.mode==='swim'?'water':rug?'wool':room||boards?'wood':blueIce(s,z)>.64?'ice':rock?'stone':ground>420?'snow':soft;
  return {domestic,hearth,room,straw:surface==='grass'?savanna(s,z):0,bank:land?.bank??Infinity,aperture:interior?.aperture??0,vault,cave,gallery,surface,headroom,torrent,channel,drift,canopy:canopy*(1-ss(8,63,height)),height} as const;
}

// Small modal sounds: wood flexing, metal cooling and the two cast bells.
// Partial frequencies and decay times differ, rather than transposing the
// instrument used by the score. Silence the dry and reflected paths together.
export function resonances(c:BaseAudioContext,target:AudioNode){
  function ring(t:number,hz:number,seconds:number,level:number,pan:number,bell=false){
    const stereo=c.createStereoPanner();stereo.pan.value=pan;stereo.connect(target);
    const partials=bell?[[.503,.41,1],[1,.89,.91],[1.003,.29,.86],[1.205,.21,.63],[1.503,.35,.57],[2.001,.45,.38],[2.68,.21,.27],[4.07,.09,.18]]
      :[[1,.84,1],[1.51,.39,.48],[2.36,.21,.36]];
    for(const [ratio,gain,tail] of partials){
      const osc=c.createOscillator(), envelope=c.createGain(),end=t+Math.max(.075,seconds*tail);
      osc.frequency.setValueAtTime(hz*ratio,t);
      if(!bell)osc.frequency.exponentialRampToValueAtTime(hz*ratio*.87,end);
      envelope.gain.setValueAtTime(0,t);
      envelope.gain.linearRampToValueAtTime(level*gain,t+(bell?.012:.005));
      envelope.gain.exponentialRampToValueAtTime(.000001,end);
      osc.connect(envelope).connect(stereo);osc.start(t);osc.stop(end+.017);
    }
  }
  return ring;
}
