"""Coast Air ground service, terminal frontage and field tower.

The Tern's passenger door is just forward of the window belt. The covered
walkway spans ten metres, from the terminal wall to a flexible cowl. All
coordinates are Y-up game metres. Track clearances are in airport-apron.js.
"""
import os
import sys
from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import TAU, clear, export, xyz, section
from terminal_detail import Fixture, rect, slab, tube, plate, print_on, wing
from contact import bake

PAINT=dict(body='#ffae37',step='#d88026',lip='#ffd986',hot='#f37530',
           rail='#e5e7d9',chrome='#b6c8cf',tyre='#272e39',tread='#414750',
           safety='#ffe3a0',red='#e05445',cable='#2f3841',glass='#346379',
           sky='#7eacae',oak='#9e593a',seat='#355261',steel='#889a9e',
           lamp='#fff6c8',amber='#ffab39',green='#91dfb5',halo='#89dbc4',
           dusk='#be7358',hull='#e3e6dc',sand='#d2cebb',marine='#24767f',
           deck='#334f5e',paint='#488d99',lining='#d1d8ce',shade='#95a5a5',
           stripe='#e39557',light='#ffe8b2',flag='#efae44',carbon='#1e3949',
           lipblue='#7ac7bc',ash='#526670',ocean='#245264',sunset='#ff956b',
           pavement='#b4b5a9',nonslip='#5d6b70',rib='#e4e5d9')


def fixture(name):
    return Fixture(name,**PAINT)


def rings(p,levels,slot,n=14,caps=True):
    p.loft([section(0,y,0,r,r,n) for y,r in levels],slot,caps)


def course(p,y,r,y1,r1,slot,n=14):
    rings(p,[(y,r),(y1,r1)],slot,n)


def sidepanel(p,x,y,z,w,h,c,r=0,direction=1):
    p.face([(x,v,u) for u,v in rect(z,y,w,h,r)],c,(direction,0,0))


def axle(p,q,t,x,y,z,r,d):
    """Crowned low-speed tyre around a recessed pressed-steel wheel."""
    s=1 if x>0 else -1
    def cross(u,ratio,n):
        return [(x+d*u,y+r*ratio*cos(TAU*i/n),z+r*ratio*sin(TAU*i/n)) for i in range(n)]
    n=12 if r>.24 else 8
    p.loft([cross(dx*.5,rr,n) for dx,rr in [(1,.82),(.73,1),(-.73,1),(-1,.82)]],
           lambda j,i:'tyre' if j!=1 or i%2 else 'tread')
    q.loft([cross(s*.54,.52,n),cross(s*.495,.59,n)],'metal')
    tube(t,[(x+s*d*.54,y,z),(x+s*d*.61,y,z)],r*.26,'deck',8,(0,1,0))
    for i in range(5):
        angle=i*TAU/5
        sidepanel(t,x+s*d*.55,y+cos(angle)*r*.38,z+sin(angle)*r*.38,r*.096,r*.096,'carbon',0,s)


