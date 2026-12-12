"""Bayline electric shuttle, street coach and modular station architecture."""
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, clear, export, section, xyz

TRIM = dict(metal='#97a9b0', silver='#d0d8d3', dark='#20323e', rubber='#161e27',
            rim='#8297a0', windows='#264455', upper='#436779', reflection='#638595',
            seam='#152b37', light='#fff6d9', amber='#ffb451', red='#e34753',
            paint='#edece0', steel='#4b6068', step='#dcab5d', brand='#138884',
            mint='#87ddbb', floor='#a49d94', seat='#db7952')


def round_rect(w, y, half, fillet=.25):
    # Independently bevel the four corners, keeping the body sides straight.
    a, b, r = w, half, fillet
    return [(-a+r,y,-b),(a-r,y,-b),(a-r*.26,y,-b+r*.26),(a,y,-b+r),
            (a,y,b-r),(a-r*.26,y,b-r*.26),(a-r,y,b),(-a+r,y,b),
            (-a+r*.26,y,b-r*.26),(-a,y,b-r),(-a,y,-b+r),(-a+r*.26,y,-b+r*.26)]


def panel(p, x, path, color):
    p.face([(x, y, z) for z, y in path], color, (x, 0, 0))


def running_gear(model, rail, length, width):
    p = model.part('Air suspension and bogies' if rail else 'Axles and rims', 0, 'detail')
    for end in [-1, 1]:
        z = end * length*.61
        if rail:
            p.box((0, .42, z), (2.18, .45, 2.22), 'rubber')
        for s in [-1,1]:
            for t in ([-.74,.74] if rail else [0]):
                r = .34 if rail else .505
                w = .82 if rail else width
                def axle(a,b,r0,r1,col):
                    p.pipe([(a*s,r,z+t),(b*s,r,z+t)],[r0,r1],col,14,axis=(0,1,0))
                axle(w-.33,w+.03,r*.94,r,'steel' if rail else 'rubber')
                if not rail:
                    axle(w+.03,w+.065,r,r*.90,'rubber')
                    axle(w+.068,w+.075,.327,.307,'silver')
                    axle(w+.077,w+.084,.237,.211,'steel')
                    axle(w+.086,w+.115,.126,.095,'rim')
                else:
                    axle(w+.03,w+.06,.29,.26,'metal')
    p.build()


def doors(model, w, z, sign, threshold):
    # A pocket door consists of two separately animated leaves. Its joint is
    # signed by side, then by slide direction for the browser renderer.
    for way in [-1,1]:
        p = model.part(('Right' if sign>0 else 'Left')+' leaf', sign*(2 if way>0 else 1), 'detail')
        mid = z+.309*way
        p.box((sign*(w+.023),1.44+threshold,mid),(.048,2.19,.605),'brand')
        p.box((sign*(w+.052),1.71+threshold,mid),(.022,1.42,.52),'dark')
        p.box((sign*(w+.069),1.72+threshold,mid),(.018,1.24,.43),'windows')
        p.box((sign*(w+.081),2.23+threshold,mid),(.01,.09,.43),'reflection')
        p.box((sign*(w+.068),.63+threshold,mid),(.015,.047,.54),'mint')
        p.box((sign*(w+.082),1.32+threshold,z+.05*way),(.026,.29,.024),'metal')
        obj=p.build()
        obj.location=xyz(model.offset)
        obj.keyframe_insert(data_path='location',frame=1)
        obj.location.y-=way*.59
        obj.keyframe_insert(data_path='location',frame=19)
        obj.keyframe_insert(data_path='location',frame=53)
        obj.location=xyz(model.offset)
        obj.keyframe_insert(data_path='location',frame=71)


