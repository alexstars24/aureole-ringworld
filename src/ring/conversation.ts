// A short exchange has one speaker. There is no progress flag, story tree
// or cut to a dialogue camera. The questions belong to the street and job.
import type {Walker} from './townsfolk.ts';
import type {Language} from '../game/controls.ts';
import {resolveBellhavenDialogue,type TopicEffect} from './bellhaven-dialogue.ts';

type Topic=[question:string,answer:string];
type Work=[remark:string,...Topic];
const names=('Ana Tern Hollis Catkin Dale Elm Fen Grey Hugh Isla Jory Kit Lark Lew Matt Nell Orri Pell Quin Rowen Sen Tev Una Val Wren Yarrow '+
  'Ada Bram Cora Della Eben Fern Gannet Heath Iven Jess Kestrel Lise Moss Neve Oak Perin Reed Sel Toby Ulm Vera Will Ysa Ashe Bren Calla Dove Hal Lisbet').split(' ');

const street:Topic[][]=[
  [
    ['Which boat can I take?', 'The green one with the long foredeck. Leave both oars aboard for the next pair of hands.'],
    ['Why the brass studs?', 'Three on each side of the seat? That boat takes passengers. The one you row yourself has more room up front.'],
    ['Where was Linden?', 'High up the river, on Needlewater. On a bright day you can look straight up and pick out the water that took our street.'],
    ['The stripes on the cliff?', 'Old lake levels. From a boat the lowest shelf looks like a road. Try walking it and you’ll get both boots wet.'],
  ],[
    ['What’s under the fields?', 'Two walks and a stream under one roof. When we were little we’d split up and try to meet at the holes in the daylight.'],
    ['That garden up there?', 'We put our best cuttings there. The flood that soaked my gran’s seed grain didn’t even wet the bottom of that bed.'],
    ['Who raised the road?', 'We did. All the earth came out of the ditch. Good road now. Shame about the ends of our fields.'],
    ['Which way to the caves?', 'Downwater, toward the bay. Stay on our side of the river and look inland for the chalk bank with roots hanging over the lip.'],
  ],[
    ['Who planted these trees?', 'Bridgewrights. Some of the beams we cut today were ordered before my grandmother could walk.'],
    ['Why the wide bends?', 'We bring the beams out long. If one won’t take the last turn, we have to square it in the wood.'],
    ['Why spare the island trees?', 'We measure our planted trees against them. Nobody’s had a saw on that island for as long as I can remember.'],
    ['Where do the hares feed?', 'On the short grass just inside the timber road. I usually see the ears first.'],
  ],[
    ['Why six tracks?', 'A laden Woolback puts its middle feet down before it lifts the others. Watch one take a step on the bank.'],
    ['Where are the flocks?', 'Try the trough under the next fold. You can stand on the crest and miss a whole flock at your feet.'],
    ['How do I leave a mount?', 'Lay the reins over the horn. It’ll crop the grass there until someone takes them up again.'],
    ['Why is there ice here?', 'A cold line runs under the snow bed. Some days I can dry wool on one side of the ridge and walk on ice on the other.'],
  ],[
    ['What’s below this street?', 'The old crossing, then the piers, then a long drop. From a boat you can see which arch each shop sits on.'],
    ['Why weigh the wool twice?', 'Half the dry road comes in with it. Pay for the weight before washing and you’re buying sand.'],
    ['Where’s the old town?', 'Under Needlewater. The top end of Linden still stands. Follow that street down and you’ll have to swim.'],
    ['How do you cross the sand?', 'Take a bearing on the red rock. A gap between two dunes may be gone by the next time you pass.'],
  ],[
    ['Can you walk behind the falls?', 'Yes. We use the dry ledge there when the gates open. You can come out on either bank.'],
    ['Where can I find fresh water?', 'There’s a green hollow among the dunes. Drink at the spring. We carry our baskets well away before we rinse them.'],
    ['What makes the pools cough?', 'Air in the line. Listen before the water goes up. Of the three bowls the middle one throws it highest.'],
    ['Who owns the salt pans?', 'Cutters take the crust. Potters have the clay below. My mother did both and used to argue with herself.'],
  ],[
    ['Who gets the best stone?', 'The bridge gets first pick. Our floor is what came off the sides of its footings. I can date the repairs by the colour.'],
    ['Can I cross the old cuts?', 'Some ribs go all the way. Some stop a few feet short. I leave my dry things on the bank.'],
    ['Where’s the deep water?', 'Well past the dark tongue at Cinder Sound. A pole catches on it while the rest of the bay is still too deep to sound.'],
    ['Why are the fields broken up?', 'Water ate out the stone below them. See how the old boundaries carry on straight across the hollows?'],
  ],[
    ['Where do you tie up?', 'Inside the hook of gravel. It’s a longer walk, but you wake up with your boat where you left it.'],
    ['Who owns a new island?', 'The crews that can reach it loaded, without dragging through the roots. An empty boat proves nothing.'],
    ['What holds the bank?', 'Living roots. Cut too low and a whole landing can go. Our roof is last year’s stems.'],
    ['Do those reeds give light?', 'A little, just in the heads. The bright clumps tell you there’s wet ground, not how deep the channel is.'],
  ],
];

