"""Lantern Key, a limestone cay with a working coastal light and public gallery."""
import sys,os
from pathlib import Path
from math import pi,sin,cos,hypot
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import TAU,section,xyz,export,clear
from quays import kit,slab,pilaster

base=2.16
origin=(85.,-4.5)
step=.172
count=72
pitch=.0571
first=pi+.54
top=first+count*pitch
last=top+.96
inside=5.314
outside=7.894
rim=base+count*step
new=dict(chalk='#efe3ca',terracotta='#b44931',signal='#d65639',heat='#ed7857',
         ash='#bbab8c',louvre='#36666b',wash='#dac39b',shade='#afa085',oxidized='#448682',
         seam='#2b5659',mist='#74a39c',copper='#af885e',lens='#ffc95a',prism='#ffffd1',
         granite='#b9a581',wharf='#b78b66',marble='#e2caa6',trap='#9a7d65',
         brine='#836e5c',slate='#5c5d53',almond='#c4ab86',iron='#445659',
         coquina='#cfb787',sand='#edc993',flax='#dfb97e',sage='#afac6d',brush='#a6a16a',
         grass='#93925c',lime='#b3ac73',gilt='#e19e54',drift='#c4976c')


def site(name):
    m=kit(name)
    m.palette.update(new)
    return m


def point(t,h,r):
    return (r*cos(t),h,r*sin(t))


def face(p,t,r,w,y,h,c,depth=.04):
    def corners(z):
        return [(z*cos(t)-s*sin(t),height,z*sin(t)+s*cos(t))
                for s,height in [(-w/2,y-h/2),(-w/2,y+h/2),(w/2,y+h/2),(w/2,y-h/2)]]
    p.loft([corners(r-depth*.5),corners(r+depth*.5)],c)


def course(p,s0,s1,r0,r1,y0,y1,c,cover=True):
    # A solid, wedge-shaped stone. Leave just the inner risers in the
    # stair run. Coincident end caps would fight on vertical silhouettes.
    points=[point(t,y,r) for y in [y0,y1] for t,r in
            [(s0,r0),(s0,r1),(s1,r1),(s1,r0)]]
    for ids in [(0,1,2,3),(7,6,5,4),(1,5,6,2),(0,3,7,4)]:
        p.face([points[i] for i in ids],c)
    if cover:
        p.face([points[i] for i in (4,5,1,0)],c)
        p.face([points[i] for i in (3,2,6,7)],c)


def rock():
    m=site('LanternKey')
    ground,coast,detail=m.layers
    # The intertidal edge is a closed ring at the game's exact sea
    # plane. Everything inward of the pale wash supports a pedestrian.
    rings=[]
    sections=88
    profile=[(.196,base),(.315,1.996),(.448,1.747),(.583,1.311),(.682,.831),
             (.766,.41),(.847,.126),(.901,.073),(.949,.049),(.987,.016),(1,-.62),(1.045,-1.41)]
    for r,h in profile:
        row=[]
        for i in range(sections):
            a=TAU*i/sections
            f=.071*sin(a*3+.37)+.047*cos(a*4-.302)+.037*cos(a*9)+.015*sin(a*17)
            west=max(0,-cos(a))**14
            f*=1-west*.937
            amp=1+f*r
            x=r*amp*cos(a)*(62.2-3.1*cos(a))
            z=r*amp*sin(a)*(74.2+5.94*sin(a))+.074*x*r*(1-west)
            lift=(.133*sin(a*3+.44)+.089*cos(a*5)+.094*sin(a))*max(0,1-abs(r-.53)*3.48)
            row.append((x,h+lift,z))
        rings.append(row)
    for i,q in enumerate(rings[0]):
        ground.face([(0,base,0),q,rings[0][i-1]],'lime',(0,1,0))
    for j,(inner,outer) in enumerate(zip(rings,rings[1:])):
        for i,v in enumerate(outer):
            # Explicit triangles give the depth solver the exact rendered plane.
            a=TAU*i/sections
            shade=int((sin(a*5.2)+cos(a*7.14))*1.01)
            if j<2:col='lime' if shade>=0 else 'grass'
            elif j<4:col='brush' if shade<0 else 'sage'
            elif j==4:col='flax' if shade<0 else 'coquina'
            elif j<8:col='sand'
            elif j==8:col='flax'
            else:col='coquina' if j==9 else 'brine'
            for tri in [(inner[i-1],outer[i-1],v),(inner[i-1],v,inner[i])]:
                ground.face(tri,col,(0,1,0))
    m.meta.update(origin=origin,shore=[[x,z] for x,y,z in rings[9]],peak=base)
    return m.finish()


