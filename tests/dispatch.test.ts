import {it, expect} from 'vitest';
import {registers,dispatchAt,dispatchNumber,house} from '../src/ring/dispatch.ts';
import {locality} from '../src/ring/atlas.ts';
import {seats} from '../src/ring/country.ts';
import {DAY_LENGTH} from '../src/ring/const.ts';

it('keeps the local copy until each leg of the journey has elapsed, across two turns',()=>{
  const [lower,back,upper,sealed]=registers;
  const destinations=new Set();
  for(let i=0;i<seats.length;i++){
    const start=i*DAY_LENGTH/4;
    for(const [desk,delay] of [[lower,0],[upper,105],[sealed,165],[back,270]] as const){
      expect(dispatchNumber(desk,start+delay-.01)).toBe(i-1);
      expect(dispatchNumber(desk,start+delay)).toBe(i);
      expect(dispatchAt(desk,start+delay)).toContain(seats[i].name);
    }
    expect(dispatchAt(upper,start+105)).toBe(dispatchAt(lower,start));
    expect(dispatchAt(back,start+270)).toBe(dispatchAt(sealed,start+165));
    destinations.add(dispatchAt(lower,start));
  }
  expect(destinations.size).toBe(8);
  expect(dispatchAt(back,0)).toBe(dispatchAt(back,2*DAY_LENGTH));
});

it('names the registry at the street door but not down at the water',()=>{
  expect(locality(house).name).toBe(house.name);
  expect(locality({...house,h:160}).name).not.toBe(house.name);
});
