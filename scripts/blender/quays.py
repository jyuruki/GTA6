"""Island Line waterfront kit. X points inland, +Y is up, Z runs along the quay."""
import os, sys
from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import TAU,clear,export,xyz,section
from terminal_detail import Fixture,slab,rect,plate

colors=dict(
    dark='#143d4d',main='#1b6071',green='#409286',blue='#76bfb0',mist='#b8d4bd',
    sky='#7099a2',haze='#96c4c1',plaster='#f6ddae',ivory='#fff2d1',shade='#d2bda0',
    gunmetal='#3b5259',paint='#f9e5be',bronze='#98684a',rope='#d2a36a',flint='#50656e',
    ring='#fa693a',gold='#f9b540',safety='#f6ca5d',copper='#c16f48',coral='#e27652',
    cedar='#bf865d',pine='#cb966f',oak='#be8557',plank='#ba8058',bleached='#c99465',
    caulk='#725040',piling='#775342',wet='#503d37',rail='#e7dfc1',wire='#a1b6ae',
    white='#fffada',foam='#ffdc9b',shadow='#17333c',led='#102733',moss='#72804d',
    stripe='#503628',dirt='#52332a')
timber=('cedar','pine','oak','bleached','cedar','plank','pine','oak','cedar','bleached','plank')


def kit(name,offset=(0,0,0)):
    return Fixture(name,offset,**colors)


def pilaster(p,x,z,stops,n=8):
    rows=[section(x,y,z,r,r,n) for y,r,_ in stops]
    p.loft(rows,lambda j,k:stops[j][2])


def pier_bay(name,length,drop=0,head=False):
    m=kit(name)
    b,t,d=m.layers
    slope=drop/length
    def level(x):
        return -slope*x
    def plank(x,z,w,h,depth,mat,cy,part=b):
        path=rect(x,z,w,depth)
        part.loft([[(i,level(i)+cy+v,k) for i,k in path] for v in (-h,0)],mat)
    # Adjacent boards meet at shared vertices. Filter the inset
    # joints with the cedar grain. No subpixel slits to open and close
    # when the camera moves, and no pairs of hidden internal faces.
    for side in [-1,1]:
        z=side*2.482
        b.face([(u,level(u)+y,z) for u,y in ((0,0),(length,0),(length,-.214),(0,-.214))],
               'wood',(0,0,side))
        u=.004 if side<0 else length-.004
        b.face([(u,level(u)+y,k) for k,y in ((-2.482,0),(2.482,0),(2.482,-.214),(-2.482,-.214))],
               'caulk',(side,0,0))
    b.face([(u,level(u)-.214,z) for u,z in rect(length*.5,0,length,4.964)],'caulk',(0,-1,0))
    count=round(length/.235)
    pitch=length/count
    for i in range(count):
        x=pitch*(i+.5)
        stripe=head and i in (2,3,10)
        col='safety' if stripe else timber[(i*7+3)%len(timber)]
        b.face([(u,level(u),v) for u,v in rect(x,0,pitch,4.964)],col,(0,1,0))
        if stripe:
            for k in range(-8,9):
                if k in (-8,8) and i!=10:continue
                d.face([(x+u,level(x+u)+.005,k*.291+v+u*.46)
                        for u,v in ((-.065,-.086),(-.065,.086),(.065,.086),(.065,-.086))],'stripe',(0,1,0))
        if i%2==1:
            for z in (-2.142,2.142):
                d.face([(x+.024*cos(j*pi/2),level(x)+.003,z+.024*sin(j*pi/2)) for j in range(4)],
                       'bronze',(0,1,0))
    for side in (-1,1):
        z=2.425*side
        plank(length/2,z,length-.008,.253,.169,'wood',-.058)
        plank(length/2,z,length-.006,.042,.196,'main',-.013,t)
        plank(length/2,z,length-.008,.173,.122,'dark',-.278)
        for i in range(2):
            x=(i+.158)*(length/2)
            y=level(x)
            if drop and i==1:continue
            pilaster(b,x,z,[(-2.18,.136,'wet'),(y-.462,.158,'piling'),(y+.174,.154,'dark'),
                            (y+.276,.161,'blue'),(y+.314,.166,'brass'),(y+.34,.137,'main')])
            t.pipe([(x,y+.134,z),(x,y+.181,z)],.167,'wire',10)
            d.pipe([(x,y+.337,z),(x,y+.39,z)],[.153,.031],'gunmetal',9)
            if side==1:plank(x,0,.21,.23,4.947,'wood',-.22)
        # White top rail with a narrow gold inlay and twin stainless lines.
        z=side*2.341
        n=round(length/1.43)
        for i in range(n+int(bool(drop))):
            x=.164+(length-.328)*i/n if drop else .164+length*i/n
            y=level(x)
            b.box((x,y+.562,z),(.096,1.17,.091),'main')
            t.box((x,y+.084,z),(.163,.157,.167),'green')
            d.box((x,y+.176,z),(.147,.036,.148),'gold')
        for h,r,col in ((1.142,.056,'rail'),(.757,.024,'wire'),(.382,.023,'wire')):
            part=b if h>1 else t
            part.pipe([(.018,h+level(.018),z),(length-.01,h+level(length-.01),z)],r,col,7)
    if head:
        b.box((.058,-.258,0),(.102,.343,4.969),'main')
        t.box((.018,-.144,0),(.051,.049,4.966),'safety')
        for side in (-1,1):
            b.box((.123,.558,.782*side),(.148,1.181,.147),'green')
            t.box((.123,1.145,.782*side),(.168,.137,.178),'gold')
            for y,r,col in ((1.141,.055,'rail'),(.772,.023,'wire'),(.373,.021,'wire')):
                t.pipe([(.135,y,.827*side),(.135,y,2.349*side)],r,col,6)
            # Hinged cleat and laminated rubber corner fender.
            b.box((-.026,-.288,side*2.203),(.131,.667,.291),'rubber')
            slab(t,.267,.061,side*1.314,.345,.116,.214,'gunmetal',.038)
            for x in (.22,.345):
                t.pipe([(x,.095,side*1.32),(x,.218,side*1.32)],.041,'metal',6)
            t.pipe([(.084,.242,side*1.32),(.451,.242,side*1.32)],[.049,.049],'metal',7)
    m.meta.update(length=length,drop=drop,width=5)
    return m.finish()


