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
    p.loft([section(0,y,0,r,r,8 if far else 24) for y,r in profile],
           lambda j,i:'band' if j in bands else 'glaze')
    p.build()
    return m


# Three bores line up with the independent thumb, middle and ring fingers.
# Angles were measured in the hand at the start, at the top and at release.
# Local +Z is the side facing the palm. Radii in metres, axes in mm.
SOCKETS=[((13,-56,91),.00995),((-9,-51,94),.00994),((45,-6,98),.01218)]
COVER=dict(ball='#472c75',swirl='#aa74d6',veil='#7653b4',jet='#362451',
           pearl='#d6b1e2',lip='#8969b3',socket='#271630',bore='#140e21')


def resin(x,y,z):
    u=x*6.31+sin(z*4.12+sin(y*4)*1.23)*1.38+1.84*y
    k=sin(u+sin(2.43*y-1.9*x)*1.42)
    return 'pearl' if k>.967 else 'swirl' if k>.61 else 'veil' if k>.084 else 'ball' if k>-.88 else 'jet'


def ball(far=False):
    from math import tan, sqrt
    from mathutils import geometry
    m=Model('RackBall' if far else 'HouseBall',(.58,.128,0),COVER)
    p=m.part('Poured resin and inset grips')
    r=.108
    n=5 if far else 12
    grid=[tan((2*i/n-1)*pi/4) for i in range(n+1)]
    def shell(poly):
        middle=sum(poly,Vector())/len(poly)
        p.face(poly,resin(*(middle/r)),middle)
    # A cube sphere keeps face density uniform up to both poles. The
    # boundaries of all six patches use the exact same angular samples.
    for i in range(3):
        for side in (-1,1):
            if i==2 and side>0 and not far:continue
            def sphere(x,y):
                u=[side,x,y]
                return Vector(u[-i:]+u[:-i]).normalized()*r
            for a,x in enumerate(grid[:-1]):
                for b,y in enumerate(grid[:-1]):
                    X,Y=grid[a+1],grid[b+1]
                    shell([sphere(x,y),sphere(X,y),sphere(X,Y),sphere(x,Y)])
    if not far:
        # Constrained triangles attach the rim vertices to the face
        # directly. There are no black discs sitting on top of the ball.
        seeds,edges,borders=[],[],[]
        axes=[(Vector(d).normalized(),size) for d,size in SOCKETS]
        for x in grid:
            for y in grid:
                v=Vector((x,y,1)).normalized()*r
                if all(v.cross(u).length>size+.006 for u,size in axes):
                    seeds.append(Vector((x,y)))
        for axis,size in axes:
            u=Vector((0,1,0)).cross(axis).normalized()
            v=axis.cross(u)
            def ring(width,depth):
                d=sqrt(r*r-width*width)-depth
                return [axis*d+(cos(TAU*k/16)*u+sin(TAU*k/16)*v)*width for k in range(16)]
            throat=ring(size+.00085,0)
            borders.append(list(range(len(seeds),len(seeds)+16)))
            edges.extend((borders[-1][i-1],j) for i,j in enumerate(borders[-1]))
            seeds.extend(Vector((a/c,b/c)) for a,b,c in throat)
            rings=[throat,ring(size,.00114),ring(size-.00007,.004),
                   ring(size-.00012,.038),ring(size-.001,.042)]
            for shellA,shellB,c in zip(rings,rings[1:],['lip','socket','bore','bore']):
                for i in range(16):
                    h=shellA[i]+shellA[i-1]
                    p.face([shellA[i-1],shellA[i],shellB[i],shellB[i-1]],c,axis*h.dot(axis)-h)
            p.face(rings[-1],'bore',axis)
        points,_,faces,_,_,source=geometry.delaunay_2d_cdt(seeds,edges,borders,0,.0000005)
        for ids,mask in zip(faces,source):
            if not mask:shell([Vector((*points[i],1)).normalized()*r for i in ids])
    ob=p.build()
    for slot in ob.data.materials:
        nodes=slot.node_tree.nodes
        bsdf=nodes['Principled BSDF']
        if 'bore' not in slot.name:
            bsdf.inputs['Roughness'].default_value=.174
            bsdf.inputs['Coat Weight'].default_value=.49
            bsdf.inputs['Coat Roughness'].default_value=.067
    m.meta=dict(radius=r,sockets=[] if far else SOCKETS)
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
    models=[pin(),pin(True),ball(),returner(),seat(),ball(True)]
    export(models,'studio-recreation.js',30000)
    if os.getenv('DATA_ONLY'):return
    models[-1].collection.hide_render=models[-1].collection.hide_viewport=True
    models[1].collection.hide_render=models[1].collection.hide_viewport=True
    for m in models[3:5]:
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
