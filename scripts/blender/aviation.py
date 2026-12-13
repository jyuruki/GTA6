"""Coast Air Tern 30, alternate apron mesh and Mile Zero passenger kiosk."""
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, clear, export, xyz
import tern

COLORS = dict(cloud='#edf0e9',metal='#a6b6bf',shade='#bfd0d2',belly='#225666',
              paint='#107c7c',wake='#83dabc',sun='#ffbc65',frame='#87999e',
              plate='#475966',tire='#202b36',rim='#a4bcc2',spinner='#eee9d9',
              prop='#253549',glass='#254858',sky='#456d81',trim='#fbf2d6',
              seat='#285465',seatback='#366e78',cushion='#4e8a91',carpet='#3b515f',
              white='#fcf5dd',red='#fa554c',green='#55fbbb',light='#fff4cc',
              timber='#c59163',sand='#d8c4a1',shadecloth='#e88d52',tile='#95aba6')
TAU = math.tau
W = 1.34
Z0 = -5.5
Z1 = 4.5
CY = 2.53
# Include the window belt in the section. The points on its edge stay at
# constant x across the sill and crown, so bevels meet the outer skin.
def section(z, w=W, y=CY, scale=1):
    profile=[(0,-1.40),(.55,-1.31),(1,-1.02),(1.25,-.61),
             (W,-.20),(W,.59),(1.16,.96),(.84,1.24),(.44,1.4),(0,1.45)]
    return [(x*w/W,y+h*scale,z) for x,h in profile+[(-x,h) for x,h in profile[-2:0:-1]]]


def skin(lod):
    m = Model('TernStand' if lod else 'Tern', (25,0,0) if lod else (0,0,0), COLORS)
    p=m.part('Pressurised hull')
    fore=[(-10.85,.09,2.11,.06),(-10.62,.48,2.11,.32),(-10.17,.86,2.14,.49),
          (-9.27,1.13,2.19,.62),(-8.26,1.29,2.42,.89),(-7.32,W,CY,.99),(Z0,W,CY,1)]
    aft=[(Z1,W,CY,1),(5.9,1.32,2.58,.97),(7.6,1.05,2.76,.81),
         (9.53,.57,3.02,.48),(11.11,.135,3.35,.11)]
    def finish(i):
        k=min(i,17-i)
        return ['belly','belly','paint','wake','cloud','cloud','cloud','cloud','cloud'][k]
    def loft(rows,front):
        rings=[section(*r) for r in rows]
        def col(j,i):
            if front and j==3 and 5<=i<=12:
                return 'sky' if i in (5,12) else 'glass'
            return finish(i)
        p.loft(rings,col,False)
        p.face(rings[0] if front else rings[-1][::-1],'cloud')
    loft(fore,True)
    loft(aft,False)
    a,b=section(Z0),section(Z1)
    for i in range(18):
        j=(i+1)%18
        if i not in (4,13) or lod:
            p.face([a[i],b[i],b[j],a[j]],finish(i))
    p.build()
    p=m.part('Flight deck mullions and rain gutters')
    a,b=section(*fore[3]),section(*fore[4])
    for i in [5,7,9,11,13]:
        p.pipe([a[i],b[i]],.043,'cloud',5)
    if not lod:
        for pts in (a,b):
            p.pipe(pts[5:14],.039,'cloud',5)
        for s in (-1,1):
            x=s*(W+.013)
            p.pipe([(x,2.04,-7.02),(x,2.32,-7.02),(x,3.12,-7.02),(x,3.12,-5.98),
                    (x,2.32,-5.98),(x,2.04,-5.98)],.019,'frame',5)
            p.box((x,2.74,-6.5),(.025,.32,.32),'glass')
            p.box((x,2.42,-6.12),(.036,.046,.14),'plate')
            p.box((x,2.39,5.42),(.035,.086,.65),'paint')
    p.build()
    windows(m,lod)
    wings(m,lod)
    engines(m,lod)
    gear(m,lod)
    return m


