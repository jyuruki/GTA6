"""Backcountry, wetland and small-town buildings."""
from math import cos, sin, pi
from masonry import Kit, BASE as B, PITCH as H, ring, slab, box, panel, tube, window, gable, hipped, basin, vent


def frontdoor(m,x,z,y=0,color='accent',wide=1):
    b=m.layer(1)
    p=m.layer(0)
    w=1.24*wide
    box(b,x,y+1.18,z+.073,w+.35,2.34,.209,'trim')
    panel(b,x,y+1.12,z+.20,w,2.22,color)
    for s in (-1,1):
        box(p,x+s*w*.496,y+1.1,z+.215,.053,2.12,.077,'brass')
        panel(p,x+s*w*.207,y+.47,z+.242,w*.338,.69,'darkwood')
    window(p,x,y+1.52,z+.22,w*.67,.87,frame='lightwood',pairs=2,sill=False)
    tube(p,[(x+.39*wide,y+.915,z+.252),(x+.39*wide,y+.915,z+.374)],.063,'brass')
    box(p,x+.333*wide,y+.928,z+.38,.21,.054,.062,'brass')
    box(b,x,y+.08,z+.312,w+.37,.161,.79,'stone')


def cottage(offset,stilts=False,alpine=False):
    kind='Tern' if stilts else 'Cypress' if alpine else 'Laurel'
    floor=1.6 if stilts else 0
    h=3.8+floor
    m=Kit(kind,offset,height=h,start=2.52+floor,
          paint='#84bab3' if stilts else '#ac7957' if alpine else '#e7cc9f',
          band='#b1604b' if not alpine else '#375657')
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    front=4.58
    if stilts:
        # Piles and the stair are kept inside the surveyed footprint.
        for x in (-5.89,0,5.89):
            for z in (-5.11,5.41):
                box(b,x,.66,z,.44,1.54,.44,'wood')
                box(q,x,.24,z,.64,.69,.64,'concrete')
        slab(b,ring(0,0,14.1,12),1.39,1.6,'trim','wood','darkwood')
        for i in range(5):
            y=.314*(i+1)
            box(q,0,y*.5,6.05+.30*(4.5-i),2.26,y,.31,'wood')
            box(p,0,y,6.04+.30*(4.5-i),2.42,.065,.349,'lightwood')
        for s in (-1,1):
            tube(q,[(s*1.11,1.04,7.46),(s*1.11,2.54,6.01)],.067,'trim',5)
            box(q,s*1.11,.665,7.46,.115,1.07,.115,'trim')
            for j in (1,2,3):
                box(p,s*1.11,.77+.31*j,7.46-.30*j,.063,.91,.062,'paint')
    else:
        slab(b,ring(0,0,14,12),-.43,.16,'stone','linen')
    slab(b,ring(0,(front-6)*.5,14,front+6),floor if stilts else .16,h,'siding')
    c='zinc' if stilts else 'slate' if alpine else 'tile'
    if alpine:
        gable(b,0,h,-.71,14,10.58,2.31,c,'siding','darkwood')
        window(q,0,h+.78,4.597,1.57,.83,frame='darkwood',pairs=2)
        for s in (-1,1):
            tube(q,[(0,h+2.21,4.787),(s*6.84,h,4.787)],.106,'darkwood',4)
        box(q,-4.53,h+.94,-1.7,1.18,3.28,1.4,'brick')
        box(p,-4.53,h+2.63,-1.7,1.39,.23,1.62,'stone')
        for j in (-1,1):
            tube(p,[(-4.53,h+2.72,-1.7+j*.36),(-4.53,h+3.05,-1.7+j*.36)],.243,'clay',9)
    else:
        hipped(b,0,h+.18,-.71,15.21,11.81,1.54,c)
        tube(q,[(-3.4,h+1.714,-.71),(3.4,h+1.714,-.71)],.115,'trim',6)
    frontdoor(m,0,front,floor,'wood')
    for s in (-1,1):
        x=s*4.07
        window(q,x,floor+1.61,front+.017,2.54,1.46,pairs=3)
        panel(b,s*7.065,floor+1.65,-1.63,5.66,1.3,'porch',1 if s>0 else 3)
        box(q,s*7.126,floor+.94,-1.63,.302,.151,6.21,'trim')
        for j in (-1,1):
            box(q,s*7.137,floor+1.65,-1.63+j*1.24,.17,1.34,.107,'trim')
            box(p,x+j*1.665,floor+1.61,front+.09,.45,1.57,.21,'band')
            panel(p,x+j*1.665,floor+1.61,front+.217,.32,1.35,'grate')
            box(q,s*6.89,floor+(h-floor)/2,j*5.18-.71,.331,h-floor+.093,.35,'trim')
        window(q,x,floor+1.48,-6.04,1.64,1.48,side=2,pairs=2)
        box(q,3.92*s,floor+1.09,5.87,5.72,.134,.14,'trim')
        for k in range(14):
            box(p,s*(1.24+k*.403),floor+.602,5.859,.08,.82,.092,'trim')
        for u in (1.12,6.72):
            box(q,u*s,floor+1.47,5.87,.212,2.961,.201,'trim')
            tube(p,[(u*s,floor+2.24,5.875),((u+(1 if u<2 else -1)*.64)*s,floor+2.73,5.875)],.085,'band',4)
            box(p,u*s,floor+.65,5.87,.307,1.16,.312,'paint')
            box(p,u*s,floor+1.24,5.87,.378,.14,.376,'band')
        box(p,s*1.49,floor+2.01,front+.24,.16,.46,.22,'dusk')
        box(p,s*1.49,floor+2.27,front+.24,.24,.1,.27,'iron')
        basin(p,s*5.91,floor+.17,5.09,1.01)
    # Shed canopy is a single folded sheet with closed soffit.
    v0,v1=4.52,6.29
    y=floor+2.84
    for rise in (-.16,0):
        q.face([(-7.22,y+rise+.38,v0),(7.22,y+rise+.38,v0),(7.22,y+rise,v1),(-7.22,y+rise,v1)],
               'darkwood' if rise else c,(0,1 if not rise else -1,0))
    box(q,0,y-.075,v1,14.58,.191,.15,'trim')
    box(p,0,y-.201,v1-.067,14.43,.083,.163,'band')
    return m


