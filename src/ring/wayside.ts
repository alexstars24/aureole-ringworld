// The id is part of the save format. A tablet's physical inlay, the place
// at which it stands and the account in the journal belong to the same site.
export type Inlay='wings'|'stones'|'loaves'|'fork'|'tally'|'gate'|'ford'|'honey'|'level'|'runners'|'nests';
interface Refuge {
  name:string; s:number; inlay:Inlay; title:string; text:string; leads:string[];
}
export const shelters:Record<string,Refuge>={
  way0:{name:'Tern Reach',s:370,inlay:'wings',title:'The red thread',leads:['way10'],
    text:'Two white wings, one bound in red. Below them a child has cut a boast.\n\n“I tied wool to the lame bird’s leg. It will be the first to come back round the world. Ida says I must count at the Reed Watch as well.”'},
  way1:{name:'Two Stones',s:2950,inlay:'stones',title:'The miller’s debt',leads:['house1'],
    text:'Two round stones on the board. The lower one is fixed, the upper one turns on a pin.\n\n“For every day the upper stone stands still, a day shall be struck from the miller’s rent.” A later hand adds: “We have run out of days.”'},
  way2:{name:'The Barley Mile',s:5540,inlay:'loaves',title:'Six loaves on the sill',leads:['deed'],
    text:'Six little loaves in low relief. A baker’s order from the year they moved the town:\n\n“Bake for the names on the deed. Leave six more on the sill. The keeper’s clerk will not pay for them. I will.”'},
  way3:{name:'Red Moss',s:8510,inlay:'fork',title:'A debt in shade',leads:['grove'],
    text:'The fork of a cedar is set into the board in green wood. Below it, the ruling in a quarrel between two brothers.\n\n“The eldest may take the timber. The younger keeps the shade until the saplings stand above his head.”'},
  way4:{name:'Ram’s Saddle',s:9590,inlay:'tally',title:'A night for a loaf',leads:['pass','way5'],
    text:'Four notches and a long fifth stroke. A shepherd has written the terms for the ridge house.\n\n“One loaf for every five who sleep by the fire. Count the people. If the dog takes a place on the bench, count him too.”'},
  way5:{name:'The West Approach',s:12030,inlay:'gate',title:'A gatekeeper’s last account',leads:['hinge','way4'],
    text:'A pair of doors picked out in iron. The toll rises three times. Beside each new price the tally of sheep gets shorter.\n\nOn the last line, in place of the sum: “Carry this board up to the shepherds. They have all the custom now.”'},
  way6:{name:'Water’s End',s:13990,inlay:'ford',title:'The dry crossing',leads:['house5'],
    text:'A river crossed by three short bars. A copy of a survey note survives here.\n\n“Crossed dry at noon. At supper the water took both poles. Move the ford to the shelf above the spring.”\n\nI know the way she crosses out a mistake.'},
  way7:{name:'Last Light',s:15300,inlay:'honey',title:'The last passenger',leads:['names'],
    text:'A little hive in amber wood. A boatman’s complaint survives under it.\n\n“Linn kept the whole boat waiting until dark. Said a swarm would leave the box if we moved it before the last worker had come home.”'},
  way8:{name:'The Weir',s:17700,inlay:'level',title:'Borrowed water',leads:['measure'],
    text:'Two strips of metal, green above gold. A gardener has left instructions for a neighbour.\n\n“If they show the lower colour under the falls, pull up my onions. You may have whatever is fit to eat. Leave the ditch shut.”'},
  way9:{name:'The Deep Steps',s:20900,inlay:'runners',title:'The return load',leads:['haul'],
    text:'Two wooden runners, spliced at the toes. A cutter’s note to the team above the quarry:\n\n“Find room on the empty sledges for our children. We have finished this stretch of the dam. We are coming home together.”'},
  way10:{name:'The Reed Watch',s:23790,inlay:'nests',title:'A nest with a red lining',leads:['way0','mews'],
    text:'A curl of red wool lies in a carved nest. Under it, a reply.\n\n“Your bird is here. She walks quite well now. She took the thread off herself. Come quietly and you can see what she used it for.”'}
};
