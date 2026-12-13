"""Grassrivers timber spans, summit platforms and park railings.

Coordinates are Y-up metres. X spans the trail. Walking forward decreases Z.
Part 0 is common, 1 adds joinery near the walker and 2 is a low-detail proxy.
"""
import math
import os
from pathlib import Path
import sys
import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import Model,clear,export,xyz,game,linear
from cedar import bake_wood

INK=dict(boards='#b38857',end='#96653d',grain='#775138',honey='#bb844f',
         foot='#73513b',heart='#885b3c',shade='#4a332b',check='#725744',
         bronze='#af8952',guard='#af7a4f',cut='#caa271',trim='#e0b47c',
         metal='#48585a',wire='#92928b',ferrule='#305959',enamel='#356d67',
         trail='#eb963b',bone='#fff3c5',bolt='#c5bca6')


def beam(p,start,end,w,h,color,bevel=0,caps=False):
    a,b=map(Vector,[start,end])
    axis=(b-a).normalized()
    u=axis.cross(Vector((0,1,0))).normalized()
    v=u.cross(axis)
    assert u.length>.99
    r,t=w*.5,h*.5
    profile=[(-r,-t),(r,-t)]
    if bevel:
        profile.extend([(r,t-bevel),(r-bevel,t),(-r+bevel,t),(-r,t-bevel)])
    else:
        profile.extend([(r,t),(-r,t)])
    def section(base):
        return [base+u*x+v*y for x,y in profile]
    p.loft([section(a),section(b)],color,caps=caps)


def post(p,x,z,size,floor,top,col,cap=False):
    d=size/2
    def ring(y,w):
        return [(x-w,y,z-w),(x+w,y,z-w),(x+w,y,z+w),(x-w,y,z+w)]
    p.loft([ring(floor,d),ring(top,d)],col,caps=cap)


def deck(p,half,run,shader='boards'):
    # This split is the same one used for ground support on the ramp.
    for lo,hi in ((-half,0),(0,half)):
        p.face([(lo,0,0),(hi,0,0),(hi,0,-run),(lo,0,-run)],shader,(0,1,0))
    for x in (-half,half):
        p.face([(x,0,0),(x,0,-run),(x,-.19,-run),(x,-.19,0)],'grain',(x,0,0))
    p.face([(-half,-.19,0),(half,-.19,0),(half,-.19,-run),(-half,-.19,-run)],'shade',(0,-1,0))


def lookout():
    m=Model('lookout',(0,0,0),INK)
    p=m.part('Rim • boards and outside stringers')
    deck(p,3.1,4.28)
    for z,face in ((0,1),(-4.28,-1)):
        p.face([(-3.1,0,z),(3.1,0,z),(3.1,-.19,z),(-3.1,-.19,z)],'foot',(0,0,face))
    pillars=[(x,-d) for d in (0,4.2) for x in ([-3,-1.6,1.6,3] if d==0 else [-3,-1,1,3])]
    pillars.extend([(x,-2.1) for x in (-3,3)])
    panels=[]
    for x in (-3.,3.):
        panels.extend([((x,0.),(x,-2.1)),((x,-2.1),(x,-4.2))])
        panels.append(((x,0.),(math.copysign(1.6,x),0.)))
    for x in (-3.,-1.,1.):
        panels.append(((x,-4.2),(x+2,-4.2)))
    for i,(x,z) in enumerate(pillars):
        post(p,x,z,.153,-2.3,1.014,'heart' if i%3 else 'grain')
    p.build()
    p=m.part('Rim • scarf joints and waxed caps',1)
    for x,z in pillars:
        p.box((x,1.035,z),(.192,.102,.192),'guard')
        p.box((x,1.109,z),(.178,.046,.178),'ferrule')
        post(p,x,z,.163,.023,.198,'metal')
        post(p,x,z,.167,.181,.203,'wire')
        post(p,x,z,.164,.84,.921,'ferrule')
        post(p,x,z,.165,.091,.145,'enamel')
    p.build()
    p=m.part('Rim • handrails and three tension lines',1)
    for (x,z),(x1,z1) in panels:
        def line(h,w,t,slot,bevel):
            beam(p,(x,h,z),(x1,h,z1),w,t,slot,bevel)
        line(1.037,.171,.095,'honey',.022)
        line(.105,.061,.133,'foot',0)
        for y in (.343,.557,.771):
            p.pipe([(x,y,z),(x1,y,z1)],.012,'wire',3,caps=False)
    p.build()
    p=m.part('Rim • outer ledgers and bracing',1)
    for x in (-3.107,3.107):
        p.box((x,-.036,-2.141),(.021,.061,4.282),'end')
        for s in (-1,1):
            beam(p,(x*.957,-.965,-2.1+1.884*s),(x*.957,-.222,-2.1+.072*s),
                 .112,.157,'grain')
    for z in (-.165,-2.1,-4.104):
        p.box((0,-.277,z),(6.23,.214,.168),'foot')
        for x in (-3.117,3.117):
            p.box((x,-.26,z),(.034,.231,.182),'ferrule')
    p.build()
    p=m.part('Rim • trail paint and brass plates',1)
    for x in (-1.596,1.596):
        p.box((x,.65,.081),(.116,.236,.019),'enamel')
        p.box((x,.671,.094),(.057,.134,.013),'trail')
        for y in (.569,.747):
            p.pipe([(x,y,.089),(x,y,.096)],.009,'bolt',5,caps=False)
    p.build()
    p=m.part('Rim • distant rails',2)
    for a,b in panels:
        x,z=a
        u,v=b
        beam(p,(x,1.03,z),(u,1.03,v),.164,.108,'honey')
    p.build()
    return m


