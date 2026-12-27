"""Metre-scale growth plans. Sample a plan once, never reroll it per distance."""
from math import sin, cos, pi
from mathutils import Vector
from random import Random

UP = Vector((0,0,1))
TURN = 2.399963

def ray(a, z=0):
    return Vector((cos(a),sin(a),z))

class Plant:
    def __init__(self, seed, soft=False):
        self.soft = soft
        self.rand = Random(seed)
        self.r = self.rand.uniform
        self.wood, self.sprays, self.seeds = [], [], []
        self.sockets = {}
        self.girth = {}

    def at(self, path, t):
        f = t*(len(path)-1)
        i = min(int(f),len(path)-2)
        point = path[i].lerp(path[i+1], f-i)
        self.sockets[id(point)] = (path, f)
        return point

    def branch(self, start, vector, radius, end, bow, twist=.08, n=6, root=False):
        # Parallel-transported rings are fitted later. Keep socket positions
        # relative to their parents across the different cuts.
        r = self.r
        phase, kink = r(-pi,pi), r(3.8,7.7)
        side = ray(phase)
        path, widths = [], []
        for j in range(n+1):
            u = j/n
            f = sin(u*pi)
            v = start+vector*u+bow*f
            v += side*(twist*f*sin(kink*u+phase))
            v += ray(phase+1.5,.3)*(twist*.32*f*sin(u*17+phase))
            path.append(v)
            widths.append(end+(radius-end)*(1-u)**1.24+radius*(.48 if root else .19)*(1-u)**10)
        # A terminal fork cannot support a daughter thicker than itself.
        # Reserve the flare of the collar before it is meshed at any cut.
        if not self.soft and id(start) in self.sockets:
            parent,f=self.sockets[id(start)]
            i=min(int(f),len(parent)-2)
            diam=self.girth[id(parent)]
            seat=diam[i]+(diam[i+1]-diam[i])*(f-i)
            limit=seat*.82
            widths=[min(w,limit*(1-.59*j/n)) for j,w in enumerate(widths)]
        self.girth[id(path)]=widths
        self.wood.append((start,path,widths,root,phase))
        return path

    def spray(self, p, a, rise, size, tile, width=.84, bend=-.14, roll=None):
        r=self.r
        self.sprays.append((p,a,rise,size,tile,width,bend,
                            r(-1.32,1.32) if roll is None else roll,
                            r(.74,1.17),self.rand.random()))

    def bole(self, h, w, bend):
        r=self.r
        trunk=self.branch(-UP*.12,UP*(h+.12)+ray(.32)*bend,w,w*.13,
                          ray(2.2)*bend*.68,bend*.29,16,True)
        for i in range(8):
            a=TURN*i+.26*sin(i*23.78)
            start=self.at(trunk,(w*(.91+.35*sin(i*5.2))+.12)/h)
            self.branch(start,ray(a)*w*r(2.04,4.36)-UP*(start.z+w*.68),w*(.48+.13*sin(i*1.75)),.016,
                        ray(a+.6)*w*.29-UP*w*.35,w*.16,7)
        return trunk

def crown(flat=False):
    p=Plant(457 if flat else 153)
    r=p.r
    # Low, divided limbs in dry country, a taller irregular leader in the valley.
    trunk=p.bole(3.69 if flat else 6.7,.47 if flat else .52, .99 if flat else .64)
    for j in range(8 if flat else 11):
        t=(.58+.42*j/7) if flat else (.43+.57*j/10)
        a=j*TURN+r(-.33,.33)
        start=p.at(trunk,t)
        extent=(r(3.63,5.4) if j<6 else r(.9,2.2)) if flat else r(2.78,4.32)*(2.03-t*1.75)
        rise=(4.65-start.z+r(-.47,.55)) if flat else r(1.25,2.24)+t*1.51
        v=ray(a)*extent+UP*rise
        # Carry the old fork out towards the rim, then turn up to the light.
        radius=(.248 if flat else .228)*(1.28-.43*t)
        limb=p.branch(start,v,radius,.068,
                      ray(a+1.58)*r(-.47,.47)-UP*r(.22,.68),.19,15)
        for k in range(4):
            b=a+(-1)**k*r(.56,1.82)
            joint=p.at(limb,(.47+.175*k) if flat else (.32+.225*k))
            far=ray(b)*r(1.13,2.41)
            far.z=(5.46-joint.z+.57*sin(a*2)+r(-.37,.49)) if flat else r(.29,1.64)+.87*t
            arm=p.branch(joint,far,.085 if flat else .112,.021,
                         ray(b+1.55)*r(-.21,.21)-UP*r(.04,.44),.11,8)
            for n in range(4):
                c=b+n*TURN+r(-.32,.32)
                fork=p.at(arm,.31+.23*n)
                end=ray(c)*r(.43,1.22)
                end.z=(5.81-fork.z+.57*sin(a*2)+r(-.31,.47)) if flat else r(.39,1.39)
                twig=p.branch(fork,end,.037,.006,ray(c+1.57)*.103-UP*.079,.058,4)
                # Expose secondary branches between asymmetric leaf clusters.
                # Draw from the existing plan so removing a spray never
                # changes the next limb or the shape of its shadow.
                count=12 if flat else 14
                keep=(7 if flat else 6)+round(2*sin(c*3.1+a))
                for m in range(count):
                    d=c+m*TURN+r(-.5,.5)
                    loc=p.at(twig,r(.23,1))
                    length=r(.56,1.11) if flat else r(.61,1.13)
                    p.spray(loc,d,r(-.17,.66) if flat else r(-.5,1.37),length,
                            2 if flat else (1 if r(0,1)<.8 else 6),
                            r(.68,1.08),r(-.19,.04))
                    if (5*m+k)%count>=keep:p.sprays.pop()
        if j%3==0:
            snag=p.branch(p.at(limb,.38),ray(a+1,-.52)*1.24,.057,.009,UP*.18)
            p.branch(p.at(snag,.63),ray(a,.09)*.38,.028,.004,UP*.043)
    return p

