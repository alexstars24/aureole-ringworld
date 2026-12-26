// Building sections in strip metres. The square bell loggias, drying cowls,
// roof trusses and flood marks all live in the same masonry batches as the
// streets; there is no distant city model and no scenery behind the glass.
import { Builder, nearKey, LINEN, GLASS, WALL, WOOD, ROOF, STONE, METAL, JOINERY } from './masonry-kit.ts';
import { turfRoof } from './turf.ts';
import { arcade } from './street-fronts.ts';
import { shop } from './household.ts';
import { CEILING, berth } from '../ring/rooms.ts';
import { type Masonry } from '../ring/masonry.ts';
import { assize, quarters, type Plot } from '../ring/quarters.ts';
import { mulberry } from '../ring/noise.ts';
const lime=[.68,.596,.459], marl=[.36,.328,.291],oak=[.151,.079,.036], coal=[.069,.084,.092],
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
    const shutters=tint(seed<.33?[.19,.218,.145]:seed<.57?[.105,.181,.164]:seed<.77?[.309,.19,.125]:dye,.78+seed*.31);
    const cover=kiln||trade==='stone'||trade==='cloister'||trade==='terrace'&&r()<.35?brick:
      trade==='byre'?lichen:shed?reed:frame?coal:court&&r()<.58?copper:slate;
    const roof=tint(cover,.78+r()*.46),roofCode=ROOF+8*(cover===brick?0:cover===lichen?2:cover===reed?4:cover===copper?5:3);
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
      B.box(x-w/2,x+w/2,y,end,t-d/2,t+d/2,c,mat,!solid||y>base+.01);
      // Narrow hoist posts, projecting knees and stored planks have
      // physical sections. Leave the hanging cloth flexible.
      if(solid||mat!==LINEN&&end-y>=.12&&Math.min(w,d)>=.06)
        body.add(s+x,z+t,w,d,y,end);
    }
    // A closed ridge with raked flashings and a deep eave. Sloped planes
    // have metre UVs even where a shallow turf roof meets the verge.
    function gable(x:number,t:number,width:number,depth:number,y:number,h:number,c:Tint,open=false){
      const half=width*.5, deep=depth*.5, run=half+(rural?1.05:.52), length=deep+.61;
      // A dock shed is open between its rafters. Use two inclined
      // slabs, not a triangular solid filling the whole loft.
      if(open){
        for(const k of signs)body.stairs(true,z+t,s+x+k*run,s+x,2*length,y,y+h,0,y-.14,.14);
      }else body.add(s+x,z+t,run*2,length*2,y-.19,y+h,false,true,h);
      const sl=Math.hypot(run,h),mat=roofCode;
      for(const k of signs){
        const edge=x+run*k;
        const q=[[edge,y,t-length],[edge,y,t+length],[x,y+h,t+length],[x,y+h,t-length]];
        const uv=[[0,0],[2*length,0],[2*length,sl],[0,sl]];
        if(k>0){q.reverse();uv.reverse();}
        if(open)B.rake(x,y+h,edge,y,t-length,t+length,.14,c,mat);
        else B.quad(q,uv,[k*h/sl,run/sl,0],c,mat);
        box(edge,t,.16,2*length,y-.29,y+.05,oak,WOOD,true);
        if(!open)B.tri([[x-half*k,y,t+k*deep],[x+half*k,y,t+k*deep],[x,y+h,t+k*deep]],[[0,0],[width,0],[half,h]],[0,0,k],wall,code);
        if(!open&&cover!==lichen)for(const side of signs){
          const f=t+side*length;
          B.quad([[edge,y-.27,f],[edge,y+.04,f],[x,y+h+.04,f],[x,y+h-.27,f]],[[0,0],[.31,0],[.31,sl],[0,sl]],[0,0,side],oak,WOOD);
        }
      }
      if(cover===lichen){
        turfRoof(B,s+x,z+t,0,y,h,length,run,length,c);
        B.at(s,z,Math.PI/2);
      }else box(x,t,.29,2*length+.38,y+h-.17,y+h+.11,c,mat,true);
    }
    // The dock sheds are open clear through to the water. Mooring piles
    // carry two narrow walks; there is no invisible building in the channel.
    if(shed){
      for(const k of signs){
        const x=k*(a-1.12);
        box(x,0,2.31,d,base-.37,base,oak,JOINERY);
        body.add(s+x,z,2.31,d,base-.37,base,false,true);
        for(let j=-3;j<=3;j++)box(k*(a-.57),j*(b-.39)/3,.56,.58,bottom-4,e+.04,oak,WOOD,true);
        box(k*(a-.57),0,.29,d,e-1.25,e-.17,wall,code,true);
      }
      for(let j=-3;j<=3;j++)box(0,j*(b-.39)/3,w,.39,e-.18,e+.13,oak,WOOD,true);
      gable(0,0,w,d,e,rise,roof,true);
      // Keep the berth open. Timber knees, caulking reels, piled planks,
      // partly lowered striped suncloths and an open king-post roof.
      trim(true);
      for(const side of signs){
        const face=side*(b-.39),beam=e+.12;
        for(let j=-3;j<=3;j++){
          const x=j*1.51;
          box(x,face,.171,.26,beam,e+rise*(1-Math.abs(x)/(a+1.05)),oak,WOOD,true);
        }
        for(const k of signs){
          for(let j=0;j<6;j++)box(k*(a-.73-.37*j),face,.46,.42,e-2.11+j*.329,e-1.62+j*.329,oak,WOOD);
          const x=k*(a-1.16);
          for(let j=0;j<4;j++)box(x,face-side*5,.65,4.67,base+.16*j,base+.16*j+.14,j%2?reed:oak,WOOD);
          B.spindle(x,face-side*2,base,base+.766,.32);
          for(const h of [0,.18,.41,.59])B.cyl(x,face-side*2,.32,base+h,base+h+.176,10,h===.18||h===.41?reed:oak,WOOD);
        }
        const drop=seed<.4?1.72:.71;
        for(let j=-6;j<=6;j++)box(j*.886,face+side*.21,.89,.068,e-drop-.061*Math.cos(j),e-.17,j%2?lime:seed>.6?dye:brick,LINEN);
      }
      trim(false);return;
    }
    const entry=rural||kiln||floor(s,z+b+1.3)>=floor(s,z-b-1.3)?1:-1;
    // Project the footing beyond the cut edge of the boards, never through it.
    box(0,0,w+.084,d+.084,bottom,base-.21,marl,STONE,true);
    // The toe steps up the actual slope. The wet lower courses widen
    // only where exposed; the street steps have their own foundation.
    const toe=tint(marl,.51+seed*.14);
    for(const k of signs)for(const side of [true,false]){
      if(!side&&k===entry)continue;
      const run=side?d:w,n=Math.ceil(run/2.65),pitch=run/n;
      for(let j=0;j<n;j++){
        const u=(j+.5)*pitch-run/2;
        const x=side?k*(a+.066):u,t=side?u:k*(b+.066);
        const soil=floor(s+x,z+t),cap=base-.24;
        if(soil>cap-.18)continue;
        const belt=cap-.29*Math.floor((cap-soil-.14)/.29);
        const block=(lo:number,hi:number,size:number,c:Tint)=>
          box(x,t,side?size:pitch-.016,side?pitch-.016:size,lo,hi,c,sandstone,true);
        block(soil-.57,belt,.245,toe);
        block(belt,cap,.139,tint(marl,.81+.13*Math.sin(j+3*seed)));
        block(cap,base-.19,.207,marl);
      }
    }
    const q=shop(B,body,s,z,entry*Math.PI/2,w,d,base,floor(s,z+entry*(b+1.3)),seed,trade,wall,code,0,storeys,story);
    if(court)arcade(B,body,q);
    B.at(s,z,Math.PI/2);
    if(q.room!.stairs){
      const {edge,run}=q.room!.stairs;
      const half=run*.5,n=Math.ceil(story/.211),step=run/n;
      // Opposite the entrance each landing looks out between oak posts.
      // The back wall has real openings, not window colours on a solid box.
      const y0=base+CEILING;
      for(const k of signs)box(k*(a-.09),0,.18,d,y0,e,wall,code,true);
      box(0,entry*(b-.09),w-.36,.18,y0,e,wall,code,true);
      const back=-entry*(b-.09);
      const rear=body.add(s,z+back,w,.18,y0,e);
      rear.lights=[];q.room!.lights=rear.lights;
      for(let j=1;j<storeys;j++){
        const y=base+j*story;
        const window={s,z:z+back+entry*.195,h:y+1.695,threshold:.33+.45*((seed*39+.41*(j-1))%1),open:true,slide:1};
        rear.lights.push(window);body.windows.push(window);
        box(0,back,w-.36,.18,j===1?y0:y,y+.9,wall,code);
        box(0,back,w-.36,.18,y+2.44,y+story,wall,code);
        for(const k of signs)box(k*(a+1.72)*.5,back,a-2.08,.18,y+.9,y+2.44,wall,code);
        // A stone drip outside, an oak header bearing on two jambs.
        // Leave the full 3.81 m travel of each leaf clear inside.
        const outside=back-entry*.18;
        box(0,outside,4.29,.37,y+.81,y+.976,marl,STONE,true);
        box(0,back-entry*.046,4.47,.255,y+2.44,y+2.68,oak,WOOD);
        for(const k of signs)box(1.97*k,outside,.184,.166,y+.976,y+2.441,oak,WOOD);
        trim(true);
        for(const k of signs){
          box(1.64*k,outside,.23,.272,y+.57,y+.81,marl,STONE);
          box(k*3.855,back+entry*.19,.08,.187,y+.86,y+2.551,oak,WOOD);
        }
        for(const level of [.904,2.486]){
          box(0,back+entry*.193,7.72,.225,y+level-.043,y+level+.043,oak,WOOD);
          box(0,back+entry*.292,7.74,.039,y+level-.064,y+level+.064,coal,METAL);
        }
        trim(false);
        for(let i=-2;i<=2;i++)box(i*.917,back,.115,.23,y+.98,y+2.44,oak,WOOD);
      }
      // Each flight lies over the previous one. Return by the centre aisle.
      // Draw only close joinery in the small street batches; shell and
      // openings still read from the opposite hillside.
      B.at(s,z,Math.PI/2,nearKey(s,z));
      function piece(l:number,r:number,t:number,u:number,y:number,top:number,c:Tint,mat=WOOD,solid=true){
        const x=entry*(l+r)/2,v=entry*(t+u)/2;
        B.box(x-(r-l)/2,x+(r-l)/2,y,top,v-(u-t)/2,v+(u-t)/2,c,mat,true);
        if(solid)body.add(s+x,z+v,r-l,u-t,y,top);
      }
      piece(-a+.18,a-.18,-b+.18,b-.18,e-.15,e,oak);
      for(let j=1;j<storeys;j++){
        const y=base+story*j;
        piece(-a+.18,edge,-b+.18,b-.18,y-.16,y,oak);
        piece(edge,a-.18,-b+.18,-half,y-.16,y,oak);
        piece(edge,a-.18,half,b-.18,y-.16,y,oak);
        body.stairs(false,s+entry*(a+edge-.18)*.5,z+entry*half,z-entry*half,a-.18-edge,y-story,y,n,y-story-.25,.25);
        for(let i=0;i<n;i++){
          const t=half-step*i,top=y-(n-i-1)*story/n;
          // Open joints between sawn treads: no shared vertical face
          // with the next riser, joist or landing.
          piece(edge+.002,a-.185,t-step+.0015,t-.0015,top-.25,top,i%3?oak:[.192,.107,.051],WOOD,false);
          if(i%3===0)piece(edge+.012,edge+.107,t-.1,t,top,top+.94,oak,WOOD,false);
        }
        // Rotate the builder to cut the two sloping oak rails in elevation.
        B.at(s,z,q.heading+Math.PI/2,nearKey(s,z));
        for(const h of [.04,.93])B.rake(-half,y+h,half,y+h-story,-edge-.123,-edge,.115,oak);
        B.at(s,z,Math.PI/2,nearKey(s,z));
        body.add(s+entry*(edge+.057),z,.114,run,y-story,y+.94);
        // A different use for each upper bay: stacked bolts of cloth,
        // storage chests, or a mattress and folded coverlet.
        const u=-a+.39,dye=(seed*31+j*.47)%1,linen=dye<.41?reed:dye<.74?shutters:brick;
        // Narrow woven runners leave the end landings and the stair edge bare.
        const rug=Math.min(2.45,a*.48),length=Math.min(3.56,b-1.22);
        piece(-rug*.5,rug*.5,-length,length,y+.006,y+.016,linen,LINEN,false);
        for(const k of signs)for(const u of [.19,.31,.54]){
          piece(-rug*.5,rug*.5,k*(length-u)-.023,k*(length-u)+.023,y+.016,y+.021,lime,LINEN,false);
        }
        const count=Math.max(1,Math.floor((d-3)/4.8));
        for(let i=0;i<count;i++){
          const t=(i-Math.floor(count/2))*4.48;
          if(j===1&&i===Math.floor(count/2)){
            const [l,r,low,high,back,front]=berth(q);
            body.add(s+entry*(l+r)/2,z,r-l,front-back,base+low,base+high);
            B.bays.set(q,linen);
            continue;
          }
          const kind=1+Math.floor((seed*171+i*3.37+j*.71)%2);
          const top=y+(kind===1?.64:.77);
          piece(u,u+1,t-1.11,t+1.11,y,top,oak);
          if(kind===1){
            for(const k of signs)piece(u-.01,u+1.01,t+k*.82-.05,t+k*.82+.05,y,top+.017,coal,STONE,false);
            piece(u+.92,u+1.05,t-.076,t+.076,top-.21,top-.02,reed,STONE,false);
          }else for(let k=0;k<4;k++)piece(u+.14,u+.87,t-.75,t+.32,top+.081*k,top+.08+.081*k,k%2?linen:lime,LINEN,false);
        }
      }
      piece(edge,a-.18,half-.1,half,base+(storeys-1)*story,base+(storeys-1)*story+.9,oak);
      B.at(s,z,Math.PI/2);
    }else box(0,0,w,d,base+CEILING,e,wall,code,true);
    // Long faces: plaster or boarded storeys separated by exposed sills.
    // Each facade uses the same window definition as the ground-level homes.
    for(const k of signs){
      const front=k*b;
      for(let j=0;j<storeys;j++){
        const y=base+j*story, f=front+k*.053;
        const facade=(width:number,X:number,Z:number,side:boolean)=>{
          // A continuous outer wythe with splayed jambs. Keep the sash
          // just outside the supporting wall, behind the shutter leaves.
          const n=side?[k,0,0]:[0,0,k],u=side?[0,0,-k]:[k,0,0];
          const p=(x:number,h:number,out:number)=>[X+u[0]*x+n[0]*out,y+h,Z+u[2]*x+n[2]*out];
          const face=(l:number,r:number,lo:number,hi:number,out=.05)=>{
            const uv=[[l,lo],[r,lo],[r,hi],[l,hi]];
            B.quad(uv.map(([x,h])=>p(x,h,out)),uv.map(([x,h])=>[x+width/2,h]),n,wall,code,width,2+seed+.036*j);
          };
          const count=Math.floor((width-1.4)/2.4)+1;
          face(-width/2,width/2,0,.76);
          face(-width/2,width/2,2.38,story-.21);
          let edge=-width/2;
          const reveal=timber?oak:tint(marl,.83);
          const corners=(r:number,l:number,h:number)=>[[-r,l],[r,l],[r,h],[-r,h]];
          const inner=corners(.43,.795,2.35),outer=corners(.49,.76,2.38);
          for(let i=0;i<count;i++){
            const x=(i-(count-1)*.5)*2.4;
            face(edge,x-.49,.76,2.38);
            face(x-.43,x+.43,.795,2.35,-.04);
            for(let m=0;m<4;m++){
              const t=(m+1)%4,len=m%2?1.62:.98;
              const corner=(j:number,near:boolean)=>{
                const [dx,h]=(near?outer:inner)[j];
                return p(x+dx,h,near?.05:-.04);
              };
              const normal=[[0,1,0],u.map(v=>-v),[0,-1,0],u][m];
              B.quad([corner(m,true),corner(t,true),corner(t,false),corner(m,false)],
                [[0,0],[len,0],[len,.11],[0,.11]],normal,reveal,timber?JOINERY:STONE);
            }
            edge=x+.49;
          }
          face(edge,width/2,.76,2.38);
        };
        if(j?k===entry:k!==entry)facade(w,0,f,false);
        if(j)facade(d,(a+.053)*k,0,true);
        box(0,front,w+.23,.43,y+story-.32,y+story-.06,timber?oak:marl,timber?WOOD:sandstone,true);
        if(j>0)box(k*a,0,.29,d+.2,y-.22,y+.02,timber?oak:marl,timber?WOOD:sandstone,true);
      }
      const post=timber?oak:lime;
      for(const side of signs)box(k*(a-.1),side*(b-.1),.48,.47,base,e,post,timber?WOOD:sandstone,true);
      if(frame||court){
        for(let j=-2;j<=2;j++){
          const t=j*d*.19;
          box(k*(a+.19),t,.65,.59,base-.55,e-.16,frame?oak:marl,frame?WOOD:sandstone,true);
          box(k*(a+.23),t,.8,.74,e-1.18,e-.74,post,frame?WOOD:sandstone,true);
        }
      }
      trim(true);
      // Sills and projecting heads share the window grid of the distant
      // wall. Keep fine shutter and hinge work in the close street batch.
      const count=Math.floor((w-1.4)/2.4)+1;
      for(let j=0;j<storeys;j++){
        if(!j&&k===entry||j&&k!==entry)continue;
        const y=base+j*story,lintel=timber?oak:tint(lime,.78+seed*.28);
        const keep=(seed*173+j*.37)%1;
        const material=timber?WOOD:STONE;
        B.at(s,z,Math.PI/2,nearKey(s,z));
        for(let i=0;i<count;i++){
          const u=(i-(count-1)/2)*2.4;
          box(u,front+k*.163,1.12,.29,y+.747,y+.873,lintel,material,true);
          box(u,front+k*.121,1.06,.194,y+2.27,y+2.43,lintel,material,true);
          if(j>2||keep<.18)continue;
          for(const v of signs){
            const x=u+v*.629;
            if(!timber){
              const leaf=(i*.131+keep+v*.07+1)%1;
              const shut=leaf>.936?.284:.629;
              const t=u+v*shut;
              box(t,front+k*.155,.377,.092,y+.88,y+2.244,shutters,WOOD);
              for(const h of [.99,2.06])box(t,front+k*.211,.352,.031,y+h,y+h+.065,coal,METAL);
            }else box(x,front+k*.115,.138,.22,y-.013,y+story-.213,oak,WOOD);
          }
        }
        trim(true);
      }
      // Hooded lintel and the loft door for the hoist above it.
      if(k===entry)box(0,front+k*.22,2.7,.81,base+2.76,base+2.96,post,timber?WOOD:sandstone,true);
      // Keep the main loft light and the diagonal truss in the silhouette.
      trim(false);
      box(0,front+k*.083,1.44,.19,e+.09,e+rise*.63,coal,GLASS);
      box(0,front+k*.23,.153,.22,e+.06,e+rise*.67,oak,WOOD);
      box(0,front+k*.19,1.82,.43,e+.03,e+.21,post,timber?WOOD:sandstone);
      trim(true);
      if(timber||kiln){
        box(0,front+k*.87,.22,2.23,e+rise*.62,e+rise*.62+.25,oak,WOOD,true);
        box(0,front+k*1.82,.064,.063,e-.81,e+rise*.62,coal,WOOD);
      }
      // Porches on the workhouse side. Gable bands sit proud of the
      // infill; in the kiln country the high vents are kept unglazed.
      if(rural||kiln||trade==='stone'){
        const P=trade==='stone'?lime:oak, pat=trade==='stone'?sandstone:WOOD;
        const wide=w*(kiln?.39:.32),Z=front+k*.115;
        for(const sign of signs){
          box(sign*wide,Z,.22,.22,base+.4,e+.024,P,pat,true);
          box(sign*wide,Z,.41,.39,base+.48,base+.93,marl,STONE,true);
          box(sign*wide,Z,.44,.36,e-.52,e-.22,P,pat,true);
        }
        for(let j=0;j<3;j++)box(0,Z+k*.05,w+.39,.32,e-.54+j*.21,e-.47+j*.21,P,pat);
      }
      if(frame){
        trim(false);
        for(let j=-3;j<=3;j++){
          const x=j*a*.24;
          box(x,front+k*.3,.24,.24,e-.16,e+rise*(1-Math.abs(x)/(a+1)),oak,WOOD);
        }
        box(0,front+k*.38,w+1.8,.37,e-.51,e-.12,oak,WOOD,true);
        const rail=front+k*.405;
        for(const sign of signs){
          B.solidRake(sign*(a-.13),e+.15,sign*1.28,e+rise*.812,rail-.144,rail+.144,.36,oak);
          B.solidRake(sign*(a*.22),e+.074,sign*a*.59,e+rise*.337,rail-.114,rail+.114,.254,oak);
          for(let j=0;j<storeys;j++){
            const y=base+story*j;
            B.solidRake(sign*(a-.26),y+story-1.81,sign*(a-1.8),y+story-.26,rail-.242,rail-.071,.223,oak);
          }
        }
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
            box(u,t,.44,1.18,base+.37*j,base+.37*j+.34,oak,WOOD,true);
            box(u,t+.591,.371,.047,base+.37*j+.03,base+.37*j+.297,reed,WOOD);
          }
        }else if(kiln){
          for(const dx of [-.69,.57]){
            const y=base+1.3+r()*.44;
            body.add(s+x+dx,z+t,1.2,1.2,base-.42,y+.053,true);
            B.cyl(x+dx,t,.57,base-.42,y,14,oak,WOOD);
            for(const h of [base+.12,y-.37,y-.09])B.cyl(x+dx,t,.6,h,h+.09,14,coal,METAL);
            box(x+dx,t,.88,.89,y-.03,y+.053,reed,WOOD);
          }
        }else if(trade==='byre'){
          for(let j=-2;j<=2;j++)box(x+j*.77,t,.11,.15,base-.68,base+.94,oak,WOOD,true);
          for(const h of [.17,.49,.8])box(x,t,3.5,.16,base+h,base+h+.085,reed,WOOD,true);
        }else{
          for(let i=0;i<3;i++)box(x,t,3.66-i*.68,1.1,base-.38+i*.51,base+.11+i*.51,i%2?marl:lime,STONE,true);
        }
      }
      trim(false);
    }
    if(kiln||frame){
      // Roof vents for grain and for seasoning the bridge ribs.
      const cap=e+rise;
      box(0,0,w*.33,d*.64,cap-rise*.37,cap+1.02,coal,WOOD,true);
      for(let j=0;j<3;j++)box(0,0,w*.35,d*.66,cap+j*.35,cap+j*.35+.14,oak,WOOD);
      gable(0,0,w*.36,d*.67,cap+1.04,2.16,roof);
    }else if(!frame){
      const x=a*.53,t=b*(r()-.5),y=e+rise*.79;
      box(x,t,.84,1.18,e,y,brick,WALL+16,true);box(x,t,1.14,1.44,y-.44,y-.17,marl,sandstone,true);
      box(x,t,.76,1.07,y,y+.4,coal,WOOD,true);
      if(trade==='byre'){
        // Ridge ventilators with louvres above the winter pens.
        for(const z1 of [-b*.51,b*.51]){
          box(0,z1,2.2,2,e+rise-.47,e+rise+1.07,oak,WOOD,true);
          for(const h of [.45,.73,.97])box(0,z1,2.3,2.1,e+rise+h,e+rise+h+.085,coal,WOOD);
          gable(0,z1,2.35,2.13,e+rise+1.07,.99,lichen);
        }
      }
      if(storeys>=3){
        // Projecting timber galleries on the upper, lake-facing floor.
        const h=e-story;
        box(0,b+.57,w*.78,1.43,h-.28,h+.05,oak,JOINERY,true);
        box(0,b+1.08,w*.8,.25,h-.47,h-.28,dye,WOOD,true);
        // Carry the outer beam on paired knees, not a floating deck.
        B.at(s,z,Math.PI);
        for(let j=-2;j<=2;j++){
          const u=j*w*.192;
          B.solidRake(b+.04,h-1.39,b+1.19,h-.32,-u-.095,-u+.095,.21,oak);
        }
        B.at(s,z,Math.PI/2);
        trim(true);
        box(0,b+1.18,w*.81,.2,h+.93,h+1.07,dye,WOOD,true);
        for(let j=-4;j<=4;j++)box(j*w*.096,b+1.18,.134,.16,h,h+1.04,oak,WOOD,true);
        trim(false);
      }
    }
  }
}
