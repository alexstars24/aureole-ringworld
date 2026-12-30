"""Draw original sprays and seamless fluted bark. No photo inputs."""
from pathlib import Path
import os
import math as m
import random
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(os.environ['PLANT_OUT'])
OUT.mkdir(exist_ok=True)
rng = random.Random(1391)
r = rng.uniform
S = 2

def move(p, a, d):
    return p[0]+m.sin(a)*d, p[1]-m.cos(a)*d

def rgb(c, t=1):
    return tuple(min(255, int(x*t)) for x in c)

def line(p, q, c, width=1):
    pen.line([tuple(v*S for v in pt) for pt in (p,q)], c, max(1,round(width*S)))

def leaf(p, a, length, width, color, lobed=False):
    tip = move(p, a, length)
    curve = r(-.5,.5)*width
    halves = []
    for side in [-1,1]:
        points = [p]
        for k in range(1,16):
            u=k/16
            thick = m.sin(m.pi*u)**.75 * (1+.17*m.sin(u*26) if lobed else 1)
            xy=move(move(p,a,length*u),a+1.571,(side*width*thick+curve*u*(1-u)))
            points.append(xy)
        points.append(tip)
        pen.polygon([(round(x*S),round(y*S)) for x,y in points],rgb(color,1+side*.078))
        # Follow the curved midrib and margin. A basal shadow gives
        # way to thinner, brighter tissue near the end of each lobe.
        if width>8:
            rib=[move(move(p,a,length*k/16),a+1.571,curve*k*(16-k)/256) for k in range(17)]
            for k in range(16):
                u=(k+.5)/16
                value=.78+.34*u+.071*m.sin(m.pi*u)+side*(.11-.17*u*u)
                strip=[rib[k],points[k],points[k+1],rib[k+1]]
                pen.polygon([(round(x*S),round(y*S)) for x,y in strip],rgb(color,value))
                line(points[k],points[k+1],rgb(color,value*1.13),.7)
        halves.append(points)
    if width>4:
        def mid(j):
            return tuple((x+y)*.5 for x,y in zip(halves[0][j],halves[1][j]))
        for k in range(16):
            line(mid(k),mid(k+1),rgb(color,1.29),1.28-.056*k)
            if k in (2,5,8,11):
                for half in halves:
                    line(mid(k),half[k+3],rgb(color,1.12),.55)

def spray(slot):
    wood=(106,77,45)
    colors=[(76,111,77),(103,136,59),(94,132,69),(72,120,60),
            (92,149,64),(128,158,70),(124,151,64),(188,162,84)]
    c=colors[slot]
    if slot==0:
        # A fir tip is a fan of smaller shoots, not one solid leaf.
        line((256,511),(256,50),wood,7)
        for side in [-1,1]:
            for k in range(10):
                t=k/10
                origin=(256,482-417*t+r(-10,10))
                a=side*r(.67,1.09)*(1-.38*t)
                reach=r(150,213)*(1-.79*t*t)
                line(origin,move(origin,a,reach),rgb(c,.78),3)
                for j in range(24):
                    f=j/24
                    loc=move(origin,a,reach*f)
                    for sign in [-1,1]:
                        tip=move(loc,a+sign*r(.41,1.34),r(20,39)*(1-.48*f))
                        line(loc,tip,rgb(c,r(.65,1.29)),r(1.55,3.65))
        return
    if slot==7:
        # One connected inflorescence. Base meets the geometric stalk.
        line((256,511),(256,28),rgb(c,.79),16)
        for k in range(24):
            t=k/24
            origin=(256,466-17*k)
            side=(-1)**k
            angle=side*r(.54,.93)*(1-.44*t)
            size=(1.4-.88*t)*r(76,128)
            leaf(origin,angle,size,21-7*t,rgb(c,r(.85,1.32)))
            line(move(origin,angle,size*.84),move(origin,angle,size+35),rgb(c,1.22),4)
        return
    if slot==5:
        for i in range(29):
            p=(256+r(-34,34),499)
            a=r(-.52,.52)
            n=r(220,435)
            for k in range(8):
                q=move(p,a+k*.021,n/8)
                line(p,q,rgb(c,r(.73,1.27)),6-k*.64)
                p=q
        return
    line((256,511),(256,499),wood,7)
    p=(256,499)
    count=[17,7,8,7,15,0,7][slot]
    for i in range(count):
        u=i/count
        a=.14*m.sin(u*7.1)
        q=move(p,a,425/count)
        line(p,q,wood if slot!=4 else (119,141,55),7-5.7*u)
        for side in [-1,1]:
            origin=move(p,a,r(0,15))
            angle=side*r(.71,1.22)
            reach=(1-u**1.8)*[163,158,173,144,170,0,160][slot]+18
            if slot==4:
                angle=side*(1.14-.38*u)
                reach*=(.34+.78*m.sin(min(1,u*1.8)*1.57))*(1-.29*u)
            b=move(origin,angle,reach)
            line(origin,b,rgb(c,.75) if slot==4 else wood,2.9-1.6*u)
            steps=[26,4,6,4,14,0,4][slot]
            for j in range(steps):
                f=(j+.4)/steps
                loc=move(origin,angle,reach*f)
                tilt=angle+(-1)**j*r(.54,1.28)
                shade=rgb(c,r(.60,1.32)*(.91+.18*f))
                if slot==4:
                    for direction in [-1,1]:
                        leaf(loc,angle+direction*(1.14-.54*f),reach*(.117-.075*f),1.6+1.94*(1-f),shade)
                elif slot==2:
                    end=move(loc,tilt,r(32,61))
                    line(loc,end,rgb(shade,.76),1.8)
                    for k in range(8):
                        leaf(move(loc,tilt,k*5.5),tilt+(-1)**k,16,3.6,shade)
                else:
                    leaf(loc,tilt,r(49,78),r(14,22),shade,slot==1)
                    if slot==3 and rng.random()<.12:
                        for h in range(3):
                            x,y=move(loc,h*2.094,7)
                            pen.ellipse(((x-6)*S,(y-6)*S,(x+6)*S,(y+6)*S),fill=(145,42,24))
                            pen.ellipse(((x-3)*S,(y-4)*S,x*S,(y-1)*S),fill=(223,129,74))
        p=q
    leaf(p,0,57,5 if slot==4 else 19,rgb(c,1.13))