def stairs(m):
    b,t,d=m.layers
    for i in range(count):
        a=first+i*pitch
        h=base+step*(i+1)
        course(b,a,a+pitch,inside,outside,h-.289,h,'marble' if i%3 else 'chalk',False)
        # Only the exposed portion of the riser is a front face.
        b.face([point(a,y,r) for y,r in [(h,inside),(h,outside),(h-step,outside),(h-step,inside)]],'almond')
        if i==0:
            b.face([point(a,y,r) for y,r in [(h-step,inside),(h-step,outside),(h-.289,outside),(h-.289,inside)]],'ash')
        t.face([point(theta,h+.004,r) for theta,r in
                [(a+.003,inside+.118),(a+.003,outside-.118),
                 (a+.011,outside-.118),(a+.011,inside+.118)]],'granite',(0,1,0))
        if i%4==2:
            # Alternate buttresses with sight lines through to the shaft.
            r=outside-.398
            b.pipe([point(a,base-.157,r),point(a,h-.101,r)],.137,'iron',7)
            t.pipe([point(a,base-.156,r),point(a,base+.404,r)],[.24,.217],'ash',8)
            b.pipe([point(a,h-.233,inside),point(a,h-.233,outside-.08)],.139,'seam',6)
            if h>base+1.5:
                t.pipe([point(a,h-1.495,r),point(a,h-.29,inside+.28)],.079,'iron',6)
                t.pipe([point(a,h-1.3,r),point(a+pitch*2,h-.023,r)],.059,'oxidized',5)
    # A sector of level gallery adjoins the last tread, with a view
    # down the bay. There is one height at every walkable plan coordinate.
    for i in range(16):
        a=top+i*.06
        course(b,a,a+.06,inside,outside,rim-.46,rim,'chalk',False)
        if i%4==1:
            b.pipe([point(a,base-.08,outside-.428),point(a,rim-.215,outside-.428)],.184,'oxidized',8)
            t.pipe([point(a,rim-1.697,outside-.444),point(a,rim-.448,inside+.24)],.138,'main',7)
        for r in [inside,outside]:
            t.pipe([point(a,rim-.361,r),point(a+.06,rim-.361,r)],.063,'oxidized',5,False)
    for a in (top,last):
        b.face([point(a,y,r) for y,r in [(rim,inside),(rim,outside),(rim-.46,outside),(rim-.46,inside)]],'wash')
    for r in (inside+.046,outside-.046):
        path=[(first+i*pitch,base+step*i) for i in range(0,count+1,2)]
        path.extend((top+i*.12,rim) for i in range(1,9))
        for i,(a,y) in enumerate(path):
            b.pipe([point(a,y-.013,r),point(a,y+1.169,r)],.043,'seam',6)
            if i%6==0:
                t.pipe([point(a,y+1.115,r),point(a,y+1.285,r)],.077,'foam',8)
                d.pipe([point(a,y+1.286,r),point(a,y+1.34,r)],[.102,.021],'main',8)
            if i%2==1 and r>6:
                d.pipe([point(a,y+.148,r),point(a,y+.249,r)],.068,'gold',6)
        for h,radius,part,col in [(1.162,.057,b,'main'),(.733,.028,t,'oxidized'),(.388,.028,t,'oxidized')]:
            part.pipe([point(a,y+h,r) for a,y in path],radius,col,7,axis=(0,1,0))
    for h in (.364,.721,1.158):
        b.pipe([point(last,rim+h,r) for r in (inside+.037,outside-.037)],.049,'main',7)
    m.meta.update(first=first,pitch=pitch,count=count,inside=inside,outside=outside,
                  top=top,last=last,base=base,rise=step,rim=rim)


