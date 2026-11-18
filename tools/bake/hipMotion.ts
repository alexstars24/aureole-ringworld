// Hips translation keys live in the hips *parent's* basis, not glTF world axes. Work in
// rig metres before removing controller-owned travel, then put the result back in bind units.
import { Matrix4, Vector3 } from 'three';
export function inPlaceHips(raw: ArrayLike<number>, parent: ArrayLike<number>, clip: string) {
  const m = new Matrix4().fromArray(parent), inv = m.clone().invert();
  const points = Array.from({ length: raw.length / 3 }, (_, i) => new Vector3().fromArray(raw, i * 3).applyMatrix4(m));
  const first = points[0], last = points[points.length - 1], out = new Float32Array(raw.length), gait = ['Walk', 'Run', 'Sprint', 'Idle'].includes(clip);
  const x0 = first.x, y0 = first.y, z0 = first.z, dx = last.x - x0, dy = last.y - y0;
  points.forEach((p, i) => {
    const t = i / Math.max(1, points.length - 1);
    p.x = x0 + (gait ? Math.max(-0.035, Math.min(0.035, (p.x - x0 - dx * t) * 0.72)) : 0); p.z = z0;
    if (clip === 'JumpUp' || clip === 'Fly') p.y = y0;
    else if (clip === 'Climb' || gait) p.y -= dy * t; // no jump at the seam of a repeating clip
    p.applyMatrix4(inv).toArray(out, 3 * i);
  }); return out;
}
