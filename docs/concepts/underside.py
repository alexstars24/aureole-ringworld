"""The Underside — unsited architectural study. Blender -b -t 4 --python docs/concepts/underside.py
Optional -- --proof omits inhabitants and trees; --closed seats the land for a matching-camera fit check.
Pass --quick for small scratch previews. All dimensions in metres.
The same curved strip of ground is rigidly rotated around the hinge in world space; the cut is not painted on.
"""
import bpy, math, random, sys, zlib, struct, json
import numpy as np
from math import sin,cos,pi,exp
from mathutils import Vector
from pathlib import Path
out=Path(__file__).resolve().parent; rng=random.Random(8013); proof='--proof' in sys.argv; quick='--quick' in sys.argv
if quick: out=Path('/private/tmp')
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4
sc.render.resolution_x=1440; sc.render.resolution_y=856; sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.render.resolution_percentage=48 if quick else 100;sc.cycles.samples=5 if quick else 24;sc.world=bpy.data.worlds.new('Amber horizon / blue zenith');sc.world.use_nodes=True
nt=sc.world.node_tree; bg=nt.nodes.get('Background'); coord=nt.nodes.new('ShaderNodeTexCoord');sep=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(coord.outputs['Normal'],sep.inputs[0]); neg=nt.nodes.new('ShaderNodeMath');neg.operation='MULTIPLY';neg.inputs[1].default_value=-1;nt.links.new(sep.outputs[2],neg.inputs[0]); ramp=nt.nodes.new('ShaderNodeValToRGB');cr=ramp.color_ramp;cr.elements[0].color=(.83,.72,.58,1);cr.elements[1].color=(.065,.127,.202,1);cr.elements.new(.19).color=(.27,.37,.43,1);nt.links.new(neg.outputs[0],ramp.inputs[0]);nt.links.new(ramp.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.44
R=30000/(2*pi);angle=0 if '--closed' in sys.argv else 15.0*pi/180; L=1150; batches={}
def curved(s,y,h):return ((R-h)*sin(s/R),y,R-(R-h)*cos(s/R))
def world(p,lift=False):
 x,y,z=curved(*p)
 return (cos(angle)*x+sin(angle)*z,y,-sin(angle)*x+cos(angle)*z) if lift else (x,y,z)
def mat(name,col,rough=.82,metal=0,scale=.024,grain=.21,lit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;n=nt.nodes;lk=nt.links.new;p=n.get('Principled BSDF');p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 tex=n.new('ShaderNodeNewGeometry');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=4;lk(tex.outputs['Position'],noise.inputs[0]);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(*[i*.48 for i in col],1);r.color_ramp.elements[1].color=(*[i*1.39 for i in col],1);lk(noise.outputs['Fac'],r.inputs[0]);lk(r.outputs[0],p.inputs['Base Color']);b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=grain;b.inputs['Distance'].default_value=.52;lk(noise.outputs['Fac'],b.inputs['Height']);lk(b.outputs[0],p.inputs['Normal']);
 if lit:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=lit
 # Aerial perspective: keep the far half of the cylinder from looking like a wall directly behind the city.
 dist=n.new('ShaderNodeCameraData');mul=n.new('ShaderNodeMath');mul.operation='MULTIPLY';mul.inputs[1].default_value=-1/5200;delay=n.new('ShaderNodeMath');delay.operation='SUBTRACT';delay.inputs[1].default_value=1450;lk(dist.outputs['View Distance'],delay.inputs[0]);clip=n.new('ShaderNodeMath');clip.operation='MAXIMUM';clip.inputs[1].default_value=0;lk(delay.outputs[0],clip.inputs[0]);lk(clip.outputs[0],mul.inputs[0]);power=n.new('ShaderNodeMath');power.operation='POWER';power.inputs[0].default_value=math.e;lk(mul.outputs[0],power.inputs[1]);hz=n.new('ShaderNodeEmission');hz.inputs[0].default_value=(.33,.41,.43,1);hz.inputs[1].default_value=.7;mix=n.new('ShaderNodeMixShader');lk(power.outputs[0],mix.inputs[0]);lk(hz.outputs[0],mix.inputs[1]);lk(p.outputs[0],mix.inputs[2]);lk(mix.outputs[0],n.get('Material Output').inputs[0]);batches[m]=([],[]);return m
stone=mat('Warm ceramic strata',(.41,.342,.24));pale=mat('Exposed lime edges',(.68,.57,.40));dark=mat('Underside / basalt',(.045,.059,.066));metal=mat('Patinated inner rails',(.132,.20,.18),.58,.41);gold=mat('Worn bronze',(.345,.24,.115),.53,.38);soil=mat('Cut soil',(.145,.091,.048));grass=mat('Wind grass',(.15,.226,.064));far=mat('Far meadows',(.132,.204,.119));scree=mat('Folds of rock',(.31,.32,.242));road=mat('Worn white road',(.61,.535,.39));water=mat('Lower water',(.044,.16,.168),.23,.45,.54,.3);roof=mat('Roofs',(.24,.105,.049));lime=mat('Inhabited stone',(.59,.50,.344));lamp=mat('Sparse lamp light',(.96,.55,.184),lit=1.5);leaf=mat('Windbreaks',(.095,.135,.065));wood=mat('Wood',(.135,.095,.055));ink=mat('Windows',(.042,.049,.044));field=mat('Reeds / dry fields',(.40,.32,.14));cloth=mat('Linen',(.76,.69,.51));
# Blend rock into slopes per surface sample, not one solid colour per terrain polygon.
nt=far.node_tree;n=nt.nodes;lk=nt.links.new;geo=n.get('Geometry');p=n.get('Principled BSDF');old=p.inputs['Base Color'].links[0].from_socket
sep=n.new('ShaderNodeSeparateXYZ');lk(geo.outputs['Position'],sep.inputs[0]);v=n.new('ShaderNodeCombineXYZ');v.inputs[2].default_value=R;lk(sep.outputs[1],v.inputs[1]);sub=n.new('ShaderNodeVectorMath');sub.operation='SUBTRACT';lk(v.outputs[0],sub.inputs[0]);lk(geo.outputs['Position'],sub.inputs[1]);unit=n.new('ShaderNodeVectorMath');unit.operation='NORMALIZE';lk(sub.outputs[0],unit.inputs[0]);slope=n.new('ShaderNodeVectorMath');slope.operation='DOT_PRODUCT';lk(unit.outputs[0],slope.inputs[0]);lk(geo.outputs['Normal'],slope.inputs[1]);mask=n.new('ShaderNodeValToRGB');mask.color_ramp.elements[0].position=.65;mask.color_ramp.elements[0].color=(1,1,1,1);mask.color_ramp.elements[1].position=.965;mask.color_ramp.elements[1].color=(0,0,0,1);lk(slope.outputs['Value'],mask.inputs[0]);mix=n.new('ShaderNodeMixRGB');mix.inputs[2].default_value=(.251,.257,.223,1);lk(mask.outputs[0],mix.inputs[0]);lk(old,mix.inputs[1]);lk(mix.outputs[0],p.inputs['Base Color']);
def mesh(m,pts,faces,lift=False):
 v,f=batches[m];o=len(v);v.extend([world(p,lift) for p in pts]);f.extend([tuple(o+i for i in face) for face in faces]);
def quad(m,a,b,c,d,lift=False):mesh(m,[a,b,c,d],[(0,1,2,3)],lift)
def box(m,x,y,z,w,d,h,lift=False):mesh(m,[(x+w*i,y+d*j,z+h*k) for k in [0,1] for j in [0,1] for i in [0,1]],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)],lift)
def beam(m,a,b,w,d,lift=False):
 a,b=Vector(a),Vector(b);t=(b-a).normalized();u=t.cross(Vector((0,0,1))) if abs(t.z)<.977 else Vector((1,0,0));u.normalize();v=t.cross(u).normalized();c=[u*w+v*d,-u*w+v*d,-u*w-v*d,u*w-v*d];mesh(m,[s+q for s in (a,b) for q in c],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],lift)