def tower():
    m=site('BeaconHouse')
    b,t,d=m.layers
    pilaster(b,0,0,[(-.029,5.19,'brine'),(2.264,5.16,'terracotta'),(2.545,5.081,'chalk'),
        (2.721,5.125,'ash'),(2.884,4.995,'chalk'),(5.987,4.641,'signal'),
        (8.428,4.37,'chalk'),(11.801,3.987,'signal'),(14.171,3.734,'chalk'),
        (14.578,3.679,'terracotta'),(14.716,3.671,'chalk'),(15.126,3.608,'wash'),
        (15.621,3.927,'iron'),(15.701,4.033,'chalk'),(15.994,4.048,'main'),
        (16.087,4.052,'seam'),(16.136,2.477,'chalk'),(16.575,2.388,'main'),
        (16.783,2.295,'glass'),(20.337,2.295,'main'),(20.542,2.6,'oxidized'),
        (20.627,2.774,'seam'),(20.75,2.741,'oxidized'),(21.362,2.316,'oxidized'),
        (21.916,1.525,'main'),(22.197,.746,'seam'),(22.354,.366,'copper'),
        (22.812,.169,'main'),(23.762,.037,'main')],36)
    # A dark octagonal lantern room with brass uprights, two handrails
    # on the service catwalk, and a standing-seam verdigris dome.
    for i in range(18):
        a=TAU*i/18
        b.pipe([point(a,16.648,2.3),point(a,20.491,2.3)],.069,'iron',6)
        b.pipe([point(a,16.055,3.905),point(a,17.13,3.905)],.042,'main',6)
        for h in (16.56,17.122):
            t.pipe([point(a,h,3.901),point(a+TAU/18,h,3.901)],.037,'rail',5,False)
        d.pipe([point(a,h,w) for h,w in ((20.756,2.748),(21.362,2.339),
                                               (21.916,1.536),(22.189,.757))],.026,'mist',5)
        t.pipe([point(a,15.214,3.652),point(a,15.767,4.012)],.061,'main',6)
        for h in (17.096,20.077):
            t.pipe([point(a,h,2.302),point(a+TAU/18,h,2.302)],.039,'copper',6,False)
    for y,r,col in ((4.171,4.872,'chalk'),(7.172,4.544,'terracotta'),
                    (10.52,4.159,'chalk'),(13.021,3.882,'terracotta')):
        for i in range(6):
            a=TAU*i/6+(y%2)*.217
            face(t,a,r,.881,y,1.291,col,.337)
            face(t,a,r+.195,.631,y,1.027,'glass',.076)
            for h in (-.251,0,.251):
                face(d,a,r+.247,.674,y+h,.039,'rail')
            face(d,a,r+.24,.044,y,1.064,'ivory')
            face(t,a,r+.188,1.117,y-.628,.115,'ash',.247)
    for a in (pi-.185,-pi*.164):
        face(b,a,5.02,1.7,3.558,2.782,'ivory',.164)
        face(b,a,5.172,1.354,3.393,2.487,'main',.141)
        for i in range(6):
            face(t,a,5.255,1.138,3.079+.178*i,.112,'louvre',.047)
        face(t,a,5.227,1.994,4.955,.161,'ash',.482)
        face(d,a,5.292,.663,4.287,.189,'copper',.046)
    stairs(m)
    return m.finish()

def horizon():
    m=site('DistantLight')
    b=m.layers[0]
    pilaster(b,0,0,[(1.2,5.19,'chalk'),(5.987,4.641,'signal'),(8.428,4.37,'chalk'),
       (11.801,3.987,'signal'),(14.171,3.734,'chalk'),(15.526,3.72,'main'),
       (15.691,4.104,'chalk'),(16.078,4.04,'main'),(16.183,2.428,'main'),
       (16.818,2.322,'glass'),(20.378,2.302,'main'),(20.692,2.921,'oxidized'),
       (21.886,1.518,'main'),(22.481,.204,'main'),(23.721,.05,'main')],12)
    for i in range(20):
        a=first+(top-first)*i/20
        h=base+(rim-base)*i/20
        b.loft([[point(t,y+u,r) for r,u in ((inside,-.28),(outside,-.28),(outside,.1),(inside,.1))]
                for t,y in [(a,h),(a+(top-first)/20,h+(rim-base)/20)]],'almond',False)
        if i%3==1:
            b.box(point(a,(base+h)*.5,outside-.443),(.241,h-base,.241),'iron')
        b.pipe([point(a,h+1.15,outside),point(a+(top-first)/20,h+1.15+(rim-base)/20,outside)],
               .111,'seam',4,False)
    for i in range(4):
        a=top+i*.24
        course(b,a,a+.24,inside,outside,rim-.46,rim,'wash',False)
        b.pipe([point(a,rim+1.16,outside),point(a+.24,rim+1.16,outside)],.114,'main',4,False)
    return m.finish()


