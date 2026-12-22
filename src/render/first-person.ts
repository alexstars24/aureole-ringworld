import * as T from 'three/webgpu';
import type { blockTraveller } from './block-traveller.ts';
import { stroke } from './swimming.ts';
import type { Body } from '../game/player.ts';

type Limbs=ReturnType<typeof blockTraveller>['limbs'];
const {clamp}=T.MathUtils;

// Pose the same carved sleeves, strap, hands and ash grips just inside the
// collision radius. Keep depth testing and the world's actual sun and lamps.
// The eye never inherits arm motion, even on a hard landing or a fast turn.
export function firstPerson(scene:T.Scene,limbs:Limbs){
  const frame=new T.Group();frame.name='Traveller · near hands';frame.visible=false;
  frame.matrixAutoUpdate=false;scene.add(frame);
  const arms=limbs.map(({elbow,k})=>{
    const arm=elbow.clone(),hand=arm.children[0],grip=hand.children[0];
    // A visible bridle leads from the end fittings towards the wing.
    const bridle=[-1,1].map(i=>{
      const line=new T.Mesh(new T.CylinderGeometry(.0022,.0043,1,6).translate(0,.5,0),
        new T.MeshStandardMaterial({color:i<0?0x8c5532:0x644029,roughness:.81,emissive:0x1b0c08}));
      frame.add(line);return line;
    });
    arm.traverse(m=>{m.castShadow=false;m.layers.set(0);});
    frame.add(arm);
    return {k,arm,hand,grip,bridle,tip:new T.Vector3(),target:new T.Vector3()};
  });

  return {frame,hand:(side:number)=>arms.find(a=>a.k===-side)?.hand,update(camera:T.PerspectiveCamera,visible:boolean,dt:number,st:Body,
      phase:number,now:number,motion:boolean,reach=0,wave=false,drive=0,gait=0,fast=0,look=0){
    const reset=!frame.visible;
    frame.visible=visible;
    if(!visible)return;
    frame.matrix.copy(camera.matrixWorld).scale(scale);frame.matrixWorldNeedsUpdate=true;
    // Follow the same release, landing age and stride as the boots.
    // A view switch or a boat ride must not start a new footfall.
    const landing=st.mode==='ground'?(st.stagger>0?1:.42)*Math.exp(-10*st.landed):0;
    const bob=motion?gait*(.73+.4*fast):0;
    const side=Math.min(.344,.211*camera.aspect),smooth=reset?1:1-Math.exp(-dt*21);
    for(const {k,arm,hand,grip,bridle,tip,target} of arms){
      const q=phase+(k<0?Math.PI:0),swing=Math.cos(q-.36),lift=Math.sin(q);
      let x=side,y=k<0?-.55:-.263,z=.563,tilt=1.81,roll=-.12;
      const raised=st.mode==='glide';
      if(st.mode==='ride'){
        x=side*.73;y=-.207+(motion?.007*Math.sin(now*3+k*.24):0);z=.587;
        tilt=1.92;roll=-.26;
      }else if(raised){
        x=side*(.96-st.trim*.16);y=-.177+st.bank*k*.075-st.trim*.047;
        z=.58-st.trim*.056;tilt=2.15-.18*st.trim;roll=-.13-.12*st.trim;
      }else if(st.mode==='mantle'){
        const lift=Math.sin(st.pull*Math.PI);
        const press=clamp((st.handReach+.27)*4,0,1)*clamp((.85-st.pull)*6,0,1);
        x=side*(.91-.19*lift);y=-.255+.137*press+.18*clamp(st.handHeight,-1,.45)-.19*st.pull;
        z=.48+.17*clamp(st.handReach,-.65,1);tilt=1.71+.31*press-.22*lift;
      }else if(st.mode==='climb'){
        y=-.07+.17*swing;z=.5+.04*lift;x=side*.91;tilt=2.22+.24*swing;
      }else if(st.mode==='swim'){
        const beat=stroke(phase,drive);
        z=.395+.38*beat.reach;y=-.314+.128*beat.reach-.052*beat.pull;
        x=side*(.57+.92*beat.sweep-.21*beat.reach);
        tilt=1.64+.28*beat.reach;roll=-.26+.47*beat.sweep;
      }else if(st.mode==='flight'){
        // Relax the wrists when hovering. Brace into actual motion,
        // including the coast after the player releases a key.
        const drift=motion?clamp(st.vh/20,-1,1):0;
        const speed=motion?clamp(Math.hypot(st.vs,st.vz)/23,0,1):0;
        x=side*(.98+.065*speed);z-=.042*speed;
        y=-.315+.039*k-.046*drift+.037*speed+(motion?.004*Math.sin(now*2.36+k):0);
        tilt=1.79+.14*drift+.19*speed;roll=-.19-.096*speed;
      }else if(st.mode==='air'){
        const fall=clamp(-st.vh/10,0,1),rise=clamp(st.vh/4.8,0,1);
        y=-.268+.082*fall+.035*k+rise*(.033-.053*k);tilt=2.02+.16*fall-.19*k*rise;
        x=side*(1+.12*fall);z+=.068*k*rise;
      }else{
        y+=motion?.004*Math.sin(now*2.36)+(.051*swing-.017*Math.cos(2*q))*bob-.056*landing:0;
        if(k<0)y+=.244*Math.min(1,bob*1.27);
        x-=(.024*lift+.021*swing)*bob;z+=.076*swing*bob;tilt+=.162*bob*swing;
      }
      if(k>0&&reach>.001){
        x+=((wave?.22:.115)-x)*reach;
        y+=((wave?-.048:-.112)-y)*reach;
        z+=.125*reach;tilt+=.34*reach;roll-=(wave?.35*Math.sin(now*20):.17)*reach;
      }
      // Relaxed arms stay below the shoulders when the eye turns skyward.
      if(!raised&&st.mode!=='climb'&&st.mode!=='mantle')y-=.65*Math.sin(Math.max(0,look));
      tip.lerp(target.set(k*x,y,-z),smooth);
      arm.rotation.set(T.MathUtils.lerp(arm.rotation.x,tilt,smooth),k*.31,roll*k,'YXZ');
      arm.position.copy(tip).sub(target.set(0,-.31,0).applyQuaternion(arm.quaternion));
      hand.rotation.set(.12,0,k*.18);grip.visible=raised;
      for(const line of bridle)line.visible=raised;
      if(raised){
        grip.scale.setScalar(1.27);grip.rotation.y=Math.PI*.5;
        for(const [i,line] of bridle.entries()){
          line.position.set(0,0,k*(i?.102:-.102));
          for(let o:T.Object3D=grip;o!==frame;o=o.parent!){o.updateMatrix();line.position.applyMatrix4(o.matrix);}
          line.rotation.z=-k*((i?.42:.135)+.065*st.bank);
        }
      }
    }
  }};
}
const scale=new T.Vector3(.34,.34,.34);
