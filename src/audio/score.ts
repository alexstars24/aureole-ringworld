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

// Across the Water: concert pitch, written eighths, relative peak.
// Keep the flute's pitches editable. The quick E–D follows a leaning F;
// the clarinet grows out of the A–D pickup in its own register.
const water=[
  [0,1,0, 76,3,.68, 74,2,.84], [72,2,.93, 69,3,.82, 65,1,.62],
  [67,3,.78, 69,1.5,.92, 72,1.5,1], [70,5,.77, 0,1,0],
  [77,4,1.17, 76,1.5,.93, 74,.5,.74], [72,2,.88, 69,4,.76],
  [64,2,.57, 67,1,.75, 64,3,.64], [62,5,.51, 0,1,0],
];
const otherBank=[
  [0,2,0, 57,1,.6, 62,3,.82], [65,3,1, 64,1,.79, 62,2,.76],
  [60,2,.68, 62,1,.8, 64,3,.94], [62,4,.72, 0,2,0],
  [65,2,.81, 67,1,.93, 69,3,1.08], [67,3,.91, 62,1,.76, 59,2,.68],
  [60,3,.68, 64,1,.78, 60,2,.6], [62,5,.53, 0,1,0],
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
  quay:    [[50,65],[41,60],[43,59],[38,57],[41,60],[48,60],[45,60],[38,57]],
  upland:  [[41,57],[50,65],[43,58],[46,65],[41,57],[43,58],[45,60],[38,57]],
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
const lines={quay:tune,upland:reply,crossing};
const contrast:Record<Air,Air>={quay:'upland',upland:'water',water:'quay',crossing:'upland'};
const arc=[.77,.88,1,.63,1.08,.95,.81,.6];
const seats={harp:-.34,cello:-.16,violin:.31,whistle:.09,reed:.16};
type Note=(pitch:number,time:number,duration:number,gain:number,voice:Voice,pan:number,taper?:boolean)=>void;

// Give time back at each breath. All parts follow the same inflection;
// each group of four measures still occupies four ordinary bars.
const breath=[1.04,.94,.93,1.09, 1.05,.93,.94,1.08];
function riverPhrase(note:Note,at:number,pulse:number,i:number,answer:boolean){
  const beat=pulse*breath[i],voice=answer?'reed':'whistle';
  // Bow the open fifth across the barline, lifting the A before the
  // flute's B-flat. On the return the G under B-natural opens the mode.
  if(i%2===0){
    const span=6*(beat+pulse*breath[i+1]);
    const root=answer&&i===4?43:38;
    note(root,at,span-.06,.032,'cello',seats.cello);
    if(i===0||i===4)note(root+19,at+beat,span-beat-.24,.017,'violin',seats.violin);
  }
  if(i>=4&&i<7){
    const bass=answer&&i<6?55:50;
    note(bass,at,beat*4,.051,'harp',seats.harp);
    if(i!==5)note(bass+7,at+beat*3,beat*2.7,.043,'harp',seats.harp);
    if(i===4)note(bass+12,at+beat*4.5,beat*2,.033,'harp',seats.harp);
  }
  const line=(answer?otherBank:water)[i];
  let t=0;
  for(let j=0;j<line.length;j+=3){
    const pitch=line[j],n=line[j+1],level=line[j+2];
    if(pitch)note(pitch,at+t*beat,n*beat,level*(answer?.082:.067),voice,seats[voice],line[j+3]===0);
    t+=n;
  }
  return at+beat*6;
}

export function unfold(note:Note,at:number,bar:number,theme:Air,area:number){
  const section=Math.floor(bar/8),i=bar%8,air=section===3?contrast[theme]:theme;
  const opening=section===0||section===4,ending=section===6;
  const pulse={
    crossing:.47,
    water:area===5?.424:area===7?.477:.456,
    upland:[.482,.37,.512,.431,.353,.46,.408,.5][area]??.46,
    quay:area===4?.328:area===0?.481:.415,
  }[theme];
  let part:number[][],line:number[];
  if(opening){part=openings[theme];line=pickup[theme][i];}
  else if(ending){part=harmony.close;line=close[i];}
  else if(section===2){part=harmony.turn;line=turn[i];}
  else if(air==='water')return riverPhrase(note,at,pulse,i,section===5);
  else{part=harmony[air];line=lines[air][i];}
  const dance=section===3&&air==='quay';
  const beat=pulse*(ending?1+.042*i:dance?.86:1);
  const [root,inner]=part[i];
  const strength=ending?1-.106*i:arc[i]*[.78,1,.76,.94,.86,1.06,1][section];
  function play(voice:Voice,m:number,t:number,n:number,gain:number){
    if(m)note(m,at+beat*t,beat*n,gain*strength,voice,seats[voice]);
  }

  if(!ending||i<6)play('cello',root,0,i%4===3?4.5:5.84,.041);

  // The low duet has no plucks. On the quay dance the two pulses
  // alternate in weight; don't fill the space between them.
  if(dance){
    play('harp',root+12,0,2.1,.069);
    play('harp',root+19,3,1.65,.049);
  }else if(section!==2){
    play('harp',root+12,.025,3.45,.066);
    if(!ending||i<5){
      if(i%4!==3)play('harp',root+19,1.52,2.3,.036);
      if(section!==4)play('harp',inner+12,3.04,2.72,.052);
      if(section%2&&i%4<2)play('harp',inner,4.58,1.83,.033);
    }
  }
  // The violin joins from inside the harmony, never as the exposed
  // lead. Hold a common tone over a barline instead of re-bowing it.
  if(section===1||section===3||section===5){
    if(i%4!==3&&part[i-1]?.[1]!==inner){
      const tie=i%4<2&&part[i+1][1]===inner;
      play('violin',inner,1.21,tie?9.9:4.28,section===5?.028:.022);
    }
  }

  if(opening){
    // Bring the opening back as a harp response, not a high transposition.
    const voice=section===4?'harp':theme==='quay'?'reed':'whistle';
    for(let j=0;j<line.length;j+=3){
      const [pitch,t,n]=line.slice(j,j+3);
      const cut=section===0&&i===4&&t===3?.12:0;
      if(cut)play(voice,pitch+(pitch===71?1:2),t,cut,.039);
      play(voice,pitch,t+cut,n-cut,section===4?.091:t%3===0?.075:.062);
    }
  }else{
    const voice=section===2||(air==='quay'&&!ending&&!dance)?'reed':'whistle';
    let t=0;
    for(let j=0;j<line.length;j+=2){
      const pitch=line[j],n=line[j+1];
      // A little air before the next thought, not a gap after every note.
      const release=t+n===6&&i%4===3?.32:.055;
      const gain=t===0?.073:t===3?.065:.054;
      // A cut into D and a lower tap into G steal time from their
      // own note; neither adds a beat to the dance.
      const grace=dance&&i===0&&t===3?76:dance&&i===5&&t===0?77:0;
      const steal=grace?.052/beat:0;
      if(grace)play(voice,grace,t,steal,.043);
      play(voice,pitch,t+steal,n-release-steal,gain);
      t+=n;
    }
  }
  return at+beat*6;
}
