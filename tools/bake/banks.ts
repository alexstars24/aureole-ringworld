// Different histories on opposite banks. The original incised relief survives
// at the divide, falls, headland and quarry. Elsewhere build out from the
// channel, not down from a common mountainous rim. All heights in metres.
import { savanna,dryWash,granite } from '../../src/ring/rain-shadow.ts';
import { floodwood, folds, skid, haul } from '../../src/ring/habitats.ts';
import { CIRC, DX, HW, NX, NZ } from '../../src/ring/const.ts';
import { seats, type valley } from '../../src/ring/country.ts';
import { fbm, ss } from '../../src/ring/noise.ts';
import { ice, flowLine, iceLevel } from '../../src/ring/formations.ts';

const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const belt=(s:number,start:number,end:number,fade:number)=>
  ss(start-fade,start+fade,s)*ss(end+fade,end-fade,s);

// The few places where the bank can rejoin the river beyond its usual
// width. These lie well away from either head drop.
export const backwater=(s:number)=>s<600 || (s>3100 && s<6000) || s>21000;

export function banks(height:Float32Array,rivers:ReturnType<typeof valley>[]){
  for(let x=0;x<NX;x++){
    const s=(x+.5)*DX,v=rivers[x],town=seats[Math.floor(s/3000)];
    const head=belt(s,1430,1860,244);
    const estuary=s>CIRC/2?s-CIRC:s;
    const tide=ss(-2900,-1900,estuary)*ss(570,-500,estuary);
    const divide=belt(s,10130,11360,494);
    const waterfall=belt(s,16220,16480,139);
    const gorge=belt(s,12480,13100,183);
    const stone=belt(s,18700,18870,210);
    // Bring the far surface across a dam gradually. Never project the
    // abrupt difference between two water levels all the way to the seal.
    const lift=103*(ss(12200,13650,s)-ss(12994,13014,s))+
      54*(ss(16350,16366,s)-ss(15800,17000,s));
    for(let y=0;y<NZ;y++){
      const i=y*NX+x,z=(y+.5)*DX-HW,opposite=z>v.centre;
      const shore=Math.abs(z-v.centre)-v.width;
      if(shore<3)continue;
      // Retain rock only under the galleries, headworks, high saddle,
      // inclined way and falls. No continuous rim or ridge under the road.
      const rock=opposite?0:Math.max(head*ss(-706,-1125,z),
        divide*ss(-580,-980,z),stone*ss(-623,-320,z)*ss(-101,-253,z),
        ss(443,83,Math.hypot(s-11418,z+467)));
      // The wheel bridge and the landing stairs are dimensioned to
      // their old abutments, including the outer edges of the steps.
      const mill=ss(81,26,Math.abs(s-4500))*ss(116,70,Math.abs(z));
      const bay=ss(220,166,Math.hypot(s-1500,z+580));
      const keep=Math.max(mill,bay,waterfall*ss(362,126,Math.abs(z)),
        gorge*ss(618,320,Math.abs(z)),
        belt(s,13372,13628,57)*ss(188,112,Math.abs(z+361)));
      const blend=(1-keep)*ss(2,42,shore);
      if(blend===0)continue;
      const n=fbm(s,z,38,4,731), f=fbm(s,z,121,3,649), grain=fbm(s,z,425,3,103);
      const d=mix(shore,Math.abs(z),ss(120,820,shore));
      // Shift formation boundaries along bedding, not down a line of longitude.
      const u=s+107*n+39*f, base=v.level+lift*ss(92,310,Math.abs(z));
      // Wave-cut strand, broad chalk platforms and intermittent bluffs.
      const shelf=d+137*n+43*f;
      const chalk=3+.009*d+2*f+.42*grain+ss(172,244,shelf)*(6+3*n)
        +ss(511,580,shelf)*(8+9*n+4*f);
      let h=chalk;
      if(s>2200){
        // Two shallow steps on the farm bank. Old meanders cut through
        // natural levees on the other; the dry rim forms a low watershed.
        const fields=4+d*.009+6*n+1.8*f+.33*grain+
          ss(297,372,shelf)*3+ss(630,716,shelf)*4;
        const loop=Math.hypot((s-4410)*.58+.31*(z-450)+65*n,z-472+107*n+26*f)+19*f;
        const oxbow=ss(91,154,z)*ss(111,261,Math.abs(s-4410)+ss(435,550,z)*265)*
          ss(76+26*n,21,Math.abs(loop-243));
        const flats=3+ss(380,1010,d)*(17+19*n)+4*n+2.7*f+.6*grain;
        h=mix(h,opposite?mix(flats,-3.6+f,oxbow):fields,ss(2380,3410,u));
        // A seasonally inundated forest beyond the fields: raised root
        // islands between two wandering waterways. The lower branches
        // open into the old bend rather than forming isolated sink ponds.
        const fen=floodwood(s,z);
        if(fen){
          const line=z-869+79*Math.sin(s/87)+62*Math.sin(s/176)+40*n;
          const braid=Math.min(Math.abs(line),Math.abs(line-121*Math.sin(s/140)-61));
          const run=ss(48,9,braid+22*f+4*grain);
          const islet=fbm(s+.53*z,z*1.61,198,3,702);
          h=mix(h,.52+2.18*islet+.61*n+grain*.22-run*(2.4+1.31*n),fen);
        }
      }
      if(s>4960){
        // Gentle stream terraces under the canopy. A low bank on one
        // side of the valley, deeper shade on the broad opposite floor.
        const roll=fbm(s+.36*z+47*n,z*.34,104,3,563);
        const hill=ss(-.28,.54,roll+.36*n);
        const cedar=7+ss(80,860,d)*(10+9*n)+ss(30,420,d)*hill*(opposite?12:6)+1.87*f+.49*grain;
        h=mix(h,cedar,ss(5350,6580,u));
        // A tilted open grass table across the water from the high country.
        const steppe=6+d*.012+8*n+2*f+.46*grain+ss(386,564,shelf)*(6+7*n);
        h=mix(h,steppe,ss(7950,9520,u));
        // An old sled route along the wood bank. Spurs die down into
        // the sunken lane; their tips enclose broad clear hay bays.
        if(!opposite&&s<8450){
          const dist=Math.abs(z-skid(s));
          const lane=ss(5500,6210,s)*ss(8450,7760,s)*ss(221,9,dist+24*f);
          const floor=14+3*Math.sin(s/167)+1.6*Math.sin(s/114)+2*n+grain*.31;
          h=mix(h,floor+ss(12,122,dist)*(3+6*n),lane);
          const spur=ss(-751,-653,z)*ss(-302,-424,z)*ss(106,7,Math.abs(s-haul(z)));
          h=mix(h,18+2*n+.25*grain,spur);
        }
        // The downs are trains of streamlined, overlapping drumlins.
        // A broad low col winds diagonally between the long axes.
        const downs=folds(s,z);
        if(downs){
          const along=s+.43*z+73*Math.sin(z/178);
          const rough=fbm(along,z*.48,77,2,739,.24);
          const crest=.5+.5*Math.cos(along/63+1.84*n);
          const swell=ss(-.52,.63,rough+.29*n);
          const ridge=(crest**1.33)*(9+6*Math.sin(z/137+s/259));
          const col=ss(23,179,Math.abs(z-695-128*Math.sin(s/264)));
          h=mix(h,8+.009*d+6*n+col*(ridge+17*swell)+f*1.5+grain*.29,downs);
        }
      }
      if(s>12500){
        // Springs in the limestone pay for a chain of scalloped benches.
        // Flatten each tread while keeping the underlying regional tilt.
        const karst=d*.023+9*n+3*f;
        const tread=karst/14, part=tread-Math.floor(tread);
        const ledges=8+karst+6*(ss(.39,.89,part)-part)+1.4*f+.47*grain;
        h=mix(h,ledges,ss(13000,14300,u));
        // A long strand with asymmetric spits below the quarry.
        const spit=fbm(s+.47*z,z*1.9,48,3,738);
        const strand=4+d*.008+5*n+1.7*f+.39*grain+ss(210,660,d)*(6+8*spit);
        // The underlying rock must meet across the whole seam, even
        // where the tidal fill peters out on the high outer banks.
        h=mix(h,mix(strand,chalk,ss(CIRC-610,CIRC,s)),ss(17100,18350,u));
      }
      if(tide>0){
        // Distributaries, not a scatter of round ponds. Leave a low outer
        // berm and a winding succession of elongated islands between runs.
        const runs=fbm(s+.61*z,z*2.4,59,3,132)+n*.32;
        const bank=1.1+3.6*n+2.8*f+.52*grain;
        const creek=ss(.22,.035,Math.abs(runs+.08));
        let marsh=mix(bank,-3.1+f,creek)+ss(719,1080,Math.abs(z)+150*n+26*f)*(10+6*n);
        if(opposite){
          // At the river mouth a branching fan spreads behind a hooked
          // barrier spit. Cross the marsh on a levee, or swim either
          // distributary through a gap in the shingle.
          const a=ss(20890,21660,s)*ss(23870,23190,s)*ss(138,320,shore);
          const tip=ss(141,1050,shore);
          const p=s-22264+100*Math.sin(z/126)+68*n+23*f;
          const branch=ss(240,959,shore)*(328+88*Math.sin(z/201));
          const run=Math.min(Math.abs(p-branch),Math.abs(p+branch),
            Math.abs(p+68*tip)+126*(1-ss(529,870,shore)));
          const bar=1061-.00019*(s-22200)**2+53*Math.sin(s/119)+16*n;
          const hook=ss(62,13,Math.abs(z-bar)+9*f)*ss(158,742,shore);
          const lagoon=ss(182,74,Math.abs(z-bar+115));
          const delta=.52+1.32*n+1.09*f+.39*grain-.68*creek+
            ss(154,60,run)*1.3-lagoon*2.4+hook*3.8-ss(62,19,run+27*f)*7.6;
          marsh=mix(marsh,delta,a);
        }
        // Low banks break into silty shelves and short drainage cuts.
        // Cut the actual relief before flooding, not a stain at sea level.
        const fringe=ss(-1.9,-.35,marsh)*ss(2.4,.29,marsh)*ss(67,153,shore);
        if(fringe>0){
          const across=z+.34*s+12*grain;
          const shoal=fbm(s*.69,across,648,2,696);
          const vein=fbm(s+.36*z+14*shoal,z*.57,412,2,813);
          const rill=ss(.155,.018,Math.abs(vein+.18*grain))*ss(-.33,.29,shoal);
          marsh+=fringe*(.95*shoal+.33*grain-.69*rill);
        }
        h=mix(h,marsh,tide*ss(0,112,shore+115*n));
      }
      // Carry the pasture up towards the snow bowls. Let the road
      // rise with it, so that town is a shoulder, not a flat disk on a cone.
      if(!opposite&&s>8670&&s<12330){
        const shoulder=ss(8670,10100,u)*ss(12330,11000,u);
        h+=shoulder*(62*ss(-116,-426,z)+94*ss(-452,-885,z));
      }
      // Broad, connected bedrock below the few high sites. Do not blend
      // a jagged mountain generator back into a low, inhabited shore.
      if(rock>0){
        const spur=(x:number,y:number,a:number,b:number)=>ss(1,0,Math.hypot((s-x)/a,(z-y)/b));
        const ridge=197*spur(11418,-467,635,462)
          +356*spur(1690,-1170,510,570)+101*spur(18800,-335,455,332);
        const shoulder=rock*(ridge+12*n+3*f);
        h+=Math.max(0,shoulder);
      }
      if(s>9090&&s<11920&&z< -385)h=highBank(h+base,s,z,n,f,grain)-base;
      // A dry braided wadi in the lee, a pocket of sinuous clay
      // terraces on the limestone bench, and a series of grass-backed
      // beach ridges before the head of the tidal delta.
      if(opposite&&s>14800&&s<17100){
        const flat=belt(s,15360,16100,290)*ss(175,461,shore);
        const stream=z-768+141*Math.sin(s/231)+58*Math.sin(s/104)+28*n;
        const inset=Math.abs(stream+36*f);
        const treads=ss(48,88,inset)*3.6+ss(119,143,inset)*4.1+ss(222,269,inset)*5;
        const bowls=Math.sin((s+stream*.42+53*n)/36);
        h=mix(h,5.8+.006*d+treads+.86*f+2.3*n-ss(46,6,inset)*(3+bowls),flat);
      }
      if(!opposite&&s>2400&&s<4070){
        const flats=belt(s,2800,3700,316)*ss(510,767,-z);
        const bend=s+167*Math.sin(z/380)+26*n+8*f;
        const hollow=ss(.65,.02,Math.abs(Math.sin(bend/53)));
        h=mix(h,8.2+.008*d+4*n+1.4*f-hollow*(4.5+2*n),flats);
      }
      if(opposite&&s>20100&&s<22400){
        const coast=belt(s,20870,21610,380)*ss(371,580,shore);
        const strand=Math.cos((z+.22*s+82*n+16*f)/19);
        h=mix(h,2.2+3.7*n+.45*grain+strand*2.1+ss(905,1150,z)*4,coast);
      }
      // Work on the final bank, not on the older relief this layer
      // replaces. A resistant ledge survives in broken runs beside a
      // lower, winding wash. Preserve all floodable margins and lanes.
      const timber=belt(s,5870,7990,194)*Math.max(ss(86,12,Math.abs(z-skid(s))),
        ss(76,11,Math.abs(s-haul(z)))*ss(-300,-406,z));
      const reserve=Math.max(timber,belt(s,12600,13800,200),ss(3200,2580,s),ss(23500,23980,s));
      const inland=ss(backwater(s)?9:4,15,h)*ss(16,78,shore)*ss(25,66,Math.abs(z-v.road))
        *ss(190,66,h)*ss(1199,1134,Math.abs(z))*(1-rock)*(1-reserve);
      const grass=savanna(s,z);
      if(grass>0){
        // Broad depositional plain. Keep the divide and the working bank,
        // but remove the succession of identical steep-sided little ridges.
        const {apron,run,bank}=dryWash(s,z);
        // Interfluves swell across the fall line. Converging water
        // removes the small folds first, leaving a graded channel floor.
        const fold=fbm(s+.43*z+38*f,z*.67,101,3,801);
        const toe=fbm(s-.38*z+19*fold,z,282,3,642);
        const swell=11.8*n+9.4*fold+3.6*f+2.7*toe+1.43*grain;
        const floor=4.6+.025*d;
        const plain=floor+4.7+swell*(1-.58*apron)*(1-.66*bank);
        const channel=plain-apron*3.8-run*(1.92+.77*toe)-bank*1.74
          +.91*fbm(s,z,716,3,56)*(.64+apron);
        const rock=granite(s,z);
        const tor=rock*(1+.146*grain+.087*fbm(s,z,963,2,301));
        h=mix(h,channel+tor,grass*ss(86,211,shore)*ss(1198,1130,z));
      }
      if(inland>0&&grass<1){
        const seam=fbm(s+.31*z+33*n,z*.56,172,3,713);
        const joint=fbm(s+18*f,z*1.44,295,2,775);
        const crest=ss(.06,.34,seam+.18*grain)*ss(-.22,.24,joint+.48*n);
        const swale=ss(.19,.012,Math.abs(seam+.16+.17*f))*ss(.29,-.16,joint);
        h+=inland*(1-grass)*((3.9+grain*1.63)*crest-1.49*swale+.69*joint);
      }
      const apron=ss(town.r*2.12,town.r*.64,Math.hypot(s-town.s,z-town.z))*ss(14,103,shore);
      const surface=mix(base+Math.max(backwater(s)?-5:1.6,h),town.h,apron);
      height[i]=mix(height[i],surface,blend);
    }
  }
}

