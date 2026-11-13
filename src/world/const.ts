// World constants (metres). The ring axis is world Z; the inhabited surface is
// the inner face of a cylinder of radius R, so "up" points toward the axis.
// Unchanged from v1 so the geography, settlements and relics stay where they are.
export const CIRC = 10240000;               // circumference: 64 noise cells of 160 km
export const R = CIRC / (2 * Math.PI);      // about 1630 km
export const HW = 80000;                    // half width of the band
export const HWALL = 20000;                 // rim wall height
export const TWALL = 2500;                  // rim wall thickness
export const TH = 5000;                     // hull thickness under the datum
export const L0 = 160000;                   // octave-0 noise cell
export const NOCT = 20;                     // noise octaves (cell 160 km .. 0.3 m)
export const NC0 = 64;                      // octave-0 cells around the ring
export const HCLOUD = 5200;                 // cloud deck altitude
export const HATM = 60000;                  // top of the modelled atmosphere
export const SUN_ELEV = 35 * Math.PI / 180; // angle between light direction and ring plane
export const TILE0 = 80000;                 // root terrain tile size
export const MAXLEVEL = 12;
export const GRID = 48;                     // quads per tile edge
export const HULLSEG = 2048;
export const DAY_SECONDS = 720;             // one rotation of the sky at 1x