function atWork(w:Walker,bridge:boolean):Work{
  if(w.post==='scribe')return [w.cargo?'The ink is dry. These can go out to the long tables.':'I keep the valley copies here.',
    'Which copy counts?', 'The bridge sets the date. If a line differs, we lay both books open and read them together.'];
  if(w.post==='steward')return [w.cargo?'Another parcel from the stores.':'We leave the last place set for the night courier.',
    'Why set a place so late?', 'You can wait half a day for a good wind. It seems hard to make a person wait for supper too.'];
  if(w.cargo===2)return ['Mind the bucket. I’ve filled it rather high.', 'Which well?', 'The one on the green. Wind it up slowly at the end or you’ll get the whole rim wet.'];
  if(w.task==='visit'||w.task==='answer'){
    if(w.task==='answer')return [w.cargo?'I’ve just taken this in for a neighbour.':'I heard someone at the door.', 'Do you share a workshop?', 'No. We take turns bringing things round. Saves a wasted walk if somebody’s gone out.'];
    return [w.cargo?'This bundle is for the house here. I’d like my hands free for the walk back.':'Just calling on a neighbour.', 'What if nobody’s in?', 'Then I go home. I wouldn’t leave a parcel at an open door.'];
  }
  if(w.task==='travel'&&w.dir<0&&w.trip!==w.homeLife.run&&w.trip!==w.homeLife.crossing){
    return [w.cargo?'I’m taking this back with me.':'On my way back now.', 'Far to go?', 'Only as far as my own bench. I’ll have time to put things in order there.'];
  }
  const job=w.task==='travel'?w.trip.stop:w.task;
  switch(job){
    case 'water':return ['I’ve a bucket to draw before I get back.', 'Is it a deep well?', 'Deep enough to let go of a rope only once. Keep a hand on the crank.'];
    case 'visit':return ['I’m going round to a neighbour’s.', 'Do you go every day?', 'We fit a visit in between jobs. If nobody answers I try again another time.'];
    case 'market':return w.cargo?['This bundle goes to the green.', 'Where do you leave it?', 'On the receiving board beside the counter. There’s room for two. When it’s full I take the next one elsewhere.']:
      ['That’s my delivery done.', 'Who takes it from here?', 'The buyer works both sides of the green. You’ll see the pile go down when they come by.'];
    case 'browse':return [w.cargo?'Found what I came for.':'I’m checking the stalls.', 'Much on offer?', w.counters.some(c=>c.station.stock)?'There’s still something on the boards. I go from one counter to the other so I don’t miss a delivery.':'The boards are bare just now. Someone will bring more from the houses.'];
    case 'quay':return [w.cargo?'Best keep this off the wet boards.':'I carry between the green and the quay.', 'Why not use a cart?', 'Try turning a loaded cart at the bottom of those steps. I’d sooner make two trips.'];
    case 'mill':return [bridge?'The leaf’s down. I can go right across.':'I’m working this bank until the crossing comes down.', 'What changes when it moves?', 'With the leaf down we carry all the way to the far store. Otherwise we turn on this bank.'];
    case 'forge':return ['Here, stand clear a moment. The scale spits.', 'Why stop between blows?', 'I turn the piece and look along the edge. Easier to put a bend in than to get it out.'];
    case 'weave':return ['I’ve nearly got the edge straight.', 'Can I try the shuttle?', 'Go on. Catch it on the other side, then send it back. Leave a little slack at the edge.'];
    case 'turn':return ['I’m thinning the lip of this pot.', 'How thin?', 'I close my eyes and turn it under my thumb. That way I can feel the heavy place.'];
    case 'measure':return ['I’ve got the cloth weighted down. It keeps curling up.', 'What are the little cuts?', 'Each cut is a finger wide. Lay the cloth flat before you count or it draws up short.'];
    case 'bind':return ['I’m folding the sheets for a new book.', 'Why leave a wide margin?', 'So we can bind it again when the thread wears through. I’ve sewn some of these three times.'];
    case 'tally':return ['I’ve business at the public measure.', 'Why out in the street?', 'So two people with different sums can put the same piece of cloth against the same mark.'];
    case 'sort':return ['Just putting the bench in order.', 'Room for two?', 'There is if I keep the middle clear. Someone always comes in carrying more than they can see over.'];
    case 'shift':return ['I’m due on the green.', 'Long day?', 'That depends which street gets the shade first. I reckon by the light at my own door.'];
    case 'rest':return ['I’m nearly done for the day.', 'When do you start again?', 'When our side of the street gets the light. It comes earlier for the people across the water.'];
    default:return ['I’ve got a little time before I go back in.', 'Which house is yours?', 'The one I go back to when I’ve done my rounds. My bench is just inside.'];
  }
}

