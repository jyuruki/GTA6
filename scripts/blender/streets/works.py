"""Airfield hangars, working docks, and the textile district."""
from math import cos, sin, pi
from masonry import Kit, ring, slab, box, panel, tube, window, gable, vent


def hangar(offset,barrel):
    m=Kit('Zephyr' if barrel else 'Crosswind',offset,height=6.2,start=.7,
          paint='#bcc0b6',band='#be5e40' if barrel else '#367578')
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    h=m.h
    slab(b,ring(0,0,14,12),-.3,h,'zinc')
    if barrel:
        def rim(i,z):
            th=i/10*pi
            return (7.26*cos(th),h+1.43*sin(th),z)
        for i in range(10):
            b.face([rim(i,-6.28),rim(i,6.28),rim(i+1,6.28),rim(i+1,-6.28)],'slate',(0,1,0))
            for s in (-1,1):
                x,y,z=rim(i,s*6.01)
                u,t,v=rim(i+1,s*6.01)
                b.face([(x,h,z),(x,y,z),(u,t,v),(u,h,v)],'paint',(0,0,s))
        for s in (-1,1):
            tube(q,[rim(i,s*6.32) for i in range(11)],.175,'trim')
            for i in (-3,-1.5,0,1.5,3):
                panel(p,i,h+.62,s*6.12,1.22,.65,'porch',0 if s>0 else 2)
    else:
        gable(b,0,h,0,14,12,1.51,'slate','paint','trim')
        for s in (-1,1):
            panel(q,0,h+.515,s*6.115,6.83,.59,'porch',0 if s>0 else 2)
            tube(p,[(s*6.89,h+.044,6.29),(0,h+1.55,6.29)],.113,'band',5)
    panel(b,0,2.6,6.097,12.92,5.24,'grate')
    box(q,0,5.32,6.158,13.94,.37,.57,'band')
    box(q,0,5.634,6.213,13.48,.213,.71,'trim')
    for s in (-1,1):
        side=1 if s>0 else 3
        panel(q,7.084*s,4.56,0,10.89,1.22,'porch',side)
        panel(q,7.096*s,2.71,0,11.89,.43,'band',side)
        panel(q,7.076*s,1.2,4.265,1.53,2.4,'coal',side)
        panel(p,7.158*s,1.68,4.265,.93,.8,'porch',side)
        box(q,s*6.63,2.77,6.164,.539,5.57,.357,'trim')
        box(q,s*2.99,2.581,6.197,5.88,5.11,.146,'paint')
        panel(q,s*3.06,3.111,6.302,5.47,.79,'porch')
        panel(q,s*3.06,1.188,6.307,5.44,.41,'band')
        for j in range(6):
            box(p,s*(.22+j*1.125),2.586,6.34,.076,5.11,.115,'rail')
            box(p,7.163*s,3.07,(j-2.5)*2.235,.16,6.145,.184,'paint')
        box(p,s*5.39,4.799,6.566,.56,.132,.23,'dusk')
        for z in (-5.51,5.51):
            box(p,s*7.18,3.07,z,.264,6.122,.234,'trim')
        window(q,3.58*s,4.01,-6.019,4.29,1.15,side=2,frame='rail',pairs=3)
    return m


def depot(offset,sawtooth):
    m=Kit('Loom' if sawtooth else 'Freight',offset,height=7.7,start=2.48,
          paint='#bd795b' if sawtooth else '#a2b8af',band='#37656d')
    h=m.h
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    slab(b,ring(0,0,14,12),-.45,h,'brick' if sawtooth else 'zinc')
    if sawtooth:
        # Three unequal pitches admit light from one side only.
        for k in range(3):
            l=-7+k*14/3
            r=l+14/3
            b.face([(l,h,-6),(l,h,6),(r,h+1.6,6),(r,h+1.6,-6)],'slate')
            b.face([(r,h,-6),(r,h+1.6,-6),(r,h+1.6,6),(r,h,6)],'porch')
            for s in (-1,1):
                b.face([(l,h,6*s),(r,h,6*s),(r,h+1.6,6*s)],'brick',(0,0,s))
                tube(q,[(l,h,6.068*s),(r,h+1.6,6.068*s)],.106,'concrete',5)
            box(q,r,h+1.6,0,.21,.14,12.36,'trim')
    else:
        slab(b,ring(0,0,14.51,12.51),h-.04,h+.356,'trim','slate','iron')
        for j in (-3.67,3.67):
            vent(q,j,h+.359,-1.8,3.11,2.61)
    for side in (-1,1):
        x=3.333*side
        panel(b,x,1.88,6.09,5.36,3.81,'grate')
        panel(q,x,2.931,6.189,4.76,.58,'porch')
        box(q,x,4.409,6.61,5.91,.211,1.62,'band')
        box(q,x,3.91,6.143,5.78,.327,.391,'rail')
        box(q,side*6.77,h/2,6.093,.41,h,.31,'concrete')
        for s in (-1,1):
            box(p,x+2.655*s,1.92,6.19,.138,3.85,.245,'iron')
            tube(p,[(x+s*2.4,5.701,6.16),(x+s*2.4,4.528,7.318)],.049,'coal',4)
            box(p,x+s*1.65,4.246,6.959,.754,.111,.19,'dusk')
        panel(q,7.08*side,4.85,0,10.33,1.41,'porch',1 if side>0 else 3)
        box(q,7.118*side,4.117,0,.48,.22,11.49,'concrete')
        for k in [-4,-2,0,2,4]:
            box(p,7.166*side,4.901,k,.153,1.64,.094,'trim')
        panel(q,x,4.68,-6.076,4.91,1.22,'porch',2)
        panel(q,x,1.24,-6.079,1.68,2.48,'accent',2)
        panel(q,x,6.41,6.076,5.53,1.01,'porch')
        box(p,x,5.834,6.178,5.83,.137,.383,'stone')
    box(q,0,h/2,6.093,.513,h,.31,'concrete')
    return m
