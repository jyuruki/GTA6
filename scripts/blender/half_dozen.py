"""Two friends at Palm Grove. Reuse the saved set and both live rigs."""
import os
import sys
import json
import tempfile
import subprocess
from pathlib import Path
import bpy
from mathutils import Matrix, Vector
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE))
from studio import xyz
from hardcourt import linear_keys
from tailor import dressed
from textiles import finish_cast
from skeleton import SPACE
from basket import basket
from handset import phone
from bayside import surface
import market


def transform(anchors):
    origin,*axes=(Vector(q) for q in anchors)
    basis=Matrix([p-origin for p in axes]).transposed().to_4x4()
    basis.translation=origin
    return SPACE @ basis @ SPACE.inverted()


def cast(show):
    for player in show['cast']:
        model=dressed(player,(0,0,0),show['title'])
        finish_cast(model.key)
        actor=next(ob for ob in model.collection.objects if ob.type=='ARMATURE')
        for frame,(x,y,z,a) in enumerate(player['positions'],1):
            actor.location=xyz((x,y,z))
            actor.rotation_euler.z=-a
            actor.keyframe_insert('location',frame=frame)
            actor.keyframe_insert('rotation_euler',frame=frame,index=2)
        linear_keys(actor)
        if not player['props']:continue
        # Both devices are separate assemblies. Parents share the root's
        # footsteps. Use the rotation at the hand for the moving props.
        for prop in (basket(),phone()):
            surface(prop)
            root=bpy.data.objects.new(prop.key+' • Grip',None)
            root.empty_display_size=.062
            root.parent=actor
            prop.collection.objects.link(root)
            root.rotation_mode='QUATERNION'
            for frame,anchors in enumerate(player['props'][prop.key],1):
                matrix=transform(anchors)
                assert abs(matrix.determinant()-1)<1e-5
                root.location=matrix.translation
                rot=matrix.to_quaternion()
                if frame>1 and rot.dot(root.rotation_quaternion)<0:rot.negate()
                root.rotation_quaternion=rot
                root.keyframe_insert('location',frame=frame)
                root.keyframe_insert('rotation_quaternion',frame=frame)
            linear_keys(root)
            root.animation_data.action.name='Ellis • '+prop.key
            for ob in prop.objects:ob.parent=root
            if prop.key=='Trug':fill(root,prop,show['goods'])
            else:
                for ob in prop.objects:
                    for mat in ob.data.materials:
                        slot=mat.name.split(' / ')[-1]
                        if slot not in ('oled','mark','enamel','cyan','list'):continue
                        bsdf=mat.node_tree.nodes.get('Principled BSDF')
                        bsdf.inputs['Emission Color'].default_value=mat.diffuse_color
                        bsdf.inputs['Emission Strength'].default_value=.69
    bpy.context.scene.frame_set(1)


def fill(root,prop,goods):
    market.models.clear()
    market.produce()
    for fruit in market.models:
        for src in fruit.objects:
            for index,item in enumerate(goods,1):
                if fruit.key!=item['model']:continue
                ob=src.copy()
                ob.name='Key lime • %02d'%index
                prop.collection.objects.link(ob)
                ob.parent=root
                ob.matrix_basis=transform(item['anchors'])
                for face in ob.data.polygons:face.use_smooth=False
            bpy.data.objects.remove(src,do_unlink=True)
        bpy.data.collections.remove(fruit.collection)
    assert len(goods)==6
    assert len([ob for ob in root.children if ob.name.startswith('Key lime')])==len(goods)


def mixdown(stage,show):
    with tempfile.TemporaryDirectory() as folder:
        target=Path(folder)/'Half a Dozen.wav'
        events={k:show[k] for k in ('fps','total','lines')}
        subprocess.run([os.getenv('PYTHON','python3'),str(HERE.parent/'music/half_dozen.py'),str(target)],
                       input=json.dumps(events),text=True,check=True)
        ed=stage.sequence_editor_create()
        take=ed.sequences.new_sound('Half a Dozen • Final mix',str(target),1,1)
        take.sound.pack()
        take.sound.filepath='//'+target.name
        assert take.frame_final_duration==stage.frame_end
    stage.sync_mode='AUDIO_SYNC'
    stage.render.use_sequencer=False


def lighting(stage):
    # Preserve the ambient store, dim the overhead rows and lift the
    # moving faces with the two rectangular panels at the window.
    for lamp in stage.objects:
        if lamp.type!='LIGHT':continue
        group=lamp.name.split('.')[0]
        lamp.data.energy*={'Sunshine':1.36,'Front windows':.84,'Warm':.53,
                            'Cold':.7,'From the street':.43}.get(group,.24)
    stage.view_settings.exposure=-.36
    fill=bpy.data.collections.new('Half a Dozen • Bounce panels')
    stage.collection.children.link(fill)

    def soft(name,position,aim,dimensions,power,color):
        light=bpy.data.lights.new(name,'AREA')
        ob=bpy.data.objects.new(name,light)
        light.shape='RECTANGLE'
        light.size,light.size_y=dimensions
        light.energy=power
        light.color=color
        ob.location=xyz(position)
        ob.rotation_euler=(Vector(xyz(aim))-ob.location).to_track_quat('-Z','Y').to_euler()
        fill.objects.link(ob)

    soft('Warm shelf return',(-5.736,2.183,3.102),(-3.44,1.46,1.56),(1.39,2.07),46,(1,.79,.62))
    soft('From the cold case',(-2.767,2.041,3.21),(-4.92,1.42,1.52),(1.12,1.92),35,(.74,.92,1))
    soft('The end of the aisle',(-4.606,2.22,.156),(-4.15,1.41,1.54),(1.694,.734),93,(1,.767,.5))


