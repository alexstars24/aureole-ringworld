import {CIRC,HW} from './const.ts';
import {sampleField,type WorldData} from './field.ts';
import {mulberry} from './noise.ts';

// A school feeds on the same circuit even while its mesh is absent. Check
// the entire box on the bake grid, not just the centre of a deep channel.
export function fishingGrounds(world:WorldData){
  const rand=mulberry(871903),sites:{s:number;z:number;water:number;phase:number;count:number}[]=[];
  function add(s:number,z:number){
    const water=sampleField(world.water,s,z);
    if(water-sampleField(world.height,s,z)<5||Math.abs(z)>HW-25)return false;
    for(let i=-16;i<=16;i+=4)for(let j=-16;j<=16;j+=4){
      if(Math.abs(sampleField(world.water,s+i,z+j)-water)>.12||
         water-sampleField(world.height,s+i,z+j)<4.5)return false;
    }
    sites.push({s,z,water,phase:rand()*Math.PI*2,count:7+Math.floor(rand()*10)});
    return true;
  }
  for(const [x,z] of [[13500,0],[1818,784],[20340,712],[7230,580]])add(x,z);
  for(let x=0;x<CIRC;x+=120)for(let y=-HW;y<HW;y+=120){
    for(let j=0;j<4;j++){
      const s=x+2+4*Math.floor(rand()*30),z=y+2+4*Math.floor(rand()*30);
      if(add(s,z))break;
    }
  }
  return sites;
}

type School=ReturnType<typeof fishingGrounds>[number];
export function fishAt(q:School,i:number,time:number){
  const p=q.phase+2.4*i,a=time*(.168+.025*Math.cos(q.phase))+q.phase+i*.064;
  const x=5.54+1.52*Math.sin(p),y=4.62+1.74*Math.cos(p);
  return {s:q.s+x*Math.cos(a),z:q.z+y*Math.sin(a),f:Math.atan2(y*Math.cos(a),-x*Math.sin(a)),
    h:q.water-1.68+.54*Math.sin(p*3.7)+.28*Math.sin(time*.7+p),phase:p,size:.92+.18*Math.sin(p*7.3)};
}
