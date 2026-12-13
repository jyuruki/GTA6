"""The club staff and three adult club members demonstrating their signals."""
import os
from math import pi,sin,cos
import json
import subprocess
from pathlib import Path
import bpy
from mathutils import Vector
from actors import studio
from residents import styled,collection,library
from studio import xyz,material


def publish(models,store):
    cuts=collection('Shared cuts and street portraits')
    assets=library(cuts)
    assets.update(models)
    cuts.hide_render=cuts.hide_viewport=store.hide_render=store.hide_viewport=True
    script=Path(__file__).with_name('shore_team.mjs')
    samples=json.loads(subprocess.check_output(['node',str(script)]))
    stage=collection('On watch • club signal practice')
    labels=[]
    for i,preset in enumerate(samples):
        look=preset['look']
        override=look['colors']
        look['colors']={**assets[look['body']].palette,**assets[look['cut']].palette,**override}
        m=styled(assets,preset,i+1,stage,continuous='club signals')
        role=preset['person']['shoreKit'].capitalize()
        m.collection['Name']=role
        m.collection['Job']='Coach' if i<3 else 'Swim club'
        mid=(2.5-i)*1.41
        labels.append((role,mid,look['build'][0]))
        for o in m.collection.objects:
            if o.type=='ARMATURE':
                o.location.x=mid
                o.show_in_front=False
    camera,orient=studio()
    scene=bpy.context.scene
    scene.render.fps=24
    scene.frame_end=84
    camera.name='Team sheet'
    camera.location=xyz((0,1.28,-14))
    camera.data.type='ORTHO'
    camera.data.ortho_scale=8.87
    orient(camera,(0,1,0))
    for name,x,h in labels:
        data=bpy.data.cameras.new(name)
        cam=bpy.data.objects.new(name+' • portrait',data)
        scene.collection.objects.link(cam)
        cam.location=xyz((x-.315,1.636+h,-1.56))
        cam.data.lens=74
        orient(cam,(x,1.555+h,.016))
    for name,frame in [('Lineup',1),('Lift',17),('Wrist',29),('Turn',43),('Follow through',61),('Rest',77)]:
        scene.timeline_markers.new(name,frame=frame)
    scene.frame_set(1)
    scene.render.resolution_x=2520
    scene.render.resolution_y=732
    scene.cycles.samples=int(os.getenv('SAMPLES',28))
    scene.cycles.max_bounces=4
    scene.cycles.diffuse_bounces=2
    for o in scene.objects:
        if o.type=='LIGHT':
            o.location.x*=2.
            o.location.y*=1.74
            o.data.size*=2.9
            o.data.energy*=3.65
    bpy.data.objects.remove(bpy.data.objects.get('Backdrop'),do_unlink=True)
    # A continuous cyclorama avoids a hard horizon through the faces.
    profile=[(-14,.017),(0,.017),(1.6,.017)]
    for j in range(1,25):
        a=j*pi/48
        profile.append((1.6+1.85*sin(a),.017+1.85*(1-cos(a))))
    profile.append((3.45,9))
    verts=[xyz((x,y,z)) for z,y in profile for x in (-14,14)]
    faces=[(j,j+2,j+3,j+1) for j in range(0,len(verts)-2,2)]
    mesh=bpy.data.meshes.new('Studio sweep')
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(material('Lagoon','#477780'))
    for poly in mesh.polygons:poly.use_smooth=True
    floor=bpy.data.objects.new('Backdrop',mesh)
    scene.collection.objects.link(floor)
    floor.hide_set(True)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.region_3d.view_location=Vector(xyz((0,1.,0)))
            v.region_3d.view_distance=6.6
            v.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
            v.region_3d.view_camera_zoom=6.
            v.overlay.show_overlays=False
            v.shading.type='SOLID'
            v.shading.color_type='MATERIAL'
    out=Path(os.environ.get('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-shore-team.blend'),compress=True)
    if os.getenv('REVIEW'):
        scene.render.resolution_percentage=int(os.getenv('SCALE',72))
        for item in os.environ['REVIEW'].split():
            name,k=item.split('/')
            scene.frame_set(int(k))
            scene.camera=camera if name=='Team' else bpy.data.objects[name+' • portrait']
            scene.render.resolution_x,scene.render.resolution_y=(2520,732) if name=='Team' else (1080,960)
            scene.render.filepath=str(out/(name+k+'.png'))
            bpy.ops.render.render(write_still=True)
