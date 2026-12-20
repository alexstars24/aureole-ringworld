// Distances are metres on the unrolled surface. The road, valley profile and
// settlements are shared between the terrain sculpt, atlas and travel simulation.
import { CIRC } from './const.ts';
import { TOWNS, type TownSite } from './regions.ts';
import { ss } from './noise.ts';
export type Point = {s:number;z:number};
export type Pose = Point & {h:number;yaw:number};
export const wrap = (s: number) => ((s % CIRC) + CIRC) % CIRC;
export const offset = (s: number) => wrap(s+CIRC/2)-CIRC/2;
export const gap = (a: Point, b: Point) => Math.hypot(offset(a.s-b.s),a.z-b.z);
export const seats: TownSite[] = [
  [1500,-580,27,144],[4500,-148,22,128],[7800,-314,90,126],[10500,-440,202,110],
  [12800,-365,272,128],[16500,-225,171,112],[19500,-348,77,132],[22500,-290,6,105]
].map(([s,z,h,r],i)=>({s,z,h,r,kind:TOWNS[i].kind,name:TOWNS[i].name}));
// Water level, river centre, half-width and road offset. Smooth easing at
// pinches preserves rapids without terracing the surfaces of the lakes.
const beds = [
 [0,0,85,286,-418],[560,0,40,378,-525],[1300,0,0,432,-580],[1700,0,0,432,-580],
 [2200,0,90,322,-482],[2580,0,130,164,-260],[2890,1,42,50,-120],
 [3260,5,-110,36,-220],[3790,9,128,46,-46],[4280,16,0,24,-148],
 [4650,16,0,24,-148],[5140,19,116,48,-70],[5630,24,8,29,-152],
 [6130,29,-158,28,-320],[6700,37,128,36,-58],[7200,54,40,42,-240],
 [7490,60,26,34,-280],[7720,66,10,26,-314],[7880,71,52,29,-314],[8240,74,156,28,-49],[8700,79,124,34,-86],
 [9200,88,-180,42,-360],[9780,103,-45,21,-225],[10250,120,145,28,-440],
 [10700,122,140,53,-440],[11400,130,85,57,-278],[11880,142,-80,30,-400],
 [12300,151,0,48,-365],[12994,152,0,54,-365],[13014,255,0,56,-372],
 [13240,255,0,231,-503],[13400,255,0,360,-524],[13620,255,0,360,-537],
 [13990,255,25,248,-427],[14370,255,112,74,-196],[14730,242,-100,44,-360],
 [15200,232,-190,53,-385],[15560,215,112,65,-161],[16100,201,26,65,-225],
 [16350,200,0,55,-225],[16366,146,0,55,-225],[16720,145,48,107,-225],
 [17200,131,-68,84,-345],[17500,104,85,112,-161],[17840,98,54,193,-340],
 [18340,98,-63,120,-420],[18800,66,-5,118,-360],[19200,54,25,222,-348],
 [19700,54,30,240,-348],[20120,39,-106,42,-257],[20610,30,34,121,-202],
 [21130,22,-90,111,-334],[21530,12,112,74,-156],[22120,3,24,161,-290],
 [22690,1,26,175,-290],[23120,0,-108,195,-462],[23600,0,85,303,-418],[24000,0,85,286,-418]
];
// The survey marks are not a staircase of pools. Join ordinary
// reaches with a common, monotone tangent. Flat lakes, reversals and
// the two engineered drops keep their original level ends.
const grade=beds.map(([s,h],i)=>{
  if(!i||i===beds.length-1)return 0;
  const a=beds[i-1],b=beds[i+1];
  const left=(h-a[1])/(s-a[0]),right=(b[1]-h)/(b[0]-s);
  if(left*right<=0||Math.max(Math.abs(left),Math.abs(right))>.12)return 0;
  return 2*left*right/(left+right);
});
export function valley(s:number) {
  s=wrap(s);
  let i=1; while(beds[i][0]<s) i++;
  const a=beds[i-1], b=beds[i], t=ss(a[0],b[0],s);
  const read=(j:number)=>a[j]+(b[j]-a[j])*t;
  // The long wave closes on the circuit. Fade the 62 m wiggle where
  // the road meets its other end, or the centre line jumps sideways.
  const bend=Math.sin(s*Math.PI/80)*3+Math.sin(s*Math.PI/31)*1.8*ss(0,80,Math.abs(offset(s)));
  const width=read(3);
  const centre=read(2)+bend*(1-ss(120,140,width))*(1-ss(12200,12400,s)+ss(14100,14300,s))*(1-ss(4240,4300,s)+ss(4640,4700,s));
  // On the green the drive runs between the well and the stall posts.
  // Return to the river bend beyond the last cross street, on both sides.
  const twn=seats[Math.floor(s/3000)];
  const road=twn.z+ss(16,43,Math.abs(s-twn.s))*(read(4)+bend-twn.z);
  const u=(s-a[0])/(b[0]-a[0]);
  const level=read(1)+u*(1-u)*((b[0]-s)*grade[i-1]-(s-a[0])*grade[i]);
  return {level,centre,width,road};
}
export const reservoir = {s:13500,z:-332};
export const upperBend = {s:13500,z:-414};
export const mill = {s:4500,z:0};
