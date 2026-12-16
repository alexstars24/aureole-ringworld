// Eight two-colour woven panels. One dye mask in the existing building atlas:
// red = flax, green = ochre, blue = variation of the ground yarn. Coordinates
// run down the cloth, so there is no image decoder or font dependency.
import { type Builder, CLOTH } from './masonry-kit.ts';
import { mulberry } from '../ring/noise.ts';

export const WEAVE=CLOTH+8, RUNNER=CLOTH+16;
export const threads=[
  [.038,.147,.205],[.285,.106,.025],[.046,.135,.083],[.244,.05,.047],
  [.033,.073,.165],[.034,.157,.143],[.175,.09,.126],[.085,.155,.11]
];
export function patternSheet(){
  const ctx=new OffscreenCanvas(768,768).getContext('2d',{willReadFrequently:true})!;
  const flax='#ff0000',brass='#00ff00',indigo='#0000cc';
  const fill=(d:string,c=flax)=>{ctx.fillStyle=c;ctx.fill(new Path2D(d));};
  const line=(d:string,w=3,c=brass)=>{ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke(new Path2D(d));};
  function diamond(x:number,y:number,r:number,c=brass){fill(`M${x-r} ${y}l${r} ${-r} ${r} ${r} ${-r} ${r}Z`,c);}
  for(let area=0;area<8;area++){
    ctx.save();ctx.translate(192*(area%4),384*(area>>2));
    ctx.fillStyle=indigo;ctx.fillRect(0,0,192,384);
    line('M12 12H180V372H12ZM19 19H173V365H19Z',2);
    for(let i=0;i<9;i++)for(const y of [37,347])diamond(32+i*16,y,i%2?3:6,i%2?flax:brass);
    for(const y of [54,330])line(`M19 ${y}h154`,4,flax);
    line('M26 190V125L96 67L166 125V258L96 317L26 258V190Z',2);
    for(const k of [-1,1])for(const j of [-1,1]){
      diamond(96+k*48,192+j*109,7);diamond(96+k*61,192+j*121,4,flax);
    }
    diamond(96,97,8,flax);diamond(96,286,8,flax);
    switch(area){
      case 0: // Boat bell, yoke and clapper
        line('M47 137H145M62 127H130M96 115V148',6);
        fill('M41 223L57 207L64 164Q96 128 128 164L135 207L151 223Z');
        line('M63 201H129M65 171H127',5,indigo);
        line('M41 231H151M47 245L63 252L80 245M112 245L129 252L145 245',5);diamond(96,244,10);break;
      case 1: // A sheaf tied below three ears
        for(const i of [-1,0,1]){
          ctx.save();ctx.translate(96,239);ctx.rotate(i*.36);line('M0 25V-109',4,flax);
          for(let y=-55;y>=-99;y-=15)for(const k of [-1,1])fill(`M0 ${y}l${13*k} -12v-13L0 ${y-8}Z`,brass);
          ctx.restore();
        }
        line('M73 224L119 236M73 236L119 224',6);break;
      case 2: // A cedar with a forked root
        for(let j=0;j<4;j++){
          const y=122+25*j,b=26+j*10;
          fill(`M96 ${y}l${b} 37 -${b} -11 -${b} 11Z`,j%2?brass:flax);
        }
        line('M96 221V252M64 265L96 249L128 265M96 245V273',6,flax);break;
      case 3: // Double spiral horns and the blaze between them
        for(let k=0;k<2;k++){
          ctx.save();if(k){ctx.translate(192,0);ctx.scale(-1,1);}
          line('M86 177C71 126 31 157 42 190C51 210 74 201 68 185Q62 175 56 188',9);
          fill('M96 175L69 166L85 231L96 246Z');diamond(86,198,5,indigo);ctx.restore();
        }
        diamond(96,245,7);break;
      case 4: // An inhabited bridge above three courses of water
        fill('M39 201V181H153V201H139C139 179 107 179 107 201H85C85 179 53 179 53 201Z');
        for(const x of [50,86,122])fill(`M${x} 175v-26l10 -18 10 18v26Z`,brass);
        for(let y=214;y<=246;y+=16)line(`M41 ${y}l18 6 18 -6 18 6 18 -6 18 6 18 -6`,4,y===230?brass:flax);break;
      case 5: // Water spilling over a stepped weir
        for(let i=-3;i<=3;i++){
          const x=96+i*16,y=132+Math.abs(i)*14;
          line(`M${x} ${y}V220l${i*2} 12`,7,i%2?flax:brass);
        }
        line('M46 241H146M60 252H132M78 263H114',4,flax);break;
      case 6: // Quarry face and jointed foundation
        fill('M36 204L72 145L90 169L112 125L157 204Z');
        fill('M57 198L72 178L87 198ZM88 198L113 151L137 198Z',indigo);
        for(let j=0;j<3;j++)for(let i=0;i<4-j;i++)line(`M${43+14*j+i*27} ${216+j*15}h22`,9);break;
      case 7: // Two sails in the reeds
        fill('M93 122L48 208H93ZM104 150L145 205H104Z');
        fill('M37 215H155L132 235H60Z',brass);line('M58 249H134M80 261H112',4,flax);break;
    }
    ctx.restore();
  }
  const bytes=ctx.getImageData(0,0,768,768).data,rand=mulberry(415);
  // The fourth channel holds a continuous floor repeat. Reuse this canvas
  // and the same filtered lookup as the pennants, including at grazing angles.
  ctx.fillStyle='#1a1a1a';ctx.fillRect(0,0,768,768);
  const sand='#c5c5c5',ochre='#818181',ink='#151515';
  for(const side of [-1,1]){
    ctx.save();ctx.translate(384,0);ctx.scale(side,1);
    for(const [x,w] of [[292,4],[301,2],[355,7],[369,3]])line(`M${x} 0V768`,w,sand);
    for(let i=0;i<16;i++){
      const y=24+i*48;
      diamond(328,y,19,ochre);diamond(328,y,10,ink);diamond(328,y,4,sand);
      diamond(275,y,5,ochre);
    }
    for(const y of [96,672]){
      diamond(185,y,66,'#494949');diamond(185,y,55,ink);
      diamond(185,y,32,ochre);diamond(185,y,21,ink);diamond(185,y,11,sand);
    }
    ctx.restore();
  }
  ctx.save();ctx.translate(384,384);ctx.scale(1,1.21);
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4);
    line('M-92 -195L0 -270L92 -195',6,ochre);
    fill('M0 -202L57 -125L0 -62L-57 -125Z','#585858');
    fill('M0 -178L34 -125L0 -89L-34 -125Z',ink);
    diamond(0,-126,14,ochre);diamond(0,-228,9,sand);
  }
  diamond(0,0,56,sand);diamond(0,0,44,ink);diamond(0,0,25,ochre);
  ctx.restore();
  const floor=ctx.getImageData(0,0,768,768).data;
  for(let i=0;i<bytes.length;i+=4){
    const grain=.86+rand()*.12+(Math.floor(i/3072)%2)*.055;
    for(let k=0;k<3;k++)bytes[i+k]*=grain;
    bytes[i+3]=floor[i]*grain+rand()*14;
  }
  return bytes;
}