def bridge():
    # The plate retracts onto the pier. Its outside lip overlaps the
    # Daybreak threshold by 14 cm when the starboard gate is fully open.
    m=kit('PierBridge')
    b,t,d=m.layers
    rows=[(-.73,.032),(-.59,.068),(.213,.068),(.288,.026)]
    b.loft([[(x,.006,-.521),(x,.006,.521),(x,y,.521),(x,y,-.521)] for x,y in rows],'alloy')
    for i in range(9):
        t.box((-.529+i*.084,.073,0),(.037,.013,.969),'gunmetal')
    for s in (-1,1):
        b.box((-.183,.084,s*.519),(.888,.071,.047),'safety')
        t.box((.085,.131,s*.521),(.131,.053,.055),'dark')
        d.pipe([(.092,.134,.463*s),(.092,.134,.581*s)],.031,'metal',8)
    m.meta.update(travel=.882)
    return m.finish()


def arch():
    m=kit('QuayClock')
    b,t,d=m.layers
    for s in (-1,1):
        z=s*2.169
        slab(b,0,.137,z,.645,.288,.468,'dark',.09,2)
        slab(b,0,1.767,z,.331,3.234,.288,'main',.052,2)
        for u in (-1,1):
            t.box((u*.174,1.699,z),(.041,2.921,.059),'gold')
        for y in (.427,2.451):
            slab(t,0,y,z,.39,.118,.334,'green',.057)
        for y in (.49,2.514):
            slab(d,0,y,z,.385,.031,.321,'brass',.044)
        t.pipe([(0,2.195,z),(0,2.399,z*.97),(0,2.765,z*.763)],.065,'main',7)
        # Round boarding lamps at eye level.
        t.box((0,1.52,z*.92),(.25,.578,.132),'dark')
        for y,col in ((1.39,'white'),(1.602,'gold')):
            d.pipe([(.12,y,z*.922),(.155,y,z*.922)],.075,col,9)
    slab(b,0,3.178,0,.454,.92,4.506,'dark',.16,3)
    slab(b,0,3.691,0,.614,.122,4.896,'green',.173,3)
    slab(t,0,3.745,0,.68,.051,4.952,'gold',.142,3)
    slab(t,0,2.675,0,.549,.115,4.599,'green',.102,2)
    for s in (-1,1):
        b.box((.237*s,3.17,0),(.036,.754,4.114),'led')
        for z in (-2.112,2.112):
            for y in (2.882,3.421):
                d.pipe([(.231*s,y,z),(.262*s,y,z)],.032,'brass',6)
        t.box((0,2.602,s*1.179),(.234,.038,.764),'foam')
    m.meta.update(face=.273,baseline=3.17)
    return m.finish()