def tractor():
    m=fixture('Plover')
    p,q,t=m.layers
    # The short nose and dropped step leave a walk-through driver's station.
    slab(p,0,.295,.015,1.38,.225,2.46,'deck',.107)
    slab(p,0,.441,.015,1.43,.084,2.39,'step',.093)
    for s in (-1,1):
        for z in (-.733,.78):
            axle(p,q,t,.674*s,.279,z,.279,.207)
        slab(p,.716*s,.354,-.013,.161,.059,.759,'nonslip',.019)
        for i in range(6):
            p.box((.733*s,.386,-.282+.111*i),(.104,.009,.035),'chrome')
        tube(q,[(s*.601,.411,-.411),(s*.712,.736,-.393),
                (s*.719,1.03,-.314),(s*.708,1.043,-.263)],.024,'body')
    for z,w,d,h in [(-.803,1.51,.85,.806),(.824,1.495,.826,.872)]:
        p.loft([[(x,y,v) for x,v in rect(0,z,ww,dd,.109)]
                for y,ww,dd in [(.46,w,d),(h-.069,w,d),(h,w-.103,d-.077)]],
               lambda j,i:'body' if j==0 else 'lip')
        for s in (-1,1):
            sidepanel(q,s*(w*.5+.003),h-.121,z,.431,.127,'step',.024,s)
            for k in range(5):
                sidepanel(t,s*(w*.5+.009),h-.121,z+(k-2)*.078,.034,.083,'ink',.009,s)
            sidepanel(q,s*(w*.5+.004),.533,z+.184,.126,.039,'safety',0,s)
    # Folded rubber bumpers, low lamps and a broad striped tow plate.
    plate(p,0,.36,1.259,1.431,.22,.159,'rubber',.052)
    plate(q,0,.365,1.345,1.035,.147,.022,'safety',.019)
    plate(q,0,.633,1.245,.655,.23,.056,'marine',.025)
    wing(t,0,.6,1.276,.89)
    for i in range(6):
        x=(i-2.5)*.158
        t.face([(x-.065,.30,1.359),(x+.018,.30,1.359),(x+.082,.43,1.359),(x-.001,.43,1.359)],'cable',(0,0,1))
    for s in (-1,1):
        plate(q,s*.526,.661,1.235,.227,.167,.088,'deck',.038)
        plate(q,s*.526,.669,1.283,.179,.119,.014,'lamp',.033)
        plate(q,s*.546,.656,-1.24,.24,.131,.072,'ink',.02)
        plate(q,s*.568,.66,-1.281,.147,.086,.018,'red',.013)
        plate(t,s*.461,.66,-1.281,.047,.086,.018,'amber',.011)
        slab(q,0,.34+s*.075,-1.264,.255,.045,.224,'alloy',.033)
    tube(q,[(0,.232,-1.332),(0,.47,-1.332)],.026,'steel')
    # Open roll cage with rain lip, seat, instrument panel and grab rail.
    for s in (-1,1):
        for z in (-.461,.531):
            tube(p,[(s*.571,.742,z),(s*.557,1.308,z),(s*.521,1.821,z-.063)],.042,'carbon',6)
        tube(q,[(s*.553,1.463,.448),(s*.704,1.49,.413)],.017,'graphite',5,(0,1,0))
        plate(q,s*.73,1.461,.421,.092,.134,.047,'carbon',.019)
        print_on(t,s*.73,1.46,.448,.083,.119,'sky',.018)
    slab(p,0,1.829,-.016,1.374,.103,1.259,'hull',.103)
    slab(q,0,1.776,-.016,1.363,.021,1.21,'metal',.082)
    tube(q,[(.431,1.875,-.358),(.431,1.941,-.358)],.102,'deck',8)
    tube(q,[(.431,1.942,-.358),(.431,2.063,-.358)],[.078,.057],'amber',8)
    slab(p,-.14,.58,-.179,.421,.231,.34,'deck',.025)
    slab(p,-.14,.727,-.179,.501,.117,.42,'seat',.038)
    plate(p,-.14,.952,-.335,.489,.437,.097,'seat',.052)
    plate(q,-.14,.94,-.276,.413,.254,.038,'graphite',.043)
    plate(p,0,.883,.488,1.078,.262,.218,'carbon',.051)
    tube(q,[(-.145,.872,.428),(-.145,1.08,.169)],.032,'chrome')
    tube(q,[(-.145+.154*cos(TAU*i/12),1.08+.081*sin(TAU*i/12),.169+.131*sin(TAU*i/12))
            for i in range(13)],.015,'tyre',5,(0,1,0))
    tube(t,[(-.296,1.08,.169),(.007,1.08,.169)],.014,'deck',5,(0,1,0))
    tube(t,[(.218,.465,-.024),(.218,.883,.043)],.011,'metal')
    t.oval((.218,.885,.043),(.031,.034,.031),'hot',7,4)
    m.meta=dict(socket=-1.332,axle=.279)
    return m.finish()


def cart():
    m=fixture('Roller')
    p,q,t=m.layers
    slab(p,0,.337,0,1.351,.141,1.69,'deck',.042)
    slab(p,0,.43,0,1.383,.061,1.701,'metal',.051)
    for s in (-1,1):
        for z in (-.547,.547):
            axle(p,q,t,s*.609,.178,z,.178,.135)
        for z in (-.786,.786):
            p.box((s*.64,.873,z),(.047,.872,.047),'rail')
        plate(p,0,.763,s*.812,1.285,.591,.041,'paint',.035)
        plate(q,0,.767,s*.839,.799,.343,.02,'marine',.038)
        sidepanel(q,s*.693,.366,.001,1.28,.041,'safety',0,s)
        tube(q,[(s*.651,.473,-.756),(s*.651,.639,-.72),(s*.651,.659,.72),(s*.651,.473,.756)],.018,'metal',5)
        tube(q,[(s*.488,.311,.696),(0,.337,1.315)],.027,'steel')
        plate(t,s*.499,.386,-.864,.106,.057,.034,'red',.009)
    tube(p,[(0,.333,.81),(0,.333,1.329)],.039,'deck')
    slab(p,0,.326,-.91,.145,.065,.229,'deck',.021)
    # Tensioned weather hood with a stitched valance.
    p.loft([[(x,h,z) for x,h in [(-.718,1.337),(-.591,1.422),(0,1.492),(.591,1.422),(.718,1.337),
              (.718,1.258),(.563,1.366),(0,1.425),(-.563,1.366),(-.718,1.258)]]
            for z in (-.862,.862)],'lining')
    for s in (-1,1):
        p.box((s*.704,1.247,0),(.03,.142,1.67),'marine')
        p.box((s*.705,1.166,0),(.034,.024,1.67),'lipblue')
        for z in (-.656,.656):
            slab(q,s*.64,.903,z,.046,.551,.138,'lining',.012)
        for z in (-.24,.24):
            tube(t,[(s*.67,.622,z),(s*.687,1.176,z)],.011,'stripe',5)
    wing(q,0,.755,.851,1.16)
    m.meta=dict(tongue=1.329,socket=-.987,axle=.178)
    return m.finish()


