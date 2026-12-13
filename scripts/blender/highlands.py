"""Trail furniture in metres. Local +z is the printed face of the park sign."""
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, clear, export, section, xyz

INK = dict(bark='#765039',timber='#9f7147',end='#c5945f',trim='#513c32',
           joints='#4b5c5a',metal='#81928d',gold='#dab46f',needle='#cb4834',
           plate='#254b40',pine='#486e5a',trail='#d18350',cream='#fff3cd',
           paper='#e8d6ad',relief='#b7bb85',hill='#9da57a',seat='#b58354')


def shelter():
    m=Model('kiosk',(-1.83,0,0),INK)
    p=m.part('Cypress uprights and pitched roof')
    for x in (-1.56,1.56):
        p.box((x,1.16,0),(.235,3.21,.25),'bark')
    p.box((0,1.81,0),(2.95,1.37,.145),'plate')
    for k in (-1,1):
        # Two solid boards, each with a beveled fascia at the eaves.
        def ring(x):
            return [(x,y,k*z) for y,z in ((2.85,0),(2.625,.54),(2.718,.56),(2.959,0))]
        ends=[ring(-1.88),ring(1.88)]
        if k<0:
            ends.reverse()
        p.loft(ends,lambda i,j:'pine' if j==2 else 'joints')
    p.build()
    p=m.part('Salvaged timber border and field guide',1)
    for x in (-1.56,1.56):
        p.box((x,.23,0),(.269,.52,.284),'joints')
        p.box((x,.507,0),(.279,.05,.294),'metal')
        p.box((x,1.635,.134),(.131,2.174,.026),'timber')
        p.box((x,2.602,0),(.288,.114,.875),'timber')
        for y in (.26,.76,1.154,2.353,2.62):
            p.pipe([(x,y,.145),(x,y,.167)],.033,'gold',6)
    for y in (1.126,2.504):
        p.box((0,y,0),(2.884,.098,.234),'timber')
    p.box((0,1.07,.063),(3.56,.058,.47),'end')
    p.box((0,2.944,0),(3.84,.063,.176),'metal')
    for i in range(-6,7):
        for k in (-1,1):
            p.pipe([(.29*i,2.961,0),(.29*i,2.724,.559*k)],.013,'joints',4)
    for x in (-1.422,-.602):
        p.box((x,1.822,.092),(.042,1.25,.06),'gold')
    p.box((-1.012,1.818,.083),(.796,1.236,.028),'paper')
    # Contour shapes below the runtime polyline and pins.
    for i,(x,y) in enumerate([(-1.197,2.071),(-.806,1.619)]):
        for band in range(2):
            pts=[(x+(.175-.075*band)*math.cos(a*.2*math.pi),
                  y+(.315-.145*band)*math.sin(a*.2*math.pi),.1+.002*band) for a in range(10)]
            p.face(pts,'relief' if band==0 else 'hill',(0,0,1))
    p.box((.397,1.338,.083),(1.838,.089,.023),'trail')
    for x in (-1.311,-.719):
        for y in (1.269,2.362):
            p.pipe([(x,y,.098),(x,y,.11)],.018,'gold',6)
    p.build()
    return m


def marker():
    m=Model('blaze',(.54,0,.32),INK)
    p=m.part('Wayfinding post')
    p.box((0,.598,0),(.16,2.032,.16),'bark')
    p.box((0,1.342,0),(.223,.444,.223),'trail')
    p.build()
    p=m.part('Reflective chevrons and cap',1)
    p.loft([section(0,1.611,0,.154,.154,4),section(0,1.686,0,.052,.052,4)],'metal')
    for k in (-1,1):
        z=.119*k
        for s in (-1,1):
            p.face([(0,1.459,z),(.079*s,1.378,z),(.079*s,1.297,z),(0,1.381,z)],'cream',(0,0,k))
    p.box((0,1.012,0),(.185,.06,.185),'cream')
    p.build()
    return m


def bench():
    m=Model('bench',(2.25,0,-.238),INK)
    p=m.part('Lookout slatted seat')
    for x in (-.691,.691):
        p.box((x,.216,0),(.124,.432,.484),'joints')
        p.box((x,.602,-.199),(.068,.621,.078),'metal')
    p.box((0,.46,0),(1.86,.074,.491),'seat')
    p.box((0,.801,-.139),(1.86,.316,.068),'timber')
    p.build()
    p=m.part('Grain, armrests and brass retainers',1)
    for i in range(5):
        p.box((0,.51,-.2+i*.1),(1.86,.032,.087),'seat' if i%2 else 'end')
    for i in range(3):
        p.box((0,.699+.109*i,-.094),(1.875,.086,.036),'timber' if i%2 else 'seat')
    for x in (-.722,.722):
        p.pipe([(x,.486,.194),(x,.647,.194),(x,.689,.171),(x,.689,-.199)],.034,'joints',7)
        p.box((x,.711,.01),(.091,.034,.414),'end')
        for y in (.699,.917):
            p.pipe([(x,y,-.082),(x,y,-.065)],.023,'gold',7)
    p.build()
    return m