def interp(t,pts):
 for (a,aa),(b,bb) in zip(pts,pts[1:]):
  if t<=b:return aa+max(0,(t-a)/(b-a))*(bb-aa)
 return pts[-1][1]
# The bite in the near edge has a matching shoulder in the excavation below.
def sides(s):
 t=(s+L)/L;return interp(t,[(0,-147),(.08,-238),(.24,-254),(.255,-187),(.35,-184),(.37,-276),(.88,-320),(1,-315)]),interp(t,[(0,160),(.14,244),(.67,290),(1,276)])
keys=sorted(set([-L+i*L/100 for i in range(101)]+[L*(t-1) for t in [.08,.14,.24,.255,.35,.37,.67,.88]]))
def relief(s,y):return 4.5*sin(s*.010+y*.004)+3.6*cos(y*.021+s*.002)+4*sin(s*.026-y*.017)*cos(y*.013)+42*exp(-((s+820)/207)**2-((y+23)/133)**2)+29*exp(-((s+990)/87)**2-((y+88)/100)**2)
# The backdrop uses the existing land bake. Translation/blending here is illustrative, not a surveyed site.
raw=zlib.decompress((Path(__file__).resolve().parents[2]/'src/assets/world.bin').read_bytes()); nh=struct.unpack_from('<I',raw)[0]; head=json.loads(raw[4:4+nh]); nx,nz=head['NX'],head['NZ']; count=nx*nz; at=4+nh
lo=np.frombuffer(raw,np.uint8,count,at).reshape(nz,nx);hi=np.frombuffer(raw,np.uint8,count,at+count).reshape(nz,nx);diff=lo.astype(np.uint16)|(hi.astype(np.uint16)<<8)
real=(diff.cumsum(1,dtype=np.uint16).cumsum(0,dtype=np.uint16)*np.float32(head['H_SCALE'])+head['H_MIN']);del raw,lo,hi,diff

