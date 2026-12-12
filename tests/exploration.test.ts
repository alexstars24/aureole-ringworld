import { it,expect } from 'vitest';
import { Controls,defaults } from '../src/game/controls.ts';
import { createPlayer,type Input } from '../src/game/player.ts';
import { movingAir } from '../src/ring/trails.ts';
const start:Input={moveX:0,moveY:1,camYaw:-Math.PI/2,walk:false,sprint:false,jump:false,jumpPressed:false,down:false,toggleFly:false};
it('launches up the harbor grade, and trades height for speed without a midair boost',()=>{
 const pl=createPlayer({ground:(_,z)=>Math.min(27,-z*.33),water:()=>-100,circ:24000,halfWidth:1200},1500,0);
 for(let i=0;i<120;i++)pl.update(1/60,{...start,wing:i===0,lift:movingAir(1500,-510,10,1,.33)});
 expect(pl.st.mode).toBe('glide');expect(pl.st.h).toBeGreaterThan(13);
 pl.update(1/60,{...start,wing:true});pl.update(1/60,{...start,wing:true});
 expect(pl.st.mode).toBe('glide');expect(pl.st.launch).toBe(0);expect(pl.st.vh).toBeLessThan(1);
 const speed=pl.st.speed;for(let i=0;i<14;i++)pl.update(1/60,{...start,down:true});expect(pl.st.speed).toBeGreaterThan(speed);
});
it('keeps keyboard edges once, swaps conflicting bindings and releases a disconnected pad',()=>{
 const c=new Controls(defaults());c.keyboard('KeyE',true);c.keyboard('KeyE',false);expect(c.take('use')).toBe(true);expect(c.take('use')).toBe(false);
 c.capture='wing';c.keyboard('KeyE',true);expect(c.name('use')).toBe('V');expect(c.name('wing')).toBe('E');
 const pad={buttons:[{pressed:true,value:1}],axes:[.08,-.62,0,0]};
 c.poll(pad);expect(c.name('wing')).toBe('Y');expect(c.take('jump')).toBe(true);expect(c.movement().moveX).toBe(0);expect(c.movement().moveY).toBeCloseTo(.5555,2);
 c.poll(pad);expect(c.take('jump')).toBe(false);c.poll(null);expect(c.down('jump')).toBe(false);expect(c.movement().moveY).toBe(0);
});
