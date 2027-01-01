import * as T from 'three/webgpu';
import type { Limbs } from './traveller.ts';
import { stroke } from './swimming.ts';
import type { Body } from '../game/player.ts';

const {clamp}=T.MathUtils;

// Pose the same linen cuffs, strap, hands and ash grips just inside the
// collision radius. Keep depth testing and the world's actual sun and lamps.
// The eye never inherits arm motion, even on a hard landing or a fast turn.
export function firstPerson(scene:T.Scene,limbs:Limbs){
  const frame=new T.Group();frame.name='Traveller · near hands';frame.visible=false;
  frame.matrixAutoUpdate=false;scene.add(frame);
  const arms=limbs.map(({elbow,hand:wrist,k:side,fingers})=>{
    // The actor faces +Z. The lens faces -Z, so actor left is screen left.
    const k=-side;
    const arm=elbow.clone(),hand=arm.getObjectByName(wrist.name)!,grip=hand.getObjectByName('Grip')!;
    // A visible bridle leads from the end fittings towards the wing.
    const bridle=[-1,1].map(i=>{
      const line=new T.Mesh(new T.CylinderGeometry(.0022,.0043,1,6).translate(0,.5,0),
        new T.MeshStandardMaterial({color:i<0?0x8c5532:0x644029,roughness:.81,emissive:0x1b0c08}));
      frame.add(line);return line;
    });
    arm.traverse(m=>{m.castShadow=false;m.layers.set(0);});
    frame.add(arm);
    const palm=hand.getObjectByName(fingers.name) as T.Mesh;
    return {k,arm,hand,grip,bridle,palm,fingers,tilt:0,twist:0,tip:new T.Vector3(),target:new T.Vector3()};
  });

  return {frame,hand:(side:number)=>arms.find(a=>a.k===-side)?.hand,update(camera:T.PerspectiveCamera,visible:boolean,dt:number,st:Body,
      phase:number,now:number,motion:boolean,reach=0,wave=false,drive=0,look=0,gesturePhase=0){
    const reset=!frame.visible;
    // A view model represents an action, not an idle decoration.
    // Empty walking, jumping and free flight share the unobstructed eye.
    const occupied=st.mode==='ride'||st.mode==='glide'||st.mode==='mantle'||st.mode==='climb'||st.mode==='swim';
    frame.visible=visible&&(occupied||reach>.001);
    if(!frame.visible)return;
    frame.matrix.copy(camera.matrixWorld).scale(scale);frame.matrixWorldNeedsUpdate=true;
    const side=Math.min(.344,.211*camera.aspect),smooth=reset?1:1-Math.exp(-dt*21);
    for(const limb of arms){
      const {k,arm,hand,grip,bridle,palm,fingers,tip,target}=limb;
      const q=phase+(k<0?Math.PI:0),swing=-Math.cos(q),lift=Math.sin(q);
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
      }
      arm.visible=occupied||k>0;
      if(!occupied)y=-.56;
      if(k>0&&reach>.001){
        x+=((wave?.235:.115)-x)*reach;
        y+=((wave?-.081:-.112)-y)*reach;
        z+=(wave?-.018:.125)*reach;
        tilt+=(wave?2.87-tilt:.34)*reach;
        roll-=(wave?.23*Math.sin(gesturePhase*19):.17)*reach;
      }
      // Relaxed arms stay below the shoulders when the eye turns skyward.
      if(!raised&&st.mode!=='climb'&&st.mode!=='mantle')y-=.65*Math.sin(Math.max(0,look));
      tip.lerp(target.set(k*x,y,-z),smooth);
      // Pronation starts at the elbow. Twisting only the hand tears the
      // wrist seam, especially where the thumb passes over the grip.
      const twist=raised?1.88:st.mode==='ride'?1.23:st.mode==='swim'?1.38:1.55;
      limb.tilt=T.MathUtils.lerp(limb.tilt,tilt,smooth);
      limb.twist=T.MathUtils.lerp(limb.twist,twist,smooth);
      arm.rotation.set(limb.tilt,k*.31,roll*k,'YXZ');
      arm.rotateY(-k*limb.twist);
      arm.position.copy(tip).sub(target.set(0,-.31,0).applyQuaternion(arm.quaternion));
      // The sleeve ends at this elbow. Keep its opening below the eye
      // throughout a wave, including the frames on the way back down.
      if(wave&&k>0&&reach>.001){
        arm.position.y=Math.min(arm.position.y,arm.position.z/camera.projectionMatrix.elements[5]-.08);
      }
      palm.morphTargetInfluences![0]=fingers.morphTargetInfluences![0];
      hand.rotation.set(.08,0,k*.08);grip.visible=raised;
      for(const line of bridle)line.visible=raised;
      if(raised){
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