def backdrop(s,y):
 u=((s+13030)%30000)*.25-.5;w=max(0,min(nz-1.001,(y+1500)*.25-.5));i=math.floor(u);j=int(w);a=u-i;b=w-j
 return float((1-b)*((1-a)*real[j,i%nx]+a*real[j,(i+1)%nx])+b*((1-a)*real[j+1,i%nx]+a*real[j+1,(i+1)%nx]))
def top(s,y):return 37+relief(s,y)
def bed(s,y):return -57-6*sin(s*.007+y*.016)
def upper(s,y):
 scale=interp(abs(s+500),[(0,1),(950,1),(2800,0)]);rim=max(0,(abs(y)-650)/850); smooth=37+scale*relief(s,y)+rim**2*(40+90*(.55+.45*sin(s*.003+cos(y*.009)))**2)
 t=max(0,min(1,max((abs(s+500)-1050)/780,(abs(y)-665)/760)));t=t*t*(3-2*t);return smooth*(1-t)+t*backdrop(s,y)

def meadow(x0,x1,ya,yb,za,zb,m,cols):
 for i in range(cols):
  f=i/cols;g=(i+1)/cols;a=ya+(yb-ya)*f;b=ya+(yb-ya)*g;c=za+(zb-za)*f;d=za+(zb-za)*g
  h0,h1,h2,h3=upper(x0,a),upper(x1,c),upper(x1,d),upper(x0,b);quad(m,(x0,a,h0),(x1,c,h1),(x1,d,h2),(x0,b,h3))
# Continuous cylinder with a real hole in the surface, a sealed lower shell, and the matching lifted face.
xs=sorted(set(list(range(-15000,-2060,80))+list(range(-2060,-1150,7))+keys+list(range(6,760,8))+list(range(760,15001,80))+[15000]))
for a,b in zip(xs,xs[1:]):
 if a < -L-.001 or b>.001:meadow(a,b,-1500,1500,-1500,1500,far,190 if -2061<a<760 else 50);continue
 l,r=sides(a);ll,rr=sides(b);meadow(a,b,-1500,l,-1500,ll,far,86);meadow(a,b,r,1500,rr,1500,far,79)
 for j in range(52):
  f=j/52;g=(j+1)/52;y=l+(r-l)*f;yy=l+(r-l)*g;z=ll+(rr-ll)*f;zz=ll+(rr-ll)*g
  quad(grass,(a,y,top(a,y)),(b,z,top(b,z)),(b,zz,top(b,zz)),(a,yy,top(a,yy)),True)
  quad(dark,(a,y,bed(a,y)),(b,z,bed(b,z)),(b,zz,bed(b,zz)),(a,yy,bed(a,yy)))
 quad(dark,(a,l,-14),(a,r,-14),(b,rr,-14),(b,ll,-14),True)

