"""Build the editable resident wardrobe and the compact runtime kit."""
from pathlib import Path
import sys
import os
import json
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
import bmesh
from studio import Model,clear,material,xyz,game
from portrait_library import publish
from actors import palettes
from barber import CUTS,cut_mesh,eyewear
from resident_faces import NAMES,profile
from resident_clothes import body
from skeleton import skeleton

SUFFIX=['','Md','Lo']
base=dict(palettes['Mara'],knee='#cf9169',sock='#ddd7bd',sleeve='#cf9169',
          cap='#356666',apron='#2c514f',cuff='#5c7779',beard='#4a3633',stubble='#75463c',lens='#252c38',frame='#443838')


def collection(name):
    group=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    return group


def library(kit):
    models={}
    for level,suffix in enumerate(SUFFIX):
        def start(key):
            model=Model(key+suffix,(0,0,0),base,kit)
            models[model.key]=model
            return model
        for i,name in enumerate(NAMES):
            profile(start(name),i,level)
        for cut in CUTS:
            cut_mesh(start(cut),cut,level)
        for style in ('Slim','Classic'):
            body(start(style),style=='Slim',level)
        if level!=2:
            for frame in ('Sun','Round'):
                eyewear(start(frame),frame,level)
    for m in models.values():
        slots={mat.name.split(' / ',1)[1] for obj in m.objects for mat in obj.data.materials}
        m.palette={k:base[k] for k in sorted(slots)}
    return models


def blend_neck(model,data,fit):
    # The low-detail shirts keep a straight neck inside the head.
    # For the close rig cut that cylinder at exactly the same row as
    # studio-actor.js. Bridge the real shirt to the new weighted head.
    from nape import collar,attach
    shade=[j for j,m in enumerate(data.materials) if m.name.endswith(' / shade')]
    if not shade:return
    bm=bmesh.new()
    bm.from_mesh(data)
    upper=set()
    join=set()
    for f in bm.faces:
        if f.material_index not in shade or max(p.co.z for p in f.verts)<=1.50:
            continue
        for p in f.verts:
            if p.co.z>1.50:upper.add(p)
            else:join.add(game(p.co))
    if upper:
        assert len(join) in (14,16),len(join)
        bmesh.ops.delete(bm,geom=list(upper),context='VERTS')
        bm.to_mesh(data)
        data.update()
        part=model.part('Throat • fitted bridge',33)
        weights=collar(part,join)
        obj=part.build()
        attach(obj,weights)
        for v in obj.data.vertices:
            v.co=xyz(fit(game(v.co),32 if v.co.z>1.50 else 33))
        for i in shade:
            data.materials[i]=material(model.key+' / skin',model.palette['skin'])
    bm.free()


def styled(models,preset,i,folder,*,continuous=None):
    look=preset['look']
    face,body=look['face'],look['body']
    palette=dict(base,**look['colors'])
    model=Model(face+' • '+preset['person']['role'],((3.5-i)*.82,0,0),palette,folder)
    model.meta=models[face].meta
    # Match resident-style.js before attaching the bind pose and motion.
    def fit(point,bone):
        x,y,z=point
        height,width,waist=look['build']
        if bone in (32,37,38,47,48,49):
            return x,y+height,z
        bulk=waist*max(0,1-abs(y-1.105)*3.6) if bone in (33,0) else 0
        legs=1+.54*(width-1)
        breadth=legs if bone in (10,11,14,15,34,35) else legs+(width-legs)*min(1,max(0,(y-.78)/.25))
        return (x*(breadth+bulk*.6),y+height*min(1,max(0,(y-.1)/1.418)),z*(1+bulk)-.046*bulk)

    for key in [body,face,look['cut'],look.get('frame')]:
        if not key:
            continue
        for ob in models[key].objects:
            if ob['variants'] not in ['all','open']+look['layers']:
                continue
            data=ob.data.copy()
            if key==body and ob['joint']==33 and model.meta.get('neck'):
                blend_neck(model,data,fit)
            if key not in [body,face]:
                shape=models[face].meta
                for v in data.vertices:
                    v.co.x*=shape['width']
                    v.co.z=1.518+(v.co.z-1.518)*shape['height']
            for vert in data.vertices:
                vert.co=xyz(fit(game(vert.co),ob['joint']))
            for index,mat in enumerate(data.materials):
                slot=mat.name.split(' / ',1)[1]
                data.materials[index]=material(model.key+' / '+slot,palette[slot])
            obj=bpy.data.objects.new(face+' • '+ob.name,data)
            model.collection.objects.link(obj)
            obj.location=xyz(model.offset)
            obj['joint']=ob['joint']
            obj['variants']=ob['variants']
            obj['library']=key
            model.objects.append(obj)
    if model.meta.get('panel'):
        from ensemble_paint import paint
        paint(model,look)
    skeleton(model,preset['frames'],look['slim'],fit,continuous=continuous)
    return model


def stage(models):
    from actors import studio
    from mathutils import Vector
    lineup=os.environ.get('LINEUP','/tmp/bayline-lineup.json')
    presets=json.loads(Path(lineup).read_text())
    folder=collection('Bayline • street cast')
    for i,preset in enumerate(presets):
        styled(models,preset,i,folder)
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_end=44
    scene.timeline_markers.new('Idle',frame=1)
    scene.timeline_markers.new('Stride',frame=12)
    scene.frame_set(1)
    camera,orient=studio()
    camera.location=xyz((.06,1.4,-10.2))
    camera.data.type='ORTHO'
    camera.data.ortho_scale=6.84
    orient(camera,(0,.953,0))
    scene.cycles.samples=int(os.getenv('SAMPLES',12))
    for ob in scene.objects:
        if ob.type=='LIGHT':
            ob.location.x*=1.42
            ob.location.y*=1.45
            ob.data.size*=2.3
            ob.data.energy*=2.70
    # A long seamless cyclorama covers the horizon for an orthographic view.
    ground=bpy.data.objects.get('Backdrop')
    ground.location.z=.018
    ground.scale.x=ground.scale.y=3.
    ground.hide_set(True)
    bpy.ops.object.select_all(action='DESELECT')
    scene.render.resolution_x=2376
    scene.render.resolution_y=792
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.region_3d.view_location=Vector(xyz((0,.98,0)))
            v.region_3d.view_distance=5.4
            v.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
            v.region_3d.view_camera_zoom=7.0
    out=Path(os.environ.get('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-residents.blend'),compress=True)
    if os.environ.get('RENDER')=='1':
        def render(name):
            scene.render.filepath=str(out/(name+'.png'))
            bpy.ops.render.render(write_still=True)
        render('lineup')
        if os.getenv('PORTRAITS'):
            scene.render.resolution_x=2160
            scene.render.resolution_y=1100
            camera.data.ortho_scale=1.47
            heights={p['look']['face']:p['look']['build'][0] for p in presets}
            for ob in scene.objects:
                if ob.type=='ARMATURE':
                    ob.location.x*=.43
                    ob.location.z-=heights[ob.name.split(' • ',1)[0]]
            for side in (1,-1):
                camera.location=xyz((side*.70,1.669,-2.5))
                orient(camera,(side*.70,1.628,0))
                render('lineup-'+('left' if side==1 else 'right'))


def main():
    clear()
    kit=collection('Pattern library • unhide for all distances')
    models=library(kit)
    from contact import bake
    for model in models.values():
        bake(model)
    publish(models,'residents')
    kit.hide_viewport=kit.hide_render=True
    if os.environ.get('KIT_ONLY'):
        return
    stage(models)


if __name__=='__main__':
    main()
