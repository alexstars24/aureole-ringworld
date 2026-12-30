// From tufts and fragments to whole fields. Work in metres, with a
// shared filtered footprint for relief, colour and roughness. The broad
// bends of the wind offset all three scales, at different angles.
import { Fn, If, float, int, max, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import { windSurvey } from '../ring/dunes.ts';
import { BED, WIND_SURVEY } from './ground.ts';
import { ringUV } from './land-grain.ts';

type Field={p:any;h:any;n1:any;n2:any;dq:any;lod:any};
type Cover={canopy:any;profile:any;lee:any;lag:any;slip:any;snow:any;dry:any;stone:any;wood:any;water:any;work:any};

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

// The three scales of the same clumped canopy do not become
// unresolvable together. Aerial views can still see whole colonies
// after the last blade has gone. Use the plate's filtered signed
// deviations, not a camera-facing tint or a second wind pattern.
export function standFibres(map:any,q:Field,detail:any){
  const flow=vec2(q.n1.mul(.042).add(q.n2.mul(.006)),q.n1.mul(-.028));
  const stand=band(q,173,.825,-.565,flow.mul(.39))(map,BED.lea);
  return Fn(()=>{
    const result=stand.mul(smoothstep(-4.2,-.62,q.lod).mul(.97)).toVar();
    If(detail.greaterThan(0),()=>{
      // A grazing view spans many stems in depth but can still resolve
      // their narrow tips across the slope. Keep that short axis.
      const project=(p:any)=>ringUV(p,1.84,.963,-.269);
      const raw=texture(map,project(q.p).add(flow)).depth(int(BED.blades))
        .grad(project(q.dq.xy),project(q.dq.zw)).rgb.mul(2).sub(1);
      const tips=vec3(raw.x.mul(.963).sub(raw.y.mul(.269)),raw.x.mul(.269).add(raw.y.mul(.963)),raw.z);
      const stems=band(q,29,.894,.448,flow.mul(.51))(map,BED.lea);
      result.addAssign(tips.mul(vec3(1.69,1.69,1.75)).add(stems.mul(smoothstep(-6,-3.8,q.lod).mul(1.26))).mul(detail));
    });
    return result;
  })();
}

export function groundCover(map:any,q:Field,k:Cover){
  const fresh=k.snow,open=fresh.oneMinus();
  const lag=k.lag.mul(.18).min(1);
  const sand=k.lee.mul(open).mul(lag.oneMinus());
  const bare=open.sub(sand).max(0);
  const rubble=max(max(k.stone,k.dry),lag).min(1).mul(bare);
  const sward=bare.sub(rubble);
  const crowns=k.wood.min(1).mul(sward);
  // Bend successive scales by different amounts using the same
  // continuous survey as the soil. Do not align the three lattices.
  const bar=q.n1.mul(.028).add(q.h.mul(.000223));
  const field=band(q,693,.957,.29,vec2(bar.add(.36),q.n1.mul(-.018).add(.273)));
  const stand=band(q,151,.885,.465,vec2(q.n2.mul(.005).add(bar.mul(1.81)),q.n1.mul(.042).sub(q.n2.mul(.006))));
  const tuft=band(q,31,.981,.194,vec2(q.n2.mul(.037).add(bar.mul(4.31)),q.n1.mul(.091).sub(q.n2.mul(.027))));
  const snow=band(q,47,.8,.6,vec2(q.n2.mul(.043),q.n1.mul(.066)));
  return Fn(()=>{
    const result=vec4(0).toVar();
    q.lod.toConst();
    const exposed=k.work.oneMinus().mul(k.water.oneMinus()).toVar();
    const take=(id:number,amount:any,pigment:number,bump:number,rough:number)=>{
      If(amount.mul(exposed).greaterThan(.018),()=>{
        const cap=field(map,id);
        const stems=stand(map,id);
        const tips=(id===BED.firn?snow:tuft)(map,id);
        // The plates describe the same material at three pitches. Use
        // the fine end of each band for colour: a 693 m field projected
        // at walking height must not paint metre-wide gaps between tufts.
        // Preserve coherent slopes independently of the pigment band.
        const resolved=float(1).sub(q.lod.add(3).mul(.24).clamp(0,1));
        // A stand still occludes its leeward neighbour when its
        // individual tips are subpixel. Retire by each band's footprint.
        const shape=id===BED.lea
          ? tips.xy.mul(resolved).add(stems.xy.mul(smoothstep(2.6,-.83,q.lod).mul(.57)))
              .add(cap.xy.mul(.05)).mul(.56).sub(k.profile.yz.mul(.39))
          : tips.xy.mul(resolved).add(stems.xy.mul(smoothstep(-5,-2,q.lod)).mul(.42))
              .add(cap.xy.mul(smoothstep(-2,.6,q.lod)).mul(.15));
        const middle=smoothstep(-5.45,-3.03,q.lod);
        const wide=smoothstep(id===BED.wind?-3.71:-2.4,-.45,q.lod);
        const value=tips.z.mul(1.24).add(stems.z.mul(middle).mul(wide.mul(-.49).add(1)))
          .add(cap.z.mul(wide).mul(id===BED.lea?.69:.11));
        result.addAssign(vec4(shape.mul(bump),value.mul(pigment),value.mul(rough)).mul(amount));
      });
    };
    take(BED.wind,sand.mul(k.slip.mul(-.52).add(1)).mul(k.lag.mul(-.27).add(1)),.234,.115,.059);
    take(BED.firn,fresh,.14,.216,-.083);
    take(BED.lea,sward.sub(crowns).mul(k.canopy),.303,.219,.05);
    take(BED.shards,rubble.add(crowns.mul(.71)),.138,.155,.073);
    return result.mul(exposed);
  })();
}
