"""Towers, hotels and walk-up apartments. The lobby is optional.

A shop can sit below any upper assembly on its own surveyed five walls.
The linked tier contains relief only. The continuous inner skin is visible
at every distance, so removing balconies never opens a hole in the wall.
"""
from math import sin, cos, pi
from masonry import Kit, BASE as B, PITCH as H, ring, slab, box, panel, tube, window, vent, basin, plant


def lobby(model,hotel=False):
    shell=model.layer(2,'lobby')
    middle=model.layer(1,'lobby')
    detail=model.layer(0,'lobby')
    slab(shell,ring(0,0,14,12),-.35,B,['paint','render','shop','render'])
    box(middle,0,1.5,6.14,3.52,2.92,.31,'coal')
    for s in (-1,1):
        x=s*3.5
        panel(middle,7.086*s,1.65,0,10.4,2.43,'shop',1 if s>0 else 3)
        box(middle,6.67*s,1.63,6.12,.74,3.418,.55,'trim')
        panel(middle,x,1.68,-6.065,5.26,2.03,'porch',2)
        box(detail,s*1.678,1.45,6.34,.094,2.78,.13,'brass')
        panel(detail,s*.79,1.34,6.334,1.46,2.46,'porch')
        tube(detail,[(s*.25,.94,6.39),(s*.25,.97,6.51),
                     (s*.25,1.62,6.51),(s*.25,1.65,6.39)],.036,'brass')
        for j in (-1,1):
            box(detail,x+j*1.02,1.59,6.12,.115,3.17,.17,'iron')
            box(detail,s*7.152,1.58,j*2.34,.16,2.7,.12,'iron')
        box(detail,s*4.71,1.74,6.167,.15,.88,.13,'dusk')
        if hotel:
            basin(detail,s*2.27,.13,6.39,1.12)
        else:
            plant(detail,s*4.36,.10,6.51)
    panel(middle,0,1.48,-6.078,1.51,2.83,'accent',2)
    box(middle,0,.105,6.13,13.28,.21,.47,'concrete')
    box(middle,0,2.95,6.975,7.76,.26,2.81,'band',.53)
    box(detail,0,2.793,6.975,7.57,.061,2.71,'accent',.5)
    box(detail,0,2.72,7.768,5.5,.094,.14,'dusk')
    box(detail,0,2.594,6.135,13.28,.12,.18,'brass')
    box(detail,0,2.195,6.146,13.28,.055,.115,'iron')
    for j in range(-2,3):
        panel(detail,j*1.33,2.94,8.418,1.21,.09,'neon')


def roof(m,h,shape=0):
    p=m.layer(2)
    q=m.layer(1)
    a=m.layer(0)
    slab(p,ring(0,0,14.42,12.44,.49),h-.061,h+.29,'trim','slate','accent')
    variant=shape%4
    if variant==0:
        slab(p,ring(-.67,0,9.5,8.0,.89),h+.24,h+1.55,
             ['grate','paint']*4,'concrete')
        box(p,-2.51,h+2.1,-.44,4.66,1.15,5.3,'paint')
        box(q,-2.51,h+2.813,-.44,5.34,.28,6,'band')
        for dx in range(4):
            rod=(-3.71+.84*dx)
            box(q,rod,h+3.31,.42,.32,1.11,1.54,'trim')
        for x in (-1.3,-3.72):
            tube(a,[(x,h+3,0),(x,h+4.63,0),(x,h+7.02 if x<-3 else h+5.78,0)],[.14,.09,.033],'iron')
    elif variant==1:
        slab(p,ring(0,0,9.42,8.25,.85),h+.26,h+1.69,'paint','concrete')
        slab(q,ring(0,0,9.78,8.57,.86),h+1.68,h+1.87,'band','slate','accent')
        for s in (-1,1):
            panel(q,0,h+.98,s*4.171,6.22,.84,'grate',0 if s>0 else 2)
    elif variant==2:
        box(q,2.28,h+.96,-.69,3.26,1.49,4.03,'paint',.34)
        box(q,2.28,h+1.75,-.69,3.38,.18,4.27,'trim',.4)
        for x in (-5.22,-2.95,-.68):
            vent(a,x,h+.32,-.55)
    else:
        # Eyebrow stair tower, with two lit fins on the ocean side.
        box(p,-3.99,h+.98,2.64,4.79,1.54,4.92,'paint',.78)
        box(q,-3.99,h+1.84,2.64,5.28,.265,5.34,'trim',.94)
        for x in (1.74,4.19):
            vent(a,x,h+.32,-1.55)
    for s in (-1,1):
        box(q,0,h+.425,s*5.93,13.86,.42,.21,'paint')
        box(q,s*6.87,h+.425,0,.19,.42,11.61,'paint')
        box(a,0,h+.66,s*5.93,14.1,.085,.29,'trim')
        box(a,s*6.87,h+.66,0,.29,.085,11.55,'trim')


