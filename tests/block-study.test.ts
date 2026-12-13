import { afterEach, expect, it, vi } from 'vitest';
import { Group, type BufferGeometry } from 'three/webgpu';
import { blockTraveller } from '../src/render/block-traveller.ts';
import { blockResident } from '../src/render/block-residents.ts';
import { blank } from '../src/game/journey.ts';
import { defaults } from '../src/game/controls.ts';

afterEach(()=>{ vi.unstubAllEnvs();vi.unstubAllGlobals();vi.resetModules(); });

it('keeps the whole study and its reset action out of the regular save slots',async()=>{
  const data=new Map<string,string>();
  vi.stubGlobal('localStorage',{
    getItem:(k:string)=>data.get(k)??null,
    setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k),
  });
  vi.stubEnv('VITE_TRAVELLER','');
  const release=await import('../src/game/shelf.ts');
  expect((await import('../src/game/edition.ts')).blockCast).toBe(true);
  release.store({...blank(),ink:['wing']},{...defaults(),volume:.33});
  expect(data.has('ringworld.two-shores.3')).toBe(true);
  vi.resetModules();vi.stubEnv('VITE_TRAVELLER','blocks');
  const study=await import('../src/game/shelf.ts');
  expect((await import('../src/game/edition.ts')).blockCast).toBe(true);
  expect(study.resume().ink).toEqual([]);
  study.store({...blank(),ink:['roll']},{...defaults(),volume:.15});
  expect(study.resume().ink).toEqual(['roll']);
  study.clearJourney();expect(study.resume().ink).toEqual([]);
  expect(release.resume().ink).toEqual(['wing']);expect(release.settings().volume).toBe(.33);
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
    check(g,['slot','limb','pigment']);
    expect(new Set(g.attributes.limb.array)).toEqual(new Set([0,1,2,3,4]));
    expect(g.attributes.slot.array.includes(13)).toBe(true);
  }
});
