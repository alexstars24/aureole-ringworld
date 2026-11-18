"""The Hanging Sea: editable, unsited volume study; Blender --background --python this-file.
A 30 x 3 km cylindrical world, metre units. No external textures or downloaded assets.
"""
import bpy, math, random
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi
out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3
sc.render.resolution_x=1440; sc.render.resolution_y=810; sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('Cold daylight'); sc.world.use_nodes=True
bg=sc.world.node_tree.nodes.get('Background'); bg.inputs[0].default_value=(.38,.52,.64,1); bg.inputs[1].default_value=.62
nt=sc.world.node_tree; sky=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(sky.outputs['Normal'],sep.inputs[0]); ramp=nt.nodes.new('ShaderNodeValToRGB'); cr=ramp.color_ramp; cr.elements[0].color=(.94,.65,.39,1);cr.elements[1].color=(.065,.124,.20,1);cr.elements.new(.36).color=(.21,.32,.39,1); neg=nt.nodes.new('ShaderNodeMath');neg.operation='MULTIPLY';neg.inputs[1].default_value=-1;nt.links.new(sep.outputs['Z'],neg.inputs[0]);nt.links.new(neg.outputs[0],ramp.inputs[0]);nt.links.new(ramp.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.76
sc.view_settings.view_transform='AgX'; rng=random.Random(837); R=30000/(2*pi); batches={}
def mat(name,col,metal=0,rough=.75,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emit:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emit
 # World-space pigment and small ripples: legible from the quay without a texture library.
 nt=m.node_tree; geo=nt.nodes.new('ShaderNodeNewGeometry'); noise=nt.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=.022 if rough>.3 else .43;noise.inputs['Detail'].default_value=3;nt.links.new(geo.outputs['Position'],noise.inputs['Vector']);ramp=nt.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(*[v*.48 for v in col],1);ramp.color_ramp.elements[1].color=(*[v*1.25 for v in col],1);nt.links.new(noise.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs[0],p.inputs['Base Color']);bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.22;bump.inputs['Distance'].default_value=.34 if rough<.3 else .14;nt.links.new(noise.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs[0],p.inputs['Normal']);
 batches[m]=([],[]);return m
lim=mat('Salt-cut stone',(.60,.49,.32)); ash=mat('Basalt undercroft',(.16,.16,.142)); seam=mat('Weathered bronze',(.26,.145,.06),.46); lint=mat('Bleached coping',(.77,.69,.52)); water=mat('Header water',(.034,.25,.27),.48,.19); spill=mat('Falling sheets',(.48,.72,.71),.14,.25,.12); land=mat('Distant turf',(.15,.24,.17)); rock=mat('Escarpment',(.26,.28,.22)); earth=mat('Quays',(.39,.32,.23)); plaster=mat('Lime houses',(.71,.62,.46)); tile=mat('Kiln tile',(.40,.147,.067)); slate=mat('Slate',(.13,.16,.15)); black=mat('Window recess',(.045,.056,.048)); grass=mat('Orchard canopy',(.10,.16,.064)); lantern=mat('Lanterns',(.96,.46,.11),0,.5,1.2)
def bend(p):
 x,y,z=p;return ((R-z)*sin(x/R),y,R-(R-z)*cos(x/R))
def mesh(m,v,faces):
 vs,fs=batches[m]; n=len(vs);vs.extend(map(bend,v));fs.extend([[n+i for i in f] for f in faces])
def quad(m,*v):mesh(m,v,[(0,1,2,3)])
def box(m,x,y,z,w,d,h):
 mesh(m,[(x+i*w,y+j*d,z+k*h) for k in (0,1) for j in (0,1) for i in (0,1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)])
def beam(m,a,b,w,d):
 a,b=Vector(a),Vector(b);v=(b-a).normalized();u=v.cross(Vector((0,0,1))) if abs(v.z)<.98 else Vector((1,0,0));u.normalize(); n=v.cross(u).normalized(); cs=[u*w+n*d,-u*w+n*d,-u*w-n*d,u*w-n*d];mesh(m,[tuple(s+c) for s in [a,b] for c in cs],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def house(x,y,z,w,d,h):
 box(plaster,x,y,z,w,d,h); roof=tile if rng.random()<.57 else slate
 mesh(roof,[(x-.4,y-.4,z+h),(x+w+.4,y-.4,z+h),(x+w+.4,y+d+.4,z+h),(x-.4,y+d+.4,z+h),(x-.4,y+d*.5,z+h+d*.3),(x+w+.4,y+d*.5,z+h+d*.3)],[(0,1,5,4),(4,5,2,3),(0,4,3),(1,2,5)])
 for i in range(int(w/3.2)):
  for row in range(max(1,int(h/3.2))):box(black,x+1+i*3.2,y-.15,z+1.2+row*3,.92,.18,1.36)
 box(black,x+w*.7,y-.18,z,1.15,.2,2.2)
 if rng.random()<.22:box(tile,x+1,y+d*.7,z+h,1,.75,2.3)
# Entire ring, with a cutaway axial side. Faint, thin edge rails give the arc its scale.
def altitude(x,y):
 return -11+max(0,(abs(y)-840)/620)*(26+33*sin(x*.0009+1.9)**2+128*sin(x*.002+y*.004)**4)+max(0,min(1,(abs(x)-2100)/850))*(34+76*(sin(x*.0009+cos(y*.004))*.5+.5)**3)
for i in range(480):
 a=-15000+i*62.5;b=a+62.5
 for j in range(12):
  y=-1500+j*250;quad(land if j not in (0,11) else rock,(a,y,altitude(a,y)),(b,y,altitude(b,y)),(b,y+250,altitude(b,y+250)),(a,y+250,altitude(a,y+250)))
 for y in [1500,-1500]:
  # Rim glass left optically clear; only the structural members carry silhouette.
  for z in [370,700,988]:beam(seam,(a,y,z),(b,y,z),2.6,2.6)
  if i%4==0:beam(ash,(a,y,25),(a,y,990),3.3,4)
# Retaining hull: one long, tapered inhabited water table, with an unmistakable water horizon.
def width(x):return 38+208*(max(0,1-(abs(x)/860)**1.7))**.7
def axis(x):return 45+60*sin((x+240)/660)
def shore(x,sg):return axis(x)+sg*width(x)
for i in range(86):
 a=-860+i*20;b=a+20
 for sg in [-1,1]:
  ya,yb=shore(a,sg),shore(b,sg)
  def band(m,z0,z1,o0,o1):quad(m,(a,ya+sg*o0,z0),(b,yb+sg*o0,z0),(b,yb+sg*o1,z1),(a,ya+sg*o1,z1))
  band(ash,201,247,-29,-7);band(lim,247,284,-7,0);band(seam,277,280,-1,0);band(lint,284,289,0,2);band(ash,289,292,2,2)
  quad(lim,(a,ya-15*sg,292),(b,yb-15*sg,292),(b,yb+2*sg,292),(a,ya+2*sg,292))
 quad(water,(a,shore(a,-1)+15,288),(b,shore(b,-1)+15,288),(b,shore(b,1)-15,288),(a,shore(a,1)-15,288))
 quad(ash,(a,shore(a,-1)+29,201),(a,shore(a,1)-29,201),(b,shore(b,1)-29,201),(b,shore(b,-1)+29,201))
# Three unequal spans in the main elevation, each a true arch with an open view clear through it.
spans=[(-830,-525),(-525,-45),(-45,510),(510,845)]
for a,b in spans:
 for j in range(46):
  xa=a+(b-a)*j/46; xb=a+(b-a)*(j+1)/46
  arch=lambda f: 5+185*(max(0,sin(pi*f))**.52)
  za,zb=arch(j/46),arch((j+1)/46)
  for side in [-1,1]:
   def pt(x,z,offset=0):return (x,shore(x,side)-side*(34+offset),z)
   quad(lim,pt(xa,za),pt(xb,zb),pt(xb,204),pt(xa,204));quad(ash,pt(xa,za),pt(xa,za,24),pt(xb,zb,24),pt(xb,zb));quad(ash,pt(xa,za,24),pt(xa,204,24),pt(xb,204,24),pt(xb,zb,24))
   quad(lint,pt(xa,za, -1),pt(xb,zb,-1),pt(xb,zb+4,-1),pt(xa,za+4,-1))
   if j%2==0:beam(seam,pt(xa,za+6,-.5),pt(xa,202,-.5),.25,.3)
for x in [-825,-525,-45,510,825]:
 for side in [-1,1]:
  y=shore(x,side)-side*45
  for level in range(6):
   size=95-10*level;box(lim,x-size/2,y-size/2,level*11,size,size,11)
  for dx in [-28,25]:
   for dy in [-27,25]:house(x+dx,y+dy,66,8,9,6)
# Upper service quay, human-sized facade rhythm and a few tall gauge houses, not a crown of spires.
for x in range(-810,835,18):
 y=shore(x,1)-33;house(x,y,292,rng.uniform(9,15),8,rng.uniform(5,12))
for x,h in [(-630,42),(-80,72),(630,29)]:
 y=shore(x,1)-42;box(lim,x,y,292,15,16,h);box(slate,x-2,y-2,292+h,19,20,3)
for x in [-860,860]:
 ya,yb=shore(x,-1),shore(x,1);quad(lim,(x,ya,289),(x,yb,289),(x,yb-28,201),(x,ya+28,201))
# Canal neighbourhood below the header. Water spills only at the deliberate side overflow.
for i in range(130):
 x=-1400+i*20; y=-355+36*sin(x/460); yy=-355+36*sin((x+20)/460)
 quad(water,(x,y-32,0),(x+20,yy-32,0),(x+20,yy+32,0),(x,y+32,0))
 for side in [-1,1]:
  ya=y+side*34;yb=yy+side*34;quad(earth,(x,ya,3),(x+20,yb,3),(x+20,yb+side*100,3),(x,ya+side*100,3))
  quad(ash,(x,ya,3),(x,ya,-13),(x+20,yb,-13),(x+20,yb,3));quad(rock,(x,ya+side*100,3),(x+20,yb+side*100,3),(x+20,yb+side*132,-12),(x,ya+side*132,-12))
  if i%2==0:
   for row in range(3):
    if rng.random()<(.12 if sin(x/113+row)>.15 else .51):continue
    house(x+rng.uniform(-3,5),ya+side*(18+row*27),3,rng.uniform(7,14),rng.uniform(7,11),rng.uniform(4,10))
for x in [-325,-312,-299]:
 y=shore(x,-1)-2;quad(spill,(x,y,287),(x+4,y,287),(x+7,y-15,3),(x-3,y-15,3))
# Steps and footbridges from lower banks onto the springing piers; clear boating water below.
for x in [-610,-290,190,625]:
 y=-355+36*sin(x/460);box(lim,x,y-38,8,7,76,2);beam(seam,(x,y-38,12),(x,y+38,12),.18,.22)
# Terraced shore ward climbing the flank, asymmetric in plan.
for tier in range(5):
 for i in range(23-tier*2):
  x=460+i*18+tier*8; y=265+tier*24+18*sin(x/180); z=8+tier*10
  box(earth,x-4,y-6,-8,21,27,z+8);house(x,y,z,rng.uniform(9,14),9,rng.uniform(5,10))
# Lower harbour basin: the overflow reaches a receiving pool, not a dry square. The canal joins it.
for i in range(132):
 x=-1320+i*20
 def banks(a):
  width=max(.05,1-(abs(a)/1325)**2)**.6;return (-340*width+19*sin(a/153),265*width+28*sin(a/117))
 a,b=banks(x);c,d=banks(x+20);quad(water,(x,a,-1),(x+20,c,-1),(x+20,d,-1),(x,b,-1))
 for ya,yb,sg in [(a,c,-1),(b,d,1)]:quad(earth,(x,ya,-1),(x+20,yb,-1),(x+20,yb+sg*25,2),(x,ya+sg*25,2))
# The cliff feeds the upper shore. Contours and terraced streets tie it back into the land.
for i in range(54):
 for j in range(47):
  x=350+i*24;y=-180+j*26
  def hill(a,b):return -20+344*math.exp(-((a-950)/300)**2-((b-248)/242)**2)+7*sin(a*.011+b*.012)
  quad(rock,(x,y,hill(x,y)),(x+24,y,hill(x+24,y)),(x+24,y+26,hill(x+24,y+26)),(x,y+26,hill(x,y+26)))
# Arcaded wards climb out of the spring piers on three long switchbacks. Their different
# heights divide the town into occupied banks and leave the largest arch clear for flying.
for i in range(66):
 x=-730+i*22
 for tier in range(3):
  y=shore(x,-1)-33-tier*18+19*sin(x/195+tier); z=10+(.5+.5*cos((x+525)/92))*39+tier*13
  if -365<x<-216 or (tier>0 and -15<x<265):continue
  box(lim,x,y,-7,23,23,z+7);box(lint,x-.5,y-.8,z-2,24,24,2.2)
  if i%4!=0 or tier==0:
   w=rng.uniform(9,18);ht=rng.uniform(6,14)+tier*1.5;house(x+1,y+1,z+.2,w,rng.uniform(8,15),ht)
   if i%5==0:house(x+3,y+6,z+ht+1.2,5,4,4)
  for k in range(2):box(black,x+3+k*10,y-.2,z-8,3,.24,5)
# Bedrock buttresses pin the high shoreline to the valley, with stairs and windlass galleries.
for x in [-525,-45,510]:
 y=shore(x,-1)-51
 for k in range(4):
  py=y+k*8; box(ash,x-10,py,47+k*34,20,12,51);box(seam,x-13,py-1,91+k*34,26,15,3)
 for t in range(30):
  a=x+25+t*2.7; yy=y-38-t*.19; box(lim,a,yy,2,3.2,8,2+t*1.07)
# High inlet, marker masts and boats make the two navigable water levels read as a city.
for z,yoff,width0 in [(288,0,120),(0,-350,25)]:
 for i in range(26):
  x=rng.uniform(-690,655); y=(axis(x) if z else yoff)+rng.uniform(-width0,width0);ln=rng.uniform(6,14);bw=ln*.22
  mesh(slate,[(x-ln/2,y,z+.15),(x,y-bw,z+.8),(x+ln/2,y,z+.25),(x,y+bw,z+.8),(x,y,z+1)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)]);beam(seam,(x,y,z+.7),(x,y,z+ln*.7),.13,.13);quad(lint,(x,y,z+ln*.63),(x+ln*.33,y+.65,z+ln*.24),(x+ln*.28,y+.65,z+ln*.2),(x,y,z+ln*.2))
for i in range(20):
 x=-700+i*64;y=-452+36*sin(x/460)
 for j in range(4):
  a=x+rng.uniform(-9,9);b=y+rng.uniform(-17,17);box(earth,a,b,-13,.8,.8,20);mesh(grass,[(a+5*cos(t*pi/3),b+5*sin(t*pi/3),8+rng.uniform(-1,1)) for t in range(6)]+[(a,b,15),(a,b,5)],[(t,(t+1)%6,6) for t in range(6)]+[(t,7,(t+1)%6) for t in range(6)])
for m,(v,f) in batches.items():
 if not v:continue
 meshdata=bpy.data.meshes.new(m.name);meshdata.from_pydata(v,[],f);meshdata.update();o=bpy.data.objects.new(m.name,meshdata);sc.collection.objects.link(o);o.data.materials.append(m)
sun=bpy.data.lights.new('Late sun','SUN');sun.energy=3.2;sun.angle=.035;so=bpy.data.objects.new('Late sun',sun);sc.collection.objects.link(so);so.rotation_euler=Vector((.45,.78,-.59)).to_track_quat('-Z','Y').to_euler();sun.color=(1,.82,.61)
def shot(name,eye,aim,lens):
 cam=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,cam);sc.collection.objects.link(o);o.location=bend(eye);o.rotation_euler=(Vector(bend(aim))-o.location).to_track_quat('-Z','Y').to_euler();cam.lens=lens;cam.clip_end=26000;sc.camera=o
 sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=90;sc.render.filepath=str(out/(name+'.jpg'));bpy.ops.render.render(write_still=True)
shot('hanging-sea-approach',(-1420,-1220,440),(10,0,155),32)
shot('hanging-sea-quay',(-484,-394,8),(-93,-53,107),27)

shot('hanging-sea-over',(14600,-430,140),(0,0,80),43)