def slough():
    m=Model('span',(0,0,4.5),INK)
    p=m.part('Slough • cypress boards, soffit and joists')
    deck(p,1.6,4.5)
    for x in (-1.578,1.578):
        post(p,x,0,.165,-2.28,1.01,'foot')
    p.build()
    p=m.part('Slough • threshold',0,'threshold')
    p.face([(-1.6,0,0),(1.6,0,0),(1.6,-.19,0),(-1.6,-.19,0)],'end',(0,0,1))
    p.build()
    p=m.part('Slough • saddle blocks and reflection strips',1)
    for x in (-1.578,1.578):
        post(p,x,0,.186,.083,.213,'ferrule')
        post(p,x,0,.211,.986,1.096,'heart')
        p.box((x,1.111,0),(.193,.035,.191),'metal')
        # Enamel tabs on the two faces toward the walking lane. The
        # backing is buried in the upright, so retain only the face.
        for z in (-.088,.088):
            for b,t,col in ((.598,.701,'trail'),(.701,.735,'bone')):
                p.face([(x-.052,b,z),(x+.052,b,z),(x+.052,t,z),(x-.052,t,z)],col,(0,0,z))
        beam(p,(x,1.04,0),(x,1.04,-4.5),.184,.096,'guard',.024)
        beam(p,(x,.071,0),(x,.071,-4.5),.087,.111,'grain')
        for y in (.357,.614,.797):
            p.pipe([(x,y,0),(x,y,-4.5)],.0112,'wire',3,caps=False)
        beam(p,(x*.825,-.333,0),(x*.825,-.333,-4.5),.144,.316,'foot')
    p.box((0,-.24,0),(3.417,.183,.153),'shade')
    p.build()
    p=m.part('Slough • distant rail',2)
    for x in (-1.578,1.578):
        beam(p,(x,1.036,0),(x,1.036,-4.5),.175,.103,'guard')
    p.build()
    return m



def rim_rail():
    m=Model('rim',(4.1,0,.03),INK)
    p=m.part('Cliff walk • square cypress anchor')
    post(p,0,0,.149,-.742,1.095,'grain',True)
    p.build()
    p=m.part('Cliff walk • galvanized hat and cable shoes',1)
    p.box((0,1.116,0),(.177,.058,.173),'metal')
    post(p,0,0,.162,.028,.236,'ferrule')
    post(p,0,0,.17,.212,.236,'bronze')
    post(p,0,0,.155,.72,.767,'trail')
    post(p,0,0,.157,.812,.837,'bone')
    p.build()
    p=m.part('Cliff walk • cedar rail and tension pair',0,'rail')
    beam(p,(0,1.015,0),(0,1.015,-4.2),.148,.112,'guard',.024)
    p.build()
    p=m.part('Cliff walk • turnbuckles',1,'rail')
    for h in (.378,.643):
        p.pipe([(0,h,0),(0,h,-4.2)],.0156,'metal',3,caps=False)
        p.pipe([(0,h,-.058),(0,h,-.229)],.034,'wire',5,caps=False)
    p.build()
    return m


