"""The ceramic, cutlery and ingredient library for Bayside. Blender 4.3."""
from math import radians
from pathlib import Path
import json
import os
import subprocess
import sys

import bpy
from mathutils import Vector, Matrix

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from studio import clear, export, material, xyz, ROOT
from galley_lib import cookware
from contact import bake


def finish(models):
    for m in models:
        for ob in m.objects:
            for meshmat in ob.data.materials:
                slot=meshmat.name.split(' / ')[-1]
                surface=meshmat.node_tree.nodes['Principled BSDF'].inputs
                if slot in ('nickel','brass','gold','metal','steel','alloy'):
                    surface['Metallic'].default_value=.78
                    surface['Roughness'].default_value=.214
                elif slot in ('teal','spruce','glaze','jasper','porcelain','vermilion'):
                    surface['Coat Weight'].default_value=.39
                    surface['Coat Roughness'].default_value=.22
                    surface['Roughness'].default_value=.273
                elif slot not in ('cocoa','beech','maple'):
                    surface['Roughness'].default_value=.419
                    surface['Subsurface Weight'].default_value=.17
                    surface['Subsurface Scale'].default_value=.0039
                    surface['Coat Weight'].default_value=.096
                    surface['Coat Roughness'].default_value=.35
                if m.key in ('Curl','Steam'):
                    surface['Alpha'].default_value=.135
        bake(m)


def place(ob,pos,basis,scale):
    frame=Matrix([xyz(vec) for vec in basis]).transposed()
    # Source data and the four placement vectors are Y-up in the browser.
    swap=Matrix(((1,0,0),(0,0,-1),(0,1,0)))
    ob.rotation_mode='QUATERNION'
    ob.rotation_quaternion=(frame@swap.transposed()).to_quaternion()
    ob.location=xyz(pos)
    ob.scale=(scale[0],scale[2],scale[1])


