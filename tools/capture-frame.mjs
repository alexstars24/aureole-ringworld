// In manual mode renderShot submits synchronously. Snapshot the canvas
// in that same task, before WebGPU releases the current texture. Waiting
// for GPU completion and two animation frames can still capture the
// previous location from Chrome's compositor on a long camera cut.
export async function captureFrame(page,n,time,{yaw,jets}={}){
  const url=await page.evaluate(async ({n,time,yaw,jets})=>{
    // Start in a fresh drawing frame too: a second readback of a
    // presented canvas in the same refresh can reuse the first image.
    await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
    const d=__dbg;
    if(yaw!==undefined)d.cam.yaw=yaw;
    if(jets!==undefined)d.RS.scene.children.find(o=>o.geometry?.attributes.jetPhase).visible=jets;
    const done=d.renderShot(n,time);
    const frame=d.RS.renderer.domElement.toDataURL();
    await done;
    return frame;
  },{n,time,yaw,jets});
  if(!url.startsWith('data:image/png;base64,'))throw new Error('Missing canvas frame');
  return Buffer.from(url.slice(url.indexOf(',')+1),'base64');
}