def cases():
    m=fixture('CheckedBags')
    p,q,t=m.layers
    # Two rows of bags with unequal heights, a zipper welt and tags.
    for s in (-1,1):
        for i,(z,w,h,c) in enumerate(((-.451,.312,.566,'dusk'),(-.075,.385,.641,'deck'),
                                      (.327,.364,.515,'body'))):
            x=s*.295
            h*=1 if s>0 else (1.16,.86,1.09)[i]
            p.loft([[(x+u,v,z0) for v,z0 in rect(.465+h*.5,z,h,w,.044)]
                    for u in (-.262,.262)],c)
            sidepanel(q,s*.562,.465+h*.5,z,w*.849,h*.833,'step' if i==2 else 'ocean' if i==1 else 'wine',.042,s)
            sidepanel(q,s*.568,.465+h*.49,z,w*.725,h*.765,c,.031,s)
            sidepanel(t,s*.57,.465+h*.78,z-.024,.08,.114,'white',.014,s)
            sidepanel(t,s*.573,.465+h*.764,z-.024,.071,.039,'deck',0,s)
            tube(q,[(x-.087,.45+h,z),(x-.065,.507+h,z),(x+.065,.507+h,z),(x+.087,.45+h,z)],
                 .011,'tyre',5,(0,0,1))
    return m.finish()


def walkway():
    """A segmental portal with an elevated, rising glass span."""
    m=fixture('Skyway')
    p,q,t=m.layers
    # X=0 is the side of the concourse. The inner double doors are
    # visible from the lounge. The far cuff compresses against the hull.
    def rise(x):
        return .229+.111*x
    for j,(a,b,d) in enumerate(((.041,3.92,2.16),(3.915,7.29,2.007),(7.285,9.17,1.874))):
        r=d*.5
        levels=[(-.131,r-.054),(-.066,r),(.218,r),(.286,r-.046),
                (1.454,r-.046),(1.527,r),(1.838,r),(1.93,r-.093),(1.979,r-.421)]
        def rib(x):
            return [(x,rise(x)+y,-u) for y,u in levels]+[(x,rise(x)+y,u) for y,u in reversed(levels)]
        def skin(k,i):
            i=min(i,16-i)
            return 'deck' if i<1 else 'marine' if i==1 else 'glass' if i==3 else 'hull' if i<7 else 'lining'
        p.loft([rib(a),rib(b)],skin,False)
        # Seal both tapered steps with an aluminium collar.
        for x in (a+.086,b-.069):
            p.loft([[(u,rise(u)+y+(y-.92)*.027,z*1.022) for _,y0,z in rib(x)
                     for y in (y0-rise(x),)] for u in (x-.055,x+.055)],'steel',False)
        n=(5,4,2)[j]
        for s in (-1,1):
            z=s*(r-.039)
            for i in range(n):
                x0=a+.161+(b-a-.306)*i/n
                x1=a+.161+(b-a-.306)*(i+1)/n
                x=(x0+x1)*.5
                h=rise(x)
                q.box((x0,rise(x0)+.857,s*(r-.021)),(.073,1.244,.064),'rail')
                q.face([(x0+.039,rise(x0)+1.138,z),(x1-.047,rise(x1)+1.138,z),
                        (x1-.047,rise(x1)+1.446,z),(x0+.039,rise(x0)+1.446,z)],'sky',(0,0,s))
                # Each pane gets its own specular bevel and kick panel.
                t.face([(x0+.043,rise(x0)+.31,z),(x1-.041,rise(x1)+.31,z),
                        (x1-.041,rise(x1)+.513,z),(x0+.043,rise(x0)+.513,z)],'ocean',(0,0,s))
                if (i+j)%2==0:
                    t.face([(x0+.06,h+.567,z),(x0+.14,h+.567,z),(x1-.115,h+1.107,z),
                            (x1-.186,h+1.107,z)],'paint',(0,0,s))
                t.face([(x0+.044,h+.857,z),(x1-.042,h+.857,z),
                        (x1-.042,h+.884,z),(x0+.044,h+.884,z)],'lipblue',(0,0,s))
            tube(q,[(a,rise(a)+.094,s*(r+.022)),(b,rise(b)+.094,s*(r+.022))],.022,'stripe',5,(0,1,0))
            tube(q,[(a,rise(a)+1.793,s*(r+.012)),(b,rise(b)+1.793,s*(r+.012))],.035,'metal',5,(0,1,0))
        for k in range(n):
            x=a+.32+k*(b-a-.38)/n
            q.box((x,rise(x)-.167,0),(.081,.094,1.809),'ash')
    # Gate-end glazing and hinged number panels face the lounge.
    sidepanel(p,.031,1.141,0,2.15,2.048,'deck',.072,-1)
    for s in (-1,1):
        sidepanel(p,.024,1.14,s*.46,.875,1.744,'metal',.046,-1)
        sidepanel(p,.018,1.139,s*.46,.777,1.664,'glass',.031,-1)
        sidepanel(q,.012,1.527,s*.46,.774,.806,'sky',.025,-1)
        sidepanel(q,.009,1.142,s*.46,.767,.077,'safety',0,-1)
        p.box((.187,2.351,s*1.027),(.343,.657,.201),'marine')
        t.box((.297,2.696,s*1.03),(.088,.093,.111),'amber')
    plate(p,.042,2.402,.001,.144,.488,2.126,'carbon',.035)
    sidepanel(q,-.033,2.456,0,1.866,.207,'marine',.018,-1)
    sidepanel(t,-.041,2.448,0,1.666,.057,'lipblue',0,-1)
    # Flex bellows nest around a fixed dock. In the game these meet the
    # smaller forward cross-section, not the full cabin diameter.
    for j in range(8):
        x=9.164+j*.141
        def seal(u,scale):
            return [(u,2.207+(y-2.207)*scale,z*scale) for y,z in rect(2.207,0,2.04,1.728,.151)]
        p.loft([seal(x,.98),seal(x+.061,1.031),seal(x+.141,.98)],lambda k,i:'cable' if k else 'nonslip',False)
    # Telescoping posts, jacks and rubber support wheels.
    for s in (-1,1):
        z=.748*s
        tube(p,[(7.578,.25,z),(7.578,.959,z)],.112,'steel',8)
        tube(q,[(7.578,.51,z),(7.578,.997,z)],.065,'chrome',8)
        tube(p,[(7.578,.22,z-.142),(7.578,.22,z+.142)],.221,'tyre',10)
        tube(q,[(7.578,.22,z+s*.143),(7.578,.22,z+s*.175)],.124,'metal',10)
        tube(q,[(7.553,.57,z),(6.84,.831,z)],.055,'deck',6)
        q.box((7.56,.483,z),(.622,.095,.327),'step')
        p.box((2.279,.144,z),(.149,.288,.177),'steel')
    tube(q,[(7.581,.431,-.78),(7.581,.431,.78)],.07,'deck')
    tube(t,[(3.53,.443,-.864),(4.55,.16,-.871),(5.21,.117,-.87),(6.53,.741,-.824)],.021,'rubber')
    m.meta=dict(start=.041,end=10.292,dock=2.207)
    return m.finish()