def rescue():
    m=kit('RingStation')
    b,t,d=m.layers
    # A conical life ring, four canvas bands, a cotton throw line
    # gathered between the bands, and a two-piece powder-coated hanger.
    for x in (-.175,.175):
        b.pipe([(x,.0,-.091),(x,1.34,-.091),(x,1.34,.038),(x,1.221,.07)],
               .027,'green',6)
        t.box((x,.116,-.017),(.083,.184,.223),'alloy')
    plate(b,0,1.244,-.074,.51,.306,.076,'dark',.059,3)
    b.box((0,1.482,-.079),(.052,.254,.074),'gold')
    b.box((0,1.481,-.079),(.257,.052,.077),'gold')
    def ring(a,r,y=.853):
        return (cos(a)*r,y+sin(a)*r)
    def section_at(angle):
        return [(*ring(angle,.343+.087*cos(TAU*j/8)),.08+.076*sin(TAU*j/8)) for j in range(8)]
    rows=[section_at(i*TAU/40) for i in range(41)]
    b.loft(rows,lambda i,j:'ivory' if i%10 in (4,5) else 'ring',False)
    path=[]
    for i in range(49):
        a=TAU*i/48
        path.append((*ring(a,.462+.065*cos(2*a)**2),.106))
    t.pipe(path,.014,'rope',5,False,axis=(0,0,1))
    for i in range(4):
        a=(i+.5)*pi/2
        d.pipe([(*ring(a,.405),.131),(*ring(a,.473),.113)],.023,'ivory',6)
    return m.finish()


def bell():
    m=kit('SeaLamp')
    b,t,d=m.layers
    pilaster(b,0,0,[(0,.159,'dark'),(.13,.168,'green'),(.19,.124,'main'),(.64,.12,'gold'),
        (.687,.117,'main'),(.788,.078,'main'),(2.954,.063,'dark'),
        (3.036,.178,'green'),(3.132,.182,'foam'),(3.563,.237,'dark'),
        (3.612,.308,'main'),(3.84,.084,'gold'),(3.936,.052,'main')],9)
    for i in range(5):
        a=i*TAU/5
        t.pipe([(.19*cos(a),3.117,.19*sin(a)),(.253*cos(a),3.579,.253*sin(a))],.016,'gunmetal',5)
    for y in (.16,.661,2.981):
        d.pipe([(0,y,0),(0,y+.031,0)],.142 if y!=.16 else .181,'brass',11)
    d.oval((0,3.968,0),(.058,.071,.058),'gold',8,4)
    m.meta.update(light=3.36)
    return m.finish()


