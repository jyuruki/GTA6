"""Attach the cast armatures and bake motion using game-space transforms."""
import bpy
from mathutils import Matrix
from studio import xyz
from fabric import attach
from hands import wrist_bones

ORDER=[0,33,32,10,11,14,15,34,35,12,13,16,17,36,38,37,39,40,41,42,43,44,45,46,47,48,49]
SPACE=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))


def skeleton(model,frames,narrow=None,fit=None,*,continuous=None):
    if narrow is None:
        narrow=model.key=='Mara'
    bones={
        0:('Pelvis',None,(0,.88,0),(0,.96,0)),
        33:('Spine',0,(0,.96,0),(0,1.518,-.012)),
        32:('Head',33,(0,1.518,-.012),(0,1.751,-.012)),
        37:('Blink',32,(0,1.661,-.135),(0,1.68,-.140)),
        38:('Mouth',32,(0,1.609,-.042),(0,1.57,-.121)),
        49:('Brows',32,(0,1.659,-.121),(0,1.677,-.121))}
    x,y,z=model.meta['iris']
    for j,side in enumerate(['.L','.R']):
        s=j*2-1
        bones[47+j]=('Eye'+side,32,(s*x,y,z),(s*x,y,z-.016))
        hip,knee,ankle=(s*.105,.88,0),(s*.116,.49,-.020),(s*.123,.122,.015)
        shoulder=(s*(.204*.96 if narrow else .227*1.08)*.86,1.414,.003)
        elbow,wrist=(s*(.246 if narrow else .271),1.158,.013),(s*(.235 if narrow else .26),.916,-.032)
        bones[10+j]=('Thigh'+side,0,hip,knee)
        bones[14+j]=('Shin'+side,10+j,knee,ankle)
        bones[34+j]=('Shoe'+side,14+j,ankle,(s*.123,.062,-.144))
        bones[12+j]=('Upper arm'+side,33,shoulder,elbow)
        bones[16+j]=('Forearm'+side,12+j,elbow,wrist)
        wrist_bones(bones,j,side,wrist)
    data=bpy.data.armatures.new(model.key+' • skeleton')
    obj=bpy.data.objects.new(model.key+' • pose controls',data)
    model.collection.objects.link(obj)
    obj.location=xyz(model.offset)
    obj.show_in_front=True
    data.display_type='STICK'
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.mode_set(mode='EDIT')
    joints={}
    for key,(name,parent,head,tail) in bones.items():
        joint=data.edit_bones.new(name)
        if fit:
            head,tail=fit(head,key),fit(tail,key)
        joint.head,joint.tail=xyz(head),xyz(tail)
        if parent is not None:
            joint.parent=joints[parent]
        joints[key]=joint
    bpy.ops.object.mode_set(mode='OBJECT')
    for part in model.objects:
        attach(part,obj,bones)
    if not frames:
        return
    # Convert every matrix to parent-relative basis space before inserting keys.
    for k,values in enumerate(frames):
        world={}
        for key in ORDER:
            if key not in bones:
                continue
            name,parent,_,_=bones[key]
            pose=obj.pose.bones[name]
            rest=data.bones[name].matrix_local
            start=ORDER.index(key)*16
            m=Matrix([values[j:j+4] for j in range(start,start+16,4)]).transposed()
            world[key]=SPACE @ m @ SPACE.inverted() @ rest
            if parent is None:
                basis=rest.inverted() @ world[key]
            else:
                basis=rest.inverted() @ data.bones[bones[parent][0]].matrix_local @ world[parent].inverted() @ world[key]
            location,rotation,scale=basis.decompose()
            if k and rotation.dot(pose.rotation_quaternion)<0:
                rotation.negate()
            pose.location=location
            pose.rotation_quaternion=rotation
            for path in ('location','rotation_quaternion'):
                frame=k+1 if continuous else 1 if not k else k+11
                pose.keyframe_insert(path,frame=frame,group=name)
    obj.animation_data.action.name=model.key+' • '+(continuous or 'idle to walk')
    bpy.context.scene.frame_set(1)