def tower():
    """Fluted observatory stem, flared flight deck and circular catwalk."""
    m=fixture('Lookout')
    p,q,t=m.layers
    n=16
    rings(p,[(0,1.84),(.19,1.846),(.41,1.573),(1.024,1.562),(1.166,1.463),
             (9.78,1.285),(10.21,1.384),(10.365,1.474),(11.29,1.62),(11.406,1.938),
             (11.621,2.084),(12.499,3.125),(12.593,3.253),(12.749,3.253),
             (12.781,2.811),(13.117,2.827),(13.255,2.784),(14.997,3.279),
             (15.092,3.57),(15.299,3.58),(15.469,3.323),(15.565,1.679)],
          lambda j,i:('deck','shade','marine','lining','hull','hull','paint','ocean','lipblue',
                      'marine','ash','metal','carbon','steel','ocean','deck',
                      'sky' if i%4==2 else 'glass','cable','marine','hull','lining')[j],n)
    course(p,15.545,1.594,15.79,1.585,'deck',n)
    course(q,15.789,1.623,15.848,1.511,'steel',n)
    for i in range(n):
        a=TAU*i/n
        def at(radius,y,angle=a):
            return (radius*sin(angle),y,-radius*cos(angle))
        # The folded glass perimeter leans outwards at the top.
        tube(q,[at(2.799,13.176),at(3.299,15.006)],.064,'carbon',5,(cos(a),0,sin(a)))
        tube(q,[at(2.125,11.582),at(3.098,12.49)],.049,'steel',4)
        tube(q,[at(3.209,12.724),at(3.209,13.462)],.026,'chrome',5)
        b=a+TAU/n
        for h,slot,r in ((13.458,'metal',.027),(13.051,'chrome',.017)):
            tube(q if h>13.2 else t,[at(3.209,h),at(3.209,h,b)],r,slot,5,(0,1,0))
        if i%4==1:
            tube(q,[at(3.298,15.284),at(3.36,15.551)],.069,'red',7)
            tube(t,[at(3.36,15.55),at(3.373,15.648)],.061,'sunset',7)
        if i%2==0:
            tube(q,[at(1.503,1.151),at(1.312,9.874)],[.079,.057],'lining',5)
        if i%4==2:
            # Narrow, recessed windows on the stair landings.
            for k in range(4):
                h=k*2.016+2.073
                d=1.475-.02055*(h-1.16)
                def sash(radius,w,v):
                    return [at(radius,v-.531,a-w),at(radius,v-.531,a+w),
                            at(radius-.0217,v+.53,a+w),at(radius-.0217,v+.53,a-w)]
                q.face(sash(d+.03,.143,h),'steel',at(1,0))
                q.face(sash(d+.041,.117,h),'glass',at(1,0))
                t.face([at(d+.05,h-.032,a-.12),at(d+.05,h-.032,a+.12),
                        at(d+.05,h+.017,a+.12),at(d+.05,h+.017,a-.12)],'hull',at(1,0))
        if i%4!=0:
            def pane(frac,height):
                r=2.791+.495*(height-13.255)/1.742
                return tuple(x+(y-x)*frac for x,y in zip(at(r,height),at(r,height,b)))
            q.face([pane(.054,14.563),pane(.946,14.563),pane(.946,14.958),pane(.054,14.958)],
                   'sky' if i%4!=2 else 'water',at(1,0))
    plate(p,0,1.233,1.491,1.411,2.462,.132,'marine',.15)
    plate(q,0,1.182,1.57,1.031,2.281,.035,'deck',.061)
    print_on(q,0,1.595,1.594,.826,.811,'sky',.072)
    tube(t,[(.415,1.061,1.592),(.415,1.326,1.592)],.028,'chrome')
    plate(q,0,2.593,1.543,1.749,.135,.681,'metal',.043)
    plate(q,0,2.504,1.72,1.234,.053,.17,'light',.021)
    wing(t,0,1.57,1.603,1.037)
    # Central spindle, weather instruments and aviation lights.
    course(p,15.81,.456,16.189,.368,'lining',12)
    course(p,16.191,.282,17.491,.186,'steel',10)
    course(q,17.473,.246,17.619,.252,'deck',10)
    for i,(x,z,h) in enumerate([(-.849,-.404,1.456),(.776,.716,1.081),(.641,-1.056,1.279)]):
        tube(q,[(x,15.828,z),(x,15.942,z),(x,16.229,z)],[.116,.102,.053],'metal')
        tube(q,[(x,16.219,z),(x,15.86+h,z)],[.031,.021],'chrome')
        t.oval((x,15.886+h,z),(.048,.078,.048),'red',6,4)
    return m.finish()