def edge(a,b,sign):
 x,y=a;X,Y=b
 for H,J,m in [(-14,-8,dark),(-8,-6,gold),(-6,1.3,metal),(1.3,5,stone),(5,6.4,pale),(6.4,14.6,stone),(14.6,16.1,dark),(16.1,21,pale),(21,24,soil)]:quad(m,(x,y,H),(X,Y,H),(X,Y,J),(x,y,J),True)
 quad(soil,(x,y,24),(X,Y,24),(X,Y,top(X,Y)),(x,y,top(x,y)),True)
 quad(stone,(x,y,bed(x,y)),(X,Y,bed(X,Y)),(X,Y,top(X,Y)),(x,y,top(x,y)))
 for h in [-36,-26,-14,1,16]:beam(gold if h==-14 else dark,(x,y,h),(X,Y,h),.55,.45)
for a,b in zip(keys,keys[1:]):
 for k in [0,1]:edge((a,sides(a)[k]),(b,sides(b)[k]),k)
for x in [-L,0]:
 l,r=sides(x)
 for i in range(32):edge((x,l+(r-l)*i/32),(x,l+(r-l)*(i+1)/32),0)
# Fluted ribs and exposed shear keys: a broad, unmistakably made soffit rather than a floating hill.
for i in range(30):
 x=-L+12+i*38;l,r=sides(x); elev=-14
 beam(dark,(x,l+3,elev-3),(x,r-3,elev-3),2.4,3.2,True)
 for j in range(3):
  y=l+(r-l)*(j+.5)/3; beam(metal,(x,y-9,elev-7),(x,y+9,elev-7),1.6,2.3,True)
for i in range(19):
 x=-L+20+i*59;l,r=sides(x)
 for k,y in enumerate([l,r]):
  shift=-1 if k==0 else 1;beam(dark,(x,y+shift*.5,-7),(x+1.4,y+shift*.5,20),.55,.4,True)
# Deep transverse caissons, not fine corrugation. Each deep cell opens at the edge and reveals
# a recessed, lit inner face; successively smaller sockets give the cliff a human unit.
for i in range(21):
 x=-L+20+i*54; l,r=sides(x);d=r-l
 for sg,y in [(-1,l),(1,r)]:
  tip=y-sg*2; inset=y-sg*25
  for u in [x+3,x+38]:
   mesh(stone,[(u,tip,17),(u+6,tip,17),(u+6,tip,-14),(u,tip,-14),(u,inset,18),(u+6,inset,18),(u+6,inset,-38),(u,inset,-38)],[(0,1,2,3),(0,4,5,1),(0,3,7,4),(2,6,7,3),(1,5,6,2)],True)
  beam(metal,(x+3,inset,-36),(x+42,inset,-36),1.6,2.3,True)
  for j in range(4):
   u=x+9+j*7;beam(gold,(u,inset,-34),(u+3,tip,-13),.53,.73,True)
 # Under each trough is a main transverse load rib; diagonals carry the eye into the soffit.
 beam(stone,(x+3,l+24,-34),(x+3,r-24,-34),3.4,4.7,True)
 for j in range(4):
  a=l+25+(d-50)*j/4; b=l+25+(d-50)*(j+1)/4
  beam(metal,(x+6,a,-32),(min(x+46,-1),b,-15),1.7,1.8,True)
# Asymmetric twin galleries carry the same old rail into the fixed lip of the lower cut.
for i in range(66):
 x=-L+8+i*17;y=sides(x)[0];box(dark,x,y+1,-41,11,5,29);box(stone,x,y+.6,-12,12,6,2);box(gold,x,y+.5,-10,2.1,6.6,13)
# Original road: lower stubs and raised continuation share one winding centreline in the closed position.
def lane(s):return -40+38*sin((s+380)*.004)+16*sin(s*.008)
for x in range(-2020,710,5):
 def ribbon(raised,start,end):
  y=lane(start);Y=lane(end);h=top if raised else upper;hh=.55;quad(road,(start,y-3.7,h(start,y-3.7)+hh),(end,Y-3.7,h(end,Y-3.7)+hh),(end,Y+3.7,h(end,Y+3.7)+hh),(start,y+3.7,h(start,y+3.7)+hh),raised)
 ribbon(x>=-L and x<0,x,x+5)
