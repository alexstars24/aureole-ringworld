// Six small plates for the flower pass. Paint in the plane of the
// petals; the lip, stems, leaves and the head's depth come from the mesh.
import * as T from 'three/webgpu';
import { mulberry } from '../ring/noise.ts';

const species=[
  // rays, petal half-width, throat, rim, pollen
  [15,14,'#beae7b','#fff8dc','#e2a037'],
  [6,39,'#be570b','#ffdd58','#f6b82c'],
  [6,31,'#3a3469','#859bde','#efdba0'],
  [5,51,'#482425','#ea5932','#352526'],
  [7,32,'#91435b','#f2a690','#ecc879']
] as const;

export function corollas(){
  const image=new OffscreenCanvas(768,512),c=image.getContext('2d')!;
  const rnd=mulberry(7184);
  function fleck(r:number,col:string,x=0,y=0){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  }
  for(const [id,[rays,width,base,rim,pollen]] of species.entries()){
    c.save();c.translate(id%3*256+128,Math.floor(id/3)*256+128);
    for(let i=0;i<rays;i++){
      c.save();c.rotate(2*Math.PI*(i+.13*rnd())/rays);
      const h=93+17*rnd(),w=width*(.84+.28*rnd()),curl=(rnd()-.5)*w*.56;
      const ink=c.createLinearGradient(0,4,0,h);
      ink.addColorStop(0,base);ink.addColorStop(.83,rim);ink.addColorStop(1,rim);
      c.fillStyle=ink;c.beginPath();c.moveTo(-4,4);
      c.bezierCurveTo(-w*.6,h*.48,-w*1.7,h*.91,curl-w*.43,h);
      c.quadraticCurveTo(curl,h*(id===3?.88:.98),curl+w*.51,h-2);
      c.bezierCurveTo(w*1.35,h*.84,w*.68,h*.41,5,3);
      c.fill();c.clip();
      for(let k=-5;k<=5;k++){
        c.strokeStyle=k%2?'rgba(84,34,16,.13)':'rgba(255,246,195,.24)';
        c.lineWidth=.7+rnd()*1.7;c.beginPath();c.moveTo(k*1.2,8);
        c.quadraticCurveTo(k*w*.09,58,curl+k*w*.19,h*(.73+.28*rnd()));c.stroke();
      }
      c.restore();
    }
    fleck(21,base);fleck(18,pollen);
    for(let k=0;k<127;k++){
      const a=k*2.4,r=Math.sqrt(k)*1.93;
      fleck(rnd()*1.8+1,rnd()<.25?base:rnd()<.73?pollen:'#ffdc99',Math.cos(a)*r,Math.sin(a)*r);
    }
    c.restore();
  }
  // A loose head of silky seeds. Interior seeds are foreshortened.
  // Leave gaps between fibres and warmer, spent hulls at the centre.
  c.translate(640,384);
  const fall=c.createRadialGradient(-15,-7,3,0,0,102);
  fall.addColorStop(0,'#6f422d');fall.addColorStop(.42,'#ab926d');
  fall.addColorStop(.73,'rgba(241,234,211,.72)');fall.addColorStop(1,'rgba(242,237,221,0)');
  c.fillStyle=fall;c.fillRect(-110,-110,220,220);
  for(let i=0;i<248;i++){
    c.save();c.rotate(i*2.4);
    const r=Math.sqrt(1-(i/248)**2)*(.65+.35*rnd())*(99+4*Math.sin(i*7.2));
    c.strokeStyle=rnd()>.64?'#9a794ca0':'#fcf8ec9b';c.lineWidth=.92;
    c.beginPath();c.moveTo(0,0);c.lineTo(r,0);c.stroke();
    c.translate(r,0);c.rotate(rnd()*6.28);
    for(let j=0;j<11;j++){
      c.rotate(.5712);c.strokeStyle=rnd()<.81?'#fffaf6bc':'#c8b48caa';c.lineWidth=1.05;
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(6,0,9+8*rnd(),rnd()*5-2);c.stroke();
    }
    c.restore();
  }
  const plate=new T.CanvasTexture(image);
  plate.flipY=false;plate.colorSpace=T.SRGBColorSpace;
  return plate;
}
