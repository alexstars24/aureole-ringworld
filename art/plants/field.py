"""Compile Blender meshes and their load-bearing centrelines for the strip renderer."""
import struct
import zlib
from mathutils import Vector

# The planting survey already determines height, spacing and width per growth form.
# Fit the horizontal envelope once from the walking mesh, never per distance.
SPREAD = {'Bower': .78, 'Spire': .58, 'Canopy': 1.02, 'Briar': 1.12, 'Hart': 1.32, 'Tuft': .92}

def scales(name, specimen):
    x,y,z = zip(*specimen.xyz)
    return SPREAD[name]/max(max(x)-min(x),max(y)-min(y)),1/max(z)

def displacements(specimen, coarse):
    # Interpolate matching edges of the next coarser spray. A retiring
    # spray folds to its own attachment, not to the centre of the plant.
    shifts=[Vector((0,0,0))]*len(specimen.xyz)
    if not coarse:return shifts
    for key,(start,end,_) in specimen.strips.items():
        lo,hi,socket=coarse.strips[key]
        for i in range(start,end):
            if hi==lo:
                target=socket
            elif key<0:
                continue # Keep the surviving seed stem at its full length.
            elif specimen.columns[start]==3:
                # Two wings become the matching flat edge on the next cut.
                row,col=divmod(i-start,3)
                t=row/((end-start)//3-1)
                a,b,c,d=map(Vector,coarse.xyz[lo:hi])
                target=a.lerp(b,col*.5).lerp(c.lerp(d,col*.5),t)
            else:
                j=(i-start)//2
                t=j*((hi-lo)//2-1)/((end-start)//2-1)
                k=min(int(t),(hi-lo)//2-2)
                index=lo+k*2+(i-start)%2
                target=Vector(coarse.xyz[index]).lerp(Vector(coarse.xyz[index+2]),t-k)
            shifts[i]=target-Vector(specimen.xyz[i])
    for key,t,base,end in specimen.blades:
        lo,hi,socket=coarse.strips[key]
        # Fold into the same moving rib, never shed a detached tip.
        if hi>lo:
            a,b,c,d=map(Vector,coarse.xyz[lo:hi])
            socket=a.lerp(b,.5).lerp(c.lerp(d,.5),t)
        for i in range(base,end):
            shifts[i]=socket-Vector(specimen.xyz[i])
    return shifts

def encode(specimen, scale, coarse):
    horizontal,vertical = scale
    mesh = specimen.obj.data
    mesh.calc_loop_triangles()
    # Fine, flexible tips are not obstacles. Collapse straight runs only
    # when the centreline and radius stay within 1/1200 of plant height.
    rods=[]
    def simplify(path,widths,trunk,i,j):
        peak=1/1200
        cut=None
        for k in range(i+1,j):
            t=(k-i)/(j-i)
            offset=(path[k]-path[i].lerp(path[j],t)).length
            err=(offset+abs(widths[k]-(widths[i]*(1-t)+widths[j]*t)))*max(scale)
            if err>peak:peak,cut=err,k
        if cut is None:
            rods.append((path[i],path[j],widths[i],widths[j],trunk))
        else:
            simplify(path,widths,trunk,i,cut)
            simplify(path,widths,trunk,cut,j)
    for path,widths,trunk in specimen.rods:
        if trunk or widths[0]*horizontal>=.0025:
            simplify(path,widths,trunk,0,len(path)-1)
    out = bytearray(struct.pack('<III',len(mesh.vertices),len(mesh.loop_triangles),len(rods)))
    def local(p):
        return (p[0]*horizontal,p[2]*vertical,-p[1]*horizontal)
    normals = [v.normal.copy() for v in mesh.vertices]
    for a,b in specimen.seams:
        normals[a]=normals[b]=(normals[a]+normals[b]).normalized()
    foliage=bytearray(len(normals))
    for face,slot in zip(specimen.faces,specimen.slots):
        if slot:
            for k in face: foliage[k]=1
    shifts=displacements(specimen,coarse)
    for i,p in enumerate(specimen.xyz):
        u,v=specimen.uv[i]
        x,y,z=local(p)
        a,b,c=normals[i]
        normal=Vector((a,c*horizontal/vertical,-b))
        layer=0
        if foliage[i]:
            col,row=int(u*4),int(v*2)
            layer=1+col+4*(1-row)
            u,v=u*4-col,v*2-row
            # Keep a sky-facing component on thin leaves seen from underneath.
            normal=normal.normalized()*.56+Vector((x,.41+y*.26,z)).normalized()*.62
        else:
            v*=vertical/.51
        normal.normalize()
        out.extend(struct.pack('<3h3bBBhh',*(round(t*20000) for t in (x,y,z)),
            *(round(t*127) for t in normal),layer,round(specimen.color[i][0]*255),
            round(u*4096),round(v*4096)))
        if coarse:
            out.extend(struct.pack('<3h',*(round(t*30000) for t in local(shifts[i]))))
    for face in mesh.loop_triangles:
        out.extend(struct.pack('<3H',*face.vertices))
    for p,q,r,s,trunk in rods:
        out.extend(struct.pack('<8fB',*local(p),r*horizontal,*local(q),s*horizontal,trunk))
    return out

def write(path, library):
    raw=bytearray(b'RW05')
    for key in SPREAD:
        raw.extend(key.encode().ljust(8,b' '))
        for level in library[key]:
            raw.extend(level)
    path.write_bytes(zlib.compress(raw,9))
