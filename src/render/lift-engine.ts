// Closed turned sections. A seam replaces a portion of the skin; no
// floating decals, offset films or overlapping disks on the wear faces.
import {liftEngine} from '../ring/lift-engine.ts';
import type {SkyIslandSpec} from '../ring/sky-islands.ts';

type Face=(pts:number[][],rate:number,phase:number,glow:number,bronze?:number)=>void;

export function buildLift(spec:SkyIslandSpec,face:Face){
  const {races,shoes}=liftEngine(spec);
  for(const {bore,outer,low,high,rate,phase,light} of races){
    const height=high-low,span=outer-bore;
    const size=Math.min(height,span);
    const bevel=.087*size,mid=(high+low)/2;
    // Radius, elevation, bronze fraction, field aperture. Two concentric
    // conductor tracks are let into the lower face, visible from the valley.
    const profile=[
      [bore,low+bevel,.81,0],[bore+bevel,low,.12,0],
      [bore+.31*span,low,.97,0],[bore+.39*span,low,.14,light*.35],
      [bore+.445*span,low,.11,0],[outer-.23*span,low,.79,0],
      [outer-bevel,low,.93,0],[outer,low+bevel,.19,0],
      [outer,mid-.19*size,.94,0],[outer-.57*bevel,mid-.12*size,.07,0],
      [outer-.57*bevel,mid-.056*size,.22,light],
      [outer-.57*bevel,mid+.056*size,.17,0],
      [outer-.57*bevel,mid+.12*size,.82,0],[outer,mid+.19*size,.19,0],
      [outer,high-bevel,.94,0],[outer-bevel,high,.14,0],
      [bore+bevel,high,.83,0],[bore,high-bevel,.26,light*.38],
    ];
    const n=outer>12?72:outer>3?48:24;
    for(let k=0;k<n;k++){
      const angle=2*Math.PI*k/n,next=2*Math.PI*(k+1)/n;
      const point=(i:number,a:number)=>[profile[i][0]*Math.cos(a),profile[i][1],profile[i][0]*Math.sin(a)];
      for(let i=0;i<profile.length;i++){
        if(i===profile.length-1&&!bore)continue;
        const j=(i+1)%profile.length;
        const key=k%(n/8)===0;
        const [,,metal,glow]=profile[i];
        const index=key&&(i===4||i===7||i===13);
        const pts=[point(i,angle),point(j,angle),point(j,next),point(i,next)];
        if(!profile[i][0])pts.pop();
        else if(!profile[j][0])pts.splice(2,1);
        face(pts,
          rate,phase,index?light*.32:glow*(key?.22:1),index?.92:metal);
      }
    }
  }
  for(const {low,high,length,width,angle,distance,offset,metal,light} of shoes){
    const c=Math.cos(angle),s=Math.sin(angle);
    const b=Math.min(length,width,high-low)*.119;
    const corners=(y:number,inset:number)=>{
      const x=length*.5-inset,z=width*.5-inset;
      return [[x,-z],[x,z],[-x,z],[-x,-z]].map(([u,v])=>[(distance+u)*c-(v+offset)*s,y,(distance+u)*s+(v+offset)*c]);
    };
    const bottom=corners(low,b),top=corners(high,b);
    const rows=[bottom,corners(low+b,0),corners(high-b,0),top];
    face(bottom,0,angle,light,metal);
    face(top.slice().reverse(),0,angle,0,metal);
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const a=rows[i],d=rows[i+1],k=(j+1)%4;
      face([a[j],d[j],d[k],a[k]],0,angle,light*(i===1?.56:.13),i===1?metal:.82);
    }
  }
}