def tower(offset,curved=False):
    # The corner radius is in the mesh, giving the reflected horizon
    # a turn away from the adjacent face instead of a ninety-degree jump.
    m=Kit('Mariner' if curved else 'Meridian',offset,levels=7 if curved else 8,
          paint='#a9c6bd' if curved else '#d9c5a5',band='#538584' if curved else '#bb835c')
    h=m.h
    p=m.layer(2)
    q=m.layer(1)
    a=m.layer(0)
    lobby(m)
    if curved:
        shape=[]
        for i,(x,z) in enumerate(((-5.2,-4.2),(5.2,-4.2),(5.2,4.2),(-5.2,4.2))):
            for k in range(4):
                th=pi+(i+k/3)*pi*.5
                shape.append((x+cos(th)*1.8,z+sin(th)*1.8))
        slab(p,shape,B,h,'mirror',None,'accent')
        slab(q,ring(0,0,14.17,12.18,.86),B-.057,B+.37,'band','trim','accent')
        for s in (-1,1):
            box(p,s*4.62,(B+h)*.5+.48,0,1.12,h-B+1.045,12.53,'paint')
            for j in (-1,1):
                box(q,s*4.60,h*.5+1.66,j*6.318,.23,h-B+.59,.16,'band')
                panel(a,s*4.6,h*.5+1.66,j*6.425,.11,h-B+.59,'neon',0 if j>0 else 2)
        for x in (-1.75,1.75):
            box(q,x,(B+h)/2,-6.13,.23,h-B+.094,.41,'iron')
        bands=m.layer(1,'tier')
        slab(bands,[(x*1.055,z*1.065) for x,z in shape],B+.04,B+.24,'trim','linen','accent')
        box(m.layer(0,'tier'),0,B+.33,6.23,8.7,.19,.58,'band')
    else:
        slab(p,ring(0,0,14,12,.86),B,h,['glass','trim']*4,None,'accent')
        for s in (-1,1):
            # Stone piers remain in the far silhouette.
            box(p,s*4.63,(h+B)/2,0,1.02,h-B+.064,12.92,'paint')
            box(q,s*4.63,(h+B)/2+.16,6.558,.47,h-B+.42,.21,'band')
            box(q,s*7.14,(h+B)/2,0,.34,h-B+.06,1.35,'paint')
            for j in (-1,1):
                for i in (1.21,3.17):
                    box(q,s*i,(h+B)/2,j*6.112,.13,h-B+.082,.28,'trim')
                panel(a,s*4.63,(h+B)/2,j*6.69,.085,h-B-.18,'dusk',0 if j>0 else 2)
                box(a,s*7.09,(h+B)/2,j*2.89,.29,h-B+.083,.16,'rail')
        band=m.layer(1,'tier')
        box(band,0,B+.19,0,14.4,.32,12.47,'accent',.77)
        band=m.layer(0,'tier')
        box(band,0,B+.427,6.107,12.33,.138,.40,'trim')
        for j in (-1,1):
            box(band,j*7.105,B+.427,0,.37,.138,10.42,'trim')
    roof(m,h,1 if curved else 0)
    return m


