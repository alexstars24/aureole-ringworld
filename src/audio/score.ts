import type { Voice } from './ensemble.ts';

// One choice per journey, never per region boundary. Time here is active
// listening time, not AudioContext time (which can advance in the menu).
export type Air='quay'|'upland'|'water'|'crossing';
export const bars=56;
export function programme(random=Math.random){
  let rest=32+random()*65,flight=0;
  const recent:Air[]=[];
  return {
    finish(tail=0){rest=tail+112+random()*143;},
    listen(dt:number,moving:boolean,gliding:boolean,waterside:boolean,upland:boolean):Air|null{
      flight=gliding?flight+dt:0;
      // Include time spent quietly watching; never start on a button edge.
      rest-=dt*(moving?1:.39);
      if(rest>0)return null;
      const preferred:Air=flight>5?'crossing':waterside?'water':upland?'upland':'quay';
      const options:Air[]=['water','upland','quay'];
      if(flight>5)options.push('crossing');
      const valid=options.filter(a=>!recent.includes(a));
      const choice=valid.includes(preferred)&&random()<.77?preferred:valid[Math.floor(random()*valid.length)];
      recent.unshift(choice);recent.length=Math.min(2,recent.length);
      rest=Infinity;
      return choice;
    }
  };
}

// Pitch, onset and duration in eighths. Leave room for breath between
// calls. Bring back the opening gesture after the change of scene.
const pickup:Record<Air,number[][]> = {
  water:[[69,3,1.8,65,5,.88],[62,0,4.2],[67,1,2,71,3,1.85],[72,0,3.88],
    [74,0,2.66,71,3,1.7,69,5,.86],[65,0,3.7],[64,1,1.9,67,3,1,64,4,1.5],[62,0,4.6]],
  crossing:[[],[57,2,3.5],[62,0,4.55,64,5,.88],[67,0,4.3],
    [71,2,1,74,3,2.75],[72,0,2.85,69,3,2.6],[64,0,4.6],[62,0,3.8]],
  upland:[[62,0,1.85,65,2,.92,69,3,2.65],[74,0,3.85,72,4,1.84],
    [71,0,1.84,69,2,.88,67,3,2.6],[64,0,3.8],[62,0,2.58,67,3,1.85,71,5,.86],
    [72,0,2.9,69,3,1.9,65,5,.88],[64,0,1.85,67,2,.86,69,3,2.3],[62,0,4]],
  quay:[[65,1,1.7,69,3,1.8,67,5,.85],[65,0,1.75,64,2,.93,62,3,2.3],
    [59,0,2.75,62,3,1.8,67,5,.83],[64,0,3.6],[67,1,1.82,71,3,2.58],
    [69,0,1.83,65,2,.82,60,3,2.88],[64,0,3.95,60,4,1.85],[62,0,4.2]],
};

// Regional airs in 6/8. Pairs are pitch and number of eighths, 0 a rest.
// A melody belongs to one player through a breath, not to a pitch range.
const tune=[ [69,2,72,1,74,3],[76,1,77,2,76,1,72,2],[74,2,69,2,67,2],[65,3,64,1,62,2],
 [62,1,65,1,69,1,72,2,74,1],[79,3,77,1,76,2],[72,1,74,2,69,1,67,2],[65,2,64,1,62,3] ];
// In the uplands the flute waits through the harp pickup.
const reply=[[0,1,65,1,69,2,72,2],[74,3,72,1,69,2],[67,2,70,1,74,2,72,1],[69,4,0,2],
 [0,1,72,1,74,1,77,2,76,1],[74,2,69,1,67,2,65,1],[64,2,67,1,69,2,64,1],[62,5,0,1]];

const water=[
  [76,3,74,3],[72,3,69,2,65,1],[67,3,69,2,72,1],[70,4,0,2],
  [77,3,76,2,74,1],[72,3,69,3],[64,3,67,2,64,1],[62,5,0,1],
];
// The sung recollection becomes an answer. Same E-D, C-A arrival;
// the second half descends into the clarinet's lower register.
const otherBank=[
  [76,4,74,2],[72,3,69,3],[67,2,72,4],[69,4,0,2],
  [65,4,64,2],[62,3,60,3],[64,2,65,4],[62,5,0,1],
];
const crossing=[
  [0,6],[0,1,69,3,74,2],[77,3,76,3],[74,4,0,2],
  [0,6],[0,1,69,3,72,2],[71,3,69,3],[62,5,0,1],
];
const turn=[
  [50,3,53,3],[52,3,55,3],[53,3,57,3],[57,4,0,2],
  [55,3,59,3],[60,3,55,3],[57,3,55,3],[52,4,0,2],
];
const close=[
  [69,3,65,3],[67,3,65,3],[62,4,0,2],[64,3,61,3],
  [62,5,0,1],[0,6],[0,6],[0,6],
];

