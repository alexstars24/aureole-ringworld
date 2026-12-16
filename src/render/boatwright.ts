// One mould for the small river boats. Built only once per livery. Keep
// fine work separate from the silhouette and leave the traveller's footwell clear.
import * as T from 'three/webgpu';
import {attribute,texture,int,float,vec3} from 'three/tsl';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lock} from '../ring/boatways.ts';
import {NEAR_CASTER} from './shadows.ts';

const tar=0x392a24,red=0x763624,oak=0x845336,ash=0xb68049,end=0xc29a69;
const brass=0xd89f54,iron=0x3a3632,linen=0xe4cfa3,rope=0xb59461;
const {sin,cos,PI}=Math;
export function boatwright(boards:T.DataArrayTexture){
  const material=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide});
  const skin=attribute('skin','vec3'),scan=texture(boards,skin.xy).depth(int(3));
  const value=scan.b.sub(.5),grain=value.mul(1.71).mul(skin.z.max(0)).add(1).clamp(.33,1.51);
  const metal=skin.z.lessThan(0);
  material.colorNode=vec3(grain);
  material.roughnessNode=metal.select(.4,float(.79).sub(value.mul(.29)));
  material.metalnessNode=metal.select(.56,0);
  material.emissiveNode=attribute('color','vec3').mul(grain).mul(.17);
  const parts:T.BufferGeometry[]=[];
  // Grain along the board, not projected from the moving surface of the river.
  function paint(g:T.BufferGeometry,c:number,cross=false){
    g.deleteAttribute('uv');
    const p=g.attributes.position,col=new T.Color(c),rgb=new Float32Array(3*p.count),skin=new Float32Array(3*p.count);
    const finish=c===brass||c===iron?-1:c===rope||c===linen?.22:1;
    const shift=(parts.length%13)*.135;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      skin[3*i]=((cross?z:x)+y*.78)*1.43+shift;
      skin[3*i+1]=(cross?x:z)*.54;skin[3*i+2]=finish;
      col.toArray(rgb,i*3);
    }
    g.setAttribute('skin',new T.BufferAttribute(skin,3));g.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(g);
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number){
    paint(new T.BoxGeometry(w,h,d).translate(x,y,z),c,w>d);
  }
  function facet(p:number[][],c:number,cross=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3));g.setIndex([0,1,2,0,2,3]);
    g.computeVertexNormals();paint(g,c,cross);
  }
  function across(x:number,y:number,z:number,len:number,r:number,c:number,sides=10){
    paint(new T.CylinderGeometry(r,r,len,sides).rotateZ(PI*.5).translate(x,y,z),c,true);
  }
  function cord(r:number,...path:number[][]){
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
    paint(new T.TubeGeometry(curve,Math.ceil(path.length*1.6),r,6,false),rope);
  }
  function batch(){
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    for(const g of parts)g.dispose();parts.length=0;
    mesh.layers.set(NEAR_CASTER);mesh.castShadow=mesh.receiveShadow=true;return mesh;
  }
  // The inside bottom stays above the highest chop. The return lip of
  // each strake catches light at the waterline and under the rubbing strip.
  const mould=[[-2.48,.034,.725],[-2.16,.37,.615],[-1.77,.66,.542],[-1.34,.806,.492],[-.71,.932,.461],
    [0,.967,.45],[.68,.946,.466],[1.35,.827,.513],[1.76,.682,.57],[2.14,.434,.701],[2.63,.035,.917]];
  const seats=[[-1.34,1.356],[.18,1.73],[1.35,1.394]];
  function build(colour:number,launch:boolean){
    const pivot=launch?lock.bow:lock.aft;
    for(const k of [-1,1]){
      const frames=mould.map(([z,w,h])=>{
        const pt=(x:number,y:number)=>[k*w*x,y,z];
        return [pt(0,-.165),pt(.69,-.095),pt(.86,h*.25),pt(.848,h*.26),pt(.932,h*.554),
          pt(.916,h*.567),pt(.974,h*.739),pt(.981,h*.74),pt(1,h-.052),pt(1.021,h-.044),
          pt(1.017,h+.004),pt(.912,h+.015),pt(.91,h-.05),pt(.785,h*.52),pt(.695,.115),pt(0,.115)];
      });
      for(let i=1;i<frames.length;i++){
        const a=frames[i-1],b=frames[i];
        for(const [j,c] of [tar,red,tar,oak,tar,0x9b5f36,end,colour,brass,oak,ash,tar,0x9d6742,oak,tar].entries()){
          const p=[a[j],a[j+1],b[j+1],b[j]];if(k<0)p.reverse();facet(p,c);
        }
      }
      box(k*lock.span,.499,pivot,.09,.157,.184,tar);
      box(k*lock.span,.557,pivot,.097,.043,.179,brass);
    }
    for(const [z,h] of [[2.592,.94],[-2.452,.755]]){
      box(0,h*.424,z,.141,h*1.24,.148,oak);
      box(0,h*1.026,z,.151,.063,.161,brass);
      box(0,h*.745,z,.154,.047,.158,tar);
    }
    for(let i=-3;i<=3;i++)box(i*.169,.134,0,.161,.033,4.23-.119*i*i,i%2?oak:0x986745);
    for(const [z,width] of seats){
      box(0,.357,z,width,.062,.355,tar);
      for(const side of [-1,1])box(0,.401,z+.093*side,width+.03,.049,.178,side>0?ash:0xaf7848);
    }
    // Raised stern locker and triangular foredeck, fitted to the actual frames.
    for(const sign of [-1,1]){
      // The passenger needs a footwell. The loan boat instead has a
      // long foredeck with enough room to stow its towing line.
      if(!launch&&sign===1){
        box(0,.333,2.086,.638,.36,.067,oak);
        for(let j=0;j<4;j++){
          const a=j/4,b=a+.244,at=(k:number,t:number)=>[k*(.347-.294*t),.511+.214*t,2.051+.51*t];
          facet([at(-1,a),at(-1,b),at(1,b),at(1,a)],j%2?oak:ash,true);
        }
        across(0,.643,2.303,.363,.034,brass);
        for(const x of [-.094,.094])box(x,.608,2.303,.047,.075,.055,tar);
        continue;
      }
      for(let i=0;i<6;i++){
        const v=(j:number)=>j/6,z=(t:number)=>sign*(1.573+t*(sign>0?.99:.83));
        const y=(t:number)=>.41+t*(sign>0?.316:.174),w=(t:number)=>(1-t)*.64+.025;
        const a=v(i),b=v(i+1)-.004;
        facet([[-w(a),y(a),z(a)],[w(a),y(a),z(a)],[w(b),y(b),z(b)],[-w(b),y(b),z(b)]],i%2?oak:ash,true);
      }
      box(0,.263,sign*1.578,1.167,.273,.053,oak);
    }
    const shell=batch();
    for(const k of [-1,1]){
      for(const [z,w,h] of mould.slice(1,-1)){
        const a=new T.Vector3(k*.672*w,.136,z),b=new T.Vector3(k*.908*w,h-.018,z);
        const beam=new T.BoxGeometry(.051,a.distanceTo(b),.056).rotateZ(-Math.atan2(b.x-a.x,b.y-a.y));
        paint(beam.translate((a.x+b.x)/2,(a.y+b.y)/2,z),tar);
        across(k*w*.988,h-.077,z,.052,.0146,brass,6);
      }
      for(const [z,width] of seats){
        const x=k*(width*.5-.095);
        box(x,.284,z,.08,.25,.257,oak);
        for(const a of [-1,1])paint(new T.CylinderGeometry(.012,.016,.012,7).translate(x,.427,z+a*.09),iron);
      }
      for(const l of [-1,1])paint(new T.CylinderGeometry(.014,.022,.105,8).translate(k*lock.span,.602,pivot+.068*l),brass);
      // Narrow inlay on the forward seat; the loan boats have no house mark.
      for(const t of [1.203,1.492]){
        box(0,.427,t,1.19,.004,.034,colour);
        box(0,.427,t+.022,1.19,.004,.006,linen);
      }
      box(k*.521,.434,1.35,.065,.013,.37,tar);
      if(!launch)for(let q=0;q<3;q++)box(k*.431,.436,1.284+q*.062,.077,.019,.033,brass);
    }
    // The painter coils around the cleat. The two turns follow the slant
    // of the foredeck; the loose end runs through the eye at the stem.
    if(launch){
      box(0,.543,1.943,.171,.104,.114,tar);
      across(0,.611,1.943,.394,.026,brass);
      const coil=[];
      for(let i=0;i<=84;i++){
        const a=i*PI/10,r=.076+.00198*i,z=1.971+r*sin(a);
        coil.push([r*1.19*cos(a),.444+(z-1.573)*.318,z]);
      }
      cord(.018,...coil);
      cord(.018,coil.at(-1)!,[.148,.64,2.146],[.04,.692,2.307],[-.062,.793,2.478],[-.071,.815,2.55]);
    }
    // Oilcloth roll tied to the raised locker, not projecting through the sides.
    across(0,.633,-1.761,.892,.135,colour,14);
    for(const k of [-1,1]){
      across(k*.442,.633,-1.761,.025,.12,linen);
      across(k*.462,.633,-1.761,.014,.094,tar);
      for(const f of [.252,.297])across(k*f,.633,-1.761,.027,.144,rope);
      cord(.014,[k*.28,.424,-1.47],[k*.293,.721,-1.658],[k*.29,.765,-1.776],[k*.281,.715,-1.856],[k*.27,.466,-1.994]);
    }
    const fittings=batch();
    const oars=[-1,1].map(k=>{
      across(k*.528,0,0,2.111,.033,ash);
      across(-k*.531,0,0,.313,.036,tar);
      across(-k*.692,0,0,.033,.039,brass);
      across(0,0,0,.203,.047,red);
      for(const x of [-.118,.118,1.3,1.356])across(k*x,0,0,.032,.044,brass);
      const blade=[[1.345,.033],[1.61,.093],[1.966,.114],[2.083,.092],[2.122,.047]];
      for(let j=1;j<blade.length;j++){
        const ring=([x,w]:number[])=>[[k*x,.023,0],[k*x,.006,w],[k*x,-.023,0],[k*x,-.006,-w]];
        const a=ring(blade[j-1]),b=ring(blade[j]);
        for(let l=0;l<4;l++)facet([a[l],a[(l+1)%4],b[(l+1)%4],b[l]],j===3?colour:j===4?brass:l%2?oak:ash,true);
        if(j===4)facet(b,brass);
      }
      const oar=batch();oar.position.set(k*lock.span,lock.height,pivot);return oar;
    });
    return {shell,fittings,oars};
  }
  const fleet=new Map<number,ReturnType<typeof build>>();
  return {material,build:(colour:number,launch:boolean)=>{
    const key=launch?-colour:colour;
    if(!fleet.has(key))fleet.set(key,build(colour,launch));
    const {shell,fittings,oars}=fleet.get(key)!;
    return {shell:shell.clone(),fittings:fittings.clone(),oars:oars.map(o=>o.clone())};
  }};
}
