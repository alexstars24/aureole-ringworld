// A tilted succession of resistant beds exposed where the river turns.
// Horizontal coordinates are on the unrolled ring. The thalweg and
// navigable centre stay fixed. Feed the result into the normal water,
// collision, road, horizon and vegetation surveys.
import {DX,HW,NX,NZ} from '../../src/ring/const.ts';
import {fbm,ridged,ss} from '../../src/ring/noise.ts';
import type {valley} from '../../src/ring/country.ts';

export function narrows(height:Float32Array,channel:ReturnType<typeof valley>[]){
  for(let x=7392/DX;x<8692/DX;x++){
    const {centre,width,level}=channel[x],s=(x+.5)*DX;
    const section=ss(7392,7660,s)*ss(8692,8280,s);
    for(let y=0;y<NZ;y++){
      const z=(y+.5)*DX-HW,side=z-centre,d=Math.abs(side)-width;
      if(d< -13||z< -122||z>1070)continue;
      const i=y*NX+x;
      const fold=fbm(s,z,137,3,9150);
      const strike=s-.46*z+fold*33;
      const split=fbm(strike,z*.52,574,3,9151);
      const rough=fbm(s,z,1341,2,9152);
      const tooth=ridged(strike,z*.69,267,4,9153);
      const fang=ss(-.25,.35,fbm(strike,z*.51,250,3,9155)+.52*split);
      // Staggered ledges at the outside of the bend. Keep a traverse
      // along the opposite point bar with a lower channel behind it.
      const lip=side>0?1:.24;
      const apron=d+fold*16+split*8+rough*3;
      const ramp=ss(-9,7,apron)*ss(85,15,apron);
      const rib=lip*(2+12*fang+3*tooth)*ramp;
      const bay=ss(0,8,d)*ss(47,13,d)*(1-fang);
      const rim=ss(-13,0,d)*ss(103,48,d);
      const bank=ss(-12,2,d)*rib+(rough*.86+split*1.33+fold*2.7-1.37*bay)*rim;
      let rise=bank;
      if(side>0){
        // The near spur ends in a broken cliff. Behind it, the dipping
        // strata separate along a second joint set into a higher divide.
        const ribLine=ss(-.18,.26,fbm(strike,z*.45,95,3,9171)+.32*split);
        const foot=ss(4,59,apron+fang*18)*ss(234,84,d);
        rise+=foot*(5+ribLine*(12+39*tooth)+12*fang);
        const u=s+.39*z+53*fold+11*split;
        const v=z-.24*(s-7900)+24*fold;
        const serration=ridged(u,v,78,5,9173);
        const ridge=ridged(u,v,39,5,9174);
        const divide=ss(80,498,d+68*fold)*ss(1070,738,z);
        const spur=ss(20,236,d+fold*51)*ss(596,271,d);
        const summit=ss(7480,7780,u)*ss(8610,8230,u);
        // Tributary gullies diverge across the foot of the ridge.
        // A deep saddle and two narrower ones reveal the next crest.
        const run=s-.29*z+38*fold+11*split+4*rough;
        const chute=(at:number,w:number)=>Math.max(0,1-Math.abs(run-at)/w);
        const saddle=Math.max(chute(7785,129),chute(8072,99),chute(7583,98));
        const flutes=ridged(run,z*.38,328,4,9196);
        const face=ss(.34,.78,flutes+.31*split);
        // A folded crest crossed by two sets of joints. The highest
        // points follow a wandering line of outcrop, not radial cones.
        const crest=ss(261,450,v+72*fold)*ss(762,564,v+54*split);
        const toothLine=ridged(run+51*fold,v*.53,135,4,9199);
        const wall=53+summit*109+ridge*98+serration*112+tooth*37
          +split*22+face*36+crest*(28+86*toothLine+73*fold);
        rise+=divide*wall*(1-.45*saddle)
          +spur*(11+51*serration+26*tooth+19*fold+12*split+face*26)*(1-.62*saddle);
      }
      const mix=section*ss(-122,-66,z);
      const h=height[i]+rise;
      height[i]+=mix*((d>7?Math.max(level+.11,h):h)-height[i]);
    }
  }
}

// The general soil solver rounds mobile debris. Cut the resistant
// outcrops after it has settled, above both the valley and towpath.
export function exposeBeds(height:Float32Array){
  for(let x=7392/DX;x<8692/DX;x++)for(let y=(HW+84)/DX;y<(HW+1056)/DX;y++){
    const i=y*NX+x,s=(x+.5)*DX,z=(y+.5)*DX-HW,h=height[i];
    const face=ss(7392,7650,s)*ss(8692,8250,s)*ss(84,235,z)*ss(1056,741,z)*ss(113,313,h);
    if(!face)continue;
    const bend=fbm(s,z,247,3,9204);
    const strike=s-.37*z+38*bend+6*fbm(s,z,915,2,9205);
    const cut=fbm(strike,z*.54,361,3,9208);
    const shelf=ss(-.18,.19,cut+.21*bend);
    const seam=ridged(strike,z*.77,713,3,9207);
    const bed=(h+.25*s-.32*z+9*bend)/24;
    const t=bed-Math.floor(bed);
    // Inclined benches break the fall line. Erosion between ribs
    // deepens towards the cirque, leaving the talus apron continuous.
    height[i]+=face*(35*(shelf-.52)+40*(seam-.5)+63*bend+24*cut+18*(ss(.33,.63,t)-t));
  }
}
