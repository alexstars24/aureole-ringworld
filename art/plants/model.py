"""Build editable plant specimens and a single portable GLB library in Blender."""
import os
import sys
from pathlib import Path
from math import sin, cos, pi, ceil
from mathutils import Vector
import bpy
from bisect import bisect_right
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from botany import SPECIES, UP, ray
import field
OUT=Path(os.environ['PLANT_OUT'])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0

def surface(name, path, foliage=False):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes,link=mat.node_tree.nodes,mat.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.82 if foliage else .94
    def image(file, height):
        tex=nodes.new('ShaderNodeTexImage')
        tex.location=(-660,height)
        tex.image=bpy.data.images.load(str(OUT/file))
        tex.image.pack()
        tex.image.filepath='//'+file
        return tex.outputs
    base=image(path,240)
    link(base['Color'],shader.inputs['Base Color'])
    if foliage:
        clip=nodes.new('ShaderNodeMath')
        clip.operation='GREATER_THAN'
        clip.location=(-325,60)
        clip.inputs[1].default_value=.32
        link(base['Alpha'],clip.inputs[0])
        link(clip.outputs[0],shader.inputs['Alpha'])
    else:
        normal=image('bark-normal.jpg',-150)
        normal['Color'].node.image.colorspace_settings.name='Non-Color'
        convert=nodes.new('ShaderNodeNormalMap')
        convert.location=(-325,-150)
        convert.inputs['Strength'].default_value=.72
        link(normal['Color'],convert.inputs['Color'])
        link(convert.outputs['Normal'],shader.inputs['Normal'])
    return mat

timber=surface('Furrow','bark.jpg')
leaf=surface('Sprays','sprays.png',True)

