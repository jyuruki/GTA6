"""Editable ten-pin equipment, in metres."""
from math import sin, cos, pi
import os
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, TAU, clear, section, xyz, export

PALETTE=dict(glaze='#fff4e1', band='#da3447', charcoal='#352e3d', trim='#172531',
             ball='#6e3ca3', swirl='#a466cb', inside='#20192e',
             brand='#157374',silver='#a6b3be',
             vinyl='#b75150', cushion='#d06a5d', piping='#f4c27a', foot='#343041')


def pin(far=False):
    m=Model('LanePin' if far else 'Pin',(-.64,0,0),PALETTE)
    p=m.part('Lathed maple and enamel')
    profile=[(0,.026),(.01,.032),(.057,.052),(.093,.0604),(.129,.0581),
             (.179,.044),(.213,.031),(.232,.026),(.247,.024),(.257,.024),
             (.27,.0238),(.289,.025),(.313,.032),(.334,.038),(.354,.035),
             (.372,.023),(.381,.01)]
    if far:
        profile=[profile[k] for k in [0,3,5,7,10,13,16]]
    bands={3} if far else {7,9}
    p.loft([section(0,y,0,r,r,7 if far else 14) for y,r in profile],
           lambda j,i:'band' if j in bands else 'glaze')
    p.build()
    return m


def ball():
    m=Model('HouseBall',(.58,.128,0),PALETTE)
    p=m.part('Urethane cover')
    r=.108
    n=24
    rings=[]
    for j in range(15):
        a=(j/14-.5)*pi
        ring=[]
        for i in range(n):
            az=TAU*i/n+sin(a*3)*.62
            ring.append((sin(az)*r*cos(a),r*sin(a),cos(az)*r*cos(a)))
        rings.append(ring[::-1])
    p.loft(rings,lambda j,i:'swirl' if i%8 in [1,2] else 'ball',False)
    p.build()
    p=m.part('Three bevels')
    for x,z,radius in [(-.024,-.018,.011),(.014,-.023,.011),(.011,.044,.014)]:
        u=Vector((x,(r**2-x**2-z**2)**.5,z)).normalized()
        p.pipe([u*.102,u*.109],[radius+.002,radius],'inside',12)
    p.build()
    return m


def returner():
    m=Model('BallReturn',(1.36,0,.34),PALETTE)
    p=m.part('Belt housing with track')
    p.loft([section(0,y,.582,a,b,12,power=.46) for y,a,b in
            [(0,.264,.51),(.18,.282,.521),(.466,.283,.467),(.689,.26,.446),(.754,.229,.38)]],'vinyl')
    p.box((0,.462,.103),(.371,.274,.079),'inside')
    for x in [-.132,.132]:
        p.pipe([(x,.407,.08),(x,.349,-.928),(x,.039,-.933)],.038,'silver',8)
    for i,col in enumerate(['swirl','brand','piping']):
        p.oval((0,.445,-.125-i*.257),(.108,.108,.108),col,10,6)
    p.build()
    return m


def seat():
    m=Model('Seats',(-1.95,0,.3),PALETTE)
    p=m.part('Three-seat curved vinyl bench')
    for i in [-1,0,1]:
        x=i*.693
        p.loft([section(x,y,0,w,d,12,power=.48) for y,w,d in
                [(.29,.267,.28),(.379,.333,.312),(.465,.315,.3),(.482,.282,.255)]],
                lambda j,k:['vinyl','cushion','piping'][j])
        p.loft([section(x,y,z,w,.075,12,power=.5) for y,z,w in
                [(.394,.224,.313),(.785,.32,.328),(.884,.341,.266),(.91,.35,.206)]],
                lambda j,k:['vinyl','cushion','piping'][j])
    for x in [-.72,.72]:
        p.pipe([(x,.036,0),(x,.352,0)],[.115,.064],'foot',8)
    p.build()
    return m


def build():
    clear()
    models=[pin(),pin(True),ball(),returner(),seat()]
    export(models,'studio-recreation.js')
    models[1].collection.hide_render=models[1].collection.hide_viewport=True
    for m in models[3:]:
        for o in m.objects:
            for p in o.data.polygons:p.use_smooth=False
    scene=bpy.context.scene
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((0,1.25,.34))
            v.region_3d.view_distance=7.4
            v.region_3d.view_rotation=Vector(xyz((-.52,-.49,.97))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-recreation.blend'),compress=True)


if __name__=='__main__':
    build()
