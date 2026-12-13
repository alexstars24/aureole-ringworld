// Faces are drawn on a continuous surface in local metres. The same surface
// locates the lids and lips, so features wrap around the face in profile.
import { Color } from 'three/webgpu';
const bell=(t:number)=>Math.exp(-t*t);
function oval(y:number,width:number){
  const h=(y-.092)/.145,r=Math.sqrt(Math.max(0,1-h*h));
  return {w:.114*r*(1+Math.min(0,h)*.135)*width,d:.118*r,z:.055*Math.min(0,h)**2};
}
function model(x:number,y:number){
  const t=Math.abs(x);
  const fall=(cx:number,cy:number,sx:number,sy:number)=>bell((t-cx)/sx)*bell((y-cy)/sy);
  const cheek=fall(.061,.045,.039,.028),socket=fall(.044,.08,.036,.02);
  const bridge=fall(0,.068,.013,.04),tip=fall(0,.038,.015,.015),wing=fall(.013,.033,.009,.008);
  const z=.005*cheek+.011*bridge+.009*tip+.0035*wing-.005*socket
    +.003*fall(0,.004,.037,.02)-.0019*fall(0,-.011,.023,.006)+.002*fall(0,-.026,.031,.012);
  const warmth=.07*tip+.055*wing;
  const shade=.29*socket+.21*fall(.024,.087,.02,.024)+.45*fall(.011,.03,.006,.0035)
    +.23*fall(0,-.011,.023,.006)+.13*fall(0,.018,.006,.009);
  return {z,warmth,shade};
}
function surface(x:number,y:number,width:number){
  const {w,d,z}=oval(y,width);
  return z+Math.sqrt(Math.max(0,1-(x/w)**2))*(d+model(x,y).z);
}
export function face(rings:number,sides:number,width=1){
  const pos:number[]=[],idx:number[]=[],wash:number[]=[];
  const skin=new Color(0xdaa17e),rose=new Color(0xd88d68),umber=new Color(0x995244);
  for(let j=0;j<=rings;j++){
    const y=.092+.145*Math.sin(Math.PI*(j/rings-.5)),{w,d,z}=oval(y,width);
    for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides,angle=a-.58*Math.sin(a),f=Math.cos(angle),x=w*Math.sin(angle),front=Math.max(0,f);
      const detail=model(x,y);
      pos.push(x,y,z+d*f+detail.z*front);
      const tint=skin.clone().lerp(rose,detail.warmth*front).lerp(umber,detail.shade*front);
      wash.push(tint.r,tint.g,tint.b);
      if(j){const b=(j-1)*sides+i,c=(j-1)*sides+(i+1)%sides;idx.push(b,c,b+sides,c,c+sides,b+sides);}
    }
  }
  return {pos,idx,wash};
}