def tasting(sc,models):
    cmd="""import {recipes} from './kitchen.js';
import {platter} from './galley-food.js';
console.log(JSON.stringify(recipes.map(r=>[r.name,platter(r.id)])))"""
    table=json.loads(subprocess.check_output(['node','--input-type=module','-e',cmd],cwd=ROOT))
    lib={m.key:m for m in models}
    for i,(dish,items) in enumerate(table):
        col=bpy.data.collections.new('%02d  •  %s'%(i+1,dish))
        sc.collection.children.link(col)
        for item in items:
            x,y,z=item['pos']
            for src in lib[item['model']].objects:
                ob=src.copy()
                col.objects.link(ob)
                pose=(x+3.1+.399*(i%4-1.5),y+.001,z+.405*(i//4-1))
                place(ob,pose,item['basis'],item['scale'])


def desk(models):
    sc=bpy.context.scene
    sc.name='Bayside  •  Mise en place'
    sc.render.engine='CYCLES'
    sc.render.resolution_x,sc.render.resolution_y=1920,1080
    sc.render.resolution_percentage=100
    sc.cycles.samples=48
    sc.cycles.max_bounces=5
    sc.cycles.use_denoising=True
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.view_settings.exposure=-.812
    sky=bpy.data.worlds.new('Diffuse skylight')
    sky.use_nodes=True
    sky.node_tree.nodes['Background'].inputs['Color'].default_value=(.44,.58,.76,1)
    sky.node_tree.nodes['Background'].inputs['Strength'].default_value=.76
    sc.world=sky
    def table(name,x,z,width,depth,h,col):
        bpy.ops.mesh.primitive_cube_add(location=xyz((x,h-.01,z)))
        ob=bpy.context.object
        ob.name=name
        ob.dimensions=(width,depth,.02)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=ob.modifiers.new('Bullnose','BEVEL')
        mod.width=.006;mod.segments=3
        ob.data.materials.append(material('Galley / '+name,col))
    table('Counter',0,0,4,3,-.014,'#b5784e')
    table('Kitchen linen',-.928,0,.688,1.49,0,'#185454')
    table('Marble',.359,0,1.845,1.49,0,'#edd3b1')
    table('Dijon',.356,.46,1.841,.562,.004,'#cc843e')
    table('Terrace',3.45,0,2.848,3.522,0,'#18484b')
    table('Linen',3.1,0,1.674,1.297,.0007,'#c17442')
    tasting(sc,models)
    # Arrange the utensils in two tidy rows. Their permanent origins remain
    # at the active end, so the same mesh fits the live wrist targets.
    for i,m in enumerate(models):
        if i<8:
            x,z=-1.174+.16*(i%4),-.127+.617*(i//4)
            y=.001-min(-v.co.y for ob in m.objects for v in ob.data.vertices)
        elif i<14:
            x,y,z=-.379+(i-8)*.285,.0005,-.548
        elif i<37:
            k=i-14
            x,y,z=-.477+k%12*.144,.00035,-.285+k//12*.143
        elif i<44:
            k=i-37
            x,y,z=-.404+k*.259,.0003,.008
        elif i<51:
            x,y,z=-.431+(i-44)*.257,.0043,.315
        else:
            x,y,z=-.398+(i-51)*.441,.0044,.588
        for ob in m.objects:
            ob.location=xyz((x,y,z))
            if i<8:ob.rotation_euler.x=radians(-90)
    def light(name,p,focus,c,energy,w):
        data=bpy.data.lights.new(name,'AREA')
        data.energy=energy;data.color=c;data.size=w
        ob=bpy.data.objects.new(name,data);sc.collection.objects.link(ob)
        ob.location=xyz(p)
        ob.rotation_euler=(Vector(xyz(focus))-ob.location).to_track_quat('-Z','Y').to_euler()
    light('West window',(-2.65,2.5,-1.2),(0,0,0),(1,.749,.51),291,1.43)
    light('White card',(.81,1.22,1.95),(.44,0,-.32),(.68,.88,1),66,1.54)
    light('Island pendant',(1.68,2.24,-1.26),(.613,0,.22),(1,.8,.57),108,1.49)
    light('Window',(1.8,2,-.89),(3.04,.03,.112),(1,.78,.53),150,.95)
    light('Reflector',(4.87,1.85,.337),(3.14,0,.062),(.76,.88,1),60,1.1)
    def aim(name,location,focus,w):
        data=bpy.data.cameras.new(name);data.type='ORTHO';data.ortho_scale=w
        ob=bpy.data.objects.new(name,data)
        sc.collection.objects.link(ob);ob.location=xyz(location)
        ob.rotation_euler=(Vector(xyz(focus))-ob.location).to_track_quat('-Z','Y').to_euler()
        data.clip_start=.005
        return ob
    aim('Breakfast',(.86,.551,-.055),(.753,.022,-.327),.643)
    aim('Enamel',(-.761,1.195,1.23),(-.91,.028,-.212),.81)
    aim('Overhead',(0,3,.271),(0,0,0),2.78)
    aim('Parfait',(2.7,.379,.024),(2.503,.079,-.4),.469)
    aim('Lunchtime',(3.847,.468,1.092),(3.702,.043,.399),.529)
    aim('Supper',(3.484,.435,1.122),(3.295,.068,.405),.574)
    sc.camera=aim('Menu',(3.1,3.43,1.961),(3.1,0,0),2.061)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            s=area.spaces.active
            s.shading.color_type='MATERIAL';s.overlay.show_overlays=False
            s.region_3d.view_perspective='CAMERA'
            s.region_3d.view_camera_zoom=24


def build():
    clear()
    models=cookware()
    finish(models)
    from bayside import preview_shell
    from bayside_rooms import surroundings
    background=[preview_shell(),surroundings()]
    assert len({m.key for m in models+background})==len(models)+len(background)
    export(models+background,'studio-galley.js',50000)
    for m in background:
        for ob in m.objects:bpy.data.objects.remove(ob,do_unlink=True)
        bpy.data.collections.remove(m.collection)
    desk(models)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(exist_ok=True,parents=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-galley.blend'),compress=True)


if __name__=='__main__':build()