def wind():
    m=fixture('Sweep')
    p,q,t=m.layers
    tube(p,[(0,0,0),(0,.145,0)],.183,'carbon',9)
    plate(p,0,.323,0,3.515,.369,.323,'lining',.068)
    plate(q,0,.34,.168,3.259,.21,.047,'marine',.043)
    for s in (-1,1):
        plate(p,s*1.587,.322,-.01,.288,.398,.333,'hot',.05)
        t.box((s*1.723,.344,-.011),(.119,.111,.291),'sunset')
    tube(p,[(0,.481,0),(0,.579,0)],.115,'deck',9)
    tube(p,[(0,.58,0),(0,.72,0)],[.108,.095],'sunset',9)
    return m.finish()


def letter(p,title,x,y,z,width,height,spacing=1.04):
    # Mesh the built-in Blender font in the same plane as the enamel.
    # Blender handles the cutouts in A and R. Keep all lettering at base
    # detail so an address never changes as the player crosses the street.
    label=bpy.data.curves.new(title,'FONT')
    label.body=title
    label.resolution_u=4
    label.space_character=spacing
    obj=bpy.data.objects.new(title,label)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh=evaluated.to_mesh()
    try:
        pts=[v.co for v in mesh.vertices]
        left,right=min(v.x for v in pts),max(v.x for v in pts)
        bottom,top=min(v.y for v in pts),max(v.y for v in pts)
        def point(i):
            v=pts[i]
            return (x-width*((v.x-left)/(right-left)-.5),y+height*((v.y-bottom)/(top-bottom)-.5),z)
        for poly in mesh.polygons:
            # Blender can connect two flat glyph tops with a redundant
            # triangle. Cull those spans on the actual half-mm grid.
            polygon=[point(i) for i in poly.vertices]
            a,b,c=[Vector(tuple(round(x*2000) for x in v)) for v in polygon[:3]]
            if (b-a).cross(c-a).length_squared:
                p.face(polygon,'lamp',(0,0,-1))
    finally:
        evaluated.to_mesh_clear()
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.curves.remove(label)