def walkup(offset,style):
    deco=style in ('Crescent','Breakwater')
    porch=style in ('Alameda','Breakwater')
    palace=style=='Crescent'
    paint,band={'Crescent':('#f3b399','#51afaa'),'Breakwater':('#a3c8c3','#ed9d7a'),
                'Alameda':('#dfa17c','#a44833'),'Houseboat':('#d3cab3','#436374')}[style]
    m=Kit(style,offset,levels=5 if deco else 3,paint=paint,band=band)
    h=m.h
    lobby(m,deco)
    p=m.layer(2)
    q=m.layer(1)
    a=m.layer(0)
    # Glazing and infill share edges. The first course is a full lintel.
    wall='mirror' if palace else 'glaze' if deco else 'render'
    slab(p,ring(0,0,14,12,.68 if deco else 0),B,h,
         [wall,'paint']*4 if deco else ['siding' if porch else 'brick',wall,'render',wall],None,'shade')
    slab(q,ring(0,0,14.31,12.27,.74 if deco else 0),B-.038,B+.48,'trim','accent','trim')
    tier=m.layer(1,'tier')
    hand=m.layer(0,'tier')
    if deco:
        # Nautical, fluted corner stair with inset illuminated grooves.
        sign=-1 if palace else 1
        x=4.78*sign
        box(p,x,(h+B)*.5+.75,6.17,2.18,h-B+1.56,1.52,'paint',.44)
        for i in (-1,0,1):
            top=h+2.58-abs(i)*.57
            box(q,x+i*.446,(top+B)*.5,6.972,.234,top-B+.072,.38,'band')
            panel(a,x+i*.446,(top+B)*.5,7.183,.118,top-B-.32,'neon')
        for j in (-1,1):
            box(q,6.97*j,(B+h)*.5,-3.28,.68,h-B+.052,1.56,'paint')
            window(hand,7.33*j,B+1.84,-3.28,.91,.91,side=1 if j>0 else 3,sill=False,frame='band')
        for j in (-1,1):
            box(tier,7.114*j,B+.61,0,.63,.29,10.9,'trim')
            box(hand,7.15*j,B+2.83,0,.55,.11,10.74,'band')
        box(tier,0,B+.55,-6.16,13.14,.24,.56,'trim')
        if palace:
            box(tier,0,B+.31,6.28,13.12,.23,.86,'trim')
            box(tier,0,B+.51,6.25,13.16,.128,.77,'band')
        else:
            for cx in (-4.86,-1.78,1.19):
                window(hand,cx,B+1.83,6.04,2.23,1.95,pairs=2,frame='trim',sill=False)
    else:
        box(tier,0,B+.42,6.12,14.31,.26,.51,'trim')
        for j in (-1,1):
            box(q,j*6.69,(B+h)/2,6.12,.57,h-B+.052,.52,'trim')
            panel(tier,7.084*j,B+1.88,0,9.77,1.46,'porch',1 if j>0 else 3)
            box(hand,7.15*j,B+1.07,0,.38,.137,9.87,'trim')
            box(hand,7.13*j,B+1.93,0,.18,1.71,.165,'trim')
            for x in (-4.88,-1.67,1.67,4.88):
                if j==1:
                    window(tier,x,B+1.89,6.02,2.12,1.83 if porch else 1.47,
                           material='porch',pairs=2,sill=not porch)
                else:
                    panel(tier,x,B+1.88,-6.084,1.98,1.40,'porch',2)
                    box(hand,x,B+1.10,-6.14,2.18,.12,.34,'trim')
                if j==1 and not porch:
                    for s in (-1,1):
                        box(hand,x+s*1.33,B+1.89,6.13,.28,1.456,.17,'accent')
    if porch:
        u=-.98 if deco else 0
        w=9.37 if deco else 12.68
        # Stand-off metal railings and cantilevered floors, linked vertically.
        box(tier,u,B+.46,6.69,w,.22,1.57,'trim',.22)
        box(tier,u,B+1.52,7.381,w-.12,.11,.136,'band')
        box(hand,u,B+.764,7.362,w-.14,.093,.116,'iron')
        for s in (-1,1):
            box(hand,u+s*(w*.5-.13),B+1.51,6.74,.12,.108,1.34,'band')
        for i in range(15):
            box(hand,u+(i/14-.5)*(w-.26),B+1.04,7.364,.066,1.031,.084,'iron')
    roof(m,h,3 if deco else 2)
    return m