def optical():
    # A pair of rotating bullseye lenses with concentric prism rings.
    m=site('FirstOrder')
    b,t,d=m.layers
    for side in (-1,1):
        def row(r,z):
            return [(r*cos(TAU*i/28),r*sin(TAU*i/28),side*z) for i in range(28)]
        b.loft([row(.925,2.092),row(.951,2.292),row(.895,2.407),row(.827,2.446),row(.747,2.493),
                row(.616,2.504),row(.477,2.538),row(.337,2.614),row(.218,2.639)],
               lambda j,i:('copper','iron','gilt','lens','prism','lens','prism','prism')[j])
        for j in range(5):
            r=.79-.117*j;z=2.519+j*.037
            t.loft([row(r,z-.122),row(r+.022,z),row(r-.04,z+.014),row(r-.089,z-.094)],
                   lambda n,i:('gold','prism','lens')[n],False)
        for j in range(6):
            a=j*pi/3
            d.pipe([(.863*cos(a),.863*sin(a),side*2.401),(.875*cos(a),.875*sin(a),side*2.447)],
                   .029,'iron',6)
    m.meta.update(axis=18.591,reach=2.66,period=13.4)
    return m.finish()


def keeper():
    # A weatherboard cottage with shutters, a wraparound veranda,
    # standing seam roof, ventilation louvres and exposed rafters.
    m=site('KeepersCottage')
    b,t,d=m.layers
    slab(b,0,-.661,0,10.586,1.343,7.743,'ash',.183,2)
    b.box((0,1.748,0),(10.361,3.517,7.56),'chalk')
    for s in (-1,1):
        for x in [-4.051,-2.421,-.774,.774,2.421,4.051]:
            if abs(x)<1 and s>0:continue
            b.box((x,1.92,3.804*s),(1.059,1.792,.084),'main')
            t.box((x,1.92,3.863*s),(.879,1.604,.066),'sky')
            d.box((x,1.923,3.905*s),(.045,1.616,.032),'ivory')
            for y in (1.563,1.943,2.346):
                d.box((x,y,3.93*s),(.855,.044,.056),'ivory')
            t.box((x,1.021,3.922*s),(1.162,.102,.26),'ash')
        for i in (-1,0,1):
            b.box((s*5.217,1.913,i*2.063),(.113,1.97,1.205),'oxidized')
            t.box((s*5.289,1.933,i*2.063),(.069,1.796,.942),'glass')
            for j in (-1,1):
                d.box((s*5.336,1.913,i*2.063+j*.593),(.029,1.824,.14),'louvre')
        b.face([(x,y,z*s) for x,y,z in [(-5.801,3.456,4.951),(5.801,3.456,4.951),
            (4.124,5.586,.222),(-4.124,5.586,.222)]],'signal',(0,1,s))
        b.face([(x*s,y,z) for x,y,z in [(5.801,3.456,-4.951),(5.801,3.456,4.951),
            (4.124,5.586,.222),(4.124,5.586,-.222)]],'terracotta',(s,1,0))
        for i in range(-7,8):
            t.pipe([(i*.756,3.464,4.955*s),(i*.526,5.601,.22*s)],.031,'heat',5)
        for k in (-1,1):
            b.pipe([(5.794*k,3.46,s*4.946),(4.121*k,5.58,s*.222)],.061,'heat',7)
        b.box((0,3.442,4.937*s),(11.646,.148,.113),'green')
        b.box((5.798*s,3.442,0),(.117,.139,9.884),'main')
    b.box((0,5.556,0),(8.386,.178,.566),'heat')
    slab(b,0,3.282,0,11.669,.244,9.961,'shade',.219)
    b.box((0,1.369,3.843),(1.587,2.847,.186),'dark')
    t.box((0,1.316,3.967),(1.268,2.612,.097),'blue')
    t.box((0,1.862,4.034),(.934,1.061,.081),'sky')
    d.oval((.536,1.234,4.079),(.043,.043,.061),'brass',7,4)
    b.box((0,.014,4.604),(11.318,.189,1.62),'wharf')
    b.box((0,-.54,5.266),(11.34,1.011,.23),'ash')
    for i in range(-3,4):
        if i==0:continue
        b.box((i*1.788,1.638,4.942),(.112,3.252,.128),'main')
        d.box((i*1.788,2.894,4.942),(.224,.152,.196),'mist')
    for i in (-1,1):
        t.box((1.413*i,2.919,4.4),(.389,.309,.368),'foam')
        t.box((1.413*i,3.101,4.4),(.497,.079,.494),'main')
    return m.finish()


