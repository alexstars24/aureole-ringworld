// Wordless calls. A changing glottal pulse feeds three moving resonances.
// The same seed sets register and tract length on every visit; the phrase
// changes stress, vowel and the air between syllables, not the speaker.
import {utterance,type Phrase} from '../ring/conversation.ts';

const vowels=[
  [335,925,2180], [672,1090,2460], [809,1425,2610],
  [543,1900,2580], [355,2230,2890], [462,1350,2310],
];
const phrases:Record<Phrase,number[][]>={
  // Fraction of the call, vowel, pitch in semitones, strength.
  hello:[[.44,1,0,.67],[.56,3,3,1]],
  call:[[.35,3,2,.76],[.23,0,-1,.53],[.42,2,4,1]],
  reply:[[.52,2,2,1],[.48,0,-2,.58]],
  aside:[[1,0,-1,.73]],
  say:[[.24,1,1,.76],[.31,3,3,1],[.19,5,0,.59],[.26,2,-2,.73]],
};
export function voices(c:BaseAudioContext,bed:AudioNode,noise:AudioBuffer){
  const pulse=new Float32Array(41);
  for(let i=1;i<pulse.length;i++)pulse[i]=(1+.42*Math.cos(i*2.1+.8))/(i**.93*(1+(i/21)**2));
  const source=c.createPeriodicWave(new Float32Array(pulse.length),pulse);
  return (kind:Phrase,seed:number,turn:number,volume:number,pan:number,wall:boolean)=>{
    const t=c.currentTime+.009,end=t+utterance[kind],base=106+seed*95;
    const size=.94+.18*seed+.037*Math.cos(seed*64),pattern=phrases[kind];
    const larynx=c.createOscillator(),air=c.createBufferSource(),hiss=c.createGain();
    air.buffer=noise;larynx.setPeriodicWave(source);
    const mix=c.createGain(),voice=c.createGain(),stereo=c.createStereoPanner();
    larynx.connect(mix);air.connect(hiss).connect(mix);
    const bands=[4.1,7.5,10].map((q,i)=>{
      const band=c.createBiquadFilter(),gain=c.createGain();
      band.type='bandpass';band.Q.value=q;gain.gain.value=[1,.64,.33][i]*(wall&&i>0?.18:1);
      band.frequency.setValueAtTime([276,1250,2390][i]*size,t);
      mix.connect(band).connect(gain).connect(voice);
      return band.frequency;
    });
    stereo.pan.value=pan;voice.connect(stereo).connect(bed);
    let at=t;
    const pitch=larynx.frequency,stress=voice.gain;
    pitch.setValueAtTime(base*.94,t);stress.setValueAtTime(0,t);hiss.gain.setValueAtTime(.022,t);
    for(const [i,[part,index,step,level]] of pattern.entries()){
      const d=part*utterance[kind],last=i===pattern.length-1;
      const colour=Math.sin(turn*1.79+i*3.52+seed*5);
      const hz=base*2**((step+colour*.95)/12);
      const vowel=vowels[(index+(colour>.43?1:0))%vowels.length];
      const close=last&&kind!=='call'&&kind!=='hello';
      for(const [j,f] of bands.entries()){
        f.linearRampToValueAtTime(vowel[j]*size,at+.31*d);
        f.linearRampToValueAtTime((close?[275,930,2132][j]:vowel[j]*(1+.065*colour))*size,at+.98*d);
      }
      pitch.linearRampToValueAtTime(hz*(last&&kind==='call'?.931:1.044),at+.28*d);
      pitch.linearRampToValueAtTime(hz*(last&&kind==='call'?1.08:close?.85:.95),at+.93*d);
      hiss.gain.linearRampToValueAtTime(i%2?.23:.119,at+.086*d);
      hiss.gain.linearRampToValueAtTime(.016,at+.28*d);
      hiss.gain.linearRampToValueAtTime(last?.116:.054,at+.91*d);
      stress.linearRampToValueAtTime(volume*level,at+.29*d);
      stress.linearRampToValueAtTime(volume*level*.73,at+.6*d);
      stress.linearRampToValueAtTime(last?0:.066*volume,at+d);
      at+=d;
    }
    larynx.start(t);larynx.stop(end+.008);air.start(t,seed*2,utterance[kind]+.01);
  };
}