def spire():
    p=Plant(708)
    r=p.r
    trunk=p.bole(14,.31,.34)
    for j in range(24):
        t=.084+j*.038
        for k in range(6):
            a=j*TURN+k*1.047+r(-.32,.32)
            socket=p.at(trunk,t+r(-.014,.014))
            length=(1-t)**.82*r(3.02,4.17)+.08
            if j<5:length*=r(.28,.76)
            # Shade kills the low whorls first. Leave short, irregular
            # snags instead of long bare hooks hanging back to the soil.
            if j<3:length*=.12+.17*(1+sin(a*9+j))
            limb=p.branch(socket,ray(a,t*.78-(.17 if j<3 else .43))*length,
                          .016+length*.018,.006,-UP*length*.156,length*.034,6)
            if j<3:continue
            for i in range(8):
                u=.19+.10*i
                for side in [-1,1]:
                    tip=p.at(limb,u)
                    scale=(1-u*.53)*(.55+length*.32)*r(.86,1.14)
                    p.spray(tip,a+side*r(.56,1.23),r(-.92,.18)+t*.49,
                            scale,0,.66,-.39,side*r(.17,1.39))
            p.spray(p.at(limb,1),a,.42,.47+length*.13,0)
    for i in range(21):
        p.spray(p.at(trunk,.932+i*.0033),i*TURN,1.51,.68,0)
    return p

def hedge():
    p=Plant(813,soft=True)
    r=p.r
    for j in range(16):
        a=j*TURN
        v=ray(a)*r(.28,.75)+UP*r(.28,.64)
        branch=p.branch(ray(a)*r(.002,.067)-UP*.025,v,.012,.002,UP*.046,.047,6)
        for k in range(9):
            b=a+TURN*k
            p.spray(p.at(branch,.27+.088*k),b,r(.27,1.87),r(.21,.39),3,.84,-.12)
    return p

def hart():
    p=Plant(138)
    r=p.r
    for j in range(22):
        a=j*TURN+r(-.17,.17)
        t=j/21
        p.spray(ray(a)*.026,a,.71+t*1.81,r(.78,1.09)*(1-.34*t),4,
                r(.34,.51),-.55+.41*t,r(-.34,.34))
    return p

def tussock():
    p=Plant(72,soft=True)
    r=p.r
    for j in range(135):
        a=j*TURN
        x=r(.008,.22)
        p.spray(ray(a)*x-UP*.009,a+r(-.94,.94),r(1.29,4.11),r(.16,.35),
                5,r(.41,.77),r(-.22,-.03))
    for j in range(24):
        a=j*TURN
        # Don't trust a thin alpha texel to suspend a seed head.
        length=r(.28,.52)
        start=ray(a)*r(.01,.18)-UP*.008
        delta=UP*length+ray(a)*r(.01,.109)+ray(.43)*.11
        p.seeds.append((start,delta,ray(a+1.4)*r(.009,.045),a))
    return p

SPECIES={'Spire':spire,'Bower':crown,'Canopy':lambda:crown(True),
         'Briar':hedge,'Hart':hart,'Tuft':tussock}
