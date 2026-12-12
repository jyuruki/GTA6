"""Armature binding and lit proof scene for the wildlife models."""
import bpy
from mathutils import Matrix,Vector,Euler
from math import pi
from studio import xyz,material
from actors import studio


def make_rigs(specimens):
    rigs=[]
    # Enter edit mode once for all the armatures, including the tiny insects.
    for model,record in specimens:
        data=bpy.data.armatures.new(record['name']+' • skeleton')
        rig=bpy.data.objects.new(record['name']+' • controls',data)
        model.collection.objects.link(rig)
        rig['species']=record['id']
        rig['library']=model.key
        rig.select_set(True)
        rigs.append(rig)
    bpy.context.view_layer.objects.active=rigs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    names=[]
    for rig,(model,record) in zip(rigs,specimens):
        bones=[]
        for j,(pivot,parent,channel) in enumerate(model.meta['rig']):
            b=rig.data.edit_bones.new('%02d • %s'%(j+1,channel[0]))
            b.head=xyz(pivot)
            b.tail=b.head+Vector((0,.046,0))
            if parent>=0:
                b.parent=bones[parent]
            bones.append(b)
        names.append([b.name for b in bones])
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for index,(rig,(model,record),labels) in enumerate(zip(rigs,specimens,names)):
        rig.data.display_type='STICK'
        for obj in model.objects:
            joint=obj['joint']
            obj.parent=rig
            if joint<0:
                continue
            group=obj.vertex_groups.new(name=labels[joint])
            group.add(list(range(len(obj.data.vertices))),1,'REPLACE')
            mod=obj.modifiers.new('Anatomy','ARMATURE')
            mod.object=rig
        animate(rig,record,labels)
        exhibit(index,rig,model,record)
    return rigs


def animate(rig,record,labels):
    # Conjugate the in-game XYZ rotations through the game-to-Blender
    # basis. With edit bones parallel to Blender Y this introduces no roll.
    basis=Matrix.Rotation(pi/2,3,'X')
    inverse=basis.transposed()
    action=bpy.data.actions.new(record['name']+' • '+record['gait'])
    rig.animation_data_create()
    rig.animation_data.action=action
    for name,frames in zip(labels,record['preview']):
        bone=rig.pose.bones[name]
        bone.rotation_mode='QUATERNION'
        rotations=[]
        for angles in frames:
            q=(basis@Euler(angles,'XYZ').to_matrix()@inverse).to_quaternion()
            if rotations:q.make_compatible(rotations[-1])
            rotations.append(q)
        path=bone.path_from_id('rotation_quaternion')
        for axis in range(4):
            curve=action.fcurves.new(path,index=axis,action_group=name)
            curve.keyframe_points.add(len(rotations))
            points=[n for frame,q in enumerate(rotations) for n in (frame+1,q[axis])]
            curve.keyframe_points.foreach_set('co',points)
            for key in curve.keyframe_points:
                key.interpolation='LINEAR'
            curve.update()


def exhibit(i,rig,model,record):
    # The bind geometry stays in metres. Only the gallery parent changes
    # scale, letting a butterfly share the contact sheet with a manatee.
    vertices=[v.co.copy() for obj in model.objects for v in obj.data.vertices]
    low=Vector([min(v[k] for v in vertices) for k in range(3)])
    high=Vector([max(v[k] for v in vertices) for k in range(3)])
    ratio=2.94/max(high-low)
    rig.scale=(ratio,)*3
    rig.rotation_euler.z=-.968
    centre=(low+high)*.5
    centre.z=low.z
    lift=.43 if record['gait'] in ('swimmer','flier','soarer','flutter') else .092
    loc=Vector(xyz(((i%8-3.5)*4.1,lift,(i//8-2.5)*4.7)))
    rig.location=loc-(rig.rotation_euler.to_matrix()@centre)*ratio
    rig['gallery_scale']=ratio
    rig['metres']=tuple(high-low)


def gallery():
    scene=bpy.context.scene
    scene.render.fps=12
    scene.frame_start=1
    scene.frame_end=49
    scene.frame_set(1)
    camera,look=studio()
    camera.name='Natural history • proof table'
    camera.data.type='ORTHO'
    camera.data.ortho_scale=33.67
    camera.location=xyz((0,29.3,32.1))
    look(camera,(0,.916,0))
    scene.render.resolution_x=2400
    scene.render.resolution_y=1600
    scene.cycles.samples=16
    scene.view_settings.look='AgX - Medium High Contrast'
    for obj in scene.objects:
        if obj.type=='LIGHT':
            obj.location*=7.3
            obj.data.energy*=58
            obj.data.size*=6.5
        if obj.name=='Backdrop':
            obj.data.materials[0]=material('Limestone','#9eaaa6')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='MATERIAL'
            space.shading.light='STUDIO'
            space.shading.show_cavity=True
            space.overlay.show_overlays=False
            space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=11
            space.clip_end=1400