def seat():
    m=kit('DeckChair')
    b,t,d=m.layers
    for s in (-1,1):
        x=.856*s
        b.pipe([(x,.024,.289),(x,.358,.205),(x,.383,.158),
               (x,.383,-.225),(x,.064,-.273)],.051,'dark',6)
        t.pipe([(x,.417,.25),(x,.612,.242),(x,.662,.195),
                (x,.662,-.259),(x,.776,-.331)],.036,'green',6)
        t.pipe([(x,.375,-.235),(x,.94,-.367)],.047,'dark',6)
        for z in (-.275,.285):
            d.box((x,.04,z),(.174,.068,.138),'main')
    for j in range(5):
        slab(b,0,.435,.243-j*.116,2.013,.076,.107,'cedar' if j%2 else 'pine',.036,2)
    for j in range(4):
        b.box((0,.526+j*.119,-.253-.027*j),(2.013,.109,.065),'plank' if j%2 else 'bleached')
        for x in (-.864,.864):
            d.pipe([(x,.526+j*.119,-.227-.027*j),(x,.526+j*.119,-.213-.027*j)],
                   .017,'bronze',6)
    return m.finish()


def walk():
    # One uninterrupted face per board. Tangent grain and variations
    # in the hue of the boards provide detail without elevated decals.
    m=kit('TimberWalk')
    b,t,d=m.layers
    for i in range(48):
        u=-6+i*.25
        for z,w in ((-2.389,.112),(2.389,.112),(0,4.666)):
            col=timber[(i*7+i//3)%len(timber)] if z==0 else 'wood'
            b.face([(x,0,v) for x,v in ((u,z-w/2),(u,z+w/2),(u+.25,z+w/2),(u+.25,z-w/2))],col,(0,1,0))
    for s in (-1,1):
        x=2.426*s
        b.box((0,-.085,x),(12,.143,.115),'wood')
        for i in range(12):
            u=-5.895+i
            for z in (-2.244,2.244):
                if z<0 and s<0 or z>0 and s>0:continue
                d.face([(u+.021*cos(j*pi/2),.004,z+.021*sin(j*pi/2)) for j in range(4)],'bronze',(0,1,0))
    m.meta.update(length=12,width=4.89)
    return m.finish()


def bathing_steps():
    """Boardwalk wings, 368 mm runs with caulked mitres and return rails."""
    m=kit('BathingSteps')
    b,t,d=m.layers
    length,width,inner=13.5,6.125,2.445
    run,rise,n=.368,.151,5
    rail_x,rail_z=3.892,3.116
    def top(path,y,mat):
        b.face([(x,y,z) for x,z in path],mat,(0,1,0))
    for s in [-1,1]:
        # Saw cuts aligned with the main walk. The dark gaps, edge
        # paint and the two bands of planking all share edges.
        for i in range(54):
            x=i*.25
            for a,c,mat in ((inner,inner+.057,'caulk'),(inner+.057,width-.176,timber[(i*7+i//3)%len(timber)]),
                            (width-.176,width-.072,'wood'),(width-.072,width,'safety')):
                top([(x,s*a),(x+.25,s*a),(x+.25,s*c),(x,s*c)],0,mat)
        for k in range(n):
            h=-k*rise
            lo=k*run
            side=s*(width+lo)
            # Facing boards run below the deck. Mitre both the tread
            # and its wear strip so the long noses meet only at an edge.
            b.face([(-lo,h,side),(length,h,side),(length,h-rise,side),(-lo,h-rise,side)],
                   'wood' if k<3 else 'wet',(0,0,s))
            b.face([(-lo,h,s*inner),(-lo,h,side),(-lo,h-rise,side),(-lo,h-rise,s*inner)],
                   'caulk' if k<3 else 'wet',(-1,0,0))
            for start,end,mat in [(0,.024,'caulk'),(.024,.168,timber[(k*5+4)%11]),
                                  (.168,.175,'wood'),(.175,run-.037,timber[(k*5+1)%11]),
                                  (run-.037,run,'safety' if k<3 else 'oak')]:
                a,c=lo+start,lo+end
                top([(-a,s*(width+a)),(length,s*(width+a)),(length,s*(width+c)),(-c,s*(width+c))],h-rise,mat)
                top([(-a,s*inner),(-c,s*inner),(-c,s*(width+c)),(-a,s*(width+a))],h-rise,mat)
            # Close the ends of the individual risers at the channel
            # and landward edge. A slanted cap would leave triangular gaps.
            b.face([(-lo,h-rise,s*inner),(-lo-run,h-rise,s*inner),(-lo-run,-.893,s*inner),(-lo,-.893,s*inner)],
                   'piling',(0,0,-s))
            end=s*(width+lo+run)
            b.face([(length,h-rise,side),(length,h-rise,end),(length,-.893,end),(length,-.893,side)],
                   'piling',(1,0,0))
            for i in range(9):
                u=-lo+.41+(length+lo-.82)*i/8
                v=s*(width+lo+.118)
                d.face([(u+.015*cos(j*pi/2),h-rise+.004,v+.015*sin(j*pi/2)) for j in range(4)],'gunmetal',(0,1,0))

        # Sloping handrails return into the deck at either end. Bronze
        # shoes sit on the centre of a tread, never on the stringer.
        for end in [False,True]:
            def pt(u,y):
                return (-u,y,s*rail_z) if end else (rail_x,y,s*(width+u))
            line=[(-.504,.036),(-.504,.803),(-.489,.847),(-.439,.884),(-.36,.89),
                  (-.158,.89),(1.594,.167),(1.637,.133),(1.656,.087),(1.656,-.736)]
            b.pipe([pt(u,y) for u,y in line],.038,'metal',9)
            t.pipe([pt(.552,-.298),pt(.552,.576)],.029,'green',8)
            for u,h in [(-.504,0),(.552,-2*rise),(1.656,-5*rise)]:
                x,_,z=pt(u,h)
                pilaster(t,x,z,[(h+.002,.108,'bronze'),(h+.03,.108,'main'),
                                (h+.053,.065,'green'),(h+.106,.056,'brass'),(h+.13,.054,'brass')],10)
            for u,h in [(-.207,.89),(.911,.451)]:
                du=.064
                t.pipe([pt(u-du,h+du*.412 if u>0 else h),pt(u+du,h-du*.412 if u>0 else h)],.043,'gold',8)
    m.meta.update(length=length,width=width,inside=inner,run=run,rise=rise,count=n,rail=[rail_x,rail_z])
    return m.finish()


def payphone():
    m=kit('TicketMachine')
    b,t,d=m.layers
    slab(b,0,.064,0,.85,.128,.681,'dark',.089,3)
    b.loft([[(x,y,z) for x,z in rect(0,k,w,r,.067,2)] for y,k,w,r in
            ((.102,0,.699,.495),(.977,0,.734,.498),(1.13,.046,.775,.627),
             (1.204,.087,.775,.604),(1.886,-.024,.768,.374),(2.026,-.036,.774,.44))],
           lambda i,j:('main','dark','green','main','green')[i])
    plate(b,0,1.519,.326,.643,.489,.044,'dark',.046,3)
    plate(t,0,1.519,.36,.578,.414,.033,'led',.021,2)
    plate(t,0,1.037,.351,.489,.176,.071,'alloy',.029,2)
    t.box((0,1.057,.389),(.402,.062,.022),'ink')
    d.box((.017,1.049,.431),(.238,.014,.069),'white')
    for j in range(3):
        t.box((-.021,1.641-j*.102,.381),(.427,.052,.012),'aqua' if j==1 else 'teal')
        d.box((-.147,1.643-j*.102,.394),(.138,.017,.008),'sky' if j==1 else 'water')
        d.box((.116,1.643-j*.102,.394),(.083,.017,.008),'white')
    t.box((0,1.934,.193),(.361,.053,.043),'gold')
    for s in (-1,1):
        b.box((s*.346,.722,0),(.045,1.158,.242),'gold')
    return m.finish()


def hall():
    # A sea-green ticket office with a curved cornice, a row of public
    # windows, metal mullions, luggage niches and protected waiting area.
    m=kit('IslandHall')
    b,t,d=m.layers
    slab(b,0,.496,0,11.002,.991,16.837,'shade',.811,4)
    slab(b,0,2.271,0,10.864,2.735,16.69,'glass',.74,4)
    slab(b,0,4.078,0,11.065,1.335,16.858,'plaster',.89,4)
    for h,r,col in ((.844,11.128,'dark'),(3.428,11.15,'blue'),(4.776,11.313,'coral')):
        slab(t,0,h,0,r,.149,16.94,col,.923,4)
    slab(b,3.86,5.026,0,16.64,.401,18.86,'green',1.57,5)
    slab(b,3.86,5.32,0,16.843,.186,19.08,'plaster',1.65,5)
    slab(t,3.861,5.456,0,16.91,.082,19.16,'blue',1.68,5)
    # A shaded rooftop lantern, proportioned to be visible across the road.
    slab(b,-.732,6.213,0,7.538,1.585,10.221,'plaster',1.3,5)
    slab(b,-.732,7.044,0,7.744,.134,10.382,'main',1.369,4)
    for h in (5.981,6.227,6.473):
        slab(t,-.714,h,0,7.676,.149,10.33,'main',1.31,4)
    for s in (-1,1):
        for j in range(7):
            z=s*(.592+1.153*j)
            x=5.443 if j<6 else 5.345
            b.box((x,2.212,z),(.195,2.389,.112),'ivory')
            t.box((-x,2.178,z),(.167,2.51,.119),'paint')
            d.box((x+.101,2.287,z),(.032,2.33,.035),'brass')
        for j in range(-3,4):
            b.box((j*1.424,2.249,s*8.333),(.144,2.613,.112),'plaster')
            t.box((j*1.424,4.117,s*8.513),(.832,.537,.126),'dark')
            for k in range(3):
                d.box((j*1.424,3.966+.161*k,s*8.599),(.762,.037,.107),'green')
        for i in range(2):
            z=s*(2.331+2.31*i)
            b.box((5.592,1.135,z),(.616,.139,2.167),'green')
            t.box((5.533,2.862,z),(.174,.695,2.056),'sky')
            t.box((5.531,1.471,z),(.124,.563,.958),'haze')
            plate(t,5.623,1.06,z+.63,.398,.632,.114,'dark',.028,1)
            d.box((5.712,1.286,z+.639),(.149,.231,.16),'metal')
            d.box((5.826,1.293,z+.645),(.092,.163,.105),'led')
            d.box((5.984,1.132,z),(.181,.081,2.055),'brass')
        # The outer corners carry the roof load without obstructing the walkway.
        x,z=10.513,s*8.113
        pilaster(b,x,z,[(.088,.181,'dark'),(.441,.186,'green'),(.495,.16,'main'),
                        (4.41,.161,'main'),(4.811,.41,'gold')],10)
        if s>0:t.pipe([(x,4.643,z),(x,4.643,-z)],.048,'green',7)
        for i in range(4):
            v=s*(.981+i*1.976)
            t.box((8.186,4.782,v),(2.473,.072,.288),'foam')
        for i in range(6):
            v=s*(.347+i*.091)
            d.box((5.629,1.385,v),(.033,.395,.015),'bronze')
    # Recessed service door.
    b.box((5.584,1.65,0),(.125,3.194,1.358),'green')
    t.box((5.658,1.753,0),(.051,2.462,1.034),'sky')
    t.box((5.731,1.347,-.356),(.081,.593,.052),'brass')
    m.meta.update(claim=5.922,height=7.119)
    return m.finish()

def canopy():
    m=kit('DuneShelter')
    b,t,d=m.layers
    for s in (-1,1):
        x=s*2.84
        for z in (-1.154,1.139):
            b.box((x,1.35,z),(.135,2.73,.136),'main')
            t.box((x,.173,z),(.242,.348,.24),'green')
            t.pipe([(x,2.052,z),(x*.777,2.612,z)],.059,'brass',6)
            d.box((x,.396,z),(.212,.088,.209),'gold')
    slab(b,0,2.683,0,6.964,.187,3.671,'green',.517,4)
    slab(t,0,2.786,0,7.067,.067,3.784,'ivory',.525,4)
    b.loft([[(x,h,z) for x,z in rect(0,0,w,d,.521,3)]
            for h,w,d in ((2.809,6.999,3.709),(3.231,5.906,1.842),(3.286,5.425,.769))],'main',False)
    for i in range(11):
        x=(i-5)*.491
        t.box((x,1.704,-1.254),(.041,1.812,.114),'rail')
    for h in (.818,2.47):
        t.box((0,h,-1.257),(5.794,.136,.13),'gold')
    plate(b,0,1.639,-1.176,4.164,1.283,.103,'dark',.113,3)
    for x in (-1.556,1.556):
        t.box((x,2.564,.563),(1.471,.076,.288),'foam')
    m.meta.update(face=-1.114,baseline=1.64)
    return m.finish()


def install(models):
    # The game reuses the same pieces at all three ports. Assemble one
    # complete pier for the artist and park the other bits on dry land.
    folder=bpy.data.collections.new('Pelican Pier   /   Assembly')
    bpy.context.scene.collection.children.link(folder)
    used=set()
    def deploy(key,x,y,z,angle=0):
        model=models[key]
        for source in model.objects:
            if key not in used:
                obj=source
            else:
                obj=source.copy()
                folder.objects.link(obj)
            obj.location=xyz((x,y,z))
            obj.rotation_euler.z=-angle
        used.add(key)
    for i,key in enumerate(('QuayHead','QuayBay','QuayBay','QuaySlope')):
        deploy(key,6*i,.66,0)
    deploy('PierBridge',0,.66,0)
    deploy('QuayClock',6.42,.66,0)
    deploy('RingStation',3.96,.66,-2.139)
    deploy('DeckChair',11.48,.66,1.91,pi)
    deploy('DeckChair',15.12,.66,1.91,pi)
    deploy('RingStation',16.61,.66,2.144,pi)
    deploy('SeaLamp',9.611,.66,-2.121)
    deploy('SeaLamp',17.549,.66,-2.121)
    deploy('TimberWalk',31,.09,0)
    deploy('TimberWalk',43,.09,0)
    deploy('BathingSteps',25,.09,0)
    deploy('IslandHall',56.1,0,1.715,pi)
    deploy('DuneShelter',33.43,.088,4.614,pi)
    deploy('TicketMachine',8.654,.66,-1.9)
    deploy('QuayLong',33,.66,-8.6)
    leaf=models['PierBridge']
    for ob in leaf.objects:
        for k,t in ((1,1),(41,0),(84,0),(124,1)):
            ob.location.x=t*leaf.meta['travel']
            ob.keyframe_insert('location',frame=k)
    scene=bpy.context.scene
    scene.frame_start=1
    scene.frame_end=124
    scene.frame_set(64)
    scene.render.fps=30
    for m in bpy.data.materials:
        if not m.use_nodes:continue
        bs=m.node_tree.nodes['Principled BSDF'].inputs
        key=m.name.split(' / ')[-1]
        if key in ('foam','white','aqua'):
            bs['Emission Color'].default_value=m.diffuse_color
            bs['Emission Strength'].default_value=2.9
        if key in ('glass','sky','haze','wire','brass','metal'):
            bs['Roughness'].default_value=.175
            bs['Metallic'].default_value=.61
        if key in ('main','dark','gold','ivory','blue','rail'):
            bs['Coat Weight'].default_value=.48
            bs['Coat Roughness'].default_value=.236
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.region_3d.view_location=xyz((6.812,1.185,0))
            v.region_3d.view_distance=15.761
            v.region_3d.view_rotation=Vector(xyz((.759,-.443,-.51))).to_track_quat('-Z','Y')


def build():
    clear()
    pieces=[pier_bay('QuayHead',6,0,True),pier_bay('QuayBay',6),pier_bay('QuayLong',8),
            pier_bay('QuaySlope',7,.57),arch(),bridge(),bell(),rescue(),seat(),walk(),payphone(),hall(),canopy(),bathing_steps()]
    export(pieces,'studio-quays.js')
    install({m.key:m for m in pieces})
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-quays.blend'),compress=True)


if __name__=='__main__':
    build()
