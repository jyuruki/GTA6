"""Skeleton animation for the recovered print.

Local joint angles use the rest actor's axes so that the Blender armature
can be posed at a table, behind the wheel or handing the ticket to camera.
"""
import lot as lot_scene
from lot import *

class Performer:
    def __init__(self,collection,pos,heading,parent=None):
        armature=next(o for o in collection.objects if o.type=='ARMATURE')
        armature.animation_data_clear()
        armature.parent=parent or lot_scene.BASE
        armature.location=pos
        armature.rotation_euler=(0,0,R(heading))
        for b in armature.pose.bones:
            b.matrix_basis=Matrix.Identity(4)
        self.arm=armature
        self.pos=T(pos)
        self.group=collection
        self.zero={}
        for bone in armature.data.bones:
            self.zero[bone.name]=bone.matrix_local.to_3x3().to_quaternion()
        for o in collection.objects:
            if o.type!='MESH':continue
            for mat in o.data.materials:
                bs=mat.node_tree.nodes.get('Principled BSDF')
                if not bs:continue
                if 'skin' in mat.name:
                    bs.inputs['Subsurface Weight'].default_value=.026
                    bs.inputs['Roughness'].default_value=.66
                if 'glint' in mat.name:
                    bs.inputs['Emission Color'].default_value=linear('#fff8dd')
                    bs.inputs['Emission Strength'].default_value=.52
        self.blink(0,0)
    def pose(self,t,name,rx=0,ry=0,rz=0,shift=None):
        bone=self.arm.pose.bones[name]
        zero=self.zero[name]
        q=zero.inverted() @ Euler(tuple(map(R,(rx,ry,rz))),'XYZ').to_quaternion() @ zero
        if q.dot(bone.rotation_quaternion)<0:q.negate()
        keyframe(bone,'rotation_quaternion',t,q)
        if shift is not None:keyframe(bone,'location',t,zero.inverted() @ T(shift))
    def blink(self,t,closed=1):
        for clock,a in ([(t,0)] if not closed else [(t-.11,0),(t,closed),(t+.055,closed),(t+.175,0)]):
            self.pose(clock,'Blink',shift=(0,-.028*(1-a),.019*(1-a)))
    def head(self,t,x=0,y=0,z=0):
        self.pose(t,'Head',x,y,z)
    def waist(self,t,x=0,y=0,z=0):
        self.pose(t,'Spine',x,y,z)
    def arm_at(self,t,side,upper,elbow):
        self.pose(t,'Upper arm.'+side,*upper)
        self.pose(t,'Forearm.'+side,*elbow)
    def sit(self,t,y=0,down=.254,pitch=0,seated=1):
        self.pose(t,'Pelvis',pitch,shift=(0,y,-down))
        for s,i in [('L',-1),('R',1)]:
            thigh=(91+3*i)*seated
            shin=(-96+4*i)*seated
            self.pose(t,'Thigh.'+s,thigh-pitch,-i*4,-i*8*seated)
            self.pose(t,'Shin.'+s,shin,0,0)
            self.pose(t,'Shoe.'+s,-(thigh+shin),0,-i*3)
    def attach(self,item,name,local,angles=(0,0,0)):
        # Bone-space origin lies at the tip, not at the head.
        bone=self.arm.data.bones[name]
        r=bone.matrix_local.to_3x3().to_quaternion().inverted()
        item.parent=self.arm
        item.parent_type='BONE'
        item.parent_bone=name
        item.location=r @ T(local)
        item.rotation_euler=(r @ Euler([R(v)for v in angles]).to_quaternion()).to_euler()

def guest(name,pos,heading):
    with bpy.data.libraries.load(str(ROOT/'art/Bayline-residents.blend')) as (available,load):
        load.collections=[name]
    coll=load.collections[0]
    lot_scene.SET.children.link(coll)
    return Performer(coll,pos,heading)

def actor(name,pos,heading=180,parent=None):
    with bpy.data.libraries.load(str(ROOT/'art/Bayline-company.blend')) as (available,load):
        load.collections=[name+' • principal']
    collection=load.collections[0]
    lot_scene.SET.children.link(collection)
    return Performer(collection,pos,heading,parent)

def mae(pos,heading):
    # A new, older relative with Alma's cheekbones, a wider jaw and silver hair.
    from studio import Model
    from resident_faces import sculpt
    from residents import base,styled,body,cut_mesh
    kit=bpy.data.collections.new('Wardrobe offstage')
    m={n:Model(n,(0,0,0),base,kit) for n in ['Mae','Slim','Bob']}
    sculpt(m['Mae'],dict(jaw=.923,width=.988,height=1.049,cheek=.025,chin=.008,bridge=.024,nose=.014,
        eyes=.001,tilt=.054,brow=.153,mouth=1.098,lip=.957,freckles=True,earring=True,mature=True,
        fold=True,beard=False),True,'Mae',0)
    body(m['Slim'],True,0)
    cut_mesh(m['Bob'],'Bob',0)
    palette=dict(skin='#b37352',blush='#c78462',shade='#955440',lip='#9d433b',rose='#bf6450',
        iris='#604735',nostril='#76392c',brow='#492829',hair='#30262b',lock='#493739',shine='#957978',
        pant='#404153',pants='#3c3d48',wash='#41424e',seam='#353842',coat='#c85c31',hem='#963621',
        tee='#efd6a4',sleeve='#b37352',stripe='#ec974e',panel='#e28154',apron='#277366',sock='#34313c',shoe='#663c2e')
    preset={'look':dict(face='Mae',body='Slim',cut='Bob',build=(-.048,1.063,.089),layers=['apron','tee'],
        slim=True,colors=palette),'person':{'role':'cook and director'},'frames':[]}
    model=styled(m,preset,0,lot_scene.SET)
    # Blend shape on the original sculpt. The smile pulls up the corners
    # of both lips as well as the cheeks and the lower lids.
    face=next(o for o in model.objects if o.get('joint')==32 and 'Profile' in o.name)
    face.shape_key_add(name='Rest')
    smile=face.shape_key_add(name='One last shot')
    for point in smile.data:
        x,y,z=point.co
        if y>.066:
            a=exp(-((abs(x)-.031)/.023)**2-((z-1.52)/.026)**2)
            b=exp(-((abs(x)-.046)/.024)**2-((z-1.556)/.023)**2)
            point.co.z+=.011*a+.003*b
            point.co.x+=.003*a*(1 if x>0 else -1)
            point.co.y+=.0015*b
    for t,v in [(28,.35),(38,.14),(46,.1),(48,.83),(49.5,.62),(51,.51),(53,.98),(57,1)]:
        keyframe(smile,'value',t,v)
    return Performer(model.collection,pos,heading)