def guide():
    m=site('LensStand')
    m.palette.update(jet='#111b24',rubber='#263338',polished='#ffe6aa',etched='#503410',
                     bronze='#915932',rim='#ce9954',shadeglass='#1c4761',coat='#183237',
                     enamel='#196475',iris='#347a85',core='#0c2e46',silver='#bdc4b2',
                     blueglass='#49788b',rosewood='#723e2b')
    b,t,d=m.layers
    def turn(p,x,y,rows,n=24,tilt=.0571,start=False,cap=True):
        # Turn a section on the lens axis. Adjacent races and their
        # flanges share the same edge, even in the low precision export.
        rings=[[(x+u*cos(a),y+v*sin(a)-tilt*z,z) for a in (TAU*i/n for i in range(n))]
               for z,r,_ in rows for u,v in [r if isinstance(r,tuple) else (r,r)]]
        p.loft(rings,lambda j,i:rows[j][2],False)
        if cap:p.face(rings[-1],rows[-1][2])
        if start:p.face(rings[0][::-1],rows[0][2])
    pilaster(b,0,0,[(0,.289,'coat'),(.049,.289,'enamel'),(.091,.222,'iron'),
                    (.164,.167,'oxidized'),(.238,.145,'copper'),(.261,.114,'coat'),(.309,.092,'enamel'),
                    (1.18,.091,'bronze'),(1.222,.113,'rim'),(1.283,.108,'coat'),(1.321,.121,'enamel'),
                    (1.403,.113,'brass'),(1.414,.099,'main')],16)
    pilaster(t,0,0,[(.354,.093,'rim'),(.37,.096,'gilt'),(.397,.096,'rim'),(.409,.093,'enamel')],18)
    for j in range(8):
        a=j*TAU/8
        x,z=.243*cos(a),.243*sin(a)
        t.pipe([(x,.033,z),(x,.085,z)],.019,'silver',6)
    # Bronze objective rim, cast body, black gasket and a rolled faceplate.
    turn(b,0,1.633,[
        (-.386,(.163,.11),'blueglass'),(-.377,(.179,.126),'jet'),
        (-.39,(.194,.141),'polished'),(-.381,(.2,.147),'bronze'),
        (-.365,(.207,.151),'rim'),(-.306,(.207,.151),'coat'),
        (-.29,(.198,.14),'enamel'),(-.229,(.212,.153),'copper'),
        (-.213,(.214,.154),'gilt'),(-.186,(.211,.153),'enamel'),
        (-.042,(.22,.161),'bronze'),(-.024,(.223,.166),'rim'),
        (.024,(.223,.166),'gilt'),(.04,(.217,.162),'enamel'),
        (.17,(.209,.153),'bronze'),(.182,(.21,.153),'polished'),
        (.202,(.208,.151),'rim'),(.213,(.198,.141),'coat'),
        (.224,(.197,.14),'enamel'),(.231,(.186,.129),'enamel')],32,start=True)
    b.pipe([(-.268,1.624,0),(.268,1.624,0)],.059,'bronze',12)
    for s in (-1,1):
        b.pipe([(.027*s,1.359,0),(.19*s,1.409,0),(.248*s,1.478,0),(.248*s,1.624,0)],
               [.05,.047,.038,.036],'main',9)
        t.pipe([(.226*s,1.624,0),(.265*s,1.624,0),(.277*s,1.624,0)],
               [.079,.077,.056],'rim',16)
        t.pipe([(.269*s,1.624,0),(.292*s,1.624,0)],.037,'coat',8)
        t.pipe([(.24*s,1.532,0),(.314*s,1.438,.053),(.34*s,1.396,.126)],.018,'silver',9)
        t.pipe([(.34*s,1.396,.109),(.34*s,1.39,.126),(.34*s,1.39,.247),(.34*s,1.392,.26)],
               [.021,.035,.033,.023],'rosewood',10)
        # Paired eyepieces with recessed optics, a knurled focus collar
        # and a rounded rubber hood. All Z values describe real depth.
        x=s*.087
        turn(t,x,1.625,[
            (.218,.085,'coat'),(.254,.085,'bronze'),(.258,.079,'polished'),
            (.269,.078,'rim'),(.28,.067,'jet'),(.29,.07,'rubber'),(.345,.07,'rubber'),
            (.349,.067,'rim'),(.363,.067,'polished'),(.366,.058,'coat'),(.39,.062,'jet'),
            (.402,.072,'rubber'),(.415,.074,'rubber'),(.423,.067,'rubber'),
            (.423,.058,'jet'),(.409,.053,'coat'),(.402,.053,'jet')],32)
        turn(d,x,1.625,[
            (.404,.0529,'bronze'),(.408,.051,'polished'),(.408,.048,'rim'),
            (.405,.045,'jet'),(.405,.043,'iris'),(.406,.04,'shadeglass'),
            (.41,.035,'blueglass'),(.412,.03,'shadeglass'),(.414,.026,'core'),
            (.415,.015,'core')],36)
        for j in range(32):
            a=j*TAU/32
            def pos(z,r):
                return x+r*cos(a),1.625-.0571*z+r*sin(a),z
            d.pipe([pos(.295,.069),pos(.339,.069)],.0027,'gunmetal',4)
        for j in range(7):
            a=(j-3)*pi/8
            u,v=s*.17*cos(a),1.633+.115*sin(a)
            turn(d,u,v,[(.229,.0072,'silver'),(.234,.0069,'silver'),(.237,.0053,'polished')],8)
            d.box((u,v-.0135,.2375),(.008,.0016,.0011),'coat')
        # Graduations on the wheel face. Only build each once.
        for i in range(8):
            a=(i-.196)*pi/16
            d.pipe([(.204*s*cos(a),1.617+.145*sin(a),.21),
                    (.197*s*cos(a),1.617+.14*sin(a),.216)],.0023,'etched',4)
    turn(d,0,1.704,[(.229,.022,'bronze'),(.239,.021,'polished'),(.246,.017,'enamel')],16)
    for i in range(4):
        a=TAU*i/4
        d.face([(0,1.69,.2469),(.004*cos(a+.7),1.69+.004*sin(a+.7),.247),
                (.015*cos(a),1.69+.015*sin(a),.247),
                (.004*cos(a-.7),1.69+.004*sin(a-.7),.247)],'polished')
    m.meta.update(axis=1.635,barrel=.425)
    return m.finish()