// Loft sections from bottom to top. Cross sections share vertices, so a soft
// highlight travels across the lower lip and along the curve of each eyelid.
type Section = [y:number, relief:number, dye:number][];
export function expression(width=1,detail=true,character=0){
  function patch(){
    const pos:number[]=[],idx:number[]=[],wash:number[]=[];
    function loft(n:number,section:(u:number)=>[number,Section],sign=1){
      for(let i=0;i<=n;i++){
        const [x,rows]=section(i/n),stride=rows.length;
        rows.forEach(([y,z,dye],k)=>{
          const a=pos.length/3;
          pos.push(x,y,surface(x,y,width)+z);
          const c=new Color(dye);wash.push(c.r,c.g,c.b);
          if(i&&k){
            const l=a-stride;
            if(sign>0)idx.push(l-1,a-1,a,l-1,a,l);else idx.push(l-1,a,a-1,l-1,l,a);
          }
        });
      }
    }
    return {pos,idx,wash,loft};
  }
  const lips=patch(),eyes=patch(),brows=patch();
  // The two peaks of the bow fall away towards the corners. Deliberately
  // different values on the planes above and below the parting of the lips.
  lips.loft(detail?32:14,u=>{
    const t=u*2-1,r=Math.abs(t),x=t*(.027+.001*Math.sin(character)),edge=Math.max(.02,1-t*t);
    const middle=.001+(.004+.0016*Math.cos(character))*t*t+.00065*t+.00065*Math.cos(2*Math.PI*t);
    const top=(.0054+.0022*bell((r-.28)/.18))*edge,bottom=.0072*edge**1.3;
    const z=.00064+.0033*edge;
    return [x,[
      [middle-bottom,.00052,0xd19472],[middle-bottom*.65,z,0xbf7c64],
      [middle-bottom*.39,z+.00085*edge,0xcc8a73],[middle-bottom*.14,z,0xa45e50],
      [middle,z-.00045*edge,0x713530],[middle+top*.17,z,0x9f5c4e],
      [middle+top*.58,z+.00025*edge,0xab6a55],[middle+top,.00056,0xc28267],
    ]];
  });
  for(const k of [-1,1]){
    // A shape rather than a cylinder for the brow: a soft inner edge and
    // a fine tail that follows the turn of the temple.
    brows.loft(detail?18:9,u=>{
      const x=k*(.017+.061*u),y=.101+.0075*Math.sin(u*Math.PI*.93)-.002*u+.0012*k+.001*Math.sin(character);
      const r=.0038*(.48+.52*Math.sin(Math.min(1,u*6)*Math.PI*.5))*(1-u**2.5)+.00012;
      return [x,[[y-r,.00086,0x683925],[y,.00157,0x472a23],[y+r,.00088,0x80503c]]];
    },k);
    const eye=(u:number)=>{
      const t=u*2-1,w=Math.max(.01,1-t*t),x=k*(.043+t*.0235),y=.076+.00175*t;
      const top=y+.0095*w*(1-.15*t),bottom=y-.0074*w*(1+.13*t);
      return {x,w,top,bottom};
    };
    eyes.loft(detail?26:12,u=>{
      const {x,w,top,bottom}=eye(u),m=(top+bottom)*.5,z=.0017+.003*w;
      return [x,[[bottom-.0013*w,.001,0xb96f58],[bottom,.00185,0xe8c3a6],
        [m,z,0xffebd6],[top,.002,0xe5c6b2]]];
    },k);
    // Clip iris and pupil to the almond-shaped opening, including in profile.
    function disc(offset:number,cy:number,r:number,depth:number,dark:number,light:number){
      eyes.loft(detail?20:10,u=>{
        const t=u*2-1,x=.0418+t*r+offset*k,dy=r*Math.sqrt(Math.max(0,1-t*t));
        const {top,bottom}=eye((x-.043)/.047+.5);
        const lo=Math.max(bottom,cy-dy),hi=Math.min(top,cy+dy),z=depth+.00065*(1-t*t);
        return [x*k,[[lo,z,light],[lo+(hi-lo)*.38,z+.00036,light],[(hi+lo)*.5,z+.0004,dark],[hi,z,dark]]];
      },k);
    }
    disc(0,.077,.01055,.005,0x2c211f,0x3c3029);
    disc(0,.077,.0089,.0056,0x483529,0x79543a);
    disc(0,.0773,.00565,.0062,0x1c1920,0x281c1d);
    disc(-.003,.0804,.00205,.0074,0xfff5df,0xf2dcc5);
    eyes.loft(detail?24:12,u=>{
      const {x,top,w}=eye(u),thickness=(.00024+.0023*w**.6)*(.53+.86*u);
      return [x,[[top-.00066,.0057,0x43251f],[top+thickness,.0045,0x532f26],
        [top+thickness+.0013*w,.0023,0xc38466],[top+.0049*w+.0005,.00135,0xd69a77]]];
    },k);
  }
  return {lips,eyes,brows};
}
