// Pixel density is independent of the simulation and the DOM. Use the
// normal floor unless sustained missed frames actually need the reserve.
export function frameBudget(cssPixels:number,dpr:number){
  const limit=(ratio:number,pixels:number)=>Math.min(ratio,Math.sqrt(pixels/cssPixels))/dpr;
  // Aim above one sample per CSS pixel on Retina. A 30–40 fps
  // view is not an emergency. Bound total work on large monitors.
  return {
    start:Math.min(1,limit(1.30,1840000)),
    low:limit(dpr<=1 ? .96 : 1.06,1260000),
    normal:limit(dpr<=1 ? .98 : 1.18,1480000),
    high:Math.min(dpr<=1?1.15:.86,limit(Infinity,2600000))
  };
}

export class FrameMeter {
  private elapsed=0;
  private count=0;
  private slow=0;
  private overload=0;
  private calm=0;
  sample(dt:number,inReserve=false){
    // A slow foreground frame must not erase the preceding slow window.
    // Bound one hitch's influence and ignore long suspensions altogether.
    if(dt<=0||dt>.75){this.elapsed=this.count=this.slow=this.overload=this.calm=0;return;}
    this.elapsed+=Math.min(dt,.1);this.count++;
    if(this.elapsed<.4||this.elapsed<.95&&this.count>=this.elapsed*32)return;
    const fps=this.count/this.elapsed;
    this.elapsed=this.count=0;
    this.overload=fps<30?this.overload+1:0;
    this.slow=fps<35?this.slow+1:0;
    this.calm=fps>=(inReserve?39:51)?this.calm+1:0;
    // Once overload is confirmed, don't make a player stuck in the
    // teens wait two more windows for each of the remaining steps.
    if(this.slow>=2||this.overload>=3&&fps<22){
      this.slow=0;
      return {factor:Math.max(.92,Math.min(.96,Math.sqrt(fps/37))),reserve:this.overload>=2};
    }
    if(this.calm>=(inReserve?2:4)){
      this.calm=0;
      return {factor:1.06,reserve:false};
    }
  }
}
