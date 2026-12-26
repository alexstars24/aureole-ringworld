// Original listening study, retained outside the live programme.
type Voice=keyof typeof seats;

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

// Across the Water: keep the original pitches and written eighths.
// One editable line for the flute, the harp echo and the final return.
const water=[
  [76,3,74,3],[72,3,69,2,65,1],[67,3,69,2,72,1],[70,4,0,2],
  [77,3,76,2,74,1],[72,3,69,3],[64,3,67,2,64,1],[62,5,0,1],
];
const crossing=[
  [0,6],[0,1,69,3,74,2],[77,3,76,3],[74,4,0,2],
  [0,6],[0,1,69,3,72,2],[71,3,69,3],[62,5,0,1],
];
const turn=[
  [74,3,77,3],[76,3,79,3],[77,3,81,3],[81,4,0,2],
  [79,3,83,3],[84,3,79,3],[81,3,79,3],[76,4,0,2],
];
const close=[
  [69,3,65,3],[67,3,65,3],[62,4,0,2],[64,3,61,3],
  [62,5,0,1],[0,6],[0,6],[0,6],
];

// Bass and sustained inner line. Write the inversions, rather than
// stacking a fifth above every root regardless of the phrase.
const harmony={
  quay:    [[50,65],[41,60],[43,59],[38,57],[41,60],[48,60],[45,60],[38,57]],
  water:   [[38,57],[38,57],[38,62],[38,62],[38,57],[38,57],[38,57],[38,57]],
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
const lines={quay:tune,upland:reply,crossing,water};
const arc=[.77,.88,1,.73,1.08,.95,.81,.62];
const seats={harp:-.34,cello:-.16,violin:.31,flute:.09,whistle:.14};
type Note=(pitch:number,time:number,duration:number,gain:number,voice:Voice,pan:number,taper?:boolean)=>void;

// Stay with the same air. Let the timbre change, not the pulse.
// Prelude, theme, whistle, quiet bridge, harp echo, return, close.
export function unfold(note:Note,at:number,bar:number,theme:Air,area:number){
  const section=Math.floor(bar/8),i=bar%8;
  const opening=section===0||section===3,ending=section===6;
  const beat={
    crossing:.47,
    water:area===5?.424:area===7?.477:.456,
    upland:[.482,.37,.512,.431,.353,.46,.408,.5][area]??.46,
    quay:area===4?.328:area===0?.481:.415,
  }[theme]*(ending?1+.042*i:1);
  const part=opening?openings[theme]:ending?harmony.close:section===2?harmony.turn:harmony[theme];
  const [root,inner]=part[i];
  const strength=ending?1-.106*i:arc[i]*[.76,1,.8,.71,.83,1.03,1][section];
  function play(voice:Voice,m:number,t:number,n:number,gain:number,taper=false){
    if(m)note(m,at+beat*t,beat*n,gain*strength,voice,seats[voice],taper);
  }

  // Carry a bow through breaths; let a fifth enter after the melody.
  const river=part===harmony.water;
  if(river){
    if(i%2===0)play('cello',root,0,11.9,.036);
    if((i===0||i===4)&&section!==4)play('violin',inner,1,10.6,.018);
  }else if(!ending||i<6){
    play('cello',root,0,5.93,.041);
    if((section===1||section===5)&&i%4!==3&&part[i-1]?.[1]!==inner){
      const tie=i%4<2&&part[i+1][1]===inner;
      play('violin',inner,1.21,tie?9.9:4.28,.022);
    }
  }

  // Keep the whistle duet bare. Don't accompany a harp with more harp.
  if(section!==2&&section!==4&&(!river||i>=4&&i<7)){
    play('harp',root+12,0,4,.059);
    if(i%4!==3&&(!ending||i<5))play('harp',river?root+19:inner,3,2.98,.045);
  }
  if(opening){
    const line=pickup[theme][i];
    for(let j=0;j<line.length;j+=3){
      const [pitch,t,n]=line.slice(j,j+3);
      play('flute',pitch,t,n,t%3===0?.074:.067,j+3===line.length&&i%4===3);
    }
  }else{
    const line=(ending?close:section===2?turn:lines[theme])[i];
    const voice=section===2?'whistle':section===4?'harp':'flute';
    let t=0;
    for(let j=0;j<line.length;j+=2){
      const pitch=line[j],n=line[j+1];
      const taper=line[j+2]===0||t+n===6&&i%4===3;
      const gain=voice==='harp'?.098:voice==='whistle'?.069:.075;
      play(voice,pitch,t,n,gain*(t===0?1:t===3?.91:.8),taper);
      t+=n;
    }
  }
  return at+beat*6;
}
