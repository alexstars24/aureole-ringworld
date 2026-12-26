// Pixel density is independent of the simulation and the DOM. Use the
// normal floor unless sustained missed frames actually need the reserve.
export function frameBudget(cssPixels:number,dpr:number){
  const limit=(ratio:number,pixels:number)=>Math.min(ratio,Math.sqrt(pixels/cssPixels))/dpr;
  return {
    start:Math.min(1,limit(1.12,1360000)),
    low:limit(.70,580000),
    normal:limit(.92,1000000),
    high:Math.min(dpr<=1?1.15:.86,limit(Infinity,2600000))
  };
}

export class FrameMeter {
  private elapsed=0;
  private count=0;
  private slow=0;
  private calm=0;
  sample(dt:number,inReserve=false){
    // A background tab or a scene load is not a measure of GPU throughput.
    if(dt>.25){this.elapsed=this.count=this.slow=this.calm=0;return;}
    this.elapsed+=dt;this.count++;
    if(this.elapsed<.38||this.elapsed<.95&&this.count>=this.elapsed*39)return;
    const fps=this.count/this.elapsed;
    this.elapsed=this.count=0;
    this.slow=fps<49?this.slow+1:0;
    this.calm=fps>=(inReserve?49:57)?this.calm+1:0;
    if(fps<39||this.slow>=2){
      this.slow=0;
      return {factor:Math.max(.76,Math.min(.93,Math.sqrt(fps/49))),reserve:fps<39};
    }
    if(this.calm>=(inReserve?3:7)){
      this.calm=0;
      return {factor:1.06,reserve:false};
    }
  }
}