def frontage():
    """The curb wall is local Z=0. The 3.20 m entrance remains open."""
    m=fixture('HeadHouse')
    p,q,t=m.layers
    # Double-height curtain wall anchored to the existing structural wall.
    for s in (-1,1):
        lo=1.791
        w=(18.953-lo)/7
        for i in range(7):
            x=s*(lo+(i+.5)*w)
            for y,h,z,c in [(.36,.395,-.208,'ocean'),(1.906,2.79,-.207,'glass' if i%3!=0 else 'paint'),
                             (3.466,.334,-.315,'marine'),(4.93,2.63,-.21,'sky' if i%3 else 'paint'),
                             (6.436,.409,-.292,'carbon')]:
                p.box((x,y,z),(w-.046,h,.084),c)
            x0=x-w*.5+.058
            x1=x+w*.5-.058
            q.face([(x0,.556,-.254),(x1,.556,-.254),(x1,.87,-.254),(x0,1.12,-.254)],'ocean',(0,0,-1))
            q.face([(x0,2.71,-.254),(x1,2.287,-.254),(x1,3.288,-.254),(x0,3.288,-.254)],'sky',(0,0,-1))
            q.box((x,1.314,-.269),(w-.101,.09,.017),'lipblue')
            q.box((x,1.222,-.268),(w-.101,.024,.016),'lining')
            q.box((x,2.895,-.295),(w-.055,.053,.062),'metal')
            q.box((x,4.221,-.292),(w-.099,.061,.081),'steel')
            # Brushed blades break up the reflections of the taxi rank.
            if i in (1,3,6):
                for k in range(7):
                    t.box((x+s*(k-3)*.209,1.896,-.393),(.063,2.801,.26),'steel' if i==1 else 'lining')
            for k in (-1,1):
                if k==1 and i!=6:continue
                u=s*(lo+(i+(1 if k>0 else 0))*w)
                p.box((u,3.4,-.238),(.092,6.41,.209),'hull')
                q.box((u,3.436,-.377),(.038,6.36,.092),'metal')
        # Openings above and to either side of the double doors.
        p.box((s*1.708,1.747,-.318),(.159,3.27,.244),'deck')
        p.box((s*1.722,1.66,-.469),(.101,3.026,.078),'stripe')
        q.box((s*1.719,1.862,-.519),(.057,1.096,.057),'light')
        p.box((s*16.541,4.947,-.36),(4.4,2.391,.159),'marine')
        for k in range(5):
            t.box((s*16.543,4.077+.418*k,-.469),(4.184,.119,.113),'lipblue')
        p.box((s*18.961,3.44,-.039),(.245,6.567,.79),'hull')
    p.box((0,4.935,-.254),(3.458,2.71,.147),'ocean')
    p.box((0,6.448,-.244),(3.38,.39,.12),'carbon')
    p.box((0,3.526,-.447),(4.006,.241,.64),'marine')
    for x in (-1.671,-.587,.587,1.671):
        q.box((x,4.853,-.399),(.079,2.72,.19),'rail')
    # A swept eave above the arrival and departure lanes.
    def crest(x):
        return 4.201+.137*cos(x*pi/9.86)+.0014*x*x
    def leading(x):
        return -5.837-.304*cos(x*pi/19.65)+.0045*(max(0,abs(x)-13)**2)
    def rib(x):
        y,z=crest(x),leading(x)
        return [(x,y+.153,z),(x,y+.05,z-.063),(x,y-.069,z),
                (x,y-.138,z+.352),(x,3.936,-.493),(x,4.194,-.493),
                (x,y+.19,z+.579)]
    p.loft([rib((i-12)*1.624) for i in range(25)],
           lambda j,i:('marine','lipblue','carbon','hull','shade','lining','hull')[i])
    for i in range(25):
        x=(i-12)*1.624
        h,z=crest(x),leading(x)
        tube(q,[(x,3.946,-.546),(x,h-.182,z+.372)],[.039,.059],'metal',5)
        if i<24:
            b=x+1.624
            q.face([(x,h-.146,z+.017),(b,crest(b)-.146,leading(b)+.017),
                    (b,crest(b)-.146,leading(b)+.153),(x,h-.146,z+.153)],'light',(0,-1,0))
        if i%3==1:
            tube(q,[(x,3.947,-1.124),(x,h-.201,z+.972)],.081,'lamp',6)
    for x in (-16,-8,8,16):
        z=-5.28
        tube(p,[(x,.108,z),(x,.276,z),(x,1.156,z),(x,3.116,z)],
             [.212,.221,.139,.123],'chrome',10)
        for s in (-1,1):
            tube(p,[(x,2.61,z),(x+s*.367,3.173,z),(x+s*1.481,crest(x+s*1.481)-.071,z)],
                 [.148,.135,.1],'rail',7,(0,0,1))
            tube(q,[(x,2.707,z+.069),(x+s*.803,3.357,z+1.374),
                    (x+s*2.067,3.928,-1.12)],.059,'steel')
        for h,c in [(1.024,'marine'),(1.139,'flag')]:
            tube(q,[(x,h-.033,z),(x,h+.041,z)],.164,c,9)
        # Tie the nose of the canopy back into the parapet.
        ax=x-1.23 if x>0 else x+1.23
        tube(p,[(ax,6.591,-.33),(x,crest(x)+.155,z)],[.099,.081],'metal',7)
        tube(q,[(ax,6.591,-.33),(ax,6.08,-.436)],.145,'deck')
    # The airport logo, paired main sign and secondary curb boards.
    plate(p,0,4.658,-6.184,18.554,1.377,.208,'ocean',.193,2)
    p.box((0,5.249,-6.292),(18.128,.061,.064),'stripe')
    p.box((0,4.045,-6.293),(18.113,.037,.071),'lipblue')
    for s in (-1,1):
        for x in (11.34,16.11):
            tube(q,[(x*s,3.937,-5.983),(x*s,4.229,-5.322)],.041,'deck')
        plate(p,13.71*s,3.66,-5.928,7.451,1.022,.161,'marine',.111)
        # Swept ivory corner trim lifts above the curb.
        for a,b in ((-1,1),(1,-1)):
            x=s*(18.413+a*.277)
            tube(q,[(x,5.851,-.432),(x+b*.71,crest(x)+.12,-4.323)],.044,'rail')
    letter(p,'COAST AIR',4.784,4.637,-6.318,5.723,.679)
    letter(p,'INTERNATIONAL',-3.818,4.637,-6.318,8.949,.589,1.21)
    p.box((1.281,4.642,-6.319),(.066,.793,.036),'stripe')
    p.face([(8.044+.193*cos(i*TAU/14),4.798+.193*sin(i*TAU/14),-6.323) for i in range(14)],
           'flag',(0,0,-1))
    for i in range(3):
        a=8.817-.069*i
        b=8.296+.077*i
        h=4.843-.182*i
        p.face([(a,h,-6.319),(b,h,-6.319),(b+.072,h-.112,-6.319),(a-.061,h-.129,-6.319)],
               'lamp',(0,0,-1))
    letter(p,'ARRIVALS',-13.94,3.66,-6.041,4.921,.547,1.15)
    letter(p,'DEPARTURES',13.372,3.66,-6.041,5.531,.541,1.07)
    for x in [-10.808,16.664]:
        p.box((x,3.655,-6.018),(.061,.464,.023),'lamp')
        p.face([(x-.242,3.737,-6.039),(x,3.995,-6.039),(x+.242,3.737,-6.039)],'lamp',(0,0,-1))
    # Capped coping. The portal jambs never protrude into the walking line.
    p.box((0,6.719,-.261),(38.572,.119,.743),'hull')
    p.box((0,6.60,-.374),(38.376,.114,.444),'marine')
    m.meta=dict(door=3.2,posts=[-16,-8,8,16],sign=-6.33)
    return m.finish()


