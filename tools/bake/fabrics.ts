// Original seamless relief plates, in wind space. A plate describes the
// way a material gathers, not a photograph of the individual grains.
// Run node tools/bake/fabrics.ts to rebuild the small game assets.
import sharp from 'sharp';
import { windDeposit, windSurvey } from '../../src/ring/dunes.ts';
import { hash, mulberry, ss } from '../../src/ring/noise.ts';

const N=512;
const wrap=(x:number)=>x&(N-1);
const at=(x:number,y:number)=>wrap(y)*N+wrap(x);
const field=()=>new Float32Array(N*N);
const byte=(v:number)=>Math.round(Math.max(0,Math.min(255,127.5+v)));
const roll=(q:number)=>q*q*q*(q*(q*6-15)+10);
// Independent periods across and along the wind. Only lattice addresses
// wrap, so differentiation across a tile edge has no special case.
function noise(seed:number,x:number,y:number,m:number,n=m){
  // Integer shear closes both boundaries. Each frequency has its own
  // basis: decouple the fine grains from the axes of the large eddies.
  const A=Math.round(m*.34),B=Math.round(n*.29)*(seed%2?1:-1),period=m*n-A*B;
  const u=(x*m+y*A)/N,v=(y*n+x*B)/N,i=Math.floor(u),j=Math.floor(v);
  const P=(a:number,b:number)=>{
    const u=(a*n-b*A),v=b*m-a*B;
    return hash((u+period*4)%period,(v+period*4)%period,seed)/2147483648-1;
  };
  const s=roll(u-i),t=roll(v-j);
  return ((1-s)*P(i,j)+s*P(i+1,j))*(1-t)+((1-s)*P(i,j+1)+s*P(i+1,j+1))*t;
}

