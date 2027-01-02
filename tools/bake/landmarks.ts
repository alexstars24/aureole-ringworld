// Whole watersheds with deliberately different ways through them. These are
// replacements for the bed underfoot, not props or surface paint. H and W
// also feed the far shore, foot collision, vegetation, swimmers and the atlas.
import { duneSection } from '../../src/ring/dunes.ts';
import { divideLine, tarns } from '../../src/ring/formations.ts';
import { sculptBasins } from './basins.ts';
import { cleft, split, springBank, reedBank } from '../../src/ring/habitats.ts';
import { valley } from '../../src/ring/country.ts';
import { DX, HW, NX, NZ } from '../../src/ring/const.ts';
import { fbm,ss } from '../../src/ring/noise.ts';

const mix=(a:number,b:number,f:number)=>a+(b-a)*f;
export function landforms(H:Float32Array,W:Float32Array){
  function patch(x:number,y:number,a:number,b:number,level:number|((u:number,v:number)=>number),
    shape:(u:number,v:number,n:number,g:number,base:number)=>number,rounded=false,connected=false){
    for(let j=Math.max(0,Math.floor((y+HW-b)/DX));j<Math.min(NZ,(y+HW+b)/DX);j++)
      for(let i=Math.floor((x-a)/DX);i<(x+a)/DX;i++){
        const s=(i+.5)*DX,z=(j+.5)*DX-HW,k=j*NX+i;
        const u=s-x,v=z-y,n=fbm(s,z,89,4,910),g=fbm(s,z,386,3,333);
        // Give neighbouring watersheds their own divides. A later dry
        // formation must never shave the bed out of an existing lake.
        const edge=rounded?Math.hypot(u/a,v/b):((u/a)**4+(v/b)**4)**.25;
        const margin=Math.min(a-Math.abs(u),b-Math.abs(v));
        const f=ss(0,21,margin)*(1-ss(rounded?.61:.71,1,edge+n*(rounded?.057:.123)));
        const datum=typeof level==='number'?level:level(u,v);
        if(!f||W[k]>-100&&datum===-100)continue;
        const base=H[k],h=shape(u,v,n,g,base);
        H[k]=mix(H[k],h,f);
        // Only enclosed bowls get a new water table. A spit shares the
        // existing reservoir level all the way through its blended toe.
        if(datum===0||f===1||W[k]>-100||connected&&h!==base)W[k]=H[k]<datum-.03?datum:-100;
      }
  }
  // The salt works have three basins. Water in the two deeper ones
  // drains to the same level. The western pan has already dried out.
  patch(14910,-846,1060,320,280,(u,v,n,g)=>{
    const q=v+37*Math.sin(u/156)+21*n+5*g;
    // A sinuous fault cuts across the drainage. Shear all three pans
    // together so the intervening ridge bends but does not disappear.
    const fault=62*Math.sin(q/48)+27*Math.sin(q/28)+41*n;
    const bowl=(x:number,y:number,w:number,h:number)=>{
      const a=(u-x+fault)/w,b=(q-y)/h;
      return Math.hypot(a,b)+.101*n+.057*g+.104*Math.sin(Math.atan2(b,a)*5);
    };
    const west=bowl(-454,-16,181,128),east=bowl(404,4,191,150),mid=bowl(-33,8,208,150);
    const d=Math.min(west,mid,east);
    const base=west===d?.44:mid===d?-1.72:-.88;
    const berm=3.27+1.55*n+g;
    const breach=ss(143,78,Math.abs(u-199+q*.14));
    const shelves=ss(148,227,Math.abs(q)+27*n)+ss(617,778,Math.abs(u+48*n));
    return 280+mix(base+n*.64+g*.21,berm,ss(.79,1.105,d))+
      (10+14*n+3*g)*shelves*(1-breach)+ss(1.28,1.99,d)*4*(1-breach);
  });
  // On the far side of the bay the sea has breached the chalk ridge.
  // A shelf can be followed on foot from stack to stack. Notches in
  // its crest leave deep channels for diving, far outside the skiff lanes.
  patch(1500,784,1000,350,0,(u,v,n,g)=>{
    const line=32*Math.sin(u/78)+31*Math.sin(u/187)-80+31*n;
    const water=v-line;
    const shelf=ss(-58,-16,water)*ss(61,19,water);
    const back=ss(71,169,water+61*n+9*g);
    const trench=11*ss(-12,62,water)*ss(153,88,water);
    const inlet=ss(-61,-165,water+53*n+18*g);
    let h=-6.5-trench+9*shelf+back*(34+17*n+9*g)+2*n+g+inlet*(11+9*n);
    for(const [x,rise,r] of [[-596,39,42],[-372,67,57],[-253,24,23],[-51,51,43],[83,85,56],[248,34,26],[472,59,54],[575,26,19]]){
      const d=Math.hypot((u-x)*.78,water-35)+13*n+5*g;
      h+=rise*.33*(.68*ss(r+49,r-11,d)+.32*ss(r+17,r-8,d));
    }
    return h+ss(628,718,Math.abs(u))*9;
  });
  // A filled bowl in the cedar country. Its broken rim gives a high route
  // and a beach. The inner point reaches the island over a narrow gravel bar.
  patch(7040,708,922,435,114,(u,v,n,g)=>{
    const x=u*.54,y=v+.108*u,angle=Math.atan2(y,x);
    const d=Math.hypot(x,y)+31*n+7*g+13*Math.sin(3*angle)+8*Math.sin(7*angle);
    const skirt=ss(150,244,d);
    const channel=v+29-38*Math.sin((u-52)/96);
    const pass=ss(241,366,u)*ss(112,14,Math.abs(channel+13*n));
    const rim=ss(231,318,d)*ss(430,332,d)*ss(-312,-35,u+35*n)*ss(-210,-56,v+34*n)*(1-pass);
    const beach=ss(216,245,d);
    const floor=91+23.9*skirt+3.2*beach+ss(241,347,d)*(17+36*n)+rim*(27+16*n)+n*3+g*1.46;
    const tooth=Math.hypot((u-13)*.53,(v+92)-u*.15);
    const island=18-ss(28,106,Math.min(Math.hypot((u-52)*.82,v+29),tooth+30)+n*36+6*g)*45+11*n+g*3;
    const bar=1.45+.56*g+.82*n-ss(5+3*n,25,Math.abs(channel))*25-28*ss(36,-76,u);
    return Math.max(floor,114+island,114+bar);
  },true);
  // A dry braided wash. The two narrower slots rejoin before the fan.
  // The low line climbs gently through both cuts; the cliff tops run
  // across them. A short transverse cut joins the arms halfway along.
  patch(11945,732,819,444,-100,(u,v,n,g)=>{
    const main=50*Math.sin(u/105)+21*Math.sin(u/51)+u*.115;
    const fork=ss(572,306,Math.abs(u))*(125+39*Math.cos(u/75));
    const exit=ss(407,646,Math.abs(u));
    const side=Math.min(Math.abs(v-main-fork*.76),Math.abs(v-main+fork*.74));
    const cross=Math.abs(u+76+v*.29+9*Math.sin(v/23))+Math.max(0,Math.abs(v+69)-126);
    const gap=Math.min(side,cross)+5*n+3*g-26*exit;
    const table=ss(202,119,Math.abs(v-main)+38*n)*(.67+.33*ss(-.4,.22,n));
    const cut=.18*ss(8,19,gap)+.62*ss(17,29,gap)+.2*ss(28,59,gap);
    const bench=ss(6,39,gap)*ss(136,74,gap+39*n);
    return 181+u*.049+v*.016+g*1.6+4*n+
      (1-exit)*(table*cut*(57+16*n+4*g)+bench*6+ss(213,271,Math.abs(v))*(18+53*n));
  });
  // Two longshore spits on the uninhabited side of the high lake.
  // Rework the actual shallows: a submerged toe, a low walkable shingle
  // crest and a drowned channel behind it. Leave the shipping lane deep.
  patch(13776,294,386,210,255,(u,v,n,g,base)=>{
    const s=13776+u,z=294+v,{centre,width}=valley(s);
    const bank=z-centre-width;
    const sand=fbm(s+.65*z,z*2.7,295,3,472);
    const wash=fbm(s-.34*z,z*.68,158,3,462);
    const hook=(x:number,origin:number,length:number)=>{
      const t=(x-origin)/length;
      const reach=ss(-.19,.16,t)*ss(1.16,.93,t);
      const root=ss(.44,-.06,t);
      const spine=bank+79-97*(t-.69)**2-16*Math.sin(5*t)-22*n-9*g
        -root*43+12*wash-ss(.78,1.03,t)*27;
      const rib=Math.abs(spine+3*sand);
      const crest=ss(31-14*t+11*wash+11*root,3,rib+4*g+2*sand);
      const cut=ss(48,9,Math.abs(spine-48+8*g+16*wash))*(1-root);
      const shoal=253.5+.022*spine+crest*(3.8-1.8*t)-cut*2.3+1.17*g+.69*sand+1.6*wash+root*2;
      return {reach:reach*ss(93,38,rib+21*wash),shoal};
    };
    const west=hook(u,-296,281),east=hook(-u,-243,155);
    return mix(mix(base,west.shoal,west.reach),east.shoal,east.reach);
  },true,true);
  // The old head of a hanging glacier. A tongue of moraine divides
  // two deep blue pools. Cross its neck to reach the snow saddle; a
  // second, higher walk follows the stepped lip of the entire cirque.
  patch(tarns.s,tarns.z,557,268,(_,v)=>v<140?439:-100,(u,v,n,g)=>{
    const x=u*.437+v*.153,y=v-21*Math.sin(u/93)+u*.063;
    const r=Math.hypot(x,y)+17*n+9*g+5*Math.sin(4*Math.atan2(y,x)+.017*u);
    const saddle=ss(138,36,Math.abs(u+104+v*.53))*ss(25,116,v);
    const sill=ss(113,162,r)*(1-.86*saddle);
    const back=ss(2,-152,y+21*g);
    const spur=ss(141,229,r+26*n)*(1-saddle);
    const moraine=ss(53,7,Math.abs(u-divideLine(v)+10*n+6*g));
    // Shorelines follow the old direction of flow. Short rock ribs on
    // the scoured side; a fan of sorted till on the lee side. Keep the
    // through walk on the medial moraine above the water.
    const rib=fbm(u+.53*v,v*2.4,284,3,512);
    const headland=ss(165,40,Math.abs(u+148))*ss(-10,-75,v);
    const fan=ss(156,37,Math.abs(u-145+.56*v))*ss(4,75,v);
    const shore=ss(48,84,r)*ss(136,104,r);
    const cut=r+shore*(9*rib+19*headland+fan*(28+13*g)+7*Math.sin(.071*u+.04*v+3*n));
    const scrape=ss(117,58,cut)*(1-ss(0,.71,moraine));
    const ledge=ss(108,83,cut)*ss(47,93,cut)*ss(12,49,Math.abs(u-divideLine(v)));
    const lapse=ss(145,286,v+11*n+6*g);
    return 442.8+4.1*n+g*2.7+ledge*(4+7*rib)+shore*(2.4*rib+1.7*g)-scrape*(28+7*n)+sill*(8+13*n+7*g)+
      spur*(back*(55+46*n+26*g)-9+27*n+13*g)+moraine*(3.12+n)+.012*Math.abs(u)-lapse*(108+68*n);
  },true);
  // A seep in a deflation hollow between the long dunes. Its fresh
  // water and stand of trees share one irregular groundwater contour.
  patch(14680,746,397,247,271,(u,v,n,g)=>{
    const d=springBank(14680+u,746+v)+n*12+3*g;
    const palm=ss(74,121,d);
    return 271.7+4.2*palm+ss(104,179,d)*(12+17*n+2*g)+n*2+g*.52-
      ss(79,49,d)*(8.6+n*2.5)+ss(36,0,Math.hypot(u-33,v+63))*8;
  },true);
  // Broken scoria cone. A lateral breach drops the crest nearly
  // to the black beach. The inner shelf descends to an annular lake
  // around a remnant plug. The outer aprons carry radial gullies.
  patch(17222,764,777,425,188,(u,v,n,g)=>{
    const x=u*.69,a=Math.atan2(v,x),r=Math.hypot(x,v);
    // Sample along the radial drainage paths without repeating spokes.
    const k=270/Math.max(90,r);
    const flutes=fbm(x*k+24*n,v*k+15*g,322,3,674)*2.4;
    const d=r+(11*Math.cos(a*3)+16*Math.sin(a*5)+31*n+6*g)*ss(5,81,r);
    const notch=ss(99,8,Math.abs(v+u*.24+18*Math.sin(u/85)))*ss(54,143,-u);
    const cone=ss(142,219,d)*ss(425,209,d);
    const teeth=ss(191,211,d)*ss(265,226,d);
    const arc=cone*(35+19*n+2*flutes+4*g)+teeth*(8+8*n+flutes+3*g);
    const neck=Math.hypot((x-18)*1.13,v+16-7*Math.sin(x/9))+26*n+6*g;
    const plug=ss(72,11,neck)*(42+8*n+3*g);
    return 191+4*n+1.6*g+arc*(1-.982*notch)+ss(246,372,d)*(24+47*n)-
      ss(127,79,d)*(26+13*n)+plug;
  },true);
  // Two outcrops of the same soluble bed. On the near bank the
  // cap is intact over deep funnel-shaped sinkholes. Across the water
  // only isolated towers survive, broken along two crossing faults.
  patch(17743,-855,1060,342,134,(u,v,n,g)=>{
    const line=v+48*Math.cos(u/122)+.083*u;
    const sag=ss(232,87,Math.abs(line));
    let lip=Infinity;
    for(const [x,y,r] of [[-467,4,78],[-292,-32,66],[-176,67,79],[6,-33,108],[153,60,70],[309,-39,85],[477,23,86]]){
      const dx=(u-x)*.88,dy=line-y;
      lip=Math.min(lip,(Math.hypot(dx,dy)+12*n+2*g+4*Math.sin(5*Math.atan2(dy,dx)))/r);
    }
    return 145+11*n+2.5*g+ss(1.07,1.66,lip)*7+11*(1-sag)
      -ss(1.15,.81,lip)*(7+6*n)-ss(.85,.54,lip)*10-ss(.51,.16,lip)*9;
  },true);
  patch(18262,682,716,423,-100,(u,v,n,g)=>{
    const x=u+.27*v+31*n+2*g, y=v+27*n;
    const a=fbm(x+18114,y,179,3,821,.32);
    const b=fbm(x+18114,y,82,3,485);
    const face=a+.24*b+.33*n;
    const line=Math.min(Math.abs(v+682-cleft(u+18262)),Math.abs(u+18262-split(v+682)));
    const bridge=ss(9,41,line+3*g+7*n);
    const tower=ss(.018,.23,face)*10+ss(.113,.32,face)*20+ss(.18,.46,face)*18;
    const foot=123+.019*v+6*n+.82*g+ss(155,351,v)*(11+14*n);
    return foot+bridge*(tower+ss(-.12,.12,face)*4+1.7*g+4*b);
  },true);
  // Exposed quarry face above the Inclined Way. Two shelves run out
  // sideways from the upper rail. Keep the working cut and its foot intact.
  patch(18906,-770,576,336,-100,(u,v,n,g)=>{
    const face=v+63*Math.sin(u/89)+67*n+12*g;
    const rib=ss(392,144,Math.abs(u+v*.37+47*n));
    const terrace=ss(201,109,face)*18+ss(120,59,face)*26+ss(48,-41,face)*17;
    return 113+16*n+g*3+rib*(terrace+ss(-45,-109,face)*(39+28*n+8*g));
  },true);
  roadBanks(H,W);
  // Cut reed beds, in lots measured from the common bank. The first
  // cross ditch starts one strip further along on the other side. A
  // visitor can walk the whole spine or turn out to either collector.
  patch(20322,-838,946,352,(u,v)=>Math.hypot(u/946,v/352)<.68?53:-100,(u,v,n,g)=>{
    const t=v-838-reedBank(20322+u);
    const shift=u+.28*t+(t>0?41:0);
    const ditch=Math.abs(Math.sin((shift+13*Math.sin(shift/174))/34));
    const field=ss(168,123,Math.abs(t)+15*n)*ss(560,456,Math.abs(u))*
      ss(.565,.493,Math.hypot(u/946,v/352));
    const collector=ss(28,7,Math.abs(Math.abs(t)-124+7*n));
    const cut=Math.max(collector,ss(.52,.15,ditch+.06*g))*ss(8,21,Math.abs(t));
    const track=ss(16,5,Math.abs(t));
    return 54.08+1.02*n+.36*g+track*.92-cut*field*3.93+ss(.9,0,field)*(3+3*n);
  },true);
  // A lake platform of successive flooded quarry cuts. Their dry ribs
  // survive as twisting footways; the outer bank is a near level plain.
  patch(20020,712,1060,420,76,(u,v,n,g)=>{
    const q=v+.073*u+44*Math.sin(u/191)+34*n;
    const fade=ss(241,133,Math.abs(q)+33*n)*ss(719,536,Math.abs(u));
    const seam=Math.abs(Math.sin((u+v*.62+72*n+37*Math.sin(v/42))/71));
    const cut=ss(.12,.6,seam+g*.09)*ss(5,49,Math.abs(q-8)+9*g);
    const terrace=ss(142,197,q+65*n)*(7+6*g)+ss(-127,-225,q+n*36)*(11+9*n);
    return 78.1+terrace+1.84*n+g*.9+ss(.8,0,fade)*(6+21*n)-fade*cut*(9+6*n);
  });
  // A stranded outwash fan. Buried ice left depressions on both sides
  // of a winding gravel spine; two lobes share a narrow flooded neck.
  const kettles=[
    [-226,-77,92,46,.33,6],[-109,-53,78,61,-.29,9],[63,-101,69,43,.61,6],
    [208,-63,63,78,-.68,11],[-149,91,78,54,-.25,7],[65,92,119,57,.18,10],
    [240,117,42,26,-.49,3],
  ];
  patch(8670,-860,474,297,101,(u,v,n,g)=>{
    const bend=23*Math.sin(u/85)+9*Math.sin(u/31)+11*n;
    const spine=v-bend-6;
    const gravel=5.6*Math.exp(-spine*spine/337)*(1+.27*g);
    let bed=3.76+2.34*n+.81*g;
    for(const [x,z,w,d,a,depth] of kettles){
      // Meltwater followed the ice margin rather than a concentric rim.
      const dx=u-x+24*n+8*Math.sin(v*.051),c=Math.cos(a),s=Math.sin(a);
      const dz=v-z+15*g+12*Math.sin(u*.044+v*.013)+.0027*dx*dx;
      const r=Math.hypot((dx*c+dz*s)/w,(dz*c-dx*s)/d);
      bed=Math.min(bed,-depth+(depth+5)*ss(.06,1.35,r+.11*g)+.58*n);
    }
    // A breached collar joins the west pair below the water table.
    const neck=v+61-.27*(u+167)+6*Math.sin(u/13);
    bed=Math.min(bed,-2.65+ss(0,1,Math.hypot(neck/24,(u+167)/89))*7.8+.62*g);
    return 101+bed+gravel;
  });
  sculptBasins(patch);
}

