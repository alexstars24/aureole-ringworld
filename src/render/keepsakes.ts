// Items that change as a consequence of play. The wall hanging and the folio
// are impressions of the same drawing, including any later corrections.
import * as T from 'three/webgpu';
import { stripToWorld,R } from '../ring/const.ts';
import { pairedPage } from '../game/palimpsest.ts';
import { has,households } from '../game/journey.ts';
import type { RecordBook } from '../game/shelf.ts';
export function keepsakes(scene:T.Scene,ground:(s:number,z:number)=>number,book:RecordBook){
 function anchor(s:number,z:number,h:number){
   const g=new T.Group();g.position.set(...stripToWorld(s,h,z));g.rotation.z=s/R;scene.add(g);return g;
 }
 const stand=anchor(1502.2,-494.67,ground(1500,-495)+.17);
 const red=new T.MeshStandardMaterial({color:0xbb3318,roughness:.93,emissive:0x6b1b0d});
 const gold=new T.MeshStandardMaterial({color:0xd6a359,emissive:0x624629});
 for(let i=-4;i<=4;i++){
   const seam=i%2===0;
   const roll=new T.Mesh(new T.CylinderGeometry(seam?.04:.18,seam?.045:.085,1.97,10),seam?gold:red);
   roll.rotation.z=-i*.057;roll.position.set(i*.134,1.52,seam?.131:0);stand.add(roll);
 }
 const wall=anchor(1500,-600.67,ground(1500,-597)+2.05);
 const canvas=document.createElement('canvas');
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const scroll=new T.Mesh(new T.PlaneGeometry(3.22,1.28),new T.MeshBasicMaterial({map,color:0xbba77e}));wall.add(scroll);
 for(const side of [-1,1]){
   const bar=new T.Mesh(new T.CylinderGeometry(.04,.04,3.45,8),gold);
   bar.rotation.z=Math.PI*.5;bar.position.set(0,side*.644,.024);wall.add(bar);
 }
 let ink=-1;
 return (s:number)=>{
   stand.visible=Math.abs(s-1500)<175&&!has(book,'wing');
   wall.visible=Math.abs(s-1500)<85&&has(book,'bound');
   const detail=households(book)?(has(book,'way7')?2:1):0;
   if(wall.visible&&ink!==detail){
     ink=detail;pairedPage(canvas,book);map.needsUpdate=true;
   }
 };
}
