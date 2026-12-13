import { seats } from '../src/ring/country.ts';
import { homes } from '../src/ring/homes.ts';
// Eye level and long views of the same country. Coordinates in metres on the
// unrolled strip; angles in degrees, light in radians after local noon.
const routes=[
 ['orchard',4674,-146,1.86,4,1,-.86],
 ['hill-pasture',10863,-415,2.28,27,3,-.58],
 ['high-pasture',10843,-467,39,37,-16,-.86],
 ['track',7698,-245,1.71,12,2,-.42],
 ['cedar-shade',7845,-225,1.8,160,3,.58],
 ['hearth-sign',1532,-576,1.8,-99,5,-.61],
 ['book-sign',1499,-582,1.8,-83,6,-.78],
 ['garden',1502,-559,1.75,195,2,-.8],
 ['marsh',22545,-38,3,-100,6,-.54,true],
 ['quay-street',1487,-421,6.4,174,14,-.69,true],
 ['stair-landing',1552.8,-445,13.36,-90,10,.47,true],
 ['waterline',16462,5,147.7,185,13,-.64,true],
 ['harbour-steps',1402,-312,47,-59,1,-.87,true],
 ['bell-loggia',1497,-506,25,-81,5,.7,true],
 ['west-water-court',12487,-112,226,18,11,-.74,true],
 ['wet-arcade',16494,33,148,193,14,.38,true],
 ['bridge-roofs',12607,-130,326,28,-12,-.33,true],
 ['mill-kilns',4549,-145,27,-104,8,.53,true],
 ['timber-street',7500,-198,96,-97,3,-.54,true],
 ['sheep-houses',10485,-403,215,-91,-1,.44,true],
 ['stone-cutters',19458,-206,111,-77,-12,.67,true],
 ['boat-sheds',22525,-44,5,-68,5,-.71,true],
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
for (const [i,t] of seats.entries()) {
 const q=homes[i];
 routes.push([`hall-${i}`,t.s-1.45,t.z-14.35,t.h+1.86,-71,-6,-.52,true],
     [`home-${i}`,q.s+.45,q.z+3.16,t.h+1.84,-94,-7,i%2?2.94:-.45,true]);
}
export const VANTAGES=routes.map(([name,s,z,h,y,p,delta,absolute])=>({name,code:`const d=__dbg;d.setSky(d.skyFor(${s},${delta}));d.setView(${s},${z},${h},${y},${p});${absolute?`d.setHeight(${h});`:''}`}));
