"""One-off CC0 skeleton extraction. Input: Tree Small 02 1k, lower mesh.
In Blender (autoexec disabled) save local coordinates and material splits:
    import bpy,numpy as np
    m=bpy.data.objects['tree_small_02_LOD1'].data
    x=np.empty((len(m.vertices),3),'f');m.vertices.foreach_get('co',x.ravel())
    v=np.empty(len(m.loops),'i');m.loops.foreach_get('vertex_index',v)
    p=np.empty(len(m.polygons),'i');m.polygons.foreach_get('material_index',p)
    k=np.empty(len(p),'i');m.polygons.foreach_get('loop_total',k)
    np.savez('mesh.npz',x=x,p=p,v=v,k=k)
Then: python3 trace.py mesh.npz > fork.json (NumPy + SciPy, not game dependencies).
"""
import json,sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,csgraph
f=np.load(sys.argv[1])
part=np.repeat(f['p'],f['k'])
wood=f['x'][np.unique(f['v'][part!=1])]
leaves=cKDTree(f['x'][np.unique(f['v'][part==1])])
# Merge seams and nearby samples. Trace outward geodesics through the wood,
# not through the leaf surface. Local distance bands find the centre of a stem.
vox=np.unique(np.round(wood/.018),axis=0)*.018
a,b=cKDTree(vox).query_pairs(.097,output_type='ndarray').T
w=np.linalg.norm(vox[a]-vox[b],axis=1)
g=coo_matrix((w,(a,b)),shape=(len(vox),)*2).tocsr()
root=np.argmin(np.linalg.norm(vox,axis=1))
dist,prev=csgraph.dijkstra(g,directed=False,indices=root,return_predecessors=True)
assert np.isfinite(dist).mean()>.95
band=np.floor(np.minimum(dist,10)/.081)
within=band[a]==band[b]
n,ix=csgraph.connected_components(coo_matrix((w[within],(a[within],b[within])),shape=g.shape),directed=False)
centres=np.stack([np.bincount(ix,axis)/np.bincount(ix) for axis in vox.T],axis=1)
# Claim the longest leader first. A fork terminates at a known parent sample.
parent={};paths=[];order=np.argsort(-dist)
for tip in order:
    if not np.isfinite(dist[tip]) or ix[tip] in parent: continue
    cursor=tip;line=[]
    while cursor>=0 and ix[cursor] not in parent:
        if not line or ix[cursor]!=line[-1]:line.append(ix[cursor])
        cursor=prev[cursor]
    if len(line)<4 or (paths and leaves.query(vox[tip])[0]>.21): continue
    if cursor<0:
        if paths:continue
        socket=(-1,0)
    else:
        socket=parent[ix[cursor]]
    ids=line[::-1]
    pts=centres[ids].copy()
    pts[1:-1]=.54*pts[1:-1]+.23*(pts[:-2]+pts[2:])
    if not paths:pts[0]=[0,0,-.04]
    sel=list(range(0,len(ids)-1,2))+[len(ids)-1]
    for i,j in enumerate(ids):
        parent[j]=(len(paths),round(float(np.interp(i,sel,range(len(sel))))+(1 if paths else 0),2))
    paths.append([*socket,np.rint(pts[sel]*1000).astype(int).tolist()])
print('[\n'+',\n'.join(json.dumps(x,separators=(',',':')) for x in paths)+'\n]')