def door():
    m=fixture('AutoDoor')
    p,q,t=m.layers
    # A pair of identical 1.60 m sliding leaves. The panels retract
    # inside the 32 cm pocket of the structural wall on either side.
    p.box((0,1.599,0),(1.592,2.954,.041),'glass')
    for s in (-1,1):
        p.box((s*.765,1.603,0),(.068,2.988,.104),'metal')
        p.box((0,1.603+s*1.431,0),(1.456,.113,.105),'deck')
        q.box((0,1.314,s*.031),(1.456,.094,.009),'lipblue')
        q.box((0,1.223,s*.031),(1.454,.026,.009),'hull')
        q.box((0,1.04,s*.031),(1.451,.027,.008),'paint')
        q.face([(-.722,2.571,s*.024),(.722,2.239,s*.024),
                (.722,2.975,s*.024),(-.722,2.975,s*.024)],'sky',(0,0,s))
        p.box((0,.331,s*.035),(1.451,.202,.019),'steel')
        q.box((0,2.838,s*.039),(1.451,.066,.015),'marine')
        q.box((0,1.78,s*.039),(.723,.417,.026),'marine')
        # The same cream sun and three wings read from either side.
        q.face([(s*.172+.084*cos(i*TAU/14),1.858+.084*sin(i*TAU/14),s*.057)
                for i in range(14)],'flag',(0,0,s))
        for i in range(3):
            x=s*(-.289+i*.034)
            u=s*(.092-i*.032)
            h=1.855-.072*i
            q.face([(x,h,s*.058),(u,h,s*.058),(u-.066*s,h-.052,s*.058),
                    (x+.071*s,h-.052,s*.058)],'lamp',(0,0,s))
        for i in range(8):
            t.box(((i-3.5)*.172,.328,s*.048),(.104,.035,.008),'metal')
    m.meta=dict(center=.801,stroke=1.658)
    return m.finish()