type Stamp=(x:number,y:number,k:number)=>[number,number];
async function plate(kind:'wind'|'firn'|'lea'|'shards'|'blades',seed:number){
  const random=mulberry(seed),h=field(),dye=field();
  // Scatter in families without a regular cell centre. x runs downwind.
  function sow(n:number,size:number,aspect:number,turn:number,brush:Stamp){
    for(let b=0;b<n;b++){
      const rx=2+size*(.21+.79*random()**2),ry=rx*aspect*(.63+.89*random());
      const cx=random()*N,cy=random()*N;
      // Neighbouring blades lie together. Keep the prevailing bend
      // periodic so a tile boundary never turns an entire stand.
      const lay=kind==='blades'?noise(seed+74,cx,cy,6,8)*1.93:0;
      const angle=turn*(random()-.5)+lay;
      const u=Math.cos(angle),v=Math.sin(angle),k=random();
      const l=Math.abs(rx*u)+Math.abs(ry*v),f=Math.abs(rx*v)+Math.abs(ry*u);
      for(let j=Math.ceil(cy-f);j<=cy+f;j++)for(let i=Math.ceil(cx-l);i<=cx+l;i++){
        const x=((i-cx)*u+(j-cy)*v)/rx,y=((j-cy)*u-(i-cx)*v)/ry;
        if(Math.abs(x)>=1||Math.abs(y)>=1)continue;
        const [lift,tint]=brush(x,y,k),a=at(i,j);
        const w=ss(1,.79,Math.max(Math.abs(x),Math.abs(y)));
        h[a]+=lift*w;dye[a]+=tint*w;
      }
    }
  }
  if(kind==='wind'){
    // Short, curved ripples split and overlap. Keep fine pigment
    // parallel to their brinks instead of crossing the relief with
    // a second set of long lines at right angles.
    const lip:Stamp=(x,y,k)=>{
      const a=Math.abs(y),f=ss(.96,.29,a);
      const d=x+.17-y*y*(.27+k*.34)+.083*Math.sin(6*y+19*k);
      const r=ss(-.54,0,d)*ss(.12+.21*k,0,d)*f;
      return [r*(.41+.71*k),(r*(.42+k)-.23*ss(.36,0,Math.abs(d+.36))*f)];
    };
    sow(510,18,1.42,.69,lip);
    sow(2600,6,1.7,.87,lip);
  }else if(kind==='firn'){
    // Sheltered snow tails and the abrupt lip of the crust they overlap.
    const tail:Stamp=(x,y,k)=>{
      const feather=ss(.98,.26,Math.abs(x)),w=.13+.44*(1-x);
      const a=Math.abs(y+x*x*.42-.2*k);
      const pad=ss(w+.07,w*.53,a)*feather;
      return [pad*(.21+.86*k),pad*(.34+.58*k)-ss(.18,0,Math.abs(a-w))*feather*.49];
    };
    sow(620,51,.28,.42,tail);
    sow(2000,14,.47,.65,tail);
  }else if(kind==='blades'){
    // The basal leaves share the 1.84 m field. Separate this short
    // layer from the 29 m and 173 m clump surveys. A blade tapers,
    // bends across its neighbours and lightens towards the free end.
    const ribbon:Stamp=(x,y,k)=>{
      const u=.5+.5*x;
      const rib=y+(k-.5)*1.69*(1-x*x);
      const width=.44*(1-u*u)+.045;
      const face=ss(width+.17,width-.16,Math.abs(rib));
      const tip=ss(0,.43,u);
      const height=face*(.46+tip*.63)*(1-.36*Math.abs(rib));
      return [height,face*(.48*k+.96*u+.32*rib)-.21*ss(.35,0,Math.abs(rib)-width)];
    };
    sow(9600,12,.219,1.47,ribbon);
    sow(6300,7,.256,3.9,ribbon);
  }else if(kind==='lea'){
    // Spreading clumps leave gaps beneath their higher, more ochre heads.
    const tuft:Stamp=(x,y,k)=>{
      const r=Math.hypot(x,y+.17*Math.sin(x*5+4*k));
      const c=ss(.91,.22,r)*(.24+.77*k);
      return [c,c*(1.88*k-.3)-ss(.26,0,Math.abs(r-.72))*.16];
    };
    sow(3500,11,.59,2.3,tuft);
    sow(19000,4,.67,2.1,tuft);
  }else{
    // Overlapping broken stone, in a common strike but with different dips.
    const chip:Stamp=(x,y,k)=>{
      const cut=Math.max(Math.abs(x+y*.19),Math.abs(y-x*k*.39),Math.abs(x+y)*.74);
      const a=ss(.94,.67,cut);
      return [a*(.53+.74*k-.26*y),a*(1.34*k-.19)-.26*ss(.19,0,Math.abs(cut-.77))];
    };
    sow(2200,14,.52,1.86,chip);
    sow(14500,5,.63,3.6,chip);
  }
  const flows=kind==='wind'||kind==='firn';
  const H=field(),V=field();
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const k=at(x,y);
    if(kind==='blades'){
      // Preserve the narrow tip and its paired slopes through the bake.
      H[k]=h[k];V[k]=dye[k];continue;
    }
    const a=noise(8,x,y,7,11),b=noise(13,x,y,17,27);
    const u=x+a*8+b*3+noise(569,x,y,51)*1.5,v=y+noise(31,x,y,9)*9+noise(16,x,y,48)*1.7;
    const i=Math.floor(u),j=Math.floor(v),dx=u-i,dz=v-j;
    const read=(f:Float32Array)=>(f[at(i,j)]*(1-dx)+f[at(i+1,j)]*dx)*(1-dz)
      +(f[at(i,j+1)]*(1-dx)+f[at(i+1,j+1)]*dx)*dz;
    const flake=noise(seed+29,x,y,229),cover=.62+.38*noise(seed+5,x,y,9,14);
    if(kind==='wind'){
      const ridge=noise(seed,u,v,57,29),dust=noise(seed+19,u,v,154,118);
      H[k]=read(h)*cover+.101*ridge+.127*dust+.077*flake;
      V[k]=read(dye)*cover+.129*ridge+.155*dust+.122*flake;
      continue;
    }
    const track=noise(seed,u,v,flows?9:21,flows?64:35);
    const thin=noise(seed+15,u,v,flows?34:105,flows?188:161);
    H[k]=read(h)*cover+.29*a+.18*track+.087*thin+.05*flake;
    V[k]=read(dye)*cover+.32*a+.16*b+.28*track+.14*thin+.11*flake;
  }
  // Separate pigment from illumination BEFORE making mips. Each stamp
  // used to carry its own cloud of dark dye at all three world scales.
  // Retain the full height field, but only the local pigment residual.
  // Two wrapped separable box passes give a tent with no tile boundary.
  const tmp=field(),low=V.slice(),radius=kind==='wind'?6:4;
  for(let pass=0;pass<2;pass++){
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      let v=0;
      for(let d=-radius;d<=radius;d++)v+=low[at(x+d,y)];
      tmp[at(x,y)]=v/(2*radius+1);
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      let v=0;
      for(let d=-radius;d<=radius;d++)v+=tmp[at(x,y+d)];
      low[at(x,y)]=v/(2*radius+1);
    }
  }
  for(let i=0;i<V.length;i++)V[i]-=low[i];
  // The filtered mean of each channel is neutral. The slope of the same
  // raised material catches a low sun from either direction.
  const mean=V.reduce((a,b)=>a+b,0)/V.length;
  const rms=Math.sqrt(V.reduce((a,b)=>a+(b-mean)**2,0)/V.length);
  const slopes=field();
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)
    slopes[at(x,y)]=Math.hypot(H[at(x-1,y)]-H[at(x+1,y)],H[at(x,y-1)]-H[at(x,y+1)]);
  const scale=51/Math.sqrt(slopes.reduce((a,b)=>a+b*b,0)/slopes.length);
  const data=Buffer.alloc(N*N*3);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const k=at(x,y);
    data[3*k]=byte((H[at(x-1,y)]-H[at(x+1,y)])*scale);
    data[3*k+1]=byte((H[at(x,y-1)]-H[at(x,y+1)])*scale);
    data[3*k+2]=byte((V[k]-mean)*40/rms);
  }
  const out=await sharp(data,{raw:{width:N,height:N,channels:3}})
    .jpeg({quality:92,chromaSubsampling:'4:4:4',mozjpeg:true}).toFile('src/assets/ground/'+kind+'_bed.jpg');
  console.log(kind,out.size);
}

for(const [i,k] of (['wind','firn','lea','shards','blades'] as const).entries())await plate(k,214+i*93);

// An absolute survey of loose sand, mobile faces and red outcrop. Read
// the same fields as the scattered rocks. No screen- or camera-space noise.
const sand=Buffer.alloc(N*N*3);
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const s=windSurvey.s+windSurvey.length*(x+.5)/N;
  const z=windSurvey.z+windSurvey.width*(y+.5)/N;
  const {wind,bare,mobile}=windDeposit(s,z);
  const k=3*at(x,y);
  sand[k]=Math.round(255*wind);
  sand[k+1]=Math.round(255*mobile);
  sand[k+2]=Math.round(255*bare*wind);
}
const survey=await sharp(sand,{raw:{width:N,height:N,channels:3}})
  .png().toFile('src/assets/ground/wind_survey.png');
console.log('survey',survey.size);
