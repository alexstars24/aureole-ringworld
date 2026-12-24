// Signed distance in metres to the local waterline. The interpolated
// water/ground intersection, not a texel midpoint, seeds each bank.
// This is a land-cover survey, never the collision or swimming plane.
export interface ShoreField { dist: Float32Array; level: Float32Array }

export function shoreField(height: Float32Array, water: Float32Array, NX: number, NZ: number, DX: number): ShoreField {
  const N=NX*NZ,wet=new Uint8Array(N);
  const dist=new Float32Array(N).fill(400),level=new Float32Array(N);
  for(let i=0;i<N;i++){
    if(water[i]>height[i]){wet[i]=1;level[i]=water[i];}
  }
  // Only cardinal edges have an exactly linear interpolant. An edge
  // with depths +0.1 and -0.9 crosses at 10%, not halfway across.
  function seed(i:number,j:number){
    if(wet[i]===wet[j])return;
    // A buried sentinel or spillway drop does not describe a continuous
    // free surface. Keep the wet head instead of inventing a ramp.
    const cut=Math.abs(water[i]-water[j])>DX;
    const a=water[i]-height[i],b=water[j]-height[j],t=cut ? .5 : Math.abs(a/(a-b));
    const h=cut?water[wet[i]?i:j]:water[i]+t*(water[j]-water[i]);
    if(t<dist[i]){dist[i]=t;if(!wet[i])level[i]=h;}
    if(1-t<dist[j]){dist[j]=1-t;if(!wet[j])level[j]=h;}
  }
  for(let y=0;y<NZ;y++)for(let x=0;x<NX;x++){
    const i=y*NX+x;
    seed(i,x?i-1:i+NX-1);
    if(y)seed(i,i-NX);
  }
  // March both shores together in one pair of buffers. A narrow berm
  // must never borrow a distance from across an intervening channel.
  function relax(i:number,j:number,cost:number){
    const d=dist[j]+cost;
    if(d<dist[i]&&wet[i]===wet[j]){
      dist[i]=d;
      if(!wet[i])level[i]=level[j];
    }
  }
  for(let round=0;round<2;round++)for(const sign of [1,-1]){
    const stride=sign*NX;
    for(let y=sign===1?0:NZ-1;y>=0&&y<NZ;y+=sign){
      const row=y*NX,other=row-stride;
      for(let x=sign===1?0:NX-1;x>=0&&x<NX;x+=sign){
        const i=row+x,left=x?x-1:NX-1,right=x===NX-1?0:x+1;
        relax(i,row+(sign===1?left:right),1);
        if(other>=0&&other<N){
          relax(i,other+x,1);
          relax(i,other+left,Math.SQRT2);
          relax(i,other+right,Math.SQRT2);
        }
      }
    }
  }
  for(let i=0;i<N;i++)dist[i]*=wet[i]?-DX:DX;
  return {dist,level};
}