class Specimen:
    def __init__(self,name,plan,lod):
        self.xyz,self.uv,self.color=[],[],[]
        self.faces,self.slots=[],[]
        self.lod=lod
        self.soft=plan.soft
        self.rods,self.seams=[],[]
        self.strips={}
        self.columns={}
        self.blades=[]
        # Walk the parent tree once. Move a socket with the simplified
        # centreline; neither dropping twigs nor floating sprays is acceptable.
        reduced={}
        def socket(point):
            joint=plan.sockets.get(id(point))
            if not joint:return point
            parent,f=joint
            ids,line=reduced[id(parent)]
            j=min(len(ids)-1,bisect_right(ids,f))
            return line[j-1].lerp(line[j],(f-ids[j-1])/(ids[j]-ids[j-1]))

        for start,path,widths,root,phase in plan.wood:
            shift=socket(start)-start
            ids=self.samples(path)
            reduced[id(path)]=ids,[path[i]+shift for i in ids]
            self.tube([p+shift for p in path],widths,root,phase)
        for i,(origin,*frond) in enumerate(plan.sprays):
            start=len(self.xyz)
            self.frond(socket(origin),*frond)
            # The exposed tips carry a pair of individually tilted leaves.
            # Keep these outside the spray strip for distance matching.
            end=len(self.xyz)
            if not lod and frond[3] in (1,2,3,6) and frond[-1]<(.07 if self.soft else .19):
                self.blade_pair(i,start,frond[0],frond[2],frond[-2])
            # Even a retired leaf keeps its parent socket in the next cut.
            self.strips[i]=(start,end,socket(origin))
        for i,seed in enumerate(plan.seeds):
            start=len(self.xyz)
            if i%[1,2,4][lod]==0:self.seed(*seed)
            self.strips[-1-i]=(start,len(self.xyz),seed[0])
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.xyz,[],self.faces)
        if 0 in self.slots:
            mesh.materials.append(timber)
        mesh.materials.append(leaf)
        for face,slot in zip(mesh.polygons,self.slots):
            face.material_index=slot if len(mesh.materials)>1 else 0
            face.use_smooth=True
        uv=mesh.uv_layers.new(name='Metres')
        uv.data.foreach_set('uv',[v for loop in mesh.loops for v in self.uv[loop.vertex_index]])
        color=mesh.color_attributes.new(name='Light',type='BYTE_COLOR',domain='POINT')
        color.data.foreach_set('color',[v for rgba in self.color for v in rgba])
        mesh.update()
        if mesh.validate():raise ValueError('Invalid faces: '+name)
        self.obj=bpy.data.objects.new(name,mesh)
        self.obj['range']=['Walk','Bank','Ridge'][lod]
        self.obj['units']='metres'

    def point(self, v, uv, tone):
        self.xyz.append(tuple(v))
        self.uv.append(uv)
        self.color.append((tone,tone,tone,1))

    def samples(self,path):
        return list(range(0,len(path)-1,[1,2,4][self.lod]))+[len(path)-1]

    def tube(self, path, widths, root, phase):
        n=self.lod
        w=widths[0]
        repeats=ceil(w*3) if w>.13 else max(.21,w*4)
        sides=([12,8,5] if root else [8,5,4] if w>.14 else [6,4,3] if w>.05 else [4,3,3])[n]
        ids=self.samples(path)
        # A short flared collar seats the fork in the parent wood. The
        # contact radii follow the visible rings rather than an enclosing box.
        if not self.soft and not root and w>.065:
            widths=[r*(1+.16*max(0,1-i/2)**2) for i,r in enumerate(widths)]
        if not self.soft and not n and (root or w>=.043):
            self.rods.append((path,widths,root))
        tangent=(path[1]-path[0]).normalized()
        side=tangent.orthogonal().normalized()
        run=phase
        for i,j in enumerate(ids):
            # Subpixel terminal shoots end in a point on the same path.
            # No final ring, duplicated seam or end cap at a distance.
            # Hedge shoots taper to 2 mm inside their terminal leaves.
            # Finish on the centreline, keeping the green stem UV.
            hedge_tip=self.soft and w>.01 and widths[j]<=.0021
            if j==ids[-1] and not root and ((n and w<=.05 and not self.soft) or hedge_tip):
                tip=len(self.xyz)
                uv=(1576/2048,.42) if hedge_tip else (repeats*.5,(run+(path[j]-path[ids[i-1]]).length)*.51)
                self.point(path[j],uv,.72)
                for k in range(sides):
                    self.faces.append((start+k,start+k+1,tip))
                    self.slots.append(int(self.soft))
                break
            new=(path[min(len(path)-1,j+1)]-path[max(0,j-1)]).normalized()
            side=tangent.rotation_difference(new) @ side
            tangent=new
            up=tangent.cross(side)
            if i:run+=(path[j]-path[ids[i-1]]).length
            start=len(self.xyz)
            self.seams.append((start,start+sides))
            for k in range(sides+1):
                a=k*2*pi/sides
                rib=1+.055*sin(a*3+phase+j*.18)+.038*sin(a*5-phase)
                radius=widths[j]
                if w>.01:
                    radius=max(radius,min(w*.46,[0,.009,.019][n]))
                point=path[j]+(side*cos(a)+up*sin(a))*radius*rib
                uv=((1576/2048,.08+.34*j/(len(path)-1)) if self.soft
                    else (k/sides*repeats,run*.51))
                self.point(point,uv,.72+.15*sin(a*3+phase))
                if i and k:
                    q=start+k
                    self.faces.append((q-sides-2,q-sides-1,q,q-1))
                    self.slots.append(int(self.soft))
            if j==ids[-1]:
                self.faces.append(tuple(range(start,start+sides)))
                self.slots.append(int(self.soft))

    def seed(self,pos,delta,bow,a):
        # A continuous bent stem carries two crossed, tapered panicles.
        path=[pos+delta*(i/4)+bow*sin(pi*i/4) for i in range(5)]
        w=.0012+.00035*self.lod
        self.tube(path,[w]*5,False,a)
        axis=(delta-bow*3).normalized()
        for k in range(2 if not self.lod else 1):
            side=ray(a+pi*k/2)
            start=len(self.xyz)
            for t in (0,.45,1):
                for sign in [-1,1]:
                    v=path[-1]+axis*t*.068+side*sign*(.007-.001*t)
                    self.point(v,((3.5+sign*.286)/4,(.013+.974*t)/2),1)
            for j in (0,2):
                q=start+j
                self.faces.append((q,q+1,q+3,q+2))
                self.slots.append(1)

    def blade_pair(self,key,start,a,length,tone):
        # Follow the actual bent rib. Keep each leaf socket on its
        # own segment even when a long shoot bows between its ends.
        sections=(len(self.xyz)-start)//3-1
        for sign,t in ((-1,.57),(1,.78)):
            segment=int(t*sections)
            rib=start+segment*3+1
            origin=Vector(self.xyz[rib]).lerp(Vector(self.xyz[rib+3]),t*sections-segment)
            d=a+sign*(.94+.32*sin(5*a))
            axis=ray(d,.53+sign*.4*cos(a)).normalized()
            side=ray(d+pi*.5,sign*.38).normalized()
            size=length*(.21+.036*sin(9*a+sign))
            base=len(self.xyz)
            # The upper and lower margins face different parts of the
            # sky. Rotate about the petiole, with a softer fold at the tip.
            across=(side-axis*axis.dot(side)).normalized()
            up=axis.cross(across)
            for j in range(3):
                u=j*.5
                twist=sign*u*(.29+.22*cos(3*a))
                wing=across*cos(twist)+up*sin(twist)
                mid=origin+size*(axis*u-UP*(.34+.12*sin(a))*u*u)
                for k in (-1,0,1):
                    offset=wing*(k*.232)-up*(abs(k)*(.082-.045*u))
                    self.point(mid+size*offset,
                               ((1536+462+46*k)/2048,(144+222*u)/1024),
                               min(1,tone*(.74+.23*u+.063*k*sign)))
                if j:
                    for q in (base+j*3,base+j*3+1):
                        self.faces.append((q-3,q-2,q+1,q))
                        self.slots.append(1)
            self.blades.append((key,t,base,len(self.xyz)))

    def frond(self, pos, a, rise, length, tile, width, bend, roll, light, pick):
        n=self.lod
        if tile==4:
            if pick>[1,.85,.67][n]:return
            width*=[1,1.12,1.35][n]
        elif tile==0:
            if pick>[1,.62,.37][n]:return
            length*=[1,1.08,1.17][n]
            width*=[1,1.16,1.32][n]
        elif tile==2:
            # Keep the flat canopy low at distance: widen the spray along
            # its plane, not beyond the upright tips of the walking tree.
            if pick>[1,.58,.25][n]:return
            length*=[1,1.04,1.12][n]
            width*=[1,1.10,1.18][n]
        elif tile in (3,5):
            if pick>[1,.70,.41][n]:return
            width*=[1,1.19,1.4][n]
        else:
            if pick>[1,.58,.25][n]:return
            length*=[1,1.12,1.31][n]
            width*=[1,1.23,1.39][n]
        axis=ray(a,rise).normalized()
        side=ray(a+pi/2)
        other=axis.cross(side)
        # Curve the rachis, turn each strip towards a different patch of sky.
        cuts=([10,6,3] if tile==4 else [4,2,1] if tile==5 else [2,1,1])[n]
        # A folded strip has two wings. Bow selected strips along
        # the rib with a second pair of faces on each wing.
        # The central vein stays attached even when seen edge-on.
        cols=3 if not n and tile in (0,1,2,3,6) else 2
        bowed=cols==3 and tile in (1,2,6) and pick<.42
        if cols==3:cuts=2 if bowed else 1
        start=len(self.xyz)
        self.columns[start]=cols
        for j in range(cuts+1):
            t=j/cuts
            angle=roll+.28*t
            if bowed:
                angle+=.37*sin(roll*5+a)*t
            cross=side*cos(angle)+other*sin(angle)
            centre=pos+length*(axis*t+UP*bend*t*t+side*(.036*sin(pi*t)))
            if bowed:
                centre+=other*(length*.103*sin(pi*t))
            for i in range(cols):
                k=i/(cols-1)
                v=centre+cross*((k-.5)*length*width)
                if cols==3 and i!=1:
                    fold=(.19+.105*sin(roll*4+a))*(1-.36*t)
                    v-=(other*cos(angle)-side*sin(angle))*(fold*length*width)
                uv=((tile%4+.012+.976*k)/4,(1-tile//4+.012+.976*t)/2)
                self.point(v,uv,min(1,light*(.70+.30*t)))
            if j:
                for i in range(cols-1):
                    q=start+j*cols+i
                    self.faces.append((q-cols,q-cols+1,q+1,q))
                    self.slots.append(1)

scene=bpy.context.scene
scene.unit_settings.system='METRIC'
layers=[]
for lod,level in enumerate(['Walk','Bank','Ridge']):
    layer=bpy.data.collections.new(level)
    scene.collection.children.link(layer)
    layers.append(layer)
library={}
for key,factory in SPECIES.items():
    library[key]=[]
    plan=factory()
    cuts=[]
    for lod,layer in enumerate(layers):
        example=Specimen(key+'_'+str(lod),plan,lod)
        layer.objects.link(example.obj)
        example.obj.asset_mark()
        cuts.append(example)
        print(example.obj.name,len(example.faces),'polygons',flush=True)
    scale=field.scales(key,cuts[0])
    for i,cut in enumerate(cuts):
        library[key].append(field.encode(cut,scale,cuts[i+1] if i<2 else None))
field.write(OUT/'plants.bin',library)
# Export with local origins at the root. Separate only the editable display.
bpy.ops.export_scene.gltf(filepath=str(OUT/'Herbarium.glb'),export_format='GLB',
    export_yup=True,export_materials='EXPORT',export_vertex_color='ACTIVE',
    export_cameras=False,export_lights=False,export_animations=False)
for index,layer in enumerate(layers):
    for obj,x in zip(layer.objects,[-18,0,20,32,35,37]):
        obj.location.x=x
    layer.hide_viewport=index!=0
    layer.hide_render=index!=0
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.region_3d.view_distance=43
        space.region_3d.view_location=(7,0,5)
        space.shading.color_type='TEXTURE'
# Keep the editable source self-contained when moved away from the atlas.
library=str(OUT/'Herbarium.blend')
bpy.ops.wm.save_as_mainfile(filepath=library,compress=True)
bpy.ops.wm.open_mainfile(filepath=library)
if len([o for o in bpy.data.objects if o.asset_data]) != len(SPECIES)*3:
    raise ValueError('Missing Blender assets')
if len([i for i in bpy.data.images if i.packed_file]) != 3:
    raise ValueError('Textures must be packed')