def windows(m,lod):
    p=m.part('Thirty seat saloon • recessed window surrounds')
    for s in (-1,1):
        for row in range(10):
            z=Z0+.5+row
            if lod:
                p.face([(s*(W+.018),2.719+d,z+t) for t,d in
                        [(-.205,-.247),(.205,-.247),(.205,.247),(-.205,.247)]],'glass',(s,0,0))
                continue
            def loop(x, w, h, r):
                return [(s*x,2.725+d,z+t) for t,d in
                        [(-w,-h+r),(-w+r,-h),(w-r,-h),(w,-h+r),(w,h-r),(w-r,h),
                         (-w+r,h),(-w,h-r)]]
            outside=loop(W,.50,.395,0)
            surround=loop(W,.278,.334,.097)
            lip=loop(W+.014,.258,.31,.092)
            tunnel=loop(W-.036,.235,.289,.091)
            liner=loop(W-.092,.251,.306,.09)
            wall=loop(W-.092,.50,.395,0)
            # There is no painted glass in the detailed mesh. The whole
            # coastline is visible from the passenger's actual eye position.
            for left,right,slot in [(outside,surround,'cloud'),(surround,lip,'shade'),
                                     (lip,tunnel,'frame'),(tunnel,liner,'sand'),(liner,wall,'trim')]:
                for i in range(8):
                    j=(i+1)%8
                    p.face([left[i],right[i],right[j],left[j]],slot)
    p.build()


def wings(m,lod):
    p=m.part('Cantilever wings • fairings and winglets')
    for s in (-1,1):
        def foil(x,y,z,chord,profile):
            return [(s*x,y+profile*d,z+chord*t) for t,d in
                    [(0,0),(.05,.56),(.24,1),(.63,.69),(1,.12),(.98,-.06),
                     (.47,-.38),(.08,-.36)]]
        rings=[foil(*v) for v in [(.42,3.62,-1.96,3.65,.33),(2.6,3.71,-1.77,3.38,.29),
                 (7.98,3.92,-1.12,2.43,.21),(10.19,4.06,-.68,1.63,.15),
                 (10.42,4.12,-.52,1.38,.083)]]
        p.loft(rings, lambda j,i:'metal' if i in (0,7) else
               'shade' if i>3 else 'paint' if j==3 else 'cloud')
        p.face([(s*x,y,z) for x,y,z in [(10.36,4.07,-.49),(10.74,5.02,.27),
                (10.71,4.97,.79),(10.36,4.07,.85)]],'paint')
        p.loft([foil(.1,5.99,7.94,2.65,.16),foil(3.74,6.02,9.6,1.13,.09)],
               lambda j,i:'shade' if i>3 else 'cloud')
        if not lod:
            p.oval((s*10.38,4.18,-.51),(.085,.063,.117),'green' if s==1 else 'red',8,4)
            p.oval((s*2.19,3.77,-1.80),(.22,.11,.129),'light',8,4)
            for x in (2.3,5.4,7.7,9.5):
                p.oval((x*s,3.456+x*.051,1.56-x*.037),(.099,.132,.655),'metal',8,4)
            p.pipe([(s*1.5,3.80,1.11),(s*7.98,4.015,.85),(s*10.14,4.12,.59)],.014,'frame',5)
    p.build()
    p=m.part('Sunburst tail • vertical stabiliser')
    def fin(y,z,w,d):
        return [(x*w,y,z+t*d) for x,t in
                [(0,0),(1,.25),(.43,.98),(0,1),(-.43,.98),(-1,.25)]]
    p.loft([fin(3.39,5.86,.21,4.91),fin(6.13,8.8,.123,2.12),
            fin(6.76,9.37,.078,1.55)],'paint')
    for s in (-1,1):
        for dz,y,c in [(0,4.0,'wake'),(.41,4.47,'sun')]:
            p.face([(s*.214,y,7.32+dz),(s*.13,y+.77,10.76),
                    (s*.12,y+1,10.81),(s*.214,y+.23,7.56+dz)],c)
    if not lod:
        p.oval((0,6.78,9.8),(.073,.065,.11),'red',8,4)
    p.build()