def build():
    clear()
    objects=[rock(),tower(),horizon(),optical(),keeper(),guide()]
    export(objects,'studio-lantern.js')
    key,beacon,low,lenses,house,scope=objects
    low.collection.hide_render=True
    low.collection.hide_viewport=True
    for o in house.objects:
        o.location=xyz((-22,2.398,16.124))
    for o in scope.objects:
        o.location=xyz(point(last-.186,rim,7.171))
        o.rotation_euler.z=-(.5*pi+last-.186)
    for o in lenses.objects:
        o.location=xyz((0,lenses.meta['axis'],0))
        for frame in [1,403]:
            o.rotation_euler.z=TAU*(frame-1)/402
            o.keyframe_insert('rotation_euler',frame=frame)
        for c in o.animation_data.action.fcurves:
            for k in c.keyframe_points:k.interpolation='LINEAR'
    for mat in bpy.data.materials:
        if not mat.use_nodes:continue
        b=mat.node_tree.nodes['Principled BSDF'].inputs
        key=mat.name.split(' / ')[-1]
        if key in ('lens','prism','foam'):
            b['Emission Color'].default_value=mat.diffuse_color
            b['Emission Strength'].default_value=8 if key=='prism' else 3.41
        if key in ('glass','sky','copper','main','iron','seam','oxidized','bronze','polished','rim','iris','core','blueglass','silver'):
            b['Metallic'].default_value=.548
            b['Roughness'].default_value=.204
    scene=bpy.context.scene
    scene.frame_end=402;scene.render.fps=30
    scene.frame_set(47)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.region_3d.view_location=xyz((0,11.22,0))
            v.region_3d.view_distance=36.2
            v.region_3d.view_rotation=Vector(xyz((.824,-.329,-.412))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-lantern.blend'),compress=True)


if __name__=='__main__':
    build()
