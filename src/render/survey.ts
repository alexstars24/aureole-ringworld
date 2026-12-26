import {toHalfFloat} from 'three/src/extras/DataUtils.js';
import {NX,NZ,DX,CIRC,HW} from '../ring/const.ts';
import {forestMap,FX,FZ} from '../ring/forest.ts';
import {shoreField} from '../ring/shore.ts';
import {granite,marginDryness,rainShadow,savanna,waterMeadow} from '../ring/rain-shadow.ts';
import {cinder,glade,quarry} from '../ring/habitats.ts';
import {originalSurface,sampleField} from '../ring/field.ts';
import {openRock,blueIce,mineral,vault} from '../ring/formations.ts';
import {sandSea} from '../ring/dunes.ts';
import {growingRegion} from '../ring/regions.ts';
import {valley} from '../ring/country.ts';
import {channelSpeed} from '../ring/water.ts';
import {coarseFraction} from '../ring/sediment.ts';
import {ss} from '../ring/noise.ts';
import type {WorldData} from '../ring/field.ts';

// Derived grids are independent of the settlement mesh. Never transfer
// the live terrain out of the simulation; only the results change owners.
export type SurveyInput=Pick<WorldData,'height'|'water'|'flow'|'overburden'>;
export function survey(world:SurveyInput){
  // the shore: distance to the waterline and the level of the nearest water (src/ring/shore.ts)
  const shore = shoreField(world.height, world.water, NX, NZ, DX), shoreData = new Float32Array(NX * NZ * 2);
  for (let i = 0; i < NX * NZ; i++) { shoreData[i * 2] = shore.dist[i]; shoreData[i * 2 + 1] = shore.level[i]; }
  // Colour, foliage and land cover share texel centres. One sample of
  // the rain shadow per site, not two independently filtered boundaries.
  const RW=FX,RH=FZ,reg=new Uint8Array(RW*RH*4);
  const dryness=new Uint8Array(FX*FZ);
  // Reuse the coarse canopy grid. The close grass pass samples it
  // directly; carry substrate to the land in a vertex varying.
  const coverData=new Uint8Array(FX*FZ*4);
  for(let i=0;i<dryness.length;i++){
    const s=(i%FX+.5)*CIRC/FX,z=(Math.floor(i/FX)+.5)*2*HW/FZ-HW;
    const climate=growingRegion(s,z).climate,o=i*4;
    const k=Math.floor((z+HW)/DX)*NX+Math.floor(s/DX);
    const dry=marginDryness(rainShadow(s,z),shore.dist[k],world.height[k]-shore.level[k],world.flow[k]/12);
    reg[o]=(climate.arid+(1-climate.arid)*dry)*255;
    reg[o+1]=climate.cold*(1-dry)*255;
    reg[o+2]=Math.max(climate.terrace,dry)*255;
    reg[o+3]=Math.max(climate.basins,waterMeadow(s,z))*(1-dry)*(1-mineral(s,z))*255;
    dryness[i]=Math.round(255*dry);
    // These mutually distant mineral beds all displace grass. Share
    // a channel and separate them by longitude, not another texture.
    // The planar cave footprint includes the uncut hillside. Only
    // the incision below the watershed exposes the limestone.
    const below=Math.abs(s-vault.s)<265&&Math.abs(z-vault.z)<116
      ?originalSurface(world.overburden,s,z)-sampleField(world.height,s,z):0;
    const limestone=below>1?openRock(s,z)*ss(1,6,below):0;
    const sinter=Math.abs(s-15826)<260?mineral(s,z):0;
    coverData[4*i+1]=Math.round(255*Math.max(cinder(s,z),limestone,sinter,blueIce(s,z)));
    // Grass uses a coarse exclusion. The ground itself samples the
    // filtered deposit survey, independent of the size of a triangle.
    coverData[4*i+2]=Math.round(255*Math.max(glade(s,z),sandSea(s,z)*dry));
    // The quarry and the high pasture have disjoint footprints, with
    // kilometres of empty samples around their shared channel's split.
    coverData[4*i+3]=Math.round(255*(s<15500?savanna(s,z):quarry(s,z)));
  }
  // drainage, actual tree cover and the lie of the land in one texture: B the height over the mean
  // within 16 m (hollow or knoll), A over the mean within 120 m (valley floor or ridge)
  const boxMean = (src: Float32Array, r: number) => {   // separable box mean, wrapping along the ring
    const tmp = new Float32Array(NX * NZ), out = new Float32Array(NX * NZ);
    for (let y = 0; y < NZ; y++) { const o = y * NX; let acc = 0; for (let k = -r; k <= r; k++) acc += src[o + ((k + NX) % NX)]; for (let x = 0; x < NX; x++) { tmp[o + x] = acc / (2 * r + 1); acc += src[o + (x + r + 1) % NX] - src[o + (x - r + NX) % NX]; } }
    for (let x = 0; x < NX; x++) { let acc = 0, n = 0; for (let k = 0; k <= r && k < NZ; k++) { acc += tmp[k * NX + x]; n++; } for (let y = 0; y < NZ; y++) { out[y * NX + x] = acc / n; const a = y + r + 1, b = y - r; if (a < NZ) { acc += tmp[a * NX + x]; n++; } if (b >= 0) { acc -= tmp[b * NX + x]; n--; } } }
    return out;
  };
  const meanS = boxMean(world.height, 4), meanL = boxMean(world.height, 30);
  const grain=new Uint8Array(NX*NZ);
  const sections=Array.from({length:NX},(_,x)=>valley((x+.5)*DX));
  const packData = new Uint8Array(NX * NZ * 4);
  // slope (dh/ds, dh/dz) per texel, as half floats
  const gradData = new Uint16Array(NX * NZ * 2);
  for (let y = 0; y < NZ; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x, H = world.height;
    const gxv = (H[y * NX + (x + 1) % NX] - H[y * NX + (x + NX - 1) % NX]) / (2 * DX);
    const gzv = (H[Math.min(NZ - 1, y + 1) * NX + x] - H[Math.max(0, y - 1) * NX + x]) / ((Math.min(NZ - 1, y + 1) - Math.max(0, y - 1)) * DX);
    gradData[i * 2] = toHalfFloat(gxv); gradData[i * 2 + 1] = toHalfFloat(gzv);
    if(shore.dist[i]<22){
      const {width,centre,level}=sections[x];
      const q=((y+.5)*DX-HW-centre)/width;
      const speed=Math.abs(shore.level[i]-level)<.8?channelSpeed(width,q):0;
      grain[i]=Math.round(255*coarseFraction(Math.sqrt(gxv*gxv+gzv*gzv),speed,H[i]-meanS[i],shore.level[i]-H[i]));
    }else if(y>NZ/2&&x*DX>=10320&&x*DX<11760){
      // The dry outcrops lie hundreds of metres beyond the sediment
      // survey. Use the same four-metre lithology byte, not another map.
      const s=(x+.5)*DX,z=(y+.5)*DX-HW;
      grain[i]=Math.round(255*ss(.09,1.51,granite(s,z)));
    }
    packData[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(128 + (world.height[i] - meanS[i]) * 8)));
    packData[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(128 + (world.height[i] - meanL[i]) * 2)));
    packData[i * 4] = world.flow[i];
    // The tree survey fills green before the first upload.
  }
  const forest=forestMap(world,dryness);
  for(let i=0;i<forest.length;i++)coverData[i*4]=forest[i];
  return {shore,shoreData,reg,RW,RH,dryness,forest,coverData,gradData,packData,grain};
}