# Two retaining shoes hold the deep, hinged half. The forward portion is visibly cantilevered.
for x,y,w in [(-585,135,64),(-380,-151,60),(-124,-115,51)]:
 base=bed(x,y)-4
 p=Vector(world((x,y,-17),True)); q=Vector(world((x,y,base))); n=(p-q).length
 # Locking teeth planted on overlapping solid terraces; crowns actually touch the transformed plate.
 box(dark,x-w*.8,y-w*.7,base,w*1.6,w*1.4,16)
 a=Vector(curved(x,y,base+12));v,f=batches[stone];o=len(v)
 for t,scl in [(0,1.0),(.27,.83),(.29,.91),(.34,.79),(.73,.59),(.75,.67),(.8,.57),(1,.45)]:
  c=a.lerp(p,t)
  for u,k in [(-1,-1),(1,-1),(1,1),(-1,1)]:v.append(tuple(c+Vector((u*w*scl*.54,k*w*scl*.5,0))))
 for j in range(7):
  for k in range(4):f.append(tuple(o+v0 for v0 in [4*j+k,4*j+(k+1)%4,4*(j+1)+(k+1)%4,4*(j+1)+k]))
# Parallel, inhabited galleries embedded in the cut. Switchback treads meet the lower water stairs.
def house(x,y,z,w,d,h,lift=False):
 if proof:return
 box(lime,x,y,z,w,d,h,lift);mesh(roof,[(x-.4,y-.5,z+h),(x+w+.4,y-.5,z+h),(x+w+.4,y+d+.5,z+h),(x-.4,y+d+.5,z+h),(x-.4,y+d*.5,z+h+d*.29),(x+w+.4,y+d*.5,z+h+d*.29)],[(0,1,5,4),(4,5,2,3),(0,4,3),(1,2,5)],lift)
 for i in range(max(1,int(w/3))):
  for j in range(max(1,int(h/3.4))):box(ink,x+1+i*3,y-.13,z+1.15+j*3.2,1.05,.21,1.48,lift)
 box(wood,x+w*.68,y-.15,z,1.25,.24,2.15,lift)
 # Street-facing gable, stone plinth, shutters, exposed rafter and a thin eave shadow.
 box(stone,x-.06,y-.06,z-.03,w+.12,d+.12,.56,lift)
 for side in [0,1]:
  xx=x-.11 if not side else x+w-.02
  for yy in [y+d*.24,y+d*.69]:
   box(wood,xx,yy-.18,z+1.37,.14,1.15,1.63,lift);box(ink,xx-.035 if not side else xx+.08,yy-.05,z+1.54,.10,.84,1.3,lift)
  box(wood,xx,y+d*.42,z+h-.35,.17,.83,1.0,lift)
 if rng.random()<.52:box(stone,x+w*.19,y+d*.37,z+h,1.05,1.05,2.1+d*.2,lift)
for level in range(4):
 z=-49+level*17
 for i in range(71):
  x=-L+6+i*16;l,r=sides(x);y=r-62+level*11;box(dark,x,y,z-8,16.2,28,8);box(stone,x,y-.4,z-2,16.2,28.7,2.3)
  if not proof and rng.random()<.73:house(x+1,y+1.5,z+.3,rng.uniform(7,13),8,5+rng.random()*4)
for x in range(-1110,-25,14):
 l,r=sides(x);y=l+11;z=-18;box(stone,x,y-15,z-5,14.1,23,5)
 if rng.random()<.52:house(x+1,y-5,z,10,8,5.4)
for i in range(135):
 x=-1113+i*7;y=-75+55*sin(x*.005);quad(water,(x,y-27,-53),(x+7,y-27+1.9*cos(x*.005),-53),(x+7,y+27+1.9*cos(x*.005),-53),(x,y+27,-53))
# The living surface stays sparse. Windbreaks and field boundaries show the rock is the roof.
def tree(x,y,z,size,lift=False):
 if proof:return
 box(wood,x-.13*size,y-.13*size,z,size*.26,size*.26,size*2.0,lift)
 pts=[];n=7
 for dz,rad in [(1.2,.54),(2.5,1.13),(3.55,.73)]:
  for k in range(n):
   t=2*pi*k/n;v=rng.uniform(.81,1.17);pts.append((x+size*(rad*v*cos(t)+dz*.065),y+size*rad*v*sin(t),z+size*(dz+rng.uniform(-.13,.13))))
 pts.append((x+.33*size,y,z+4.14*size));faces=[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)]+[(k+n,(k+1)%n+n,(k+1)%n+2*n,k+2*n) for k in range(n)]+[(14+k,14+(k+1)%n,21) for k in range(n)];mesh(leaf,pts,faces,lift)
