"""Build original Bayline playable character meshes and a Blender studio file."""
from pathlib import Path
import json
import os
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))

import bpy
from mathutils import Vector
from studio import Model, clear, export, xyz, material
from portrait import portrait

materials={
    'gold':'#e8b65e','glint':'#fffdf1','sclera':'#dfcdbc','pupil':'#1d191c',
    'lash':'#281c20','metal':'#acb4ab','sole':'#e9dfc9','lace':'#f5e6d0','tread':'#393a3f',
    'watch':'#202930','dial':'#417477','leather':'#674238','button':'#bea879',
}
palettes={
    'Mara':dict(materials,skin='#cc8b68',blush='#da9375',shade='#b47254',nostril='#763d33',freckle='#ac6549',
        lip='#a95549',rose='#c26b5e',iris='#6d643b',hair='#2a1c22',lock='#382328',shine='#472e31',brow='#402525',
        coat='#277576',hem='#204c55',panel='#e8cc9c',stripe='#d36a3b',tee='#ece1c8',
        pants='#34465e',wash='#41546b',seam='#283547',shoe='#d7c7a9'),
    'Ellis':dict(materials,skin='#915c44',blush='#ae7154',shade='#754834',nostril='#4f2c28',freckle='#88523b',
        lip='#703d34',rose='#945146',iris='#815835',hair='#211c20',lock='#2e2428',shine='#3b2c2c',fade='#4b332e',
        brow='#302122',beard='#49312c',stubble='#61402e',coat='#c17a36',hem='#89562d',panel='#8a4d34',stripe='#d3a963',
        tee='#ede1c8',pants='#424747',wash='#545654',seam='#303839',shoe='#774b35')
}


def studio():
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=16
    scene.cycles.use_denoising=False
    scene.render.resolution_x=1320
    scene.render.resolution_y=840
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Harbour studio')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.23,.30,.38,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.42
    def orient(obj,target):
        obj.rotation_euler=(Vector(xyz(target))-obj.location).to_track_quat('-Z','Y').to_euler()
    def area(name,pos,target,power,size,color):
        source=bpy.data.lights.new(name,type='AREA')
        source.energy=power
        source.color=color
        source.shape='DISK'
        source.size=size
        obj=bpy.data.objects.new(name,source)
        scene.collection.objects.link(obj)
        obj.location=xyz(pos)
        orient(obj,target)
    area('Softbox • key',(-1.6,3,-2),(0,1.25,0),110,2.1,(1,.88,.78))
    area('Window • fill',(2,2,-1.6),(0,1.2,0),58,1.9,(.68,.85,1))
    area('Warm edge',(.75,2.65,1.2),(0,1.6,0),115,1.1,(1,.74,.5))
    data=bpy.data.cameras.new('Cast')
    camera=bpy.data.objects.new('Cast',data)
    scene.collection.objects.link(camera)
    scene.camera=camera
    camera.location=xyz((.30,1.52,-4.4))
    data.lens=80
    orient(camera,(0,.94,0))
    bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,.019))
    ground=bpy.context.object
    ground.name='Backdrop'
    ground.data.materials.append(material('Studio concrete','#4c5962'))
    bpy.ops.object.select_all(action='DESELECT')
    scene.view_settings.view_transform='AgX'
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':
            continue
        v=area.spaces.active
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_cavity=True
        v.overlay.show_overlays=False
        v.region_3d.view_perspective='CAMERA'
    return camera,orient


def build():
    clear()
    models=[]
    for i,(name,palette) in enumerate(palettes.items()):
        for low in (False,True):
            offset=((.43 if i==0 else -.43),0,0)
            model=Model(name+('Lo' if low else ''),offset,palette)
            portrait(model,i==0,low,focus=None if low else 'street')
            if os.getenv('HEADS_ONLY') is None:
                from tailoring import dress
                dress(model,i==0,low)
            models.append(model)
    from contact import bake
    for m in models:
        bake(m)
    export(models,'studio-actors.js')
    from skeleton import skeleton
    motion=os.getenv('CAST_MOTION')
    poses=json.loads(Path(motion).read_text()) if motion else {}
    for model in models:
        if not model.key.endswith('Lo') and not os.getenv('HEADS_ONLY'):
            skeleton(model,poses.get(model.key))
        if model.key.endswith('Lo'):
            model.collection.hide_viewport=model.collection.hide_render=True
        for ob in model.objects:
            # The game moves the blink shapes back in the open-eye pose.
            if ob['joint']==37 and not poses.get(model.key):
                ob.location.y-=.026
                ob.location.z+=.019
            if ob['variants'] in ('tee','closed'):
                ob.hide_render=True
                ob.hide_set(True)
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_end=44
    scene.timeline_markers.new('Idle',frame=1)
    scene.timeline_markers.new('Stride',frame=12)
    scene.frame_set(1)
    camera,orient=studio()
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.scene.render.resolution_x=960
    bpy.context.scene.render.resolution_y=1120
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-cast.blend'),compress=True)
    if os.getenv('RENDER'):
        def render(name,width=1000,height=1100):
            scene=bpy.context.scene
            scene.render.resolution_x=width
            scene.render.resolution_y=height
            scene.render.filepath=str(out/(name+'.png'))
            bpy.ops.render.render(write_still=True)
        if not os.getenv('HEADS_ONLY'):
            render('cast')
        for obj in bpy.data.objects:
            if obj.type=='ARMATURE' or obj.type=='MESH' and obj.get('library') and not obj.parent:
                obj.location.x*=.365
        camera.location=xyz((0,1.67,-1.45))
        camera.data.lens=95
        orient(camera,(0,1.651,0))
        render('portraits',1200,760)


if __name__=='__main__':
    build()