def vehicle(rail, far=False):
    w = 1.295 if rail else 1.21
    length = 5.65 if rail else 4.74
    k = .28 if rail else 0
    palette = TRIM if rail else {**TRIM, 'brand':'#cf5842', 'mint':'#ffd376'}
    key = ('Rail' if rail else 'Bus') + ('Distant' if far else '')
    model = Model(key, (-2.3 if rail else 2.3,0,0), palette)
    p = model.part('Perimeter and continuous glass')
    profile = [(w-.18,.18+k,length-.34),
               (w-.04,.32+k,length-.08),(w,.42+k,length),
               (w,.83+k,length),(w,1.01+k,length),
               (w,1.19+k,length-.02),(w-.016,2.51+k,length-(.39 if rail else .12)),
               (w-.03,2.67+k,length-(.5 if rail else .15)),
               (w-.08,2.82+k,length-(.59 if rail else .19)),
               (w-.26,2.93+k,length-(.71 if rail else .35))]
    paint=['rubber','brand','paint','brand','mint','windows','seam','paint','silver']
    rings=[round_rect(a,h,b,.45 if rail else .27) for a,h,b in profile]
    if far:
        rings=[[r[i] for i in (0,1,3,4,6,7,9,10)] for r in rings]
    p.loft(rings,lambda b,i:paint[b])
    p.build()
    if far:
        if not rail:
            p=model.part('Distant tyres')
            for s in [-1,1]:
                p.box((0,.42,s*length*.61),(2.49,.84,.92),'rubber')
            p.build()
        return model
    running_gear(model,rail,length,w)
    p=model.part('Passenger bays, section bars and window highlights')
    for s in [-1,1]:
        x=s*(w+.014)
        for i in range(-4,5):
            z=i*(1.08 if rail else .96)
            width=1.015 if rail else .897
            p.box((x,1.878+k,z),(.031,1.274,width),'seam')
            p.box((x+s*.024,1.87+k,z),(.022,1.17,width-.062),'windows')
            p.box((x+s*.041,2.244+k,z),(.014,.38,width-.062),'upper')
            p.box((x+s*.052,2.387+k,z),(.007,.034,width-.062),'reflection')
            # Split the reflection into narrow independent panes.
            if i in [-1,0,1,2]:
                panel(p,x+s*.058,[(z-.34,2.05+k),(z-.15,2.05+k),
                                   (z+.11,2.424+k),(z-.08,2.424+k)],'reflection')
        for z in ([-3.05,3.05] if rail else [-3.65,1.31] if s>0 else []):
            p.box((x+s*.009,1.44+k,z),(.034,2.28,1.336),'seam')
            p.box((x+s*.068,.351+k,z),(.156,.055,1.27),'step')
            doors(model,w+.084,z,s,k)
        # A rising tide mark, front to back.
        for j,col in enumerate(['brand','mint','brand']):
            z=-1.13+j*.42
            panel(p,s*(w+.034),[(z-.36,.48+k),(z,.48+k),(z+.48,.889+k),(z+.12,.889+k)],col)
        for end in [-1,1]:
            p.box((x,1.087+k,end*(length-.74)),(.034,.068,.13),'amber')
    p.build()
    p=model.part('Destination display and driving lights')
    for end in [-1,1]:
        # Above the swept glazing. LED route mark, framed destination blades.
        inset=.44 if rail else .13
        p.box((0,2.54+k,end*(length-inset)),(1.63,.32,.14),'rubber')
        p.box((-.53,2.54+k,end*(length-inset+.08)),(.31,.2,.028),'amber')
        for j in [-1,1]:
            p.box((.17,2.54+k+j*.053,end*(length-inset+.077)),(.87,.046,.034),'amber')
        p.box((0,.345+k,end*length),(1.67,.169,.14),'rubber')
        p.box((0,.527+k,end*(length+.025)),(.394,.121,.064),'step')
        for s in [-1,1]:
            p.box((s*.689,.77+k,end*(length+.021)),(.364,.204,.067),'seam')
            p.box((s*.689,.81+k,end*(length+.063)),(.289,.069,.036),'light' if end<0 else 'red')
            p.box((s*.62,.72+k,end*(length+.064)),(.154,.043,.038),'amber' if end<0 else 'red')
            p.box((s*.598,1.39+k,end*(length-.067 if rail else length-.012)),(.25,.032,.055),'steel')
            p.pipe([(s*.62,1.39+k,end*(length-.038 if rail else length+.024)),
                    (s*.18,1.68+k,end*(length-.116 if rail else length-.01))],.018,'rubber',5)
    if not rail:
        for s in [-1,1]:
            p.pipe([(s*1.03,2.622,-4.33),(s*1.418,2.56,-4.62),
                    (s*1.45,2.28,-4.69)],.042,'rubber',6)
            p.box((s*1.45,2.13,-4.69),(.18,.38,.146),'seam')
            p.box((s*1.45,2.13,-4.61),(.153,.341,.027),'metal')
    p.build()
    p=model.part('Heat exchangers and rooftop fairing')
    for z in ([-1.52,1.52] if rail else [1.29]):
        p.loft([section(0,y,z,a,b,12,power=.35) for y,a,b in
                [(2.91+k,.91,1.37),(3.07+k,.864,1.221),(3.137+k,.67,1.14)]],'metal')
        for j in range(-4,5):
            p.box((0,3.149+k,z+j*.186),(1.14,.029,.115),'steel')
    p.build()
    return model