def lodge(offset):
    m=Kit('Juniper',offset,levels=2,paint='#a5714d',band='#3d6255')
    h=m.h
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    slab(b,ring(0,0,14,12),-.41,B,'stone')
    slab(b,ring(0,0,14,12),B,h,'siding')
    gable(b,0,h,0,14,12,2.47,'slate','siding','darkwood',.58)
    box(b,-5.26,(h+2.33)/2,-.67,1.16,h+2.33,1.57,'brick')
    box(q,-5.26,h+2.45,-.67,1.34,.27,1.82,'stone')
    frontdoor(m,0,6,.028,'darkwood',1.17)
    box(q,0,2.73,6.77,6.72,.28,1.81,'darkwood')
    for s in (-1,1):
        window(q,4.92*s,1.63,6,2.44,1.41,pairs=3,frame='wood')
        box(q,s*2.79,1.41,7.34,.35,2.82,.35,'wood')
        tube(p,[(s*2.76,1.62,7.34),(s*1.94,2.63,7.34)],.13,'darkwood',4)
        basin(p,s*1.94,.02,6.65)
    tier=m.layer(1,'tier')
    hand=m.layer(0,'tier')
    for s in (-1,1):
        for i in (-4.37,0,4.37):
            panel(tier,i,B+1.65,s*6.083,2.28,1.54,'porch',0 if s>0 else 2)
            box(hand,i,B+1.65,s*6.156,.11,1.64,.17,'trim')
            box(hand,i,B+1.81,s*6.14,2.39,.105,.148,'trim')
            box(hand,i,B+.826,s*6.147,2.72,.14,.413,'darkwood')
        panel(tier,s*7.089,B+1.59,0,9.45,1.49,'porch',1 if s>0 else 3)
        box(hand,s*7.157,B+.81,0,.377,.128,10.32,'darkwood')
        for j in (-1,1):
            box(q,s*6.79,(B+h)*.5,j*5.85,.61,h-B,.56,'darkwood')
            box(hand,s*7.169,B+1.59,j*1.67,.14,1.61,.182,'darkwood')
    box(tier,0,B+.221,0,14.42,.21,12.61,'wood')
    window(q,0,h+.85,6.03,1.7,1.06,pairs=2,frame='darkwood')
    return m


def court(offset):
    """A compact stucco villa with a tiled roof and an arched loggia."""
    m=Kit('Olea',offset,height=4.2,start=2.67,paint='#ebb687',band='#57a791')
    h=m.h
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    slab(b,ring(0,-.8,14,10.4),-.4,h,'paint')
    hipped(b,0,h+.18,-.8,14.79,11.21,1.29,'tile')
    frontdoor(m,0,4.4,.134,'wood',1.22)
    slab(q,ring(0,5.19,14.08,1.74),-.07,.18,'concrete','linen')
    for s in (-1,1):
        window(q,s*4.31,1.59,4.41,2.34,1.62,pairs=2)
        window(q,s*4.72,1.54,-6.041,1.86,1.56,side=2,pairs=2)
        for z in (-3.41,1.55):
            window(q,s*7.027,1.63,z,2.49,1.46,side=1 if s>0 else 3,frame='linen',pairs=3)
        basin(p,s*2.73,.19,5.25,1.23)
        for i in (2.16,6.47):
            box(q,i*s,1.11,5.755,.51,2.2,.46,'trim')
            box(p,i*s,.345,5.755,.69,.37,.655,'band')
            box(p,i*s,1.987,5.755,.669,.22,.628,'band')
            box(q,i*s,2.735,5.755,.519,1.14,.531,'trim')
    for x in (-4.31,0,4.31):
        def arc(i):
            a=i*pi/12
            return (x+1.899*cos(a),2.09+1.01*sin(a))
        for i in range(12):
            a,c=arc(i),arc(i+1)
            q.face([(*a,6.014),(*a,5.5),(*c,5.5),(*c,6.014)],'linen')
            q.face([(*a,6.014),(a[0],3.32,6.014),(c[0],3.32,6.014),(*c,6.014)],'trim')
    box(q,0,3.439,5.13,13.91,.268,2.28,'trim')
    hipped(q,0,3.731,5.16,14.52,2.81,.38,'tile','band',.424)
    for x in (-3.2,3.2):
        panel(p,x,1.96,4.67,.41,.61,'dusk')
    return m
