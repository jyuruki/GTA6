"""Bayline electric shuttle, street coach and modular station architecture."""
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, clear, export, section, xyz
from carriage import cabin,leaf,openings,shell,sides

TRIM = dict(metal='#97a9b0', silver='#d0d8d3', dark='#20323e', rubber='#161e27',
            rim='#8297a0', windows='#264455', upper='#436779', reflection='#638595',
            seam='#152b37', light='#fff6d9', amber='#ffb451', red='#e34753',
            paint='#edece0', steel='#4b6068', step='#dcab5d', brand='#138884',
            mint='#87ddbb', floor='#65747b', seat='#db7952', fabric='#375274',
            vinyl='#427775', ceiling='#dddacd', stanchion='#f5b950', led='#ffd478',
            iron='#4b5b63', windscreen='#284257')


def round_rect(w, y, half, fillet=.25):
    # Independently bevel the four corners, keeping the body sides straight.
    a, b, r = w, half, fillet
    return [(-a+r,y,-b),(a-r,y,-b),(a-r*.26,y,-b+r*.26),(a,y,-b+r),
            (a,y,b-r),(a-r*.26,y,b-r*.26),(a-r,y,b),(-a+r,y,b),
            (-a+r*.26,y,b-r*.26),(-a,y,b-r),(-a,y,-b+r),(-a+r*.26,y,-b+r*.26)]


def running_gear(model, rail, length, width):
    p = model.part('Air suspension and bogies' if rail else 'Axles and rims', 0, 'detail')
    for end in [-1, 1]:
        z = end*length*.61 if rail else (-2.34 if end<0 else 2.767)
        if rail:
            p.box((0, .36, z), (2.18, .414, 2.22), 'rubber')
        for s in [-1,1]:
            for t in ([-.74,.74] if rail else [0]):
                r = .299 if rail else .505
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
                    axle(w+.016,w+.06,.29,.26,'metal')
    p.build()


def doors(model, w, z, sign, threshold):
    # A pocket door consists of two separately animated leaves. Its joint is
    # signed by side, then by slide direction for the browser renderer.
    for way in [-1,1]:
        p = model.part(('Right' if sign>0 else 'Left')+' leaf', sign*(2 if way>0 else 1), 'detail')
        mid = z+.309*way
        leaf(p,sign,w,threshold,mid,way)
        obj=p.build()
        obj.location=xyz(model.offset)
        obj.keyframe_insert(data_path='location',frame=1)
        obj.location.y-=way*.59
        obj.keyframe_insert(data_path='location',frame=19)
        obj.keyframe_insert(data_path='location',frame=53)
        obj.location=xyz(model.offset)
        obj.keyframe_insert(data_path='location',frame=71)


def steps(model):
    p=model.part('Twin retractable steps with yellow nosing',3,'detail')
    for z in openings(False,1):
        p.box((.879,.131,z),(.582,.08,1.13),'dark')
        p.box((1.149,.161,z),(.049,.042,1.123),'step')
        for line in range(6):
            p.box((.76+line*.063,.173,z),(.034,.011,1.102),'metal')
        for side in (-1,1):
            p.box((.627,.093,z+side*.438),(.836,.044,.085),'steel')
    obj=p.build()
    for frame,x in [(1,0),(17,.64),(55,.64),(71,0)]:
        obj.location.x=model.offset[0]+x
        obj.keyframe_insert(data_path='location',frame=frame)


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
    else:
        shell(p,rings,paint,rail)
    p.build()
    if far:
        if not rail:
            p=model.part('Distant tyres')
            for s in [-1,1]:
                p.box((0,.42,s*length*.61),(2.49,.84,.92),'rubber')
            p.build()
        return model
    running_gear(model,rail,length,w)
    if not rail:
        steps(model)
    p=model.part('Glazing bars, thresholds and door surrounds')
    sides(p,rail,w,k,length)
    for s in (-1,1):
        for z in openings(rail,s):
            doors(model,w+.115,z,s,k)
    p.build()
    cabin(model,rail,w,k,length)
    p=model.part('Destination display and driving lights')
    for end in [-1,1]:
        # Above the swept glazing. LED route mark, framed destination blades.
        inset=.44 if rail else .13
        p.box((0,2.543+k,end*(length-inset)),(1.797,.347,.152),'rubber')
        for j in [-1,1]:
            p.box((j*.84,2.543+k,end*(length-inset+.077)),(.032,.217,.037),'amber')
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
    p.box((1.417,1.641,2.241),(1.39,1.78,.12),'dark')
    p.box((1.417,1.68,2.18),(1.18,1.5,.109),'paint')
    for i in range(3):
        p.box((1.2+i*.186,1.669,2.111),(.057,1.29,.037),['brand','seat','steel'][i])
        for j in range(4):
            p.box((1.2+i*.186,1.188+j*.273,2.08),(.109,.118,.027),'step')
    p.build()
    return [shelter]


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
