// From tufts and fragments to whole fields. Work in metres, with a
// shared filtered footprint for relief, colour and roughness. The broad
// bends of the wind offset all three scales, at different angles.
import { Fn, If, float, int, max, texture, vec2, vec3, vec4 } from 'three/tsl';
import { windSurvey } from '../ring/dunes.ts';
import { BED, WIND_SURVEY } from './ground.ts';
import { ringUV } from './land-grain.ts';

type Field={p:any;h:any;n1:any;n2:any;dq:any;lod:any};
type Cover={canopy:any;lee:any;lag:any;slip:any;snow:any;dry:any;stone:any;wood:any;water:any;work:any};

export function desertBed(map:any,p:any,dq:any){
  const {s,z,length,width}=windSurvey;
  const scale=vec2(1/length,1/width);
  const uv=p.sub(vec2(s,z)).mul(scale);
  return Fn(()=>{
    const bed=vec3(0).toVar();
    If(uv.x.greaterThan(0).and(uv.x.lessThan(1)).and(uv.y.greaterThan(0)).and(uv.y.lessThan(1)),()=>{
      bed.assign(texture(map,uv).depth(int(WIND_SURVEY)).grad(dq.xy.mul(scale),dq.zw.mul(scale)).rgb);
    });
    return bed;
  })();
}

function band(q:Field,pitch:number,x:number,y:number,shear:any){
  const project=(p:any)=>ringUV(p,pitch,x,-y);
  const uv=project(q.p).add(shear);
  // Patches with unlike axes overlap. Use a round footprint for this
  // statistical coat while keeping anisotropy on the grain beneath.
  const lod=q.lod.add(Math.log2(512/pitch));
  return (map:any,id:number)=>{
    const v=texture(map,uv).depth(int(id)).level(lod).rgb.mul(2).sub(1);
    return vec3(v.x.mul(x).sub(v.y.mul(y)),v.x.mul(y).add(v.y.mul(x)),v.z);
  };
}

export function groundCover(map:any,q:Field,k:Cover){
  const fresh=k.snow,open=fresh.oneMinus();
  const sand=k.lee.mul(open);
  const rubble=max(k.stone,k.dry).mul(k.lee.oneMinus()).mul(open);
  const sward=sand.add(fresh).add(rubble).oneMinus().max(0);
  const crowns=k.wood.mul(sward);
  const bar=q.n1.mul(.028).add(q.h.mul(.000223));
  const field=band(q,693,.957,.29,vec2(bar.add(.36),q.n1.mul(-.018).add(.273)));
  const stand=band(q,151,.885,.465,vec2(q.n2.mul(.005).add(bar.mul(1.81)),q.n1.mul(.042).sub(q.n2.mul(.006))));
  const tuft=band(q,31,.981,.194,vec2(q.n2.mul(.037).add(bar.mul(4.31)),q.n1.mul(.091).sub(q.n2.mul(.027))));
  return Fn(()=>{
    const result=vec4(0).toVar();
    q.lod.toConst();
    const take=(id:number,amount:any,pigment:number,bump:number,rough:number)=>{
      If(amount.greaterThan(.018),()=>{
        const cap=field(map,id);
        const detail=stand(map,id).add(tuft(map,id).mul(.84));
        const shape=detail.xy.add(cap.xy.mul(.31));
        const value=detail.z.add(cap.z.mul(id===BED.lea?.21:.57));
        result.addAssign(vec4(shape.mul(bump),value.mul(pigment),value.mul(rough)).mul(amount));
      });
    };
    take(BED.wind,sand.mul(k.slip.mul(-.52).add(1)).mul(k.lag.mul(-.27).add(1)),.088,.115,.059);
    take(BED.firn,fresh,.14,.216,-.083);
    take(BED.lea,sward.sub(crowns.mul(.69)).mul(k.canopy),.222,.261,.05);
    take(BED.shards,rubble.add(crowns.mul(.71)).add(k.lag.mul(.18)),.215,.211,.073);
    return result.mul(float(1).sub(k.work.mul(.58))).mul(k.water.mul(-.61).add(1));
  })();
}