def engines(m,lod):
    for s in (-1,1):
        x=3.68*s
        p=m.part('Nacelle and polished spinner')
        def spindle(rings,color):
            p.pipe([(x,y,z) for z,y,r in rings],[r for z,y,r in rings],
                   color,8 if lod else 24)
        spindle([(-3.03,3,.46),(-2.72,3,.591),(-.04,3.04,.695),
                 (1.31,3.11,.51),(2.36,3.3,.22)],lambda k,i:'paint' if k<1 else 'cloud')
        spindle([(-3.11,3,.386),(-3.04,3,.39)],'tire')
        spindle([(-3.65,3,.058),(-3.45,3,.25),(-3.21,3,.30),(-3.1,3,.29)],'spinner')
        if not lod:
            spindle([(2.38,3.3,.18),(2.48,3.3,.14)],'plate')
            p.oval((x,2.62,-2.99),(.305,.162,.103),'plate',10,4)
            p.oval((x,2.59,-3.071),(.218,.081,.056),'tire',10,4)
            # Tapered fairing under the wing, inspired by a teardrop section.
            # It houses the wheels when retracted. Its trailing edge climbs
            # back into the nacelle instead of ending in a vertical plate.
            p.pipe([(x,y,z) for z,y in [(-1.74,2.545),(-1.33,2.453),(-.76,2.417),
                    (.23,2.39),(.99,2.401),(1.42,2.578),(1.755,2.845)]],
                   [(.082,.063),(.235,.138),(.337,.212),(.39,.266),
                    (.371,.269),(.282,.185),(.077,.071)],
                   lambda k,i:'paint' if i in (4,5,6,7,8,9) else 'shade',14)
            # Circumferential alloy lip, paint collar and fastener line.
            for z,y,r,depth,col in [(-3.036,3,.469,.038,'metal'),(-2.77,3,.591,.062,'paint'),
                    (-2.674,3,.602,.04,'sun'),(-2.65,3.001,.604,.009,'frame'),
                    (-.048,3.04,.699,.019,'frame'),(.955,3.09,.564,.035,'metal')]:
                spindle([(z-depth*.5,y,r),(z+depth*.5,y,r)],col)
            for i in (-1,1):
                for j in range(6):
                    z=-1.66+j*.086
                    v=.691+.039*z
                    p.face([(x+i*(v+.005),3.019,z),(x+i*(v+.005),3.019,z+.052),
                            (x+i*(v+.011),3.121,z+.08),(x+i*(v+.011),3.121,z+.028)],'plate')
                p.pipe([(x+i*.437,2.814,.81),(x+i*.523,2.749,1.154),
                        (x+i*.568,2.716,1.46)],[.097,.106,.107],'metal',9)
                p.pipe([(x+i*.568,2.716,1.465),(x+i*.571,2.714,1.477)],.088,'tire',9)
        p.build()
        p=m.part('Variable pitch rotor',1 if s<0 else 2)
        for j in range(5):
            angle=TAU*j/5+s*.135
            def blade(r,t):
                return (x+r*math.cos(angle)-t*math.sin(angle),3+r*math.sin(angle)+t*math.cos(angle),-3.21+t*.21)
            edge=[(.21,-.062,.064),(.8,-.079,.154),(1.54,.068,.235),(1.67,.11,.218)]
            for k in range(3):
                a,b,c=edge[k]
                i,f,h=edge[k+1]
                p.face([blade(a,b),blade(i,f),blade(i,h),blade(a,c)],'sun' if k==2 else 'prop')
        p.build()


