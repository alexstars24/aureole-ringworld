import { afterEach, expect, it, vi } from 'vitest';
import { Group, type BufferGeometry } from 'three/webgpu';
import { blockTraveller } from '../src/render/block-traveller.ts';
import { blockResident } from '../src/render/block-residents.ts';
import { blank } from '../src/game/journey.ts';
import { defaults } from '../src/game/controls.ts';
import { clearJourney, resume, settings, store } from '../src/game/shelf.ts';

afterEach(()=>vi.unstubAllGlobals());

it('continues the original journey and leaves retired saves untouched even on restart',()=>{
  const oldBook=JSON.stringify({...blank(),ink:['roll']});
  const oldOptions=JSON.stringify({...defaults(),volume:.15});
  const data=new Map([
    ['ringworld.two-shores.3',JSON.stringify({...blank(),ink:['wing']})],
    ['ringworld.settings.3',JSON.stringify({...defaults(),volume:.33})],
    ['ringworld.two-shores.3.blocks',oldBook],
    ['ringworld.settings.3.blocks',oldOptions],
  ]);
  vi.stubGlobal('localStorage',{
    getItem:(k:string)=>data.get(k)??null,
    setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k),
  });
  expect(resume().ink).toEqual(['wing']);expect(settings().volume).toBe(.33);
  expect(store({...resume(),ink:['wing','mill']},{...settings(),volume:.42})).toBe(true);
  expect(resume().ink).toEqual(['wing','mill']);
  const deleted=resume();clearJourney(deleted);store(deleted,defaults());
  expect(resume().ink).toEqual([]);expect(settings().volume).toBe(.42);
  expect(data.get('ringworld.two-shores.3.blocks')).toBe(oldBook);
  expect(data.get('ringworld.settings.3.blocks')).toBe(oldOptions);
});

function check(g:BufferGeometry,attributes:string[]){
  const count=g.attributes.position.count;
  expect(count).toBeGreaterThan(0);
  expect(g.index?.array.every(i=>i>=0&&i<count)).toBe(true);
  for(const key of ['position','normal',...attributes]){
    expect(g.attributes[key].count).toBe(count);
    expect(g.attributes[key].array.every(Number.isFinite)).toBe(true);
  }
}

it('batches the painted surfaces by moving part, including both soles and the eyes',()=>{
  const parts=new Map<Group,BufferGeometry>();
  const actor=blockTraveller(new Group(),{piece:(joint,g)=>{
    check(g,['color']);expect(parts.has(joint)).toBe(false);parts.set(joint,g);
  }});
  expect(parts.has(actor.eyes)).toBe(true);
  for(const leg of actor.limbs){
    const boot=parts.get(leg.foot)!;boot.computeBoundingBox();
    expect(boot.boundingBox!.min.y).toBeCloseTo(-.088,4);
  }
});

it('retains limb motion and eye-blink attributes on every street cast',()=>{
  for(let role=0;role<9;role++){
    const g=blockResident(role===6?1:role>3?0:role%2,role);
    check(g,['slot','limb','pigment','hinge']);
    for(let i=0;i<g.index!.count;i+=3){
      const a=g.index!.array.slice(i,i+3);
      expect(new Set(Array.from(a,index=>g.attributes.hinge.getX(index))).size).toBe(1);
    }
    expect(new Set(g.attributes.limb.array)).toEqual(new Set([0,1,2,3,4]));
    expect(g.attributes.slot.array.includes(13)).toBe(true);
  }
});
