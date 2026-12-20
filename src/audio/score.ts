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

// Six eighths per bar. First a drone and a solo pickup,
// then a low answer and a Dorian lift (B natural against G major).
// Rows: bass, inner voice, two notes of melody and late answer.
const threshold=[
  [38,57],[38,53],[43,59],[48,55],[43,59],[41,57],[45,52],[38,57],
];
// Pitch, onset and duration in eighths. Leave room for breath between
// calls. The same descending third returns at a different point in each air.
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
const turning=[
  [38,57,50,53,69],[48,55,52,55,67],[50,57,53,57,72],[41,60,57,53,0],
  [43,59,55,50,71],[48,55,52,55,72],[45,52,57,55,76],[45,60,52,0,0],
];
const high=[
  [50,65,81,79,74],[48,64,76,72,67],[43,62,71,74,67],[41,60,72,0,65],
  [43,59,74,71,67],[48,64,76,72,67],[45,64,69,67,64],[50,57,74,0,65],
];
const home=[
  [46,53,69,65,62],[41,60,67,65,0],[43,58,62,0,65],[45,52,64,61,0],
  [38,57,62,0,69],[38,53,0,0,65],[38,57,0,0,62],[38,50,0,0,0],
];
type Note=(pitch:number,time:number,duration:number,gain:number,voice:'bow'|'whistle'|'harp',pan:number)=>void;
export function unfold(note:Note,at:number,bar:number,theme:Air,area:number){
  const section=Math.floor(bar/8),i=bar%8;
  const [root,inner,a,b,answer]=[threshold,turning,high,home][section/2][i];
  const reed=theme==='water'||theme==='upland',open=section===0,end=section===6;
  const beat=(theme==='crossing'?.476:area===4?.424:reed?.461:.449)*(end?1+.042*i:1);
  const strength=end?1-.092*i:open?.69+.036*i:1;
  const put=(m:number,t:number,n:number,v:number,instrument:Parameters<Note>[4],p:number)=>{
    if(m)note(m,at+beat*t,beat*n,v*strength,instrument,p);
  };
  put(root,0,6.28,.043,'bow',-.24);
  put(inner,.28,5.63,.03,'bow',.34);
  put(root+12,0,3.36,.041,'harp',-.49);
  if(!end||i<4)put(inner+12,3.48,2.5,.028,'harp',.41);
  if(section===2||section===4){
    put(root+19,1.48,2,.032,'harp',-.34);
    put(inner,4.72,1.6,.034,'harp',.33);
  }
  if(open){
    const line=pickup[theme][i];
    const voice=theme==='quay'||theme==='upland'?'bow':'whistle';
    for(let j=0;j<line.length;j+=3){
      const [pitch,t,n]=line.slice(j,j+3);
      // Short finger cut, not another articulated beat.
      if(i===4&&t===3){
        put(pitch+2,t,.12,.038,voice,-.12);
        put(pitch,t+.12,n-.12,.061,voice,-.12);
      }else put(pitch,t,n,t%3===0?.061:.052,voice,-.12);
    }
    return at+6*beat;
  }
  const lead=section===2?'bow':reed?'whistle':'bow';
  put(a,.11,b?2.77:4.78,.061,lead,-.12);
  put(b,3.08,2.91,.052,lead,-.08);
  put(answer,4.09,2.23,.036,end?'harp':lead==='whistle'?'bow':'whistle',.35);
  return at+6*beat;
}