export function weaveUV(area:number,u:number,t:number){
  return [(area%4+(4+184*u)/192)/4,((area>>2)+(4+376*t)/384)/2];
}

// A single continuous design across folded strips. The top corners sit on
// the rail; the longer central threads hang lower under their own weight.
export function hanging(B:Builder,x:number,top:number,z:number,w:number,h:number,area:number,
  dye=threads[area],dx=1,dz=0){
  const count=12, sag=Math.min(.09,h*.04),fold=Math.min(.042,w*.028);
  const point=(i:number,t:number)=>{
    const u=i/count,along=(u-.5)*w,depth=fold*Math.sin(i*1.93)*(.58+t*.42);
    return [x+dx*along-dz*depth,top-t*h-sag*4*u*(1-u),z+dz*along+dx*depth];
  };
  const uv=(i:number,t:number)=>weaveUV(area,i/count,t);
  for(let i=0;i<count;i++){
    const a=point(i,0),b=point(i+1,0),X=b[0]-a[0],Z=b[2]-a[2],len=Math.hypot(X,Z);
    B.quad([a,point(i,1),point(i+1,1),b],[uv(i,0),uv(i,1),uv(i+1,1),uv(i+1,0)],[-Z/len,0,X/len],
      dye.map(v=>v*(.89+.11*Math.cos(i*1.93))),WEAVE);
  }
}
