import { gap, seats, upperBend } from '../ring/country.ts';
import { homes } from '../ring/homes.ts';
import { shelters } from '../ring/wayside.ts';
import type { Place } from '../ring/places.ts';
export type Point={s:number;z:number};
export type Pin=Point&{name:string};
export type Reading={by:string;title:string;body:string;aside?:string;plate?:'original'|'linden'|'pair'};
export type Stop=Pin & {id:string;h:number;r:number;verb:string;story:Reading;leads?:string[]};
export type Pose=Point&{h:number;yaw:number};
export type RecordBook={
  ink:string[];heard:string[];towns:number[];paths:[number,number][];pin:Pin|null;rest:Pose|null;previous?:Pose;wingSave?:Pose&{mode?:'air'|'swim'|'glide';cam:number;vh:number;vs:number;vz:number};
  sightings:Pin[];clock:number;duration:number;edition:number;
};
export const blank=():RecordBook=>({ink:[],heard:[],towns:[],paths:[],pin:null,rest:null,sightings:[],clock:0,duration:0,edition:3});
export const prologue:Reading={plate:'original',by:'First expedition   /   Private chart',title:'A drawing in two hands',body:'Maren — I have the stone-cutters and the boats. I’ll take the lakes. You follow the other river up through the trees. When we meet at the springs we’ll put our sheets together.\n\nLeave room on your half for a town.\n\nElin',aside:'The back of the sheet is still blank. The valley drawn above the two rivers is now a lake.'};
const papers:[string,string,string][]=[
 ['The Linden Guesthouse','A town in another town','“Baker’s Lane. The well. Then the square and the turn uphill. Mother made us learn them in that order. See that light on the water above the roofs? That’s where those names come from.”\n\nThere is a place above the desk for a second chart. The librarian at Seven Wells keeps the original.'],
 ['Millers’ Hall','Two marks on the sill','A narrow gauge has been let into the door. Two worn notches show where the water stood when the high tanks first failed.\n\n“We could carry water to the hearth, but nobody could carry enough to turn a mill.”'],
 ['The Timber House','A ledger of trees','The account covers four lifetimes. Beside the last entry a carpenter has drawn a forked branch, the mark used by the old timber hall downriver. The column for the next harvest is in a child’s hand.'],
 ['The Shepherds’ Hearth','The earthless sky','“Walk up between the white keeps, past the last house, where the old stones climb the wall. There the field ends, and all the stars hang down beneath your feet.”\n\nThe singer traces the road with one finger on the table. It starts at the landing.'],
 ['Hall of the Locks','The keys of two rivers','In the hall are two iron keys. The inscription names the woman who gave her own house to the rising water. She was entrusted with both sluices, and the grain to feed their keepers. This was the first crown.'],
 ['The Charter Library','The hand in the margin','A leaf folds out from the first land register. It shows a well, the bend of a street, two wet crossings. The old ford is crossed out in three swift strokes.\n\nBoth valleys are drawn in the same hand. Elin walked them both. I have a tracing now. Two points in the field will fix it to the shore.'],
 ['Quarry Guild','Downhill, empty','A block from the first dam rests in the yard. Its corners are cut to ride a wooden sledge. An old incline runs up from the quarries to a road above the falls, ending at the upper street of Linden.'],
 ['The Boat House','A wing of white','“One flock has followed morning around the world since our mothers first came here. If you want to know where it rests, take the path along the reeds at dawn.”']
];
const accounts=[
 ['Iona · Keeper of the house','“When the evening light touches the lake up there we put the benches outside. We look straight down on the streets our grandparents left. They never got to look back like this.”'],
 ['Nell · Miller','“Crossing’s been up since they took the tall barges away. The chain’s off the wheel. Lower it from our bank and I can carry flour straight across.”'],
 ['Tomas · Joiner','“A roof is a forest turned inside out. Look for the fork on the beams at the crown, then look for it on the stones that divide our groves.”'],
 ['Senn · Shepherd','“When the court charged by the hoof, a flock cost more than a horse. Our people opened the high road again. The hospice is still there.”'],
 ['Bran · Sluice keeper','“I had a room here before I had a trade. The grocer still has the hinge of the old toll gate set in her wall. You can shut a gate on a river of people. You can’t stop them finding another way.”'],
 ['Nera · Archivist','“The deed tells you who sold the valley. The kitchen book tells you who lived there. Read the one against the other.”'],
 ['Ruan · Stonecutter','“A century to quarry the bridge? Could be. All I know is that the men who set the last stone could walk home on it. The rest had to take the long road.”'],
 ['Ida · Ferrier','“At first light you can see the next colony lift before the last one settles. The children here know every nest.”']
];
// Residents can answer evidence brought back from a walk. The journal only
// preserves the answer once spoken, even if the evidence predates the meeting.
const replies:Record<string,{when:string[];answer:string}>={
 talk0:{when:['bound'],answer:'“A child looking at your drawing asked me how the water got into the well before we made the lake. I took her outside and showed her ours. She came straight back in to find it on the other sheet.”'},
 talk1:{when:['mill'],answer:'“Hear the boards? I never thought I’d be glad of the sound of boots on timber. We’re across in a minute now.”'},
 talk2:{when:['way3','grove'],answer:'“The younger brother kept bees. A bare slope in summer would have cooked the wax right out of his hives. He had good reason to watch those saplings.”'},
 talk3:{when:['way4'],answer:'“They made us pay for the dog, did they? My grandmother said that if a dog had paid his share he’d earned a bowl of stew. That put an end to it.”'},
 talk4:{when:['way5','hinge'],answer:'“The grocer’s family used to keep that gate. They started selling bread through the bars to people waiting to cross. Bread paid better than the toll ever did.”'},
 talk5:{when:['deed','names'],answer:'“Wren, Ash, Tam … Please write them in your own hand. Someone ought to be able to tell when those names were put back.”'},
 talk6:{when:['way9'],answer:'“You know the little seats on the back of a quarry sledge? We still call them the nursery. I thought it was a joke at the expense of the apprentices.”'},
 talk7:{when:['way0','way10'],answer:'“The boy wanted me to tie a fresh thread on the bird. I told him to learn her call. She won’t let you come near her now she’s well.”'}
};
export const placeLeads:Record<string,string[]>={roll:['house0','wing'],house0:['well','bend','house5','ballad'],house2:['grove'],house3:['gallery','pass'],house4:['well','deed','locks'],house5:['well','bend','deed','measure'],house6:['haul'],house7:['mews'],deed:['names'],talk1:['mill'],talk2:['grove'],talk3:['pass'],talk4:['hinge'],talk5:['deed'],talk6:['haul'],talk7:['mews'],well:['bend','house5','queen'],bend:['well','house5'],pass:['hinge'],haul:['bend'],grove:['beam'],queen:['house4'],ballad:['names'],locks:['measure'],measure:['locks']};
const relics:Record<string,[string,string,string]>={
 roll:['Read the landing roll','One name missing','Elin, surveyor. Arrived.\nMaren, surveyor. Missing on descent.\n\nThe bronze is worn smooth where fingers have followed the lines. My capsule missed the landing and circled the ring for centuries. Today the old cradle finally caught it.'],
 gallery:['Look through the glass','Where the ground ends','The steps run beneath the foundation of the landing. The station was built on an older road. Beyond the last arch even the ground disappears from the sky.\n\nThere is no name here for the people who made this place.'],
 pass:['Read the hearthstone','The road over the crown','A toll was charged for every animal on the bridge. Drovers took to the ridge. They brought their innkeepers with them. The old high road still has the width of two carts.'],
 grove:['Take a rubbing','The long measure','Young cedars stand beside trees broad enough to span a house. Each strip is a different age. The fork cut into this stone matches the bridgewrights’ mark. The planter would never see the beam.'],
 haul:['Follow the runners','The inclined way','The two grooves in the rock converge on the oldest wall above the lake. The returning sledges were light enough to haul up the high road. There is a turn in the paving where a street once met it.'],
 well:['Mark the well','The centre of Linden','A broad stone rim lies just below the surface. From here the submerged paving runs uphill, out of the water and into the surviving street. The well is a fixed point on the old chart.'],
 mill:['Lower the crossing','The chain takes hold','A pair of oak leaves descend until the teeth meet in the middle. The old footway is open again.'],
 spring:['Listen at the spring','The buried river','There is a rhythm under the rock. The water rises in a pulse, high above the lake it came from. Below it the two rivers divide.'],
 mews:['Watch the ledges','The flock that never lands','One set of wings folds among the nests as another lifts over the next bend. The same morning passes from colony to colony.']
};
export function fieldStops(places:Place[],ground:(s:number,z:number)=>number){
 const stops:Stop[]=[];
 function add(id:string,s:number,z:number,r:number,name:string,verb:string,by:string,title:string,body:string,h=ground(s,z)){
   const story:Reading={by,title,body};
   stops.push({id,s,z,r,h,name,verb,story,leads:placeLeads[id]});
   return story;
 }
 for(const p of places){
   if(p.kind==='rest'){
     const note=shelters[p.id];
     stops.push({id:p.id,s:p.s,z:p.z,h:p.h,r:6,name:p.name,verb:'Read the shelter board',
       story:{by:p.name,title:note.title,body:note.text},leads:note.leads});
   }else if(relics[p.id]){
     const [verb,title,text]=relics[p.id];
     add(p.id,p.s,p.z,p.id==='well'?9:5.6,p.name,verb,p.name,title,text,p.h);
   }
 }
 seats.forEach((t,i)=>{
   const [title,heading,body]=papers[i];
   const home=homes[i];
   add(`home${i}`,home.s,home.z-1,2.31,home.name,'Read the loose page',home.name,home.title,home.body,t.h+.18);
   const register=add(`house${i}`,t.s,t.z-18.5,4.7,title,i===5?'Unfold Elin’s chart':'Read the house book',title,heading,body,t.h+.18);
   if(i===0)register.aside='A note for visitors: “Two leaves on ochre for the house books. A diamond on green means you’re welcome at the hearth. The bell keeper has put hers out.”';
   add(`talk${i}`,t.s+5,t.z-4,4.1,accounts[i][0],`Talk to ${accounts[i][0].split(' ')[0]}`,accounts[i][0],t.name,accounts[i][1],t.h);
 });
 add('wing',1500,-495,6.5,'The wing stand','Borrow the red wing','Bellhaven   /   Cliff post','A wing for the road','Ribs of ash. A rust-red sail. There’s a stitched line on the trailing edge: “Bring it home by either road.”\n\nOpen on the ground to launch or in the air to catch a fall. Follow the moving air above the towpath. Dive for speed and brake to settle.');
 add('bend',upperBend.s,upperBend.z,7,'Upper Street','Survey the turn','Linden   /   Upper Street','The surviving bend','The slope carries a line of stone thresholds straight out into the lake. Here it turns away from the water. Two marks will set the old drawing against the new shore.');
 add('deed',16503,-241,2.3,'The kitchen roll','Compare the registers','Seven Wells   /   Kitchen roll','Those who ate here','The land deed bears the seals of the owners. In the kitchen roll there are six more families: three weavers, two boatmen and a woman who kept bees. Each received bread for the journey. None had a vote.',171);
 add('names',1504,-596.3,2.1,'Linden addresses','Copy the street names','Bellhaven   /   Household book','The six doorways','Wren, Ash, Tam, Fenn, Lowe, and Linn. These names are kept in the order of the old lanes. The last family has painted a little bee beside its door.',27);
 add('hinge',12793.9,-138,4.2,'A gate without doors','Examine the hinge','Crownbridge   /   Lower street','A public crossing','The hinge is big enough to hang the doors of a gate. Above it a later hand has cut the promise of free passage into the stone.',272);
 add('beam',12803,64,5,'The bridgewright’s mark','Inspect the timbers','Crownbridge   /   Lower street','A forest in the rafters','A tiny fork is incised on the end of the beam, following a long fine crack. It came from the same stand as the rafters on the opposite arch.',272);
 add('queen',13487,-307,5.9,'The last threshold','Read the lintel','Linden   /   Queen’s house','Not a palace','Three doorposts remain. A child’s height was cut into one each summer. The final stroke is just below my shoulder.\n\nOn the door facing the square: the two keys, stamped over the initials of the carpenter.',248.6);
 add('measure',16361,-21,6,'The water measure','Read the gauge','Seven Wells   /   Lower gallery','The two notches','A stripe in the stone runs the length of the gallery. Every fourth arch has a second, lower stripe. The notice is cut deep where the spray will not wear it away.\n\n“Below the second line both valleys shall draw alike. The palace shall draw last.”',150);
 add('ballad',1494.2,-578,3.3,'Evening bench','Read the verse','Bellhaven   /   Well square','The seventh verse','The words are carved into the back of a bench. Six short lines fit the court tune, slower here, with a whole breath between each.\n\n“One for the loom above the bakehouse. One for the oar against the stair.”');
 add('locks',12988,-48,6,'The west sluice','Read the dedication','Crownbridge   /   Spillway','The first shares','The mason, the herdsman, the forester and the miller each left a seal beside the two keys. The keeper alone signed with the shape of a house. Her payment was a sack of grain for every person who worked the gates.',264);
 return stops;
}
export const has=(b:RecordBook,id:string)=>b.ink.includes(id);
export const matched=(b:RecordBook)=>has(b,'house5')&&has(b,'well')&&has(b,'bend');
export const traced=(b:RecordBook)=>has(b,'traced')||has(b,'bound');
export const households=(b:RecordBook)=>has(b,'deed')&&has(b,'names');
export const nextLead=(b:RecordBook)=>['roll','wing','house0','house5','bend','well'].find(k=>!has(b,k))??(!traced(b)?'':!has(b,'bound')?'house0':'');
export function nearest(stops:Stop[],pose:Pose,book:RecordBook){
 let closest=Infinity,choice:Stop|undefined;
 for(const st of stops){
   if(st.id==='wing'&&has(book,'wing'))continue;
   // All writing desks are inside. At the back wall the same book may be
   // less than a metre away in plan, yet beyond a solid wall.
   if(st.id.startsWith('house')||st.id==='deed'||st.id==='names'){
     const town=seats[st.id==='deed'?5:st.id==='names'?0:Number(st.id.slice(5))];
     if(Math.abs(pose.s-town.s)>4.95||Math.abs(pose.z-town.z+17)>3.95)continue;
   }
   const d=gap(pose,st), dh=Math.abs(st.h-pose.h);
   if(d>st.r||dh>(st.id==='well'?6:st.r>5?4.9:2.85))continue;
   const score=d/st.r+(has(book,st.id)?.14:0);
   if(score<closest){choice=st;closest=score;}
 }
 return choice;
}
export function visit(book:RecordBook,p:Stop):Reading {
 const mark=(id:string)=>{if(!has(book,id))book.ink.push(id);};
 const first=!has(book,p.id);mark(p.id);
 for(const id of p.leads??[])if(!book.heard.includes(id))book.heard.push(id);
 if(p.id==='house5'||p.id==='bend'||p.id==='well'||(p.id==='house0'&&matched(book)&&!traced(book))){
   const aside=has(book,'bound')?'The two sheets hang together at the guesthouse in Bellhaven.':
     traced(book)?'The shoreline is traced. There is room for both sheets in the guesthouse.':
     matched(book)?'The well and the turn are 82 metres apart. Use the tracing in your journal.':
     has(book,'well')&&has(book,'bend')?'Both marks are fixed. Look for the original drawing at Seven Wells.':
     'Mark the well and the turn of Upper Street in either order.';
   return {...p.story,plate:has(book,'house5')?'linden':undefined,aside};
 }
 if(p.id==='house0'&&traced(book)){
   mark('bound');return {plate:'pair',by:'Bellhaven   /   The two shores',title:'A drawing in two hands',body:'My ink is darker than yours. The well is under four metres of water now, and a hundred homes have grown up along the edge of your page.\n\nI have put the two sheets together, Elin. There was room for the town.',aside:households(book)?'Six more names fit in the margins.':'The paired chart hangs in the guesthouse. The margins remain open.'};
 }
 const reply=replies[p.id];
 if(reply&&reply.when.every(id=>has(book,id))){
   mark('reply:'+p.id);
   return first?recollection(book,p):{...p.story,body:reply.answer};
 }
 return p.story;
}
export function recollection(book:RecordBook,p:Stop):Reading {
 const reply=replies[p.id];
 if(reply&&has(book,'reply:'+p.id)){
   // Arriving by the far bank can put the crossing down before Nell has
   // ever met Maren. In that order she never asked for it to be lowered.
   if(p.id==='talk1'&&book.ink.indexOf('mill')<book.ink.indexOf(p.id))return {...p.story,body:reply.answer};
   return {...p.story,aside:reply.answer};
 }
 return p.story;
}
export function objective(b:RecordBook){
 if(has(b,'bound'))return households(b)?'Continue your travels':'Six families are missing from the deed';
 if(matched(b)&&!traced(b))return 'Trace the shoreline on Elin’s drawing in the journal';
 if(traced(b))return 'Hang the paired chart in the Linden Guesthouse';
 return ({roll:'Read the bronze roll beside the cradle',wing:'Borrow a wing on the steps above the landing',house0:'Visit the guesthouse at the head of the green',house5:'Find Elin’s drawing in the library at Seven Wells',bend:'Trace Upper Street to the bend above the water',well:'Find the old well below the waterline'} as Record<string,string>)[nextLead(b)];
}

