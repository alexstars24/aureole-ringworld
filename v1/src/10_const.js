// ---------------------------------------------------------------------------
// World constants (metres). The ring axis is world Z; the inhabited surface is
// the inner face of a cylinder of radius R, so "up" points toward the axis.
// ---------------------------------------------------------------------------
const CIRC = 10240000;                // circumference: 64 noise cells of 160 km
const R = CIRC / (2 * Math.PI);       // ~1630 km
const HW = 80000;                     // half width of the band
const HWALL = 20000;                  // rim wall height
const TWALL = 2500;                   // rim wall thickness
const TH = 5000;                      // hull thickness under the datum
const L0 = 160000;                    // octave-0 noise cell
const NOCT = 20;                      // noise octaves (cell 160 km .. 0.3 m)
const NC0 = 64;                       // octave-0 cells around the ring
const HCLOUD = 5200;                  // cloud deck altitude
const HATM = 60000;                   // top of the modelled atmosphere
const SUN_ELEV = 35 * Math.PI / 180;  // angle between light direction and ring plane
const TILE0 = 80000;                  // root terrain tile size
const MAXLEVEL = 12;
const GRID = 48;                      // quads per tile edge
const HULLSEG = 2048;
const FAR = 2.0e7;
const DAY_SECONDS = 720;              // one rotation of the sky at 1x

const fl = (x) => { const s = String(x); return /[.e]/.test(s) ? s : s + '.0'; };
