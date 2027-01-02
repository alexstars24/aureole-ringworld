// Cedar Vale. Resolve drainage inside the two watersheds before any
// street is graded. All distances, including diagonal steps, are metres.
import {DX,HW,NX,NZ} from '../../src/ring/const.ts';
import {fbm,ss} from '../../src/ring/noise.ts';
import {skid,haul} from '../../src/ring/habitats.ts';
import {seats,type valley} from '../../src/ring/country.ts';

// Flood inland from the outlets. Each node gets an earlier, downstream
// parent even in a closed bowl. Reverse visitation gives catchment area.
export function drainage(bed:Float32Array,outlets:Uint8Array,width:number){
  const n=bed.length,order=new Int32Array(n),heap=new Int32Array(n);
  const parent=new Int32Array(n).fill(-1),spill=bed.slice(),area=new Float32Array(n).fill(1);
  let count=0;
  function add(i:number,p:number){
    parent[i]=p;
    if(i!==p)spill[i]=Math.max(bed[i],spill[p]+.004);
    let k=count++;
    while(k>0){
      const prev=(k-1)>>1;
      if(spill[heap[prev]]<=spill[i])break;
      heap[k]=heap[prev];k=prev;
    }
    heap[k]=i;
  }
  for(let i=0;i<n;i++)if(outlets[i])add(i,i);
  if(!count)throw new Error('Missing drainage outlet');
  for(let t=0;t<n;t++){
    const i=order[t]=heap[0],tail=heap[--count];
    let k=0;
    while(2*k+1<count){
      let child=2*k+1;
      if(child+1<count&&spill[heap[child+1]]<spill[heap[child]])child++;
      if(spill[tail]<=spill[heap[child]])break;
      heap[k]=heap[child];k=child;
    }
    heap[k]=tail;
    const x=i%width;
    for(let dz=-width;dz<=width;dz+=width)for(let dx=-1;dx<=1;dx++){
      const j=i+dz+dx;
      if(j>=0&&j<n&&x+dx>=0&&x+dx<width&&parent[j]<0)add(j,i);
    }
  }
  for(let t=n-1;t>=0;t--){
    const i=order[t];
    if(parent[i]!==i)area[parent[i]]+=area[i];
  }
  return {order,parent,area};
}

export function cedarBasin(H:Float32Array,rivers:ReturnType<typeof valley>[]){
  const left=5760/DX,width=3360/DX,n=width*NZ;
  const bed=new Float32Array(n),rock=bed.slice(),weight=bed.slice(),outlets=new Uint8Array(n);
  const town=seats[2];
  for(let x=0;x<width;x++){
    const s=(left+x+.5)*DX,v=rivers[left+x],a=rivers[left+x-13],b=rivers[left+x+13];
    const bend=Math.tanh((a.centre+b.centre-2*v.centre)/11);
    const extent=ss(5900,6640,s)*ss(8960,8020,s);
    for(let y=0;y<NZ;y++){
      const i=y*width+x,k=y*NX+x+left,z=(y+.5)*DX-HW;
      const face=z-v.centre,d=Math.abs(face)-v.width,side=Math.sign(face);
      const old=H[k];
      if(d< -9){outlets[i]=1;bed[i]=v.level;continue;}
      const grain=fbm(s,z,246,3,3409),fold=fbm(s+.36*z,z*.48,67,4,3410);
      const rib=fbm(s+.25*z+48*fold,z*.57,146,3,3412);
      const hard=rock[i]=ss(-.24,.29,fold+.46*rib+.11*grain);
      const rise=ss(5,310,d),back=ss(220,920,d);
      const ridge=rise*(6+22*hard+12*rib)+back*(23+68*hard+19*fold);
      const headwall=ss(.56,.84,hard+.18*grain)*ss(52,360,d)*(13+25*back);
      // The outside bank rises straight into the bluff. On the inside
      // a shelf curves downriver, locally burying the old waterline.
      const lee=ss(-.55,.64,side*bend+.57*fold+.26*grain);
      const shelf=lee*(15+17*ss(-.26,.27,rib));
      const run=d+(grain*11+rib*9+lee*6-2)*ss(-9,2,d);
      const base=Math.max(.08,.74+.12*run)+ss(1,27,run-shelf)*(4.5+3*fold);
      const toe=Math.max(-2.8,run*(.26-.18*lee)+.11+.4*grain);
      const bank=toe+ss(3,24,run-shelf)*(base-toe);
      // A broad floodplain at the western reach narrows at the spurs.
      // Keep the logging trail on a saddle through the high bank.
      const spur=ss(135,305,d+94*fold+44*rib);
      const high=Math.max(0,old-v.level)*.56+(ridge+headwall)*(.12+.73*spur)+2*grain+2*rib;
      const faceH=bank+ss(20,98,d)*(high-bank);
      bed[i]=v.level+faceH;
      if(bed[i]<=v.level&&d<7)outlets[i]=1;
      const lane=ss(8,66,Math.abs(z-skid(s)))*ss(4,56,Math.abs(z-v.road));
      const track=1-ss(-772,-654,z)*ss(-323,-387,z)*ss(86,13,Math.abs(s-haul(z)));
      const edge=ss(1197,1060,Math.abs(z))*ss(-9,0,d);
      const clear=ss(119,220,Math.hypot(s-town.s,z-town.z));
      const meadow=ss(6080,7090,s)*ss(8590,7810,s);
      const belt=ss(33,115,d)*(1-ss(131,313,d+48*fold));
      weight[i]=extent*edge*lane*track*clear*(1-belt*(.87-.38*meadow));
    }
  }
  const {order,parent,area}=drainage(bed,outlets,width);
  // Integrate the equilibrium channel profile inland. Large streams cut
  // a lower grade, resistant ribs hold a steeper head. Limit the breach
  // at each saddle and relax adjoining scree towards that channel.
  const cut=bed.slice();
  for(const i of order){
    const p=parent[i];if(i===p)continue;
    const delta=Math.abs(p-i),step=DX*(delta===1||delta===width?1:Math.SQRT2);
    const slope=(.39+.86*rock[i])*Math.pow(area[i],-.39);
    const floor=rivers[left+i%width].level+.29;
    cut[i]=Math.max(floor,bed[i]-12-42*rock[i],Math.min(bed[i],cut[p]+slope*step));
  }
  let current=cut,next=bed.slice();
  for(let pass=0;pass<12;pass++){
    for(let i=width+1;i<n-width-1;i++){
      if(outlets[i]||i%width===0||i%width===width-1)continue;
      const low=Math.min(current[i-1],current[i+1],current[i-width],current[i+width]);
      const mean=(current[i-1]+current[i+1]+current[i-width]+current[i+width])*.25;
      const limit=low+DX*(.43+rock[i]*.78);
      const loose=(1-ss(4,95,area[i]))*(.44-.25*rock[i]);
      next[i]=Math.max(rivers[left+i%width].level+.19,Math.min(limit,current[i]+(mean-current[i])*loose));
    }
    [current,next]=[next,current];
  }
  for(let i=0;i<n;i++)if(weight[i]){
    const k=Math.floor(i/width)*NX+left+i%width;
    H[k]+=weight[i]*(current[i]-H[k]);
  }
}