def coverage(stage,lines):
    c=bpy.data.collections.new('Half a Dozen • Lenses')
    stage.collection.children.link(c)

    def shot(name,f,lens,aperture,marks):
        d=bpy.data.cameras.new(name)
        cam=bpy.data.objects.new(name,d)
        c.objects.link(cam)
        d.clip_start=.027
        d.lens=lens
        d.dof.use_dof=True
        d.dof.aperture_fstop=aperture
        d.dof.aperture_blades=7
        for index,(frame,point,aim,focus) in enumerate(marks):
            cam.location=xyz(point)
            rot=(Vector(xyz(aim))-cam.location).to_track_quat('-Z','Y')
            cam.rotation_euler=rot.to_euler('XYZ',cam.rotation_euler) if index else rot.to_euler()
            d.dof.focus_distance=(Vector(xyz(focus))-cam.location).length
            d.dof.keyframe_insert('focus_distance',frame=frame)
            for path in ('location','rotation_euler'):cam.keyframe_insert(path,frame=frame)
        stage.timeline_markers.new(name,frame=f).camera=cam
        return cam

    mara=(-4.892,1.595,1.552);ellis=(-3.56,1.606,1.615)
    stage.camera=shot('01 • Early shift',1,33,4.5,[
        (1,(-5.29,1.018,5.71),(-4.452,.987,1.54),(-4.53,1.373,1.661)),
        (41,(-4.605,1.173,5.252),(-4.218,.933,1.524),(-4.16,1.437,1.67))])
    shot('02 • A question',42,47,3.6,[
        (42,(-3.526,1.572,2.504),(-4.764,1.516,1.542),mara),
        (63,(-3.61,1.626,2.482),(-4.765,1.533,1.556),mara)])
    shot('03 • Count them',64,38,5.9,[
        (64,(-3.756,1.394,2.337),(-3.37,.592,2.025),(-3.354,.571,2.014)),
        (91,(-3.699,1.364,2.287),(-3.361,.586,2.016),(-3.36,.573,2.012))])
    shot('04 • Half a dozen',92,46,3.3,[
        (92,(-4.956,1.451,2.515),(-3.746,1.479,1.592),ellis),
        (133,(-4.881,1.494,2.423),(-3.698,1.491,1.621),ellis)])
    shot('05 • That line',134,51,3.5,[
        (134,(-3.456,1.538,2.482),(-4.744,1.508,1.553),mara),
        (177,(-3.564,1.589,2.41),(-4.761,1.546,1.563),mara)])
    shot('06 • A thought',178,55,3.4,[
        (178,(-4.867,1.474,2.527),(-3.672,1.492,1.561),ellis),
        (220,(-4.816,1.501,2.496),(-3.65,1.512,1.577),ellis)])
    shot('07 • Pie',221,37,4.4,[
        (221,(-4.338,1.424,4.375),(-4.193,1.256,1.503),(-4.141,1.591,1.595)),
        (264,(-4.044,1.316,4.787),(-4.171,1.16,1.513),(-4.192,1.578,1.612))])
    for line in lines:
        stage.timeline_markers.new(line['speaker']+' • '+line['text'],frame=1+round(line['start']*stage.render.fps))


def build():
    show=json.loads(subprocess.check_output(['node',str(HERE/'basket.mjs')],text=True))
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'art/Bayline-mercado.blend'))
    stage=bpy.context.scene
    stage.name='Half a Dozen • Palm Grove'
    stage.render.fps=show['fps']
    stage.frame_end=show['total']
    stage.render.filepath='//frames/'
    stage.cycles.samples=24
    stage.cycles.max_bounces=5
    stage.cycles.diffuse_bounces=2
    stage.cycles.glossy_bounces=2
    stage.render.threads_mode='FIXED'
    stage.render.threads=3
    cast(show)
    lighting(stage)
    coverage(stage,show['lines'])
    mixdown(stage,show)
    stage.frame_set(42)
    for area in bpy.context.screen.areas:
        if area.type!='VIEW_3D':continue
        view=area.spaces.active
        view.overlay.show_overlays=False
        view.shading.color_type='MATERIAL'
        view.region_3d.view_perspective='CAMERA'
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.preferences.filepaths.save_version=0
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-basket.blend'),compress=True)


if __name__=='__main__':
    build()