for i in range(5):
 for j in range(55):
  x=-1070+j*19+rng.uniform(-3,3);y=lane(x)+30+i*30+rng.uniform(-2,2)
  if y<sides(x)[1]-9 and rng.random()<.84:tree(x,y,top(x,y),rng.uniform(.85,1.8),True)
for i in range(300):
 x=rng.uniform(-2350,420);y=rng.uniform(-750,-325);tree(x,y,upper(x,y),rng.uniform(.9,2.25))
# Small woodlots and irregular strip fields belong to the same landscape on either side of the cut.
for cx,cy,radius in [(-1085,45,62),(-971,-160,55),(-762,152,82),(-405,-120,93),(-285,105,65),(-1240,-210,72),(-1490,93,74)]:
 for j in range(103):
  a=rng.uniform(0,2*pi);r=radius*rng.random()**.55;x=cx+r*cos(a);y=cy+.65*r*sin(a);lift=-L<x<0
  if lift and (y<sides(x)[0]+7 or y>sides(x)[1]-7): continue
  if abs(y-lane(x))>8:tree(x,y,(top if lift else upper)(x,y)-.3,rng.uniform(1.2,3.4),lift)
for k in range(14):
 x0=-1055+63*k;y0=lane(x0)-27-rng.uniform(9,31)
 for j in range(6):
  a=x0+j*8;b=a+8; yy=y0+3*sin(j*.5+k);yz=y0+3*sin((j+1)*.5+k)
  for row in range(4):
   l=yy-row*2.4;r=yz-row*2.4;quad(field,(a,l,top(a,l)+.51),(b,r,top(b,r)+.51),(b,r+.9,top(b,r+.9)+.51),(a,l+.9,top(a,l+.9)+.51),True)
for j in range(145):
 x=rng.uniform(-1110,-540);y=sides(x)[0]+rng.uniform(4,30)
 if rng.random() < .53+.46*sin(x/41):tree(x,y,top(x,y)-.4,rng.uniform(1.,3.8),True)
for x in [-1072,-879,-632,-390,-134]:
 y=lane(x)-20;house(x,y,top(x,y)-.25,11,8,6,True)
# Larger rock fissures break the uninterrupted soil band; no extra height added to the panel.
for i in range(720):
 x=rng.uniform(-L+2,-3); side=rng.randrange(2);y=sides(x)[side];sign=1 if side else -1
 h=top(x,y);length=rng.uniform(2,11);zz=max(22,h-rng.uniform(3,10));yy=sides(min(0,x+length))[side];quad(soil,(x,y+sign*.45,h-.2),(x+min(2,length),y+sign*.65,zz),(min(0,x+length),yy+sign*.4,zz+1),(min(0,x+length),yy+sign*.4,h-1),True)
# Approach hamlet clustered by the road end, not a uniform carpet of tiny buildings.
for i in range(52):
 x=-1190-rng.uniform(1,390);y=lane(x)+rng.choice([-1,1])*rng.uniform(26,77);house(x,y,upper(x,y)-1,rng.uniform(5,11),rng.uniform(5,9),rng.uniform(4,9))
# Small human landmark: a toll shelter and a pair of boundary stones still on either half of the severed road.
# A human-height approach, with a sober inhabited foreground. Stagger the far row and leave the road clear.
for i in range(20):
 x=-1555+17*i
 for sg in [-1,1]:
  if (i+int(sg))%6==0:continue
  d=rng.uniform(6,10);y=lane(x)+sg*rng.uniform(11,17)-(d if sg<0 else 0);z=upper(x,y)-.4;w=rng.uniform(8,13);h=rng.uniform(4.5,8);house(x,y,z,w,d,h)
  if proof:continue
  for k in range(3):
   xx=x+k*w/3;box(wood,xx,y+d-.09,z,.21,.22,h);box(ink,xx+.8,y+d-.05,z+1.4,1.05,.12,1.3)
  for j in [0,1]:beam(wood,(x,y+d+.13,z+1.1+j*2.5),(x+w,y+d+.13,z+1.1+j*2.5),.08,.11)
  if i%4==0:beam(wood,(x+2,y+d+.02,z+3),(x+2,y+d+1.3,z+2.9),.08,.08);box(wood,x+1.7,y+d+.7,z+2.05,.6,.23,.92)
