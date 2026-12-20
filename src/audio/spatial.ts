import {R} from '../ring/const.ts';

export type Point={s:number;z:number;h:number};
export type Ear=Point & {yaw:number};

// Chord through the air, not the length of the path along the ground.
// Project onto camera right in the listener's tangent frame. A bird
// passing directly overhead crosses centre instead of swapping ears.
export function bearing(ear:Ear,source:Point){
  const a=(source.s-ear.s)/R,r=R-source.h;
  const along=r*Math.sin(a),across=source.z-ear.z;
  const up=R-ear.h-r*Math.cos(a);
  const dist=Math.hypot(along,across,up);
  const pan=(across*Math.cos(ear.yaw)-along*Math.sin(ear.yaw))/Math.max(1,dist);
  return {dist,pan};
}

// Each physical event owns one path, including delayed syllables and
// echoes. Follow the emitter until the sound ends, not until the next
// region loads. The score never enters this bus.
export function spatialBus(c:BaseAudioContext,target:AudioNode){
  const active=new Set<{end:number;move:()=>void}>();
  function track(position:()=>{dist:number;pan:number},end:number,level:(d:number)=>number){
    const air=c.createBiquadFilter(),gain=c.createGain(),pan=c.createStereoPanner();
    air.type='lowpass';air.Q.value=.35;
    air.connect(gain).connect(pan).connect(target);
    const move=(first=false)=>{
      const q=position();
      function follow(p:AudioParam,value:number){
        if(first)p.value=value;
        else p.setTargetAtTime(value,c.currentTime,.023);
      }
      follow(gain.gain,level(q.dist));
      follow(air.frequency,Math.min(.46*c.sampleRate,16000/(1+q.dist/52)));
      follow(pan.pan,Math.max(-1,Math.min(1,q.pan)));
    };
    move(true);
    active.add({end,move});
    return air;
  }
  function update(){
    for(const source of active){
      if(c.currentTime>=source.end)active.delete(source);
      else source.move();
    }
  }
  return {track,update};
}