def architecture():
    shelter=Model('Shelter',(0,0,10),TRIM)
    p=shelter.part('Sunshade with fins, route case and bench')
    for x in [-2.52,2.52]:
        p.box((x,1.68,2.31),(.17,3.36,.223),'steel')
        p.box((x,.144,2.31),(.41,.29,.46),'metal')
    p.box((0,3.213,1.28),(5.81,.17,3.17),'silver')
    p.box((0,3.42,-.16),(5.83,.52,.24),'brand')
    p.box((0,3.05,.26),(4.5,.07,.12),'light')
    for x in [-1.7,-.1,1.5]:
        p.box((x,1.7,2.39),(1.53,2.43,.1),'upper')
        p.box((x,1.39,2.328),(1.5,.08,.026),'mint')
    for x in [-2.18,-.39]:
        p.box((x,.224,1.72),(.104,.448,.512),'dark')
    for i in range(3):
        p.box((-1.29,.482,1.49+i*.211),(2.19,.1,.179),'seat')
    for i in range(3):
        p.box((-1.29,.721+i*.183,2.041),(2.19,.14,.091),'seat')
    p.box((1.417,1.641,2.28),(1.39,1.78,.12),'dark')
    p.box((1.417,1.68,2.18),(1.18,1.5,.109),'paint')
    for i in range(3):
        p.box((1.2+i*.186,1.669,2.111),(.057,1.29,.037),['brand','seat','steel'][i])
        for j in range(4):
            p.box((1.2+i*.186,1.188+j*.273,2.08),(.109,.118,.027),'step')
    p.build()
    tower=Model('Lift',(0,0,15),TRIM)
    p=tower.part('Platform lift and street ticket reader')
    p.box((0,7.34,1.62),(3.16,14.68,2.9),'upper')
    for s in [-1,1]:
        p.box((s*1.61,7.29,1.52),(.22,14.58,3.17),'silver')
        p.box((s*.562,1.279,.075),(1.095,2.558,.22),'metal')
        p.box((s*.567,1.682,-.062),(.74,.736,.062),'windows')
        p.box((s*1.321,7.29,.032),(.179,14.58,.332),'steel')
    p.box((0,2.862,.032),(2.5,.512,.33),'dark')
    p.box((0,3.362,-.74),(3.77,.19,1.89),'brand')
    for h in [4.023,6.86,9.73,12.6]:
        p.box((0,h,.034),(2.48,.14,.382),'silver')
    p.box((-1.92,.73,-.38),(.46,1.46,.55),'dark')
    p.box((-1.92,1.33,-.629),(.413,.79,.197),'brand')
    p.box((-1.92,1.428,-.748),(.283,.229,.06),'mint')
    p.build()
    return [shelter,tower]


def build():
    clear()
    models=[vehicle(is_rail,distant) for distant in (False,True) for is_rail in (True,False)]
    models.extend(architecture())
    scene=bpy.context.scene
    scene.frame_start=1
    scene.frame_end=71
    scene.frame_set(1)
    for m in models:
        for ob in m.objects:
            for poly in ob.data.polygons:
                poly.use_smooth=False
    export(models,'studio-transit.js')
    for m in models[2:4]:
        m.collection.hide_render=m.collection.hide_viewport=True
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((0,1.3,0))
            v.region_3d.view_distance=18
            v.region_3d.view_rotation=Vector(xyz((-.62,-.46,.77))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-transit.blend'),compress=True)


if __name__=='__main__':
    build()