// Build the inhabited bank in cross-section, from water to road to backland.
// No independent water levels on a floodplain. Leave the navigation channel,
// the towns, and the marked court on the quarry headland undisturbed.
function roadBanks(H:Float32Array,W:Float32Array){
  for(let i=0;i<NX;i++){
    const s=(i+.5)*DX;
    const run=(a:number,b:number,c:number,d:number)=>ss(a,b,s)*ss(d,c,s);
    const bay=run(44,408,2610,3010),fen=run(2860,3130,4030,4290)+run(4710,4940,5580,6010);
    const sand=run(13820,14330,15570,15984);
    const lake=run(17340,17760,18300,18600)+run(19705,20060,21000,21520);
    if(!bay&&!fen&&!lake&&!sand)continue;
    const {centre,width,level,road}=valley(s),bank=centre-width;
    const town=ss(168,311,Math.abs(s-1500));
    for(let j=0;j*DX-HW<bank+38;j++){
      const z=(j+.5)*DX-HW,k=i+j*NX;
      const inland=road-z,shore=bank-z;
      const f=sand?sand*ss(0,79,shore)*ss(-621,-460,z):
        (bay*town+fen+lake)*ss(-36,0,shore)*ss(553,299,inland)*ss(-670,-516,z+260*bay);
      if(!f)continue;
      const n=fbm(s,z,124,4,504),g=fbm(s,z,488,3,272);
      const edge=shore+n*32+g*6;
      const lane=1-ss(9,45,Math.abs(inland));
      let y:number;
      if(sand){
        // The road has been dug out where the tongues of sand crossed
        // it. A walker can take the shaded hollow or the rim of each cut.
        const base=10.5+2.4*Math.sin(s/241)+1.8*n+.25*g;
        const apron=ss(21,153,shore);
        y=mix(2,base+apron*(duneSection(s,z,'road').height+ss(80,273,inland)*8),apron);
        y=mix(y,13+2.1*Math.sin(s/193),ss(62,9,Math.abs(inland)));
      }else if(bay>fen&&bay>lake){
        // Narrow coves drowned between parallel benches. Leave an upper
        // walk and several ramps down to the lower strand.
        const cleft=Math.abs(Math.sin((s+inland*.43+22*n)/49));
        const pool=ss(.8,.21,cleft)*ss(116,51,edge);
        const terrace=edge+11*Math.sin(s/38);
        const ramp=ss(.43,.95,Math.sin((s+inland*.56)/68));
        const shelf=-4+5.25*ss(-10,8,edge)+2.18*ss(32,39,terrace)+
          4.8*mix(ss(71,81,terrace),ss(38,113,edge),ramp)-pool*6.4;
        const spur=ss(.67,.91,cleft)*ss(60,6,Math.abs(shore-26)+14*n);
        const rib=Math.sin((edge+19*Math.sin(s/47))/12);
        const stack=spur*(1.59+3.56*ss(-.67,-.23,rib)+1.48*ss(.53,.81,rib));
        const bluff=ss(25,37,inland+24*n)*(8+9*n)+ss(54,86,inland+68*n)*(12+17*n);
        const verge=ss(32,12,Math.abs(inland));
        y=mix(shelf+n*2+g*.8+bluff+stack,8.6+1.9*Math.sin(s/164),verge);
      }else if(fen>lake){
        // The raised towpath has a long borrow ditch on its land side.
        // The river side breaks into spits, with dry links to their tips.
        const channel=Math.abs(inland-72-19*Math.sin(s/65)+22*n);
        const cut=ss(26,5,channel)*ss(-.85,-.22,Math.sin(s/94));
        const finger=ss(-.5,.44,Math.sin((s+inland*.63+12*n)/26));
        const bed=ss(0,23,edge)*(1.12+finger*1.36)-1.34+ss(32,80,shore)*.75;
        const back=ss(94,280,inland)*(6+7*n+1.8*g);
        y=mix(bed+back-3.2*cut+.68*n+.28*g,3.68+.45*Math.sin(s/123),lane);
      }else{
        // A cold low shore: alternating fans of gravel, abandoned channels
        // and low terraces, cut diagonally by a pass to the water's edge.
        const wash=ss(.76,.11,Math.abs(Math.sin((s+shore*.71+22*n)/58)))*ss(114,59,shore);
        const fan=ss(-15,44,edge)*(6.8+2*n)+ss(49,115,edge)*6.4;
        const bench=ss(105,228,inland+83*n)*(23+33*n+7*g);
        y=mix(-2.5+fan+bench-8*wash+2.2*n+g,10.8+2.1*Math.cos(s/117),lane);
      }
      H[k]=mix(H[k],level+y,Math.min(1,f));
      W[k]=H[k]<level-.03?level:-100;
    }
  }
}