# Two travellers, in metres, not scaled up in the foreground. No light or figure is required for the silhouette proof.
if not proof:
 for x,off in [(-1492,1.8),(-1481,-2.3),(-1332,1.1)]:
  y=lane(x)+off;z=upper(x,y)+.65
  for sg in [-1,1]:beam(wood,(x+sg*.10,y+sg*.11,z+.06),(x,y+sg*.12,z+.94),.054,.071)
  box(dark,x-.13,y-.23,z+.91,.26,.46,.60);box(wood,x-.10,y-.09,z+1.52,.20,.18,.22)
for x,raised in [(-L-12,False),(-L+12,True)]:
 for side in [-1,1]:
  y=lane(x)+side*6;z=(top if raised else upper)(x,y);box(pale,x-.85,y-.85,z,1.7,1.7,4.9,raised);box(dark,x-1.1,y-1.1,z+4.9,2.2,2.2,.32,raised)
for y in [-1500,1500]:
 for i in range(300):
  a=-15000+100*i;b=a+100
  for z in [490,995]:beam(metal,(a,y,z),(b,y,z),1.2,1.1)
  if i%4==0:beam(metal,(a,y,35),(a,y,997),1.48,1.35)
# Warm side light skims upper strata; matte skyline and width of the actual ring stay legible.
for m,(v,f) in batches.items():
 if not v:continue
 if m in (grass,far):
  indexed={}; verts=[];faces=[]
  for face in f:
   row=[]
   for j in face:
    pt=v[j];key=tuple(round(p,4) for p in pt);idx=indexed.get(key)
    if idx is None:idx=len(verts);indexed[key]=idx;verts.append(pt)
    row.append(idx)
   faces.append(row)
  v,f=verts,faces
 me=bpy.data.meshes.new(m.name);me.from_pydata(v,[],f);me.update();
 if m in (grass,far):
  for poly in me.polygons:poly.use_smooth=True
 o=bpy.data.objects.new(m.name,me);sc.collection.objects.link(o);o.data.materials.append(m)
l=bpy.data.lights.new('Raking sun','SUN');l.energy=3.2;l.angle=.045;l.color=(1,.84,.65);o=bpy.data.objects.new(l.name,l);sc.collection.objects.link(o);o.rotation_euler=Vector((.80,.62,-.55)).to_track_quat('-Z','Y').to_euler()
def camera(name,eye,aim,lens):
 c=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,c);sc.collection.objects.link(o);o.location=world(eye);target=Vector(world(aim));d=(target-o.location).normalized();o.rotation_euler=d.to_track_quat('-Z','Y').to_euler();c.lens=lens;c.clip_end=26000;c.clip_start=.12;sc.camera=o;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92;sc.render.filepath=str(out/(name+'.jpg'));bpy.ops.render.render(write_still=True)
x,y=-1562,lane(-1562)
if '--contact' in sys.argv and quick:
 for idx,(X,Y,tgt,lens) in enumerate([(-1562,lane(-1562),(-980,-90,145),22),(-1503,lane(-1503),(-1040,15,136),22),(-1600,-470,(-675,-32,160),25),(-1285,-710,(-615,-35,175),23),(-1020,-620,(-465,25,133),24),(-1385,lane(-1385)+1,(-1012,-26,145),22)]):camera('underside-try'+str(idx),(X,Y,upper(X,Y)+1.7),tgt,lens)
elif '--closed' in sys.argv:camera('underside-fit',(-1430,-1280,670),(-546,-12,110),34)
elif proof:camera('underside-proof',(x,y,upper(x,y)+1.7),(-980,-90,155),22)
else:
 camera('underside-road',(x,y,upper(x,y)+1.7),(-980,-90,155),22)
 camera('underside-flight',(-1430,-1280,670),(-546,-12,110),34)

if not proof and '--contact' not in sys.argv and '--closed' not in sys.argv:
 camera('underside-over',(14500,-115,upper(14500,-115)+1.7),(-570,0,35),38)
