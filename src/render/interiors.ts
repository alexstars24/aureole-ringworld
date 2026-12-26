// Room-scale joinery and objects. Work in the house frame, on the same
// measured furniture as the visitor and the camera. Dyes recur on shutters,
// blankets and the short piece worked on the loom.
import { type Builder, STONE, WOOD, JOINERY, EMBER, METAL, GLAZE, LINEN, PAPER } from './masonry-kit.ts';
import type { House } from '../ring/villages.ts';
import { mulberry } from '../ring/noise.ts';

export function interior(B:Builder,house:House,area:number,dye:number[]) {
  const room=house.room!, fl=house.floor, home=room.domestic;
  const oak=[.16,.083,.042], ash=[.348,.211,.105], bone=[.68,.565,.36], red=[.361,.088,.033],
    iron=[.052,.055,.051], brass=[.436,.262,.074], stone=[.34,.309,.25], coal=[.029,.021,.016];
  const r=mulberry(2989+area*443+(home?7:0));
  const metal=(c:number[])=>c===iron||c===brass;
  const part=(x:number,y:number,z:number,w:number,t:number,d:number,c=oak,mat=metal(c)?METAL:JOINERY)=>{
    B.box(x-w/2,x+w/2,fl+y,fl+y+t,z-d/2,z+d/2,c,mat,true);
    // Structural ends and shelves extend beyond the furniture footprint.
    // Do not add decorative trim, soft bedding or another walking floor.
    const pendant=(mat===EMBER&&y>2)||(mat===METAL&&y>2.3&&t>.035);
    if(pendant||
       (mat===JOINERY||mat===STONE||mat===WOOD)&&t>.065&&y>.03&&
       Math.max(w,d)>.42&&Math.min(w,d)>.075&&y+t<3.2&&
       !room.furniture.some(([l,r,b,h,a,e])=>x-w/2>=l&&x+w/2<=r&&z-d/2>=a&&z+d/2<=e&&y>=b&&y+t<=h))
      room.trim.push([x-w/2,x+w/2,y,y+t,z-d/2,z+d/2]);
  };
  // Turn a cross-section around the upright, with an actual recessed mouth.
  function turn(x:number,h:number,z:number,section:number[][],color:number[],n=12,mat=metal(color)?METAL:WOOD) {
    for(let i=1;i<section.length;i++){
      const [a,y]=section[i-1],[b,v]=section[i],m=Math.hypot(a-b,v-y);
      const point=(k:number,radius:number,height:number)=>[x+radius*Math.cos(2*Math.PI*k/n),fl+h+height,z+radius*Math.sin(2*Math.PI*k/n)];
      for(let k=0;k<n;k++){
        const az=2*Math.PI*(k+.5)/n,u=2*Math.PI*a/n;
        B.quad([point(k+1,a,y),point(k,a,y),point(k,b,v),point(k+1,b,v)],[[u,0],[0,0],[0,m],[u,m]],
          [Math.cos(az)*(v-y)/m,(a-b)/m,Math.sin(az)*(v-y)/m],color,mat);
      }
    }
  }
  function jug(x:number,y:number,z:number,size:number,c:number[]){
    turn(x,y,z,[[.29,0],[.46,.38],[.42,.58],[.19,.79],[.18,.93],[.24,.96],[.23,1],[.14,1],[.12,.83]]
      .map(([a,b])=>[a*size,b*size]),c,10,GLAZE);
    turn(x,y,z,[[size*.463,size*.39],[size*.456,size*.449]],bone,10,GLAZE);
  }
  // Barred circles, the grip of a key, a hoop and a mill wheel are seen
  // edge-on as well as from the front, so give the rim a real thickness.
  function hoop(x:number,y:number,z:number,rad:number,thick:number,c:number[],n=20){
    const point=(i:number,a:number,d:number)=>[x+Math.cos(i*2*Math.PI/n)*a,fl+y+Math.sin(i*2*Math.PI/n)*a,z+d];
    for(let i=0;i<n;i++)for(const k of [-1,1]){
      const a=rad+thick*k/2,az=2*Math.PI*(i+.5)/n,b=rad-thick*k/2,t=thick*.44*k;
      const uv=[[0,0],[6.28*rad/n,0],[6.28*rad/n,thick],[0,thick]];
      B.quad([point(i,a,-t),point(i+1,a,-t),point(i+1,a,t),point(i,a,t)],uv,[k*Math.cos(az),k*Math.sin(az),0],c,metal(c)?METAL:WOOD);
      B.quad([point(i,a,t),point(i+1,a,t),point(i+1,b,t),point(i,b,t)],uv,[0,0,k],c,metal(c)?METAL:WOOD);
    }
  }
  // Deep jambs, knee braces and a peg rail break the large wall planes.
  for(const k of [-1,1]){
    for(const z of [-3.68,-1.55,1.12,3.68]){
      part(k*4.75,0,z,.2,3.29,.21);
      part(k*4.68,2.67,z,.31,.12,.35,ash);
      part(k*4.58,2.79,z,.54,.19,.23);
    }
    part(k*4.64,2.98,0,.35,.23,7.78);
    part(0,3.02,k*1.55,9.65,.17,.19);
    part(k*4.735,.04,0,.14,.17,7.7,ash);
    part(k*3.19,1.93,3.68,2.55,.12,.11);
    for(let j=-2;j<=2;j++)part(k*3.19+j*.42,1.87,3.56,.063,.14,.25,ash);
    for(const x of [1.4,4.44])part(k*x,.03,-3.73,.16,3.27,.17);
    for(let j=0;j<3;j++)part(k*1.4,.14+j*1.33,-3.63,.21,.072,.08,brass);
  }
  // Two leaves and a seal in the lamplight. The page occupies the same
  // lectern in both layouts, so the approach never requires a jump.
  part(-.67,.921,-3.34,.23,.03,.26,red,WOOD);
  turn(-.67,.951,-3.34,[[.061,0],[.061,.026],[.006,.026]],brass,10);
  for(const k of [-1,1]){
    part(k*1.03,.765,-3.28,.088,.15,.86,ash);
    part(k*1.03,.18,-3.28,.092,.073,.65,ash);
  }
  if(home){
    // Box bed and folded coverlet, rather than a second archive in a house.
    const [bed,,table,seat]=room.furniture;
    for(const item of [bed,table,seat]){
      const [l,u,,top,b,f]=item,h=item===bed?.28:top;
      part((l+u)/2,h-.088,(b+f)/2,u-l,.088,f-b,ash);
      for(const a of [l+.083,u-.083])for(const d of [b+.11,f-.11])part(a,0,d,.091,h-.081,.104);
      part((l+u)/2,.15,(b+f)/2,.09,.064,f-b-.12);
    }
    const bx=(bed[0]+bed[1])/2,dir=-Math.sign(bx),tx=(table[0]+table[1])/2,tz=(table[4]+table[5])/2;
    part(bx,.26,2.02,1.57,.21,2.7,oak);
    part(bx,.47,2.02,1.58,.172,2.7,bone,LINEN);
    part(bx,.642,2.96,1.26,.16,.59,bone,LINEN);
    part(bx,.63,1.64,1.61,.101,1.97,dye,LINEN);
    for(const d of [.72,.79,.97,2.36,2.51])part(bx,.731,d,1.615,.012,.041,bone,LINEN);
    part(bx,.12,3.38,1.62,.99,.105);part(bx,.99,3.38,1.66,.14,.14,ash);
    if(room.furniture[4]){
      const [a,b,,,c,d]=room.furniture[4],x=(a+b)/2;
      part(x,.14,(c+d)/2,b-a,.26,d-c); part(x,.4,(c+d)/2,b-a,.13,d-c,bone,LINEN);
      part(x,.53,(c+d)/2-.17,b-a,.04,d-c-.36,red,LINEN);
      for(let j=0;j<7;j++)part(x-.54+j*.179,0,d,.077,.85,.055,ash);
      part(x,.84,d,1.25,.07,.08);
    }
    if(room.partition){
      const screen=room.walls[6][4]+.065;
      for(const dx of [-.8,.8])part(bx+dx,0,screen,.08,2.44,.12);
      for(const h of [.08,1.03,2.38])part(bx,h,screen,1.67,.08,.12,ash);
      for(let j=0;j<14;j++){
        const u=bx-.73+.112*j;
        part(u,.15,screen,.109,.9,.092,oak);
        part(u,1.08,screen,.044,1.31,.045,ash);
        if(area===3||area===5)part(u,1.12,screen+.027+.028*Math.sin(j*2),.113,1.17,.026,j%6===0?bone:dye,LINEN);
      }
    }
    // The work table carries food, yarn bobbins or a binder's folded sheets.
    if(area===3||area===5||area===2){
      for(let j=0;j<7;j++){
        const x=tx+dir*(.24-.066*j),z=tz-.74+j*.224;
        if(area===3){
          turn(x,.81,z,[[.1,0],[.1,.035],[.081,.036],[.081,.238],[.11,.24],[.11,.28],[.002,.28]], [red,dye,bone][j%3]);
        }else if(area===5){
          part(tx,.812+.024*j,tz-.44,.76,.023,.66,j%3?bone:red,PAPER);
          part(tx+dir*.18,.815+.018*j,tz+.36,.49,.018,.63,j%3?bone:dye,PAPER);
        }else{
          part(x,.81+j*.05,tz,.13,.049,1.32+r()*.59,j%3?ash:oak);
          part(x,.855+j*.05,tz+.36,.054,.012,.024,coal);
        }
      }
    }else{
      for(const d of [-.54,.54]){
        turn(tx-dir*.26,.812,tz+d,[[.09,0],[.18,.09],[.176,.113],[.159,.109],[.07,.025],[.002,.024]],bone);
        jug(tx+dir*.42,.81,tz+d,.25,dye);
      }
      jug(tx+dir*.23,.81,tz,.44,red);
    }
    // Hanging rail and turned cups catch the light just above the ledger.
    part(0,2.31,-3.66,2.59,.093,.33,ash);
    for(let i=-3;i<=3;i++){
      const x=i*.34;
      if(area===5||area===3){
        const cloth=[bone,dye,red][(i+4)%3],h=.44+r()*.59;
        part(x,2.34-h,-3.52,.278,h,.055,cloth,LINEN);
        for(const k of [0,1])part(x,2.37-h+.06*k,-3.49,.28,.024,.019,bone,WOOD);
      }else if(area===2||area===6){
        part(x,1.6,-3.58,.045,.73,.057,ash);part(x,1.53,-3.59,.127,.2,.094,iron);
      }else if(i%2===0){
        hoop(x,2.217,-3.59,.091,.019,iron,10);
        part(x,1.93,-3.59,.033,.198,.05,oak);hoop(x,1.78,-3.6,.149,.043,area===0?brass:iron);
      }
      if(r()>.41)jug(x,2.405,-3.65,.22+.13*r(),i%2?dye:bone);
    }
    // Stone hearth on the back wall. Recessed jambs, tapered hood, fired
    // clay, black grate, warm coals, hanging blackened kettle and trivet.
    const x=-3.51;
    part(x,0,-3.32,2.15,.186,1.12,stone,STONE);
    part(x,.18,-3.69,1.81,1.19,.19,coal,STONE);
    for(const k of [-1,1])for(let j=0;j<5;j++)part(x+k*.85,.17+j*.199,-3.36,.31+(j%2)*.14,.19,.89,stone,STONE);
    part(x,1.15,-3.35,2.2,.23,1,stone,STONE);part(x,1.34,-3.35,2.3,.12,1.13,ash);
    part(x,1.43,-3.54,1.62,.29,.56,stone,STONE);part(x,1.72,-3.56,1.21,.3,.52,stone,STONE);
    part(x,2,-3.56,.88,1.34,.5,stone,STONE);
    for(let i=0;i<9;i++)part(x-.51+i*.127,.19,-3.23,.113,.08+r()*.15,.36,i%2?coal:red,i%2?WOOD:EMBER);
    for(let j=-3;j<=3;j++)part(x+j*.16,.21,-3.01,.031,.22,.04,iron);
    part(x,.32,-3.01,1.24,.043,.055,iron);
    turn(x,.44,-3.29,[[.19,0],[.285,.11],[.221,.31],[.24,.351],[.002,.351]],iron);
    hoop(x,.75,-3.29,.201,.025,iron,14);part(x,.93,-3.29,.021,.255,.021,iron);
    for(let j=0;j<3;j++)jug(x-.77+j*.27,1.46,-3.09,.194+r()*.14,j%2?dye:bone);
  }
  // A working object rather than a caption identifies each household.
  const x=home?3.51:2.83, z=home?-3.53:-3.43, y=.84;
  part(x,y-.13,z,1.96,.13,.6,ash);part(x,.14,z,1.86,.57,.52);
  for(const k of [-1,1]){
    part(x+k*.8,0,z,.16,y,.49);
    part(x+k*.44,.24,z+.28,.76,.42,.055,ash);
    part(x+k*.35,.49,z+.32,.07,.068,.058,brass);
  }
  if(!home){
    // Working halls hold the public equipment; the domestic implements
    // on the other side of the green are not museum replicas of it.
    if(area===0){
      for(const h of [1.18,2.55])part(0,h,-3.744,3.38,.084,.082,ash);
      for(const u of [-1.67,1.67])part(u,1.21,-3.744,.08,1.35,.086,ash);
    }
    if(area===4){
      for(const k of [-1,1]){
        const u=x+k*.45;
        part(u,1.12,z,.078,.66,.114,iron);
        hoop(u,1.95,z,.201,.066,iron);part(u+.1,1.13,z,.27,.104,.12,iron);
        part(u,2.09,z-.09,.094,.088,.32,brass);
      }
    }else if(area===1||area===7){
      for(let i=0;i<4;i++){
        const u=x-.684+.456*i,h=.56+r()*.5;
        turn(u,y,z,[[.125,0],[.196,h*.29],[.17,h*.82],[.084,h*.97],[.132,h],[.006,h]],i%2?ash:bone);
        for(let j=1;j<4;j++)turn(u,y,z,[[.2,.16*j],[.197,.16*j+.026]],dye);
      }
    }else if(area===6||area===2){
      // Model of the crossing, with its suspended walk and uneven towers.
      for(let j=-3;j<=3;j++){
        part(x+j*.269,y,z,.121,.51,.28,stone,STONE);
        part(x+j*.269,1.37,z,.275,.116,.39,ash);
        if(Math.abs(j)===3||!j){
          part(x+j*.269,1.49,z,.221,j?.317:.544,.31,bone,STONE);
          part(x+j*.269,j?1.807:2.034,z,.262,.085,.35,dye);
        }
      }
    }else if(area===3||area===5){
      for(const k of [-1,1])for(let j=0;j<7;j++)part(x+k*.44,y+j*.117,z,.75,.113,.52,j%3?dye:bone,WOOD);
    }else{
      for(const k of [-1,1])part(x+k*.78,y,z,.094,1.29,.14);
      part(x,2.1,z,1.77,.117,.19,ash);
      for(const k of [-1,1]){
        const u=x+k*.381,h=k===1?.76:.54;
        turn(u,2.04-h,z,[[.314,0],[.328,.061],[.24,.124],[.148,h-.074],[.083,h]],brass,14);
        part(u,2.04-h-.112,z,.074,.19,.064,iron);
      }
    }
  }else if(area===0){
    for(const k of [-1,1])part(x+k*.76,y,z,.105,1.3,.103);
    part(x,2.08,z,1.78,.129,.16,ash);
    turn(x,1.2,z,[[.49,0],[.47,.081],[.351,.16],[.265,.57],[.208,.667],[.048,.7]],brass,18);
    turn(x,1.68,z,[[.294,0],[.289,.048]],oak,18);
    part(x,1.86,z,.088,.25,.08,iron);part(x,1.07,z,.092,.256,.092,iron);
  }else if(area===1){
    hoop(x,1.53,z,.57,.089,ash);hoop(x,1.53,z,.102,.062,iron);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);
      const p=(t:number,w:number)=>[x+t*dx-w*dy,fl+1.53+t*dy+w*dx,z+.031];
      B.quad([p(.08,-.025),p(.58,-.042),p(.58,.042),p(.08,.025)],[[0,0],[.5,0],[.5,.08],[0,.08]],[0,0,1],oak,WOOD);
      part(x+.59*dx,1.48+.59*dy,z,.093,.093,.42,dye);
    }
    part(x,1.45,z,.16,.16,.6,brass);
  }else if(area===2){
    for(let i=0;i<5;i++){
      const u=x-.73+i*.366,h=.49+r()*.88;
      turn(u,y,z,[[.123,0],[.11,h],[.004,h]],i%2?ash:oak,9);
      for(let j=0;j<4;j++)part(u,y+.03+j*.12,z+.114,.13,.024,.021,bone,WOOD);
    }
  }else if(area===3){
    for(const k of [-1,1])part(x+k*.77,y,z,.11,1.42,.12);
    for(const h of [.96,1.58,2.12])part(x,h,z,1.73,.102,.161,ash);
    for(let i=0;i<29;i++)part(x-.641+i*.046,1.04,z+.087,.016,1.173,.012,bone,LINEN);
    for(let i=0;i<11;i++)part(x,1.04+i*.052,z+.1,1.33,.051,.021,i===6||i===8?[.053,.168,.352]:i%3?red:bone,LINEN);
  }else if(area===4){
    part(x,y,z-.18,1.72,1.48,.082,dye,WOOD);
    for(const k of [-1,1]){
      const u=x+k*.39;
      hoop(u,1.91,z,.183,.055,iron);part(u,1.08,z,.081,.652,.087,iron);
      for(const h of [1.13,1.26])part(u+.106,h,z,.18,.076,.078,iron);
      part(u,2.032,z-.03,.055,.09,.3,iron);
    }
  }else if(area===5){
    for(const k of [-1,1])part(x+k*.67,y,z,.162,1.31,.16);
    part(x,1.96,z,1.69,.183,.29,ash);part(x,1.16,z,1.36,.15,.56);
    part(x,1.23,z,.15,1.11,.148,iron);part(x,2.19,z,1.04,.058,.067,brass);
    for(let i=0;i<5;i++)part(x,.842+i*.063,z,1.08,.059,.49,i%2?bone:dye,PAPER);
  }else if(area===6){
    for(let i=0;i<11;i++){
      const a=i*Math.PI/11,b=a+.273;
      const p=(t:number,r:number)=>[x+Math.cos(t)*r,fl+1.22+Math.sin(t)*r,z+.192];
      B.quad([p(a,.49),p(a,.793),p(b,.793),p(b,.49)],[[0,0],[.3,0],[.3,.18],[0,.18]],[0,0,1],i%2?bone:stone,STONE);
    }
    for(const k of [-1,1])part(x+.636*k,y,z,.312,.38,.4,stone,STONE);
  }else{
    for(let j=0;j<2;j++){
      const u=x-.41+.826*j;
      for(let i=0;i<12;i++)turn(u,y+i*.043,z,[[.19+i*.011,0],[.201+i*.011,.045]],i%3?ash:bone,9,GLAZE);
      hoop(u,1.42,z,.197,.026,ash,12);
    }
  }
  if(!home){
    for(const x of [-3.41,3.32]){
      part(x,2.73,-.11,.83,.076,.55,iron);part(x,2.798,-.11,.031,.53,.032,iron);
      for(const q of [-1,1]){
        part(x+q*.28,2.38,-.11,.147,.32,.154,bone,EMBER);
        for(const h of [2.34,2.68])part(x+q*.28,h,-.11,.22,.054,.22,brass);
      }
    }
    for(const h of [.16,2.73])part(-3.42,h,-3.63,2.42,.11,.45);
    for(const u of [-4.57,-2.24])part(u,0,-3.63,.092,2.78,.47);
    for(const z of [1.5,2.4])jug(-4.46,.49,z,.38+r()*.14,dye);
  }
}