atlas=Image.new('RGBA',(2048,1024))
for tile in range(8):
    img=Image.new('RGBA',(512*S,512*S))
    pen=ImageDraw.Draw(img)
    spray(tile)
    img=img.resize((496,496),Image.Resampling.LANCZOS)
    # Retain green rather than black in transparent texels around a mip edge.
    fill=Image.new('RGBA',img.size,(84,111,48,0))
    fill.paste(img,(0,0),img)
    fill.putalpha(img.getchannel('A'))
    atlas.paste(fill,((tile%4)*512+8,tile//4*512+8))
# A strip next to the panicle sustains flexible stems without a bark pass.
draw=ImageDraw.Draw(atlas)
for i in range(512):
    draw.line((1536,512+i,1615,512+i),fill=rgb((142,157,67),1.26-i*.00093))
# The panicle stops at u=.786. Its outer gutter holds a single leaf
# for close shoots; no additional layer or texture binding.
blade=Image.new('RGBA',(96*S,224*S))
pen=ImageDraw.Draw(blade)
leaf((48,216),0,208,34,(117,155,61),True)
for y in range(18,210,12):
    for sign in (-1,1):
        span=27*m.sin(m.pi*(y-8)/208)**.74
        line((48,y),(48+sign*span,y-11),(147,175,79),1.1)
line((48,222),(48,14),(163,188,88),2.2)
atlas.paste(blade.resize((96,224),Image.Resampling.LANCZOS),(1536+414,512+145))
atlas.save(OUT/'sprays.png')

# Periodic noise: interpolate a small wrapped grid, then displace narrow
# vertical fissures with a separate, longer wavelength cambium field.
N=1024
y,x=np.mgrid[:N,:N]/N
gen=np.random.default_rng(47)
def noise(w,h,X=x,Y=y):
    t=gen.normal(size=(h,w))
    i,j=X*w,Y*h
    a,b=np.floor(i).astype(int),np.floor(j).astype(int)
    u,v=i-a,j-b
    u=u*u*(3-2*u)
    v=v*v*(3-2*v)
    def f(k):
        return t[(b+k)%h,a%w]*(1-u)+t[(b+k)%h,(a+1)%w]*u
    return f(0)*(1-v)+f(1)*v
X=x+noise(8,6)*.009+noise(32,24)*.003+noise(77,56)*.0014
seam=np.exp(-np.abs(noise(43,6,X))*6)
ridge=noise(80,16,X)
fine=noise(248,70,X)
dust=noise(512,470)
h=noise(17,6,X)*.23+ridge*.12+fine*.077+noise(181,36,X)*.056-seam*.34+dust*.025
moss=np.clip(noise(12,16)+dust*.31-1.3,0,1)
base=(1+h*.69+dust*.054)[:,:,None]*np.array([100,80,60])+moss[:,:,None]*np.array([4,24,3])
Image.fromarray(np.uint8(base.clip(0,255))).save(OUT/'bark.jpg',quality=90)
normal=np.stack([(np.roll(h,1,1)-np.roll(h,-1,1))*1.6,
                 (np.roll(h,-1,0)-np.roll(h,1,0))*1.6,np.ones_like(h)],axis=-1)
normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
Image.fromarray(np.uint8(127.5*(normal+1))).save(OUT/'bark-normal.jpg',quality=91)