def wood_shader(model,texture,width,length):
    material=bpy.data.materials[model.key+' / boards']
    # The planks sit flush on the actual walking surface. In the viewport
    # their grain and the fastener recesses share the same filtered image.
    for ob in model.objects:
        if material.name not in ob.data.materials:
            continue
        data=ob.data
        uv=data.uv_layers.new(name='Cedar cut')
        for loop in data.loops:
            x,_,z=game(data.vertices[loop.vertex_index].co)
            uv.data[loop.index].uv=((x/width+.5)*(2 if width>5 else 1),1+z/length)
    nodes=material.node_tree.nodes
    link=material.node_tree.links.new
    def node(kind,x,y):
        obj=nodes.new('ShaderNode'+kind)
        obj.location=x,y
        return obj
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.69
    t=node('TexImage',-1224,383)
    t.image=texture
    split=node('SeparateColor',-848,388)
    link(t.outputs['Color'],split.inputs[0])
    mix=node('MixRGB',-611,313)
    mix.inputs[1].default_value=linear('#a19480')
    mix.inputs[2].default_value=linear('#b87940')
    link(split.outputs[2],mix.inputs[0])
    val=node('Math',-608,485)
    val.operation='MULTIPLY'
    val.inputs[1].default_value=1.96
    link(split.outputs[0],val.inputs[0])
    color=node('MixRGB',-383,422)
    color.blend_type='MULTIPLY'
    color.inputs[0].default_value=1
    link(mix.outputs[0],color.inputs[1])
    link(val.outputs[0],color.inputs[2])
    link(color.outputs[0],bs.inputs['Base Color'])
    bump=node('Bump',-401,-24)
    link(split.outputs[0],bump.inputs['Height'])
    bump.inputs['Strength'].default_value=.61
    bump.inputs['Distance'].default_value=.023
    link(bump.outputs['Normal'],bs.inputs['Normal'])


def viewport():
    focus=Vector(xyz((-.29,-.862,.74)))
    eye=Vector(xyz((-6.1,4.23,8.2)))
    rotation=(focus-eye).to_track_quat('-Z','Y')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.shading.cavity_type='BOTH'
            v.shading.show_shadows=True
            v.shading.curvature_ridge_factor=1.4
            v.shading.curvature_valley_factor=1.3
            v.overlay.show_overlays=False
            v.region_3d.view_rotation=rotation
            v.region_3d.view_location=focus
            v.region_3d.view_distance=12.4
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=40
    scene.cycles.use_denoising=False
    scene.render.resolution_x=1440
    scene.render.resolution_y=900
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Blue hour')
    scene.world.color=(.443,.58,.696)
    bpy.ops.object.camera_add(location=eye)
    cam=bpy.context.object
    cam.rotation_euler=rotation.to_euler()
    cam.data.lens=26.4
    cam.name='Slough entrance'
    scene.camera=cam
    bpy.ops.object.light_add(type='SUN',location=(4,-2,7))
    sun=bpy.context.object
    sun.rotation_euler=Vector((-.59,.61,-.92)).to_track_quat('-Z','Y').to_euler()
    sun.data.angle=.114
    sun.data.energy=3.7
    sun.data.color=(1,.806,.626)
    bpy.ops.object.select_all(action='DESELECT')


if __name__=='__main__':
    clear()
    models=[lookout(),slough(),rim_rail()]
    image,file=bake_wood()
    models[0].meta=dict(texture=file,width=6.2,run=4.28)
    models[1].meta=dict(width=3.2,run=4.5)
    models[2].meta=dict(run=4.2)
    for model in models:
        for ob in model.objects:
            for face in ob.data.polygons:
                face.use_smooth=False
        if model.key!='rim':
            wood_shader(model,image,model.meta['width'],model.meta['run'])
    export(models,'studio-rim.js')
    for m in models:
        for ob in m.objects:
            if ob['joint']==2:
                ob.hide_render=True
                ob.hide_set(True)
    # In the game the following piece supplies each rail's last post.
    # Complete the loose sample for inspection in Blender.
    for ob in models[2].objects:
        if ob['variants']=='rail':
            continue
        cap=ob.copy()
        cap.name=ob.name+' • end sample'
        cap.location.y+=4.2
        models[2].collection.objects.link(cap)
    # The third model is a separate sample in the editing view.
    models[2].collection.hide_render=True
    viewport()
    bpy.ops.mesh.primitive_plane_add(size=1024,location=(0,0,-2.302))
    floor=bpy.context.object
    floor.name='Studio floor • preview only'
    mat=bpy.data.materials.new('Warm clay')
    mat.diffuse_color=linear('#c3b8a2')
    floor.data.materials.append(mat)
    floor.hide_set(True)
    bpy.ops.object.select_all(action='DESELECT')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-rim.blend'),compress=True)