// Bass and sustained inner line. Write the inversions, rather than
// stacking a fifth above every root regardless of the phrase.
const harmony={
  quay:    [[50,65],[41,60],[43,58],[38,57],[41,60],[48,60],[45,60],[38,57]],
  upland:  [[41,57],[50,65],[43,58],[46,65],[41,57],[43,58],[45,60],[38,57]],
  water:   [[50,65],[46,62],[48,64],[43,62],[46,62],[41,60],[45,60],[38,57]],
  answer:  [[50,65],[41,60],[48,64],[45,60],[41,57],[50,57],[48,55],[38,57]],
  crossing:[[38,57],[48,64],[46,62],[43,58],[41,60],[41,60],[43,62],[38,57]],
  turn:    [[38,57],[48,60],[50,62],[41,60],[43,62],[48,64],[45,60],[45,61]],
  close:   [[46,62],[41,60],[43,58],[45,57],[38,57],[38,53],[38,57],[38,50]],
};
const openings={
  quay:    [[41,60],[38,57],[43,59],[48,55],[43,62],[41,57],[45,57],[38,57]],
  upland:  [[38,57],[41,57],[43,62],[48,55],[43,62],[41,57],[45,60],[38,57]],
  water:   [[38,57],[38,53],[43,62],[48,55],[43,62],[41,57],[45,60],[38,57]],
  crossing:[[38,57],[41,60],[48,55],[43,59],[43,62],[41,57],[45,60],[38,57]],
};
const lines={quay:tune,upland:reply,water,crossing};
const contrast:Record<Air,Air>={quay:'upland',upland:'water',water:'quay',crossing:'upland'};
const arc=[.77,.88,1,.63,1.08,.95,.81,.6];
const seats={harp:-.34,cello:-.16,violin:.31,whistle:.09,reed:.16};
type Note=(pitch:number,time:number,duration:number,gain:number,voice:Voice,pan:number)=>void;

export function unfold(note:Note,at:number,bar:number,theme:Air,area:number){
  const section=Math.floor(bar/8),i=bar%8,air=section===3?contrast[theme]:theme;
  const opening=section===0||section===4,ending=section===6;
  const answer=section===5&&air==='water';
  // Borrow the neighbouring air, not its tempo. The departure region
  // sets one pulse through the whole piece until the closing ritardando.
  const pulse={
    crossing:.47,
    water:area===5?.424:area===7?.477:.456,
    upland:[.482,.37,.512,.431,.353,.46,.408,.5][area]??.46,
    quay:area===4?.328:area===0?.481:.415,
  }[theme];
  const beat=pulse*(ending?1+.042*i:1);
  const [root,inner]=(opening?openings[theme]:ending?harmony.close:section===2?harmony.turn:
    answer?harmony.answer:harmony[air])[i];
  const strength=ending?1-.106*i:arc[i]*[.78,1,.76,.94,.86,1.06,1][section];
  function play(voice:Voice,m:number,t:number,n:number,gain:number){
    if(m)note(m,at+beat*t,beat*n,gain*strength,voice,seats[voice]);
  }

  // Two dotted pulses, with a different amount of space under each
  // half-line. Leave the last notes of the cadence to the harp.
  if(!ending||i<6)play('cello',root,0,i%4===3?4.5:5.84,.041);
  play('harp',root+12,.025,3.45,.066);
  if(!ending||i<5){
    if(i%4!==3)play('harp',root+19,1.52,2.3,.036);
    if(section!==4)play('harp',inner+12,3.04,2.72,.052);
    if(section%2&&i%4<2)play('harp',inner,4.58,1.83,.033);
  }
  // The violin joins from inside the harmony, never as the exposed
  // lead. Hold a common tone over a barline instead of re-bowing it.
  if(section===1||section===3||section===5){
    const part=answer?harmony.answer:harmony[air];
    if(i%4!==3&&part[i-1]?.[1]!==inner){
      const tie=i%4<2&&part[i+1][1]===inner;
      play('violin',inner,1.21,tie?9.9:4.28,section===5?.028:.022);
    }
  }

  if(opening){
    // Bring the opening back as a harp response, not a high transposition.
    const voice=section===4?'harp':theme==='quay'?'reed':'whistle';
    const line=pickup[theme][i];
    for(let j=0;j<line.length;j+=3){
      const [pitch,t,n]=line.slice(j,j+3);
      const cut=section===0&&i===4&&t===3?.12:0;
      if(cut)play(voice,pitch+(pitch===71?1:2),t,cut,.039);
      play(voice,pitch,t+cut,n-cut,section===4?.091:t%3===0?.075:.062);
    }
  }else{
    const line=(ending?close:section===2?turn:answer?otherBank:lines[air])[i];
    const voice=section===2||answer||(air==='quay'&&!ending)?'reed':'whistle';
    let t=0;
    for(let j=0;j<line.length;j+=2){
      const pitch=line[j],n=line[j+1];
      // A little air before the next thought, not a gap after every note.
      const release=t+n===6&&i%4===3?.32:.055;
      const gain=t===0?.073:t===3?.065:.054;
      play(voice,pitch,t,n-release,gain);
      t+=n;
    }
  }
  return at+beat*6;
}