const palace:Topic[]=[
  ['Where did the old records go?', 'Across from the supper tables, under the blue cloth. Each village has its own case.'],
  ['Why plant on the roof?', 'Up there the bees find the flowers before the court falls into shade. We keep the roots low in the wind.'],
  ['What are the two keys for?', 'One opens the sluice house, the other the grain store. Nobody works a gate on an empty stomach.'],
  ['How do you get above the arches?', 'Go past the last table towards the lodgings. The outside stairs climb back towards the meadow.'],
];

// Split long dialogue into 1-2 line rhythm beats (Genshin / HSR style) at natural punctuation.
export function splitBeats(text:string,lang:Language='en'):string[]{
  const trimmed=text.trim();
  if(!trimmed)return [''];
  const maxLen=lang==='zh'?40:108;
  if(trimmed.length<=maxLen)return [trimmed];
  const rawParts=lang==='zh'
    ? trimmed.match(/[^。！？]+[。！？]+|[^。！？]+$/g)??[trimmed]
    : trimmed.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g)??[trimmed];
  const atoms:string[]=[];
  for(const part of rawParts){
    const s=part.trim();
    if(!s)continue;
    if(s.length<=maxLen){atoms.push(s);continue;}
    // Split an overly long single sentence at a natural pause (em-dash or semicolon).
    const clauses=lang==='zh'
      ? s.split(/(?<=[；;])|(?=——)/).map(x=>x.trim()).filter(Boolean)
      : s.split(/(?<=;\s)|(?<=—)/).map(x=>x.trim()).filter(Boolean);
    if(clauses.length>1)atoms.push(...clauses);
    else atoms.push(s);
  }
  const beats:string[]=[];
  let cur='';
  for(const atom of atoms){
    if(!cur){cur=atom;continue;}
    const joiner=lang==='zh'?'':' ';
    if(cur.length+joiner.length+atom.length<=maxLen){
      cur+=joiner+atom;
    }else{
      beats.push(cur);
      cur=atom;
    }
  }
  if(cur)beats.push(cur);
  return beats.length?beats:[trimmed];
}

export function conversation(w:Walker,bridge:boolean,lang:Language='en',visit=0,ink?:string[]){
  if(w.v.index===0){
    const resolved=resolveBellhavenDialogue(w.slot,lang,visit,ink);
    if(resolved){
      const [first,...rest]=splitBeats(resolved.line,lang);
      return {person:w,line:first,pages:rest,topics:resolved.topics as Topic[],effects:resolved.effects,questOnly:resolved.questOnly};
    }
  }
  const [line,question,answer]=atWork(w,bridge),local=w.post==='scribe'||w.post==='steward'?palace:street[w.v.index];
  const turn=(Math.floor(w.seed*37)+w.homeLife.index)%local.length;
  return {person:w,line,pages:[] as string[],topics:[[question,answer],local[turn],local[(turn+1)%local.length]] as Topic[]};
}
export function givenName(area:number,lot:number){
  return names[(area*17+lot*13)%names.length];
}

export const utterance={hello:.61,call:.81,reply:.67,aside:.45,say:1.05};
export type Phrase=keyof typeof utterance;
export type StreetNoise=Phrase|'draw'|'shuttle'|'turn'|'measure'|'bind'|'load'|'step';