// One abraded backslope below the two tarns and the active glacier. A
// row of longer interlocking ribs runs down into the pasture. The water
// beds are cut later: they should not be holding up the mountain.
function highBank(h:number,s:number,z:number,n:number,f:number,g:number){
  const x=s-ice.s,v=z-ice.z,d=v-flowLine(x);
  const axis=s+37*n+16*f+5*g;
  const west=ss(9090,9890,s)*ss(9010,9730,axis+.28*(z+898));
  const east=ss(11920,11152,s)*ss(12080,11567,axis-.29*(z+935));
  const spine=ss(10285,10697,axis);
  const direction=s+.32*(z+713)+44*n+24*f+9*g;
  const gullies=fbm(direction,z*.35,97,3,316,.42);
  const fin=1-Math.sqrt(gullies*gullies+.003);
  // Each downcut narrows upslope; a broad spur and a smaller sharp
  // tooth share a crest. Leave the village and the hospice benches alone.
  const rib=ss(.21,.97,fin),crest=fin**7;
  const tongue=ss(9820,10526,s)*ss(11574,11130,s);
  const above=ss(-454,-572,z)*ss(113,228,Math.hypot(s-10500,z+440));
  const catchment=west*east*above;
  if(catchment===0)return h;
  const front=mix(-985,-1012+flowLine(x)*.42,spine);
  const fold=59*f+56*n+55*(rib-.55)+12*crest;
  const lip=front+fold*(1-.49*ss(100,0,Math.abs(z+824)));
  const ascent=Math.max(0,Math.min(1,(z+422)/(lip+456)));
  const shelf=mix(ascent,ss(0,1,ascent),.41);
  const head=ss(74,223,mix(-z-895,-d,spine)+54*f+17*g);
  const flank=ss(12,176,z-lip)*ss(0,.86,shelf);
  const spur=ss(0,.94,shelf)*(23*(rib-.62)+9*crest+36*f+9*g);
  const core=mix(449+24*f,iceLevel(Math.max(-374,Math.min(x,515)),d),spine);
  const saddle=ss(10160,10624,s)*ss(10970,10588,s);
  const divide=(head*(32+30*tongue)+8*saddle)*(.95+f*.51+n*.61);
  const ridge=55*(rib-.66)+17*g+24*crest;
  const surface=core+divide+(head*.87+.72*flank)*ridge+spur+9*n;
  // Melt water works down the tilted joints. Short cross seams nick
  // each rib, while the head and foot remain in the same catchment.
  const pitch=s+.37*z+76*n+29*f+11*g;
  const trough=fbm(pitch,z*.31,154,4,298,.47);
  const headwall=ss(-.29,.31,trough)*2-1;
  const splinter=fbm(pitch+.53*z,z,436,3,423);
  const run=ss(4,97,z-lip)*ss(412,183,z-lip);
  const etch=ss(.056,.71,shelf)*(14*splinter+9*g);
  const rock=mix(h,surface,shelf)+flank*(rib-.62)*53+run*(46*headwall+etch);
  return mix(h,rock,catchment);
}
