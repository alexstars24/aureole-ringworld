// Horizontal claims are for placement only, never camera or movement
// collision. Crowns can interleave, but a trunk cannot grow through a
// neighbouring stem or a later boulder. Index the full survey, not the
// visible cut: a rock must not reappear as a tree leaves a draw batch.
import {CIRC,HW} from './const.ts';
import {offset} from './country.ts';

const step=12, cols=CIRC/step;
type Root={s:number;z:number;low:number;high:number;r:number};
const key=(i:number,j:number)=>j*cols+((i%cols)+cols)%cols;
export class RootSites {
  private cells=new Map<number,Root[]>();
  private largest=0;
  clear(s:number,z:number,low:number,high:number,r:number){
    const reach=r+this.largest;
    for(let j=Math.floor((z+HW-reach)/step);j<=Math.floor((z+HW+reach)/step);j++){
      for(let i=Math.floor((s-reach)/step);i<=Math.floor((s+reach)/step);i++){
        const row=this.cells.get(key(i,j));
        if(!row)continue;
        for(const p of row){
          if(p.low>=high||p.high<=low)continue;
          if(offset(s-p.s)**2+(z-p.z)**2<(r+p.r)**2)return false;
        }
      }
    }
    return true;
  }
  reset(){
    this.cells.clear();
    this.largest=0;
  }
  claim(s:number,z:number,low:number,high:number,r:number){
    if(!this.clear(s,z,low,high,r))return false;
    this.reserve(s,z,low,high,r);
    return true;
  }
  reserve(s:number,z:number,low:number,high:number,r:number){
    const k=key(Math.floor(s/step),Math.floor((z+HW)/step));
    const bucket=this.cells.get(k);
    const root={s,z,low,high,r};
    if(bucket)bucket.push(root);
    else this.cells.set(k,[root]);
    this.largest=Math.max(this.largest,r);
  }
}