def summit():
    m=Model('summit',(1.5,0,1.36),INK)
    p=m.part('Survey cairn')
    for i,(base,w,h,col) in enumerate([(-.023,.697,.321,'#8c877a'),(.264,.602,.31,'#ada391'),
                                       (.549,.523,.286,'#978c78'),(.812,.44,.233,'#b2aa9c')]):
        n=8
        rings=[]
        for frac,r in [(0,.78),(.56,1),(1,.792)]:
            rings.append([(x+.012*math.sin(i+3*j),y,z+.043*math.cos(j)) for j,(x,y,z) in
                          enumerate(section(.023*i-.03,base+frac*h,.016*math.sin(i),r*w,r*w*.935,n,power=.69))])
        p.loft(rings,col)
    p.build()
    p=m.part('Bronze sundial and compass rose',1)
    p.pipe([(0,1.02,0),(0,1.073,0),(0,1.093,0)],[.292,.329,.309],'gold',20)
    p.pipe([(0,1.089,0),(0,1.101,0)],.269,'joints',20)
    for i in range(8):
        a=math.pi*i/4
        def point(w,d,h):
            return (w*math.cos(a)+d*math.sin(a),h,-d*math.cos(a)+w*math.sin(a))
        tip=.215 if i%2==0 else .15
        for s in (-1,1):
            p.face([point(0,tip,1.112),point(0,.0,1.142),point(s*.029,.07,1.107)],
                   'needle' if i==0 else 'gold' if s==1 else 'metal',(0,1,0))
    for i in range(16):
        a=math.pi*i/8
        p.pipe([(.246*math.cos(a),1.102,.246*math.sin(a)),(.246*math.cos(a),1.114,.246*math.sin(a))],.009,'cream',4)
    p.build()
    return m


def viewer():
    m=Model('viewer',(3.08,0,1.32),INK)
    p=m.part('Bayline park viewer • head and cast pedestal')
    p.pipe([(0,.0,0),(0,.072,0),(0,.153,0),(0,1.24,0)],
           [.224,.224,.083,.074],'joints',9)
    p.box((0,1.39,0),(.38,.253,.17),'metal')
    p.box((0,1.567,0),(.482,.244,.39),'pine')
    p.build()
    p=m.part('Sun hoods, eyecups and hand grips',1)
    p.pipe([(0,1.021,0),(0,1.073,0)],.092,'gold',10)
    p.pipe([(0,.742,0),(0,.782,0)],.083,'trail',9)
    for k in (-1,1):
        x=k*.137
        p.pipe([(x,1.542,-.181),(x,1.531,-.246),(x,1.52,-.332)],
               [.081,.112,.119],'joints',12)
        p.pipe([(x,1.52,-.332),(x,1.521,-.347)],.104,'gold',12)
        p.pipe([(x,1.521,-.347),(x,1.521,-.356)],.088,'#294751',12)
        p.pipe([(x,1.521,-.356),(x,1.521,-.36)],.055,'#7ba8ba',9)
        p.pipe([(x*.53,1.590,.177),(x*.53,1.604,.265)],.052,'trim',10)
        p.pipe([(x*.53,1.604,.265),(x*.53,1.608,.281)],.062,'joints',10)
        p.pipe([(k*.232,1.566,0),(k*.332,1.566,0),(k*.37,1.518,0),(k*.37,1.283,0)],.022,'gold',7)
        p.pipe([(k*.37,1.456,0),(k*.37,1.282,0)],.041,'joints',8)
    p.box((0,1.694,0),(.489,.032,.417),'metal')
    p.box((0,1.38,.099),(.131,.103,.043),'gold')
    p.box((0,1.395,.13),(.077,.021,.026),'trim')
    p.build()
    return m


if __name__=='__main__':
    clear()
    models=[shelter(),marker(),summit(),bench(),viewer()]
    for m in models:
        for ob in m.objects:
            for face in ob.data.polygons:
                face.use_smooth=False
    export(models,'studio-highlands.js')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((-.135,1.25,0))
            v.region_3d.view_distance=9.36
            v.region_3d.view_rotation=Vector(xyz((-.265,-.31,-1))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-highlands.blend'),compress=True)
