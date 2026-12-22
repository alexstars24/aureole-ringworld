import * as T from 'three/webgpu';

// The nine street casts share the original per-person colours, work cycles
// and walking paths. Use broad planes at crowd scale, keeping the same
// proportions, stepped hairline and eye design as the block-print traveller.
export function blockResident(robe:number,role:number,far=false){
  const positions:number[]=[],normals:number[]=[],slots:number[]=[],hinges:number[]=[],joints:number[]=[],pigment:number[]=[],indices:number[]=[];
  const cube=new T.BoxGeometry(),{position:p,normal:n}=cube.attributes;
  function panel(slot:number,x:number,y:number,z:number,w:number,h:number,d:number,joint=0,tint=0x201c22){
    // An unattended load on the receiving rack uses just the tied parcel.
    if(role===9&&slot!==14)return;
    if(far&&(slot===7||slot===9||slot===13&&w<.04||Math.max(h,d,w)<.14||h<.08&&w<.35))return;
    const base=slots.length,ink=new T.Color(tint);
    for(let i=0;i<p.count;i++){
      positions.push(x+w*p.getX(i),y+h*p.getY(i),z+d*p.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      // One bone per carved block. Comparing the vertex height to a
      // joint used to stretch the two halves of a sleeve or boot apart.
      slots.push(slot);joints.push(joint);hinges.push(+(joint!==0&&y<(joint<3?.475:1.11)));pigment.push(ink.r,ink.g,ink.b);
    }
    for(const i of cube.index!.array)indices.push(base+i);
  }
  const long=robe===1,cap=[0,2,5,6,8].includes(role),apron=role===4||role===8;
  for(const k of [-1,1]){
    const leg=k<0?1:2,arm=leg+2,x=.094*k,a=.237*k;
    panel(1,x,.66,0,.16,.45,.166,leg);panel(1,x,.391,0,.146,.166,.142,leg);
    panel(4,x,.202,0,.15,.215,.16,leg);panel(5,x,.31,0,.156,.052,.17,leg);
    panel(4,x,.059,.033,.16,.118,.24,leg);
    panel(0,a,1.23,0,.137,.305,.16,arm);panel(5,a,1.313,0,.15,.128,.175,arm);
    panel(9,a,1.251,0,.159,.026,.184,arm);panel(0,a,.978,0,.13,.267,.132,arm);
    panel(apron?4:5,a,.881,0,.137,.078,.144,arm);panel(2,a,.798,0,.104,.108,.104,arm);
  }
  panel(0,0,1.12,0,.356,.517,.249);panel(0,0,.856,0,.39,.195,.271);
  if(long){
    panel(0,0,.61,0,.394,.39,.285);panel(0,0,.332,0,.43,.24,.323);
    panel(5,0,.247,0,.435,.047,.332);panel(9,0,.284,0,.435,.024,.332);
  }else panel(5,0,.78,0,.398,.04,.276);
  panel(4,0,.985,0,.384,.072,.282);panel(7,0,.985,.144,.063,.05,.023);
  panel(5,0,1.34,0,.39,.085,.298);panel(9,0,1.377,0,.335,.065,.313);
  panel(2,0,1.406,0,.149,.082,.137);
  for(const k of [-1,1])panel(7,0,1.17+k*.056,.131,.026,.026,.02);
  if(apron){
    panel(4,0,.973,.154,.24,.624,.034);
    for(const k of [-1,1])panel(4,.09*k,1.321,.164,.047,.105,.03);
  }
  if(role===5||role===7){
    panel(11,0,1.04,-.176,.397,.705,.058);panel(7,-.138,1.34,.161,.049,.05,.033);
  }
  if(role===6||role===7||role===8){
    // The same dyes recur in the belt purse, cuffs and a folded tool slip.
    const x=role===7?-.135:.13;
    panel(4,x,.902,.159,.108,.135,.059);
    panel(5,x,.931,.195,.119,.047,.024);
    panel(7,x,.92,.211,.027,.027,.012);
    if(role===8)panel(9,-.053,1.084,.176,.082,.059,.014);
    if(role===6)for(const k of [-1,1])panel(11,.237*k,.932,0,.14,.028,.14,k<0?3:4);
  }
  if(role===4){
    panel(16,.236,.716,.04,.033,.32,.034,4,0x493120);panel(16,.236,.585,.04,.097,.09,.16,4,0x7b6f61);
  }
  panel(2,0,1.554,0,.331,.296,.30);panel(3,0,1.588,-.089,.356,.272,.157);
  panel(3,0,1.684,0,.36,.09,.334);panel(3,0,1.734,0,.306,.033,.28);
  for(const k of [-1,1]){
    panel(3,.158*k,1.58,.054,.041,.173,.214);
    panel(3,.121*k,1.635,.154,.05,.063,.031);
    panel(2,.171*k,1.475,.046,.033,.059,.061);
    panel(13,.085*k,1.52,.155,.04,.059,.013);panel(13,.085*k,1.548,.156,.061,.013,.013);
    panel(13,.085*k-.009,1.536,.163,.014,.013,.009,0,0xffedc7);
    if(long)panel(7,.172*k,1.44,.06,.024,.026,.027);
  }
  panel(3,-.078,1.642,.159,.067,.037,.029);
  if(cap){
    panel(role===6?9:0,0,1.734,0,.384,.105,.364);
    panel(5,0,1.69,0,.392,.044,.369);panel(9,0,1.698,0,.404,.019,.382);
    panel(role===6?9:0,0,1.795,-.029,.321,.042,.286);
  }else if(long){
    panel(3,0,1.568,-.196,.191,.16,.117);panel(7,0,1.566,-.223,.196,.028,.069);
  }
  if(role>=7){panel(3,0,1.426,.122,.307,.096,.094);panel(3,0,1.369,.144,.226,.037,.067);}
  // A tied load sits between the two hands. Collapse the load alone on
  // empty trips without swapping the person's body or clothes.
  if(role!==2&&role!==3){
    panel(14,0,1.01,.365,.408,.223,.282,0,0xa2774d);
    panel(14,0,1.119,.365,.423,.036,.292,0,0xc69967);
    for(const k of [-1,1])panel(14,.142*k,1.02,.365,.028,.254,.298,0,0x594027);
  }
  if(role!==2&&role!==3&&role!==9){
    // The bucket's bail sits at the same grip as the tied bundle.
    const pail=(x:number,y:number,z:number,w:number,h:number,d:number,ink:number)=>panel(15,x,y,z,w,h,d,0,ink);
    pail(0,.779,.37,.294,.244,.256,0x885330);
    for(const k of [-1,1]){
      pail(k*.154,.853,.37,.02,.305,.031,0x45372c);
      pail(0,.785+k*.094,.37,.312,.029,.273,0x594d41);
      pail(.07*k,.798,.235,.012,.216,.009,0x593e26);
    }
    pail(0,1.006,.37,.458,.035,.037,0xba834c);
    pail(0,.899,.37,.264,.009,.232,0x608d98);
  }
  cube.dispose();
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('pigment',new T.Float32BufferAttribute(pigment,3));
  g.setAttribute('slot',new T.Float32BufferAttribute(slots,1));
  g.setAttribute('hinge',new T.Float32BufferAttribute(hinges,1));
  g.setAttribute('limb',new T.Float32BufferAttribute(joints,1));
  g.setIndex(indices);return g;
}