def scene(models):
    from aviation import skin
    stage=bpy.context.scene
    stage.name='Coast Air • Ground Services'
    stage.render.engine='CYCLES'
    stage.cycles.samples=56
    stage.cycles.max_bounces=5
    stage.cycles.use_denoising=True
    stage.render.resolution_x=1800
    stage.render.resolution_y=1040
    stage.render.resolution_percentage=100
    stage.render.fps=24
    stage.frame_end=120
    stage.view_settings.view_transform='AgX'
    stage.view_settings.look='AgX - Medium High Contrast'
    world=stage.world=bpy.data.worlds.new('Hazy afternoon')
    world.use_nodes=True
    sky=world.node_tree.nodes['Background']
    sky.inputs[0].default_value=(.53,.721,.961,1)
    sky.inputs[1].default_value=1.06
    def place(m,x,y,z,copy=False):
        for item in m.objects:
            if copy:
                obj=item.copy()
                m.collection.objects.link(obj)
            else:
                obj=item
            obj.location=xyz((x,y,z))
    tug,cart,bags,link,tower,sweep,curb,leaf=models
    place(tug,6.7,0,5.8)
    at=5.8+tug.meta['socket']-cart.meta['tongue']
    for i in range(3):
        place(cart,6.7,0,at,i>0)
        place(bags,6.7,0,at,i>0)
        at+=cart.meta['socket']-cart.meta['tongue']
    place(link,0,0,-5.57)
    place(curb,-14,0,-31)
    for s in (-1,1):
        for part in tuple(leaf.objects):
            item=part if s<0 else part.copy()
            if s>0:leaf.collection.objects.link(item)
            for frame,fraction in [(1,0),(14,0),(35,1),(84,1),(105,0),(120,0)]:
                x=s*(leaf.meta['center']+fraction*leaf.meta['stroke'])
                item.location=xyz((x-14,0,-31.019))
                item.keyframe_insert('location',index=0,frame=frame)
    place(tower,18,0,-20)
    place(sweep,18,17.619,-20)
    for part in sweep.objects:
        for frame in (1,121):
            part.rotation_euler[2]=-(frame-1)*TAU/120
            part.keyframe_insert('rotation_euler',index=2,frame=frame)
        for f in part.animation_data.action.fcurves:
            for k in f.keyframe_points:k.interpolation='LINEAR'
            f.modifiers.new('CYCLES')
    stage.frame_set(1)
    plane=skin(True)
    for ob in plane.objects:
        for face in ob.data.polygons:
            face.use_smooth=False
        ob.location=xyz((11.2,.011,0))
        ob.scale=(.85,.85,.85)
    apron=fixture('Stand 08 • review only')
    p,q,t=apron.layers
    p.box((0,-.162,0),(160,.324,160),'pavement')
    for j in range(13):
        p.box((j*6-24,.001,0),(.016,.0021,64),'shade')
        p.box((0,.001,j*6-30),(64,.0021,.016),'shade')
    for u in (5.17,8.31):
        for j in range(7):
            q.box((u,.004,6.78-j*1.29),(.099,.007,.851),'safety')
    q.box((11.2,.005,.27),(.147,.009,21.8),'flag')
    q.box((11.2,.006,-6.34),(4.66,.01,.14),'flag')
    for s in (-1,1):
        p.box((-14+s*10.3,3.384,-22.06),(17.4,6.769,17.81),'shade')
    p.box((-1.21,3.19,-.42),(2.361,6.38,23.73),'glass')
    for i in range(9):
        p.box((-.007,3.212,i*2.899-12),(.195,6.458,.147),'hull')
    p.box((-1.079,6.45,-.42),(2.796,.292,23.77),'lining')
    apron.finish()
    def light(kind,name,loc,aim,watt,color,size):
        d=bpy.data.lights.new(name,kind)
        d.energy=watt
        d.color=color
        if kind=='SUN':d.angle=size
        else:d.size=size
        o=bpy.data.objects.new(name,d)
        stage.collection.objects.link(o)
        o.location=xyz(loc)
        o.rotation_euler=(Vector(xyz(aim))-o.location).to_track_quat('-Z','Y').to_euler()
    light('SUN','Late afternoon',(-11,15,15),(7,0,1),3.9,(1,.825,.64),.109)
    light('AREA','Apron reflection',(1,5,7),(7,1,4),764,(.89,.943,1),7.5)
    def camera(name,loc,aim,lens):
        d=bpy.data.cameras.new(name)
        o=bpy.data.objects.new(name,d)
        stage.collection.objects.link(o)
        o.location=xyz(loc)
        o.rotation_euler=(Vector(xyz(aim))-o.location).to_track_quat('-Z','Y').to_euler()
        d.lens=lens
        return o
    stage.camera=camera('01 • Before departure',(.432,1.267,10.11),(7.82,1.578,2.16),33)
    camera('02 • Telescoping bridge',(4.91,1.668,-12.04),(5.8,1.85,-5.64),24)
    camera('03 • Couplings',(3.59,.809,2.34),(6.69,.838,2.18),35)
    camera('04 • Flight deck',(11.1,14.11,-8.2),(18,14.431,-20),34)
    camera('05 • Passenger drop off',(-26,2.25,-55),(-13,3.01,-32),26)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':continue
        v=area.spaces.active
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_cavity=True
        v.overlay.show_overlays=False
        v.region_3d.view_location=xyz((7,1.7,2))
        v.region_3d.view_distance=12.6
        v.region_3d.view_rotation=stage.camera.rotation_euler.to_quaternion()
        v.region_3d.view_perspective='CAMERA'


if __name__=='__main__':
    clear()
    models=[tractor(),cart(),cases(),walkway(),tower(),wind(),frontage(),door()]
    for m in models:bake(m)
    export(models,'studio-ramp.js',2000)
    scene(models)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(exist_ok=True,parents=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-ramp.blend'),compress=True)