// Neither half of a local account is primary. Finding the other one changes
// how both can be read, without forcing a player through them in quest order.
const echoes:[string,string,string,string][]=[
 ['home0','ballad','A sound left out','There are two beats to each line of the harbor song. Two bells to call the boats, too. I kept waiting for the cracked bell. I am glad I did not hear it.'],
 ['home1','way1','The miller’s other book','Three idle days cost the landlord three days of rent. I know now who paid for the loaves. I wonder when the miller’s sister got her flour back.'],
 ['home2','beam','The length of a kitchen','I had pictured a store of beams under the arches. The bridgewrights keep their spares dry by lending each one to a family. I stood under one.'],
 ['home3','deed','A fourth weaver','The clerk counted three weavers old enough to take a loaf for a household. Nobody was counting the small hands that learnt the work beside them.'],
 ['home4','queen','Two heights','In the drowned doorway a child grew taller each year. Here the iron keys lie on wool so that another can sleep through the changing of the watch.'],
 ['home5','names','The inside of a book','Six addresses at the harbor. Six portions of bread inside a binding. The binder saved a line the clerk thought fit to cut up.'],
 ['home6','house6','Whose arch?','The ledger reckons the road downhill in loads. On the mason’s slate the very same stones have names. How many people have had their work carried past them without knowing where it went?'],
 ['home7','way6','A door afloat','When Elin lost the ford she shifted her line uphill. Here it mattered that one person could not walk up that hill. So the crossing went on floating after the ink was dry.'],
 ['way0','way10','The length of a world','The child at Tern Reach expected the bird to travel all the way round. She flew less than a kilometre. The two marks sit on either side of the join in my chart.'],
 ['way1','house1','A rent measured in water','The notches in the mill door would show a miller when it was safe to grind. Perhaps they also showed the landlord which days he could charge for. I can imagine the two of them bent over the same inch of wood.'],
 ['way2','deed','Who paid for the bread','The kitchen clerk counted six families beyond the deed. Someone on the barley road had already counted them, and had agreed to pay.'],
 ['way3','grove','A forest in two hands','The brothers divided one stand by time. One kept the right to cut it down; the other could delay the felling until the next stand had taken root.'],
 ['way4','way5','On four feet','On the bridge they counted every sheep. On the ridge a flock of a hundred could go through for the price of a shepherd and his dog.'],
 ['way6','house5','Three strokes','Elin struck out her ford before there were houses here. The water rose in a few hours even then. The people who built the high tanks inherited the same river she tried to cross.'],
 ['way7','names','The bee on the door','The last door in the harbor book is Linn’s. The boatman remembered the wait. Her family chose to remember the reason for it.'],
 ['way8','measure','The garden below the falls','The lower stripe at Seven Wells is the colour on the gardener’s board. I had thought the rule was for the keepers. A long way downriver it decided which vegetables to pull up before they were ripe.'],
 ['way9','haul','An empty journey','The quarry charged for stone. Its ledgers give the return weight as nothing. There were children small enough to ride between those two grooves.'],
 ['grove','beam','The bridge inside a tree','The fork on the beam is not a flaw. Before the tree was cut, a bridgewright marked it for a place on the arch. The next generation could plant the replacement exactly where it was needed.'],
 ['pass','hinge','The price of a road','The arches had doors. Charging drovers brought work to the high pass; opening the gates put the hospice out of business. The promise on the hinge explains the empty hearth above the snow.'],
 ['queen','house4','A child of Linden','The shape beside the keys is the plan of the house with the height marks. Even the person who signed the order to flood the town carried its doorway with her.'],
 ['measure','locks','The limit of a crown','The dedication says who commands the water. The worn stripe below the falls says when that command ends. Neither valley had to take the keeper at her word.'],
 ['names','deed','Six names, six addresses','The ledger records bread, not property. All six missing households ate here. The order of the harbor doors tells me exactly where to enter them on Elin’s sheet.'],
 ['ballad','house4','One tune, two ceremonies','At court the tune gives the keepers time to cross the bridge. At the harbor the space between two notes is long enough for a family name.'],
 ['mews','talk7','Morning passes from wing to wing','One colony flies as the next stirs. From the opposite shore the white line seems never to land. From the nests you can see the handover.']
];
export function reflections(b:RecordBook):Reading[]{
 return echoes.filter(([a,c])=>has(b,a)&&has(b,c)).map(([, ,title,body])=>({by:'Maren   /   In the margin',title,body}));
}
export function trace(book:RecordBook){
 if(!matched(book)||traced(book))return false;
 book.ink.push('traced');return true;
}