// Voices have physical speakers. Off-screen encounters use the same clock;
// only a nearby onset is handed to the audio renderer. No speech is saved.
export class StreetTalk{
  readonly onsets:{w:Walker;kind:StreetNoise}[]=[];
  greeted:Walker|null=null;
  active:ReturnType<typeof conversation>|null=null;
  private remaining=0;
  private requested:Phrase|null=null;
  private ear:{s:number;z:number}|null=null;
  private visits=new WeakMap<Walker,number>();
  private effects:(TopicEffect|undefined)[]=[];
  private lang:Language='en';
  private ink:string[]|undefined;
  private onQuestChange?:(toast?:string,duration?:number)=>void;

  greet(w:Walker){
    if(w.task==='rest'||w.sleep||this.active)return;
    this.greeted=w;this.remaining=5.4;this.requested='hello';
  }
  talk(w:Walker,bridge:boolean,lang:Language='en',ink?:string[],onQuestChange?:(toast?:string,duration?:number)=>void){
    if(this.greeted!==w||w.task==='rest'||w.sleep)return;
    const count=this.visits.get(w)??0;
    const chat=conversation(w,bridge,lang,count,ink);
    if(!chat.questOnly)this.visits.set(w,count+1);
    this.active=chat;
    this.effects=chat.effects?[...chat.effects]:[];
    this.lang=lang;
    this.ink=ink;
    this.onQuestChange=onQuestChange;
    this.remaining=22;this.requested='say';
  }
  ask(index:number){
    const chat=this.active;
    if(!chat)return;
    // Advance queued multi-beat lines before revealing/picking dialogue choices.
    if(chat.pages?.length){
      if(index!==0){this.end();return;}
      chat.line=chat.pages.shift()!;
      this.remaining=22;this.requested='say';
      return;
    }
    if(!chat.topics[index]){this.end();return;}
    const reply=chat.topics.splice(index,1)[0][1];
    const [first,...rest]=chat.person.v.index===0&&chat.person.slot!==undefined?splitBeats(reply,this.lang):[reply];
    chat.line=first;
    chat.pages=rest;
    const effect=this.effects.splice(index,1)[0];
    if(effect?.exclusive){
      chat.topics.length=0;
      this.effects.length=0;
    }else if(effect?.next){
      chat.topics=effect.next.map(c=>[c.ask[this.lang],c.reply[this.lang]] as Topic);
      this.effects=effect.next.map(c=>c.effect);
    }
    if(effect?.run&&this.ink){
      const res=effect.run(this.ink,this.lang);
      if(res&&(res.changed||res.toast))this.onQuestChange?.(res.toast,res.duration);
    }
    this.remaining=22;this.requested='say';
  }
  end(){
    this.active=null;this.greeted=null;this.requested=null;
    this.effects=[];this.onQuestChange=undefined;
  }
  step(dt:number,ear:{s:number;z:number}|null){
    this.ear=ear;this.onsets.length=0;
    if(!this.greeted)return;
    const w=this.greeted;
    this.remaining-=dt;
    if(w.task==='rest'||this.remaining<=0||!ear||Math.hypot(ear.s-w.s,ear.z-w.z)>4.28){
      this.end();return;
    }
    if(this.requested&&!w.saying){
      if(this.requested==='hello')w.wave=1.84;
      else w.wave=0;
      this.say(w,this.requested);this.requested=null;
    }
  }
  sound(w:Walker,kind:StreetNoise){
    if(!this.ear||Math.abs(w.s-this.ear.s)>20||Math.abs(w.z-this.ear.z)>20)return;
    this.onsets.push({w,kind});
  }
  private say(w:Walker,kind:Phrase){
    w.saying=utterance[kind];w.inflection=0;this.sound(w,kind);
  }
  // Calls and replies fall on the time left at the shared doorstep. Both
  // neighbours must still be there. A missed turn never replays on return.
  exchange(guest:Walker,host:Walker|undefined,dt:number){
    if(!host||host.task!=='answer'||guest.wave||host.wave||
      this.greeted===guest||this.greeted===host||Math.hypot(guest.s-host.s,guest.z-host.z)>1.84)return;
    const beat=(t:number)=>guest.pause<=t&&guest.pause+dt>t;
    if(beat(4.92))this.say(guest,'call');
    else if(beat(3.57))this.say(host,'reply');
    else if(beat(1.63))this.say(guest,guest.seed<.44?'aside':'reply');
    else if(beat(.62))this.say(host,'aside');
  }
}
