// Flight readout: place name, height, speed, local time. The guidance layer
// (objective line, waypoint, compass, strip map) arrives with milestone 7.
import { HW, TWALL, TH } from '../world/const';
import { terrain, climate, newSample } from '../world/terrain';
import { ringDist } from '../world/ring';
import { WORLD } from '../world/sites';
import type { FrameState } from '../gpu/frame';

const $ = (id: string) => document.getElementById(id)!;
export const fmtDist = (d: number) => d < 1000 ? d.toFixed(0) + ' m' : (d < 100000 ? (d / 1000).toFixed(1) + ' km' : (d / 1000).toFixed(0) + ' km');
export const fmtSpeed = (v: number) => v < 1000 ? v.toFixed(0) + ' m/s' : (v / 1000).toFixed(v < 20000 ? 1 : 0) + ' km/s';

const o = newSample();
export function placeName(F: FrameState) {
  if (F.alt < -TH - 5) return Math.abs(F.z) < HW + TWALL && F.alt > -80000 ? 'Beneath the hull' : 'Deep space';
  if (Math.abs(F.z) > HW) return F.alt < 23000 && Math.abs(F.z) < HW + TWALL + 3000 ? 'The rim wall' : 'Deep space';
  if (F.alt > 300000) return 'Inside the ring';
  terrain(F.s, F.z, 12, o);
  const cl = climate(F.s, F.z, o.c), T = cl[0] - Math.max(o.h, 0) / 8000, Mo = cl[1];
  for (const t of WORLD.towns) if (ringDist(t.s, t.z, F.s, F.z) < t.r) return t.found ? t.name : 'An unvisited settlement';
  let n: string;
  if (o.h < 0) n = T < 0.07 ? 'Sea ice' : (o.h < -400 ? 'The open sea' : 'Coastal waters');
  else if (T < 0.085) n = o.h > 1800 ? 'High snowfields' : 'The frozen rim';
  else if (o.h > 2400) n = 'Bare highlands';
  else if (T < 0.3) n = Mo > 0.5 ? 'Boreal forest' : 'Tundra';
  else if (T < 0.62) n = Mo > 0.55 ? 'Temperate forest' : (Mo > 0.3 ? 'Grassland' : 'Dry steppe');
  else n = Mo > 0.56 ? 'Rainforest' : (Mo > 0.34 ? 'Savanna' : 'Desert');
  if (o.M > 0.6 && o.h > 900 && o.h <= 2400) n = 'Mountain country';
  return F.alt - Math.max(o.h, 0) > 40000 ? 'High above ' + n.toLowerCase() : n;
}

let acc = 0;
export function hudUpdate(F: FrameState, dt: number, speed: number, dSurf: number, skyAngle: number, timeRate: number, perf: string) {
  acc += dt;
  if (acc < 0.12) return;
  acc = 0;
  $('place').textContent = placeName(F);
  const inside = Math.abs(F.z) < HW && F.alt > -TH * 0.5;
  $('alt').textContent = inside ? fmtDist(Math.max(0, F.alt - F.ground)) : fmtDist(dSurf);
  $('altL').textContent = inside ? 'above ground' : 'to the ring';
  $('spd').textContent = fmtSpeed(speed);
  const d = ((F.theta - skyAngle - Math.PI) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  const hour = ((12 - d / (2 * Math.PI) * 24) % 24 + 24) % 24, hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  const phase = Math.abs(d) < 1.25 ? 'day' : (Math.abs(d) < 1.6 ? (d > 0 ? 'dawn' : 'dusk') : 'night');
  $('clock').textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ' ' + phase + (timeRate !== 1 ? (timeRate ? ' · ×' + timeRate : ' · held') : '');
  $('perf').textContent = perf;
}

let toastTimer = 0;
export function toast(text: string) {
  const el = $('toast'); el.textContent = text; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => el.classList.remove('show'), 1800);
}
