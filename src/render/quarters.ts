// Building sections in strip metres. The square bell loggias, drying cowls,
// roof trusses and flood marks all live in the same masonry batches as the
// streets; there is no distant city model and no scenery behind the glass.
import { Builder, GLASS, WALL, WOOD, ROOF, STONE } from './masonry-kit.ts';
import { arcade } from './street-fronts.ts';
import { shop } from './household.ts';
import { CEILING } from '../ring/rooms.ts';
import { type Masonry } from '../ring/masonry.ts';
import { assize, quarters, type Plot } from '../ring/quarters.ts';
import { mulberry } from '../ring/noise.ts';
const lime=[.68,.596,.459], marl=[.36,.328,.291],oak=[.151,.079,.036], coal=[.043,.04,.034],
  slate=[.062,.091,.118], copper=[.054,.161,.149], brick=[.33,.137,.069],
  reed=[.34,.249,.115], lichen=[.144,.162,.081], sandstone=WALL+8;
const signs=[-1,1];
type Tint=number[];
const tint=(c:Tint,k:number)=>c.map(x=>x*k);
export function buildQuarters(B:Builder,body:Masonry,floor:(s:number,z:number)=>number){
  // The masters compare bundles at a stone table on the upper road.
  const {s,z}=assize,h=floor(s,z);
  B.at(s,z,Math.PI/2);
  body.add(s,z,3.67,1.12,h-.75,h+.97);
  for(const k of signs)B.box(1.35*k-.23,1.35*k+.23,h-.75,h+.92,-.48,.48,marl,STONE);
  B.box(-1.82,1.82,h+.78,h+.96,-.55,.55,lime,STONE,true);
  B.box(-1.74,1.74,h+.96,h+1,-.44,-.29,oak,WOOD);
  for(let i=0;i<=32;i++){
    const x=(i-16)*.105;
    B.box(x-.009,x+.009,h+1,h+1.011,-.44,i%4?-.38:-.31,lime,WOOD);
  }
  for(const k of signs)for(let i=0;i<3;i++){
    const x=k*(.85+i*.31);
    B.cyl(x,.21,.136,h+.96,h+1.1+.07*i,10,marl,STONE);
    B.cyl(x,.21,.047,h+1.1+.07*i,h+1.16+.07*i,8,oak,WOOD);
  }
  for(const plots of quarters)for(const plot of plots)range(plot);
  function range({s,z,w,d,trade,storeys,seed}:Plot){
    if(trade==='bell')return; // The two loggias are built with the harbour arches.
    B.at(s,z,Math.PI/2);
    // Small cast fittings vanish before the actual silhouette. Split the
    // lanes in 75 m sections so the far quarter can use its coarse shell.
    function trim(on:boolean){
      const key=-1000-48*Math.floor(s/75)-Math.floor((z+1200)/75);
      B.at(s,z,Math.PI/2,on?key:undefined);
    }
    const r=mulberry(Math.floor(seed*1e7)),a=w/2,b=d/2;
    const shed=trade==='slip',frame=trade==='truss'||shed,
      rural=frame||trade==='byre', court=trade==='court'||trade==='cloister',kiln=trade==='malt';
    const timber=frame||trade==='loft';
    const dye=tint(r()<.46?copper:slate,.74+r()*.64);
    const roof=tint(kiln||trade==='stone'||trade==='cloister'||trade==='terrace'&&r()<.35?brick:trade==='byre'?lichen:shed?reed:frame?coal:court&&r()<.58?copper:slate,.78+r()*.46);
    const wall=tint(timber?[.294,.168,.085]:kiln?brick:trade==='stone'||trade==='byre'?marl:lime,.73+r()*.37);
    const code=timber?WALL+24:kiln?WALL+16:sandstone;
    const levels=[floor(s,z)];
    for(const u of signs)for(const v of signs)levels.push(floor(s+u*a,z+v*b));
    // A terrace may cross an earlier retaining cut. Keep the whole floor
    // above the highest sample, and put the door on the better approach.
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++)levels.push(floor(s+w*(i/8-.5),z+d*(j/8-.5)));
    const bottom=Math.min(...levels)-1.6,base=shed?3.1:Math.max(...levels)+.19;
    const story=frame?4.1:3.48,e=base+story*storeys, rise=w*(trade==='byre'?.18:shed?.36:frame?.61:court?.35+.13*r():.25+.12*r());
    function box(x:number,t:number,w:number,d:number,y:number,end:number,c:Tint,mat=sandstone,solid=false){
      if(y>=end)return;
      B.box(x-w/2,x+w/2,y,end,t-d/2,t+d/2,c,mat,!solid);
      if(solid)body.add(s+x,z+t,w,d,y,end);
    }
    // A closed ridge with raked flashings and a deep eave. Sloped planes
    // have metre UVs even where a shallow turf roof meets the verge.
    function gable(x:number,t:number,width:number,depth:number,y:number,h:number,c:Tint,open=false){
      const half=width*.5, deep=depth*.5, run=half+(rural?1.05:.52), length=deep+.61;
      body.add(s+x,z+t,run*2,length*2,y-.19,y+h,false,true,h);
      const sl=Math.hypot(run,h),mat=ROOF+8*(shed?4:trade==='byre'?2:3);
      for(const k of signs){
        const edge=x+run*k;
        const q=[[edge,y,t-length],[edge,y,t+length],[x,y+h,t+length],[x,y+h,t-length]];
        const uv=[[0,0],[2*length,0],[2*length,sl],[0,sl]];
        if(k>0){q.reverse();uv.reverse();}
        B.quad(q,uv,[k*h/sl,run/sl,0],c,mat);
        box(edge,t,.16,2*length,y-.29,y+.05,oak,WOOD);
        if(!open)B.tri([[x-half*k,y,t+k*deep],[x+half*k,y,t+k*deep],[x,y+h,t+k*deep]],[[0,0],[width,0],[half,h]],[0,0,k],wall,code);
        for(const side of signs){
          const f=t+side*length;
          B.quad([[edge,y-.27,f],[edge,y+.04,f],[x,y+h+.04,f],[x,y+h-.27,f]],[[0,0],[0,.31],[sl,.31],[sl,0]],[0,0,side],oak,WOOD);
        }
      }
      box(x,t,.29,2*length+.38,y+h-.17,y+h+.11,c,mat);
    }
    // The dock sheds are open clear through to the water. Mooring piles
    // carry two narrow walks; there is no invisible building in the channel.
    if(shed){
      for(const k of signs){
        const x=k*(a-1.12);
        box(x,0,2.31,d,base-.37,base,oak,WOOD);
        body.add(s+x,z,2.31,d,base-.37,base,false,true);
        for(let j=-3;j<=3;j++)box(k*(a-.57),j*(b-.39)/3,.56,.58,bottom-4,e+.04,oak,WOOD,true);
        box(k*(a-.57),0,.29,d,e-1.25,e-.17,wall,code);
      }
      for(let j=-3;j<=3;j++)box(0,j*(b-.39)/3,w,.39,e-.18,e+.13,oak,WOOD);
      gable(0,0,w,d,e,rise,roof,true);
      // Keep the berth open. Timber knees, caulking reels, piled planks,
      // partly lowered striped suncloths and an open king-post roof.
      trim(true);
      for(const side of signs){
        const face=side*(b-.39),beam=e+.12;
        for(let j=-3;j<=3;j++){
          const x=j*1.51;
          box(x,face,.171,.26,beam,e+rise*(1-Math.abs(x)/(a+1.05)),oak,WOOD);
        }
        for(const k of signs){
          for(let j=0;j<6;j++)box(k*(a-.73-.37*j),face,.46,.42,e-2.11+j*.329,e-1.62+j*.329,oak,WOOD);
          const x=k*(a-1.16);
          for(let j=0;j<4;j++)box(x,face-side*5,.65,4.67,base+.16*j,base+.16*j+.14,j%2?reed:oak,WOOD);
          for(const h of [0,.18,.41,.59])B.cyl(x,face-side*2,.32,base+h,base+h+.176,10,h===.18||h===.41?reed:oak,WOOD);
        }
        const drop=seed<.4?1.72:.71;
        for(let j=-6;j<=6;j++)box(j*.886,face+side*.21,.89,.068,e-drop-.061*Math.cos(j),e-.17,j%2?lime:seed>.6?dye:brick,WOOD);
      }
      trim(false);return;
    }
    const entry=floor(s,z+b+1.3)>=floor(s,z-b-1.3)?1:-1;
    box(0,0,w,d,bottom,base-.06,marl,STONE);
    const q=shop(B,body,s,z,entry*Math.PI/2,w,d,base,floor(s,z+entry*(b+1.3)),seed,trade,wall,code);
    if(court)arcade(B,body,q);
    B.at(s,z,Math.PI/2);
    box(0,0,w,d,base+CEILING,e,wall,code,true);
    // Long faces: plaster or boarded storeys separated by exposed sills.
    // Each facade uses the same window definition as the ground-level homes.
    for(const k of signs){
      const front=k*b;
      for(let j=0;j<storeys;j++){
        const y=base+j*story, f=front+k*.053;
        const facade=(width:number,X:number,Z:number,side:boolean)=>{
          const p=(q:number,H:number)=>[X+(side?0:q*k),y+H,Z+(side?-q*k:0)];
          const style=code;
          B.quad([p(-width/2,0),p(width/2,0),p(width/2,story-.21),p(-width/2,story-.21)],
            [[0,0],[width,0],[width,story-.21],[0,story-.21]],side?[k,0,0]:[0,0,k],wall,style,width,2+seed+.036*j);
        };
        if(j||k!==entry)facade(w,0,f,false);
        if(j)facade(d,(a+.053)*k,0,true);
        box(0,front,w+.23,.43,y+story-.32,y+story-.06,timber?oak:marl,timber?WOOD:sandstone);
        if(j>0)box(k*a,0,.29,d+.2,y-.22,y+.02,timber?oak:marl,timber?WOOD:sandstone);
      }
      const post=timber?oak:lime;
      for(const side of signs)box(k*(a-.1),side*(b-.1),.48,.47,base,e,post,timber?WOOD:sandstone);
      if(frame||court){
        for(let j=-2;j<=2;j++){
          const t=j*d*.19;
          box(k*(a+.19),t,.65,.59,base-.55,e-.16,frame?oak:marl,frame?WOOD:sandstone,true);
          box(k*(a+.23),t,.8,.74,e-1.18,e-.74,post,frame?WOOD:sandstone);
        }
      }
      trim(true);
      if(!timber&&!rural){
        // Opposed pairs of dark louvered shutters sit in front of the pale
        // reveal; vary which floors have kept theirs after repairs.
        const count=Math.floor((w-1.4)/2.4)+1;
        for(let j=0;j<storeys;j++){
          const y=base+j*story;
          if(j>0&&r()<.28)continue;
          for(let i=0;i<count;i++){
            const u=(i-(count-1)/2)*2.4;
            if(!j&&(k===entry||Math.abs(u)<1.4))continue;
            for(const v of signs){
              const x=u+v*.62,Z=front+k*.11;
              B.quad([[x-.18,y+.78,Z],[x+.18,y+.78,Z],[x+.18,y+2.31,Z],[x-.18,y+2.31,Z]],
                [[0,0],[.36,0],[.36,1.53],[0,1.53]],[0,0,k],dye,WOOD);
            }
          }
        }
      }
      // Hooded lintel and the loft door for the hoist above it.
      if(k===entry)box(0,front+k*.22,2.7,.81,base+2.76,base+2.96,post,timber?WOOD:sandstone);
      box(0,front+k*.083,1.44,.19,e+.09,e+rise*.63,coal,GLASS);
      box(0,front+k*.23,.153,.22,e+.06,e+rise*.67,oak,WOOD);
      box(0,front+k*.19,1.82,.43,e+.03,e+.21,post,timber?WOOD:sandstone);
      if(timber||kiln){
        box(0,front+k*.87,.22,2.23,e+rise*.62,e+rise*.62+.25,oak,WOOD);
        box(0,front+k*1.82,.064,.063,e-.81,e+rise*.62,coal,WOOD);
      }
      // Porches on the workhouse side. Gable bands sit proud of the
      // infill; in the kiln country the high vents are kept unglazed.
      if(rural||kiln||trade==='stone'){
        const P=trade==='stone'?lime:oak, pat=trade==='stone'?sandstone:WOOD;
        const wide=w*(kiln?.39:.32),Z=front+k*.115;
        for(const sign of signs){
          box(sign*wide,Z,.22,.22,base+.4,e+.024,P,pat);
          box(sign*wide,Z,.41,.39,base+.48,base+.93,marl,STONE);
          box(sign*wide,Z,.44,.36,e-.52,e-.22,P,pat);
        }
        for(let j=0;j<3;j++)box(0,Z+k*.05,w+.39,.32,e-.54+j*.21,e-.47+j*.21,P,pat);
      }
      if(frame){
        for(let j=-3;j<=3;j++){
          const x=j*a*.24;
          box(x,front+k*.3,.24,.24,e-.16,e+rise*(1-Math.abs(x)/(a+1)),oak,WOOD);
        }
        box(0,front+k*.38,w+1.8,.37,e-.51,e-.12,oak,WOOD);
      }
      trim(false);
    }
    gable(0,0,w,d,e,rise,roof);
    if(kiln||frame||trade==='byre'||trade==='stone'){
      // Equipment tucked against the workyard facades, clear of the main
      // door: split cordwood, low sheep rails, dressed ashlar or malt bins.
      trim(true);
      for(const k of signs){
        const x=k*w*.29,t=trade==='stone'?-b-.48:b+.48;
        if(frame){
          for(let j=0;j<4;j++)for(let i=0;i<5-j;i++){
            const u=x+(i-(4-j)*.5)*.481;
            box(u,t,.44,1.18,base+.37*j,base+.37*j+.34,oak,WOOD);
            box(u,t+.591,.371,.047,base+.37*j+.03,base+.37*j+.297,reed,WOOD);
          }
        }else if(kiln){
          for(const dx of [-.69,.57]){
            const y=base+1.3+r()*.44;
            B.cyl(x+dx,t,.57,base-.42,y,14,oak,WOOD);
            for(const h of [base+.12,y-.37,y-.09])B.cyl(x+dx,t,.6,h,h+.09,14,coal,WOOD);
            box(x+dx,t,.88,.89,y-.03,y+.053,reed,WOOD);
          }
        }else if(trade==='byre'){
          for(let j=-2;j<=2;j++)box(x+j*.77,t,.11,.15,base-.68,base+.94,oak,WOOD);
          for(const h of [.17,.49,.8])box(x,t,3.5,.16,base+h,base+h+.085,reed,WOOD);
        }else{
          for(let i=0;i<3;i++)box(x,t,3.66-i*.68,1.1,base-.38+i*.51,base+.11+i*.51,i%2?marl:lime,STONE);
        }
      }
      trim(false);
    }
    if(kiln||frame){
      // Roof vents for grain and for seasoning the bridge ribs.
      const cap=e+rise;
      box(0,0,w*.33,d*.64,cap-rise*.37,cap+1.02,coal,WOOD);
      for(let j=0;j<3;j++)box(0,0,w*.35,d*.66,cap+j*.35,cap+j*.35+.14,oak,WOOD);
      gable(0,0,w*.36,d*.67,cap+1.04,2.16,roof);
    }else if(!frame){
      const x=a*.53,t=b*(r()-.5),y=e+rise*.79;
      box(x,t,.84,1.18,e,y,brick,WALL+16);box(x,t,1.14,1.44,y-.44,y-.17,marl);
      box(x,t,.76,1.07,y,y+.4,coal,WOOD);
      if(trade==='byre'){
        // Ridge ventilators with louvres above the winter pens.
        for(const z1 of [-b*.51,b*.51]){
          box(0,z1,2.2,2,e+rise-.47,e+rise+1.07,oak,WOOD);
          for(const h of [.45,.73,.97])box(0,z1,2.3,2.1,e+rise+h,e+rise+h+.085,coal,WOOD);
          gable(0,z1,2.35,2.13,e+rise+1.07,.99,lichen);
        }
      }
      if(storeys>=3){
        // Projecting timber galleries on the upper, lake-facing floor.
        const h=e-story;
        box(0,b+.57,w*.78,1.43,h-.28,h+.05,oak,WOOD);
        trim(true);
        box(0,b+1.18,w*.81,.2,h+.93,h+1.07,dye,WOOD);
        for(let j=-4;j<=4;j++)box(j*w*.096,b+1.18,.134,.16,h,h+1.04,oak,WOOD);
        trim(false);
      }
    }
  }
}
