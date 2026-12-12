// Eye level and long views of the same country. Coordinates in metres on the
// unrolled strip; angles in degrees, light in radians after local noon.
const routes=[
 ['village-green-eye',1499,-567,1.65,-88,2,-.6],
 ['bridge-street',12799,-141,273.8,90,0,.44,true],
 ['river-arches',12407,-59,230,8,9,.36,true],
 ['forest-floor-eye',7690,-288,1.65,35,3,.31],
 ['ground-meadow-eye',4935,-151,1.7,41,0,-.7],
 ['arch-from-harbour-dawn',1500,-484,2,0,25,-1.05],
 ['gallery',16361,19,151.74,60,20,.66,true],
 ['falls',16466,0,157,180,11,.55,true],
 ['high-lake',13500,-402,1.7,90,-4,.33],
 ['drowned-well',13505,-329,254,211,-14,-.24,true],
 ['mill',4512,-56,5,111,3,-.95],
 ['far-side-overhead-noon',1510,-542,2,0,85,2.95],
 ['harbour-night',1485,-536,4,-71,2,2.94],
 ['close-folio',1499,-594,28.6,-79,-5,-.25,true],
 ['long-lakes',19754,-518,203,39,-18,1.1],
 ['cedar-vale',7510,-280,116,15,-20,-.74],
 ['approach',12612,-206,303,43,-6,-.86,true],
 ['bellhaven',1292,-374,124,-44,-23,.49,true],
];
export const VANTAGES=routes.map(([name,s,z,h,y,p,delta,absolute])=>({name,code:`const d=__dbg;d.setSky(d.skyFor(${s},${delta}));d.setView(${s},${z},${h},${y},${p});${absolute?`d.setHeight(${h});`:''}`}));
