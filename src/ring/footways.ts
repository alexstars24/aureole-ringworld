// Painted lanes include doorsteps and paths laid down before the last few
// houses. A walker needs space on either side to pass a visitor or turn.
import type { Village } from './villages.ts';
import { walkLane } from './workday.ts';
import { roomLocal } from './rooms.ts';
import { onPlot, quarters } from './quarters.ts';

type Point = [number, number];
export function clearFootway(v: Village, s: number, z: number, margin: number) {
  if (quarters[v.index].some(q => onPlot(q, s, z, margin))) return false;
  if (Math.hypot(v.well[0] - s, v.well[1] - z) < 1 + margin) return false;
  return !v.houses.some(h => {
    if (Math.abs(h.s - s) > 12 || Math.abs(h.z - z) > 12) return false;
    const [x, y] = roomLocal(h, s, z);
    if(Math.abs(x)<h.w/2+margin&&Math.abs(y)<h.d/2+margin)return true;
    const fit=h.room?.fit;
    return !!fit&&fit.steps.length>1&&Math.abs(x-fit.doorX)<fit.door+.09+margin&&
      y>fit.front&&y<fit.steps.at(-1)![5]+margin;
  });
}

// Clip once at layout time, not during animation. Keep original bends so a
// shortened route never takes a shortcut through the corner of a shop. The
// extra quarter metre covers the gap between probes at the widest turn.
export function footways(v: Village, passable: (s: number, z: number) => boolean) {
  const routes: Point[][] = [];
  for (const lane of v.lanes) {
    if (lane.length < 3) continue;
    const path = walkLane(lane, v.site.s, v.site.z);
    let run: Point[] = [], distance = 0;
    function finish() {
      if (distance >= 12) routes.push(run);
      run = [];
      distance = 0;
    }
    for (let i = 1; i < path.length; i++) {
      const [s, z] = path[i - 1], dx = path[i][0] - s, dz = path[i][1] - z;
      const length = Math.hypot(dx, dz), steps = Math.ceil(2 * length);
      if (!steps) continue;
      let extending = false;
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        const p: Point = [s + dx * j / steps, z + dz * j / steps];
        if (!clearFootway(v, ...p, 1.8) || !passable(...p)) {
          finish();
          extending = false;
          continue;
        }
        if (run.length) distance += length / steps;
        if (extending) run[run.length - 1] = p;
        else {
          extending = run.length > 0;
          run.push(p);
        }
      }
    }
    finish();
  }
  return routes;
}
