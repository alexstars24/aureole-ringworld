// Alongside each public hall is an open house on the towpath. The same
// doorstep locates the room, its work and the page the visitor can read.
import { seats } from './country.ts';
const doors:[number,number,string,string,string][]=[
 [30,-10,'The bell keeper’s house','The missing third',
  'The little bell is off its beam. On a page darkened with lamp smoke: “Cast a pair for the boats. Keep the cracked one for the fire watch. In a whole town of good bells it is the only voice nobody can mistake.”'],
 [-38,-10,'The miller’s kitchen','Pay in flour',
  'The first column counts turns of the wheel. The second counts households. For three days there were no turns, but the same number of loaves went out. The miller has pencilled in a third column: “What I owe my sister.”'],
 [35,-8,'The joiner’s house','A borrowed roof',
  '“The long timber above our beds is on loan. If the high crossing fails, unpin the roof and take the beam. The pegs are numbered from the door.” The timber bears the fork mark of the old planting.'],
 [32,-10,'The weaver’s house','The short cloth',
  'A length of cloth stops halfway down the loom. A smaller hand has tried a row of blue against the brown. Below it the same hand has worked a second row, straight this time.'],
 [37,-8,'The lock keeper’s lodging','Night duty',
  '“The big key sticks when the stone is wet. Let the first gate down a hand’s breadth. You can turn it then. If the child is asleep, leave both keys here on the wool.”'],
 [33,-8,'The binder’s room','Waste paper',
  'An account from a kitchen has been cut up to mend the backs of books. One line survives along a spine: “To the six households on the stair, bread for the crossing.”'],
 [25,-8,'The stone dresser’s house','A perfect fit',
  'A run of arch stones is drawn on the slate. Above each joint the mason has written a different name. “Send these to the bridge in this order. If one is lost, tell me whose.”'],
 [-25,-8,'The reed worker’s house','The first crossing',
  '“Two small boats, no seats. Lash them together. Lay the door across both. Mother need not leave her bed.” On the facing page someone has carefully traced the grain of a plank.']
];
export const homes=doors.map(([x,d,name,title,body],i)=>({s:seats[i].s+x,z:seats[i].z+d,name,title,body}));