def gear(m,lod):
    p=m.part('Retracting tricycle gear',3)
    for x,z,high,r in [(-3.68,.74,2.52,.4),(3.68,.74,2.52,.4),(0,-7.66,1.55,.31)]:
        p.pipe([(x,r,z),(x,.94,z),(x,high,z)],[.079,.128,.14],'metal',6)
        if not lod:
            p.pipe([(x,r+.23,z),(x,high*.92,z+.658)],.055,'plate',6)
        for s in [-1,1]:
            def axle(begin,end,w,col):
                p.pipe([(x+s*begin,r,z),(x+s*end,r,z)],w,col,8 if lod else 12)
            axle(.042,.24,r,'tire')
            if not lod:
                axle(.24,.25,r*.59,'rim')
                axle(.252,.26,r*.32,'plate')
    p.build()


def stop():
    m=Model('MileZero',(17,0,-6),COLORS)
    p=m.part('Hangar café • covered waiting area')
    p.box((0,.032,0),(10,.095,5.8),'tile')
    for d in [-1,1]:
        for t in (-1,1):
            p.box((4.61*d,1.58,2.44*t),(.237,3.1,.237),'trim')
        p.box((0,3.12,2.46*d),(9.95,.29,.25),'paint')
        p.box((0,2.79,d*2.21),(8,.058,.11),'light')
    for j in range(2):
        x=2.76 if j else -2.76
        p.box((x,3.43,0),(5.515,.29,6.53),'shadecloth')
        for i in range(6):
            p.box((x-2.58+i*.93,3.57,0),(.044,.10,6.53),'sand')
    p.box((0,1.47,-2.43),(9.19,2.95,.18),'timber')
    p.box((-.54,1.91,-2.327),(6.51,1.37,.07),'glass')
    for j in range(5):
        p.box((-3.85+1.62*j,1.91,-2.25),(.076,1.56,.132),'trim')
    p.box((0,2.79,2.61),(7.8,.74,.27),'belly')
    p.box((0,2.37,2.61),(8,.115,.36),'sun')
    p.box((-.64,.56,.875),(3,1.08,.857),'paint')
    p.box((-.64,1.126,.889),(3.214,.11,1.038),'trim')
    p.box((-.64,.787,1.307),(3,.13,.045),'wake')
    p.box((-.64,.649,1.307),(3,.07,.045),'sun')
    p.box((.05,1.46,.93),(.59,.489,.132),'plate')
    p.box((.05,1.46,1.004),(.52,.403,.032),'glass')
    p.box((.05,1.283,1.039),(.51,.041,.048),'light')
    for x in [-3.47,2.98]:
        for off in [-.74,.74]:
            p.box((x+off,.323,-.15),(.115,.506,.592),'plate')
        for z in [-.44,-.218,0]:
            p.box((x,.605,z),(2.132,.083,.2),'timber')
        for y in [.82,1.054]:
            p.box((x,y,-.517),(2.132,.19,.07),'sand')
    for x in [-4.1,4.1]:
        p.pipe([(x,.08,1.64),(x,.78,1.64)],[.275,.415],'belly',10)
        for i in range(7):
            a=TAU*i/7
            p.oval((x+.26*math.sin(a),1.04,1.64+.26*math.cos(a)),(.108,.436,.184),
                   '#458d6e' if i%2 else '#287364',6,4,.53*math.sin(a))
    p.build()
    return m


if __name__=='__main__':
    clear()
    models=[skin(False),skin(True),stop()]
    for m in models:
        for ob in m.objects:
            for face in ob.data.polygons:
                face.use_smooth=False
    export(models,'studio-aviation.js')
    fittings=tern.templates()
    export(fittings,'studio-cabin.js')
    tern.dress(fittings)
    models[1].collection.hide_render=models[1].collection.hide_viewport=True
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((0,2.81,0))
            v.region_3d.view_distance=24.6
            v.region_3d.view_rotation=Vector(xyz((-.78,-.49,1.04))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-aviation.blend'),compress=True)
