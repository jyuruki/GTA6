"""A 24 fps print of the game's two-voice opening beside the Paloma GT."""
from math import pi, sin, cos, radians
from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile
import bpy

HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE/'picture')]
from studio import Model, ROOT, xyz, linear
from actors import palettes
from portrait import portrait
from tailoring import dress
from skeleton import skeleton
import lot as L
from lot import box, rod, cyl, ring, lettering, material, empty, move, lamp, camera

R=radians
Z=pi/2


def cast(record):
    """Use the actual exported poses, in metres. Retain editable armatures."""
    name=record['name']
    slim=name=='Mara'
    m=Model(name,(0,0,0),palettes[name])
    portrait(m,slim,False)
    dress(m,slim,False)
    for ob in list(m.objects):
        if ob['variants'] in ('tee','closed'):
            m.objects.remove(ob)
            bpy.data.objects.remove(ob,do_unlink=True)
    skeleton(m,record['frames'],continuous='Spare Keys')
    actor=next(o for o in m.collection.objects if o.type=='ARMATURE')
    for i,(x,y,z,a) in enumerate(record['positions']):
        move(actor,i/L.FPS,xyz((x,y,z)),(0,0,-a))
    for k in actor.animation_data.action.fcurves:
        for pt in k.keyframe_points:
            pt.interpolation='LINEAR'
    for mat in bpy.data.materials:
        if not mat.name.startswith(name+' / '):
            continue
        finish=mat.name.split(' / ')[-1]
        node=mat.node_tree.nodes['Principled BSDF'].inputs
        if finish in ('hair','lock','shine','beard','stubble','fade'):
            node['Roughness'].default_value=.54
            node['Sheen Weight'].default_value=.18
            node['Sheen Tint'].default_value=linear('#7e615b')
        elif finish in ('iris','sclera','pupil','glint'):
            node['Roughness'].default_value=.173
            node['Coat Weight'].default_value=.35
            if finish=='glint':
                node['Emission Color'].default_value=mat.diffuse_color
                node['Emission Strength'].default_value=1.25
        elif finish in ('skin','blush','shade','lip','rose'):
            node['Roughness'].default_value=.438 if finish in ('lip','rose') else .52
            node['Subsurface Weight'].default_value=.062
            node['Subsurface Scale'].default_value=.006
        elif finish in ('coat','hem','tee','wash','pants'):
            node['Sheen Weight'].default_value=.083
            node['Sheen Tint'].default_value=mat.diffuse_color
            node['Roughness'].default_value=.69
    return actor


def library(file,names):
    with bpy.data.libraries.load(str(ROOT/'art'/('Bayline-'+file+'.blend')),link=False) as (_,to):
        to.collections=names
    return {c.name:c for c in to.collections}


def vehicles(spec):
    shell=spec['shell']
    models=library('motors',[shell,'Palm','Arrow','Reef'])
    car=models[shell]
    L.SC.collection.children.link(car)
    names={o.get('library') for o in car.objects}
    assert spec['rim'] in names and spec['trim'] in names
    car.name=spec['name']
    L.SC.frame_set(1)
    center=next(o.location.copy() for o in car.objects if o.get('joint')==1)
    for ob in list(car.objects):
        if ob.hide_render or ob.type!='MESH':
            bpy.data.objects.remove(ob,do_unlink=True)
            continue
        ob.animation_data_clear()
        ob.location-=center
        if ob.get('joint') in (38,39):
            ob.hide_viewport=True
    for m in bpy.data.materials:
        if not m.use_nodes or 'Principled BSDF' not in m.node_tree.nodes:
            continue
        bs=m.node_tree.nodes['Principled BSDF'].inputs
        key=m.name.split(' / ')[-1]
        if key=='paint' and m.name.startswith(shell):
            m.diffuse_color=linear(spec['color'])
            bs['Base Color'].default_value=m.diffuse_color
            bs['Metallic'].default_value=.35
            bs['Roughness'].default_value=.266
            bs['Coat Weight'].default_value=.9
            bs['Coat Roughness'].default_value=.116
        if key in ('glass','tint') and m.name.split(' / ')[0] in models:
            bs['Alpha'].default_value=.26 if m.name.startswith(shell) else .74
            bs['Roughness'].default_value=.074
            bs['Metallic'].default_value=.59
        if key in ('led','amber','red'):
            bs['Emission Color'].default_value=m.diffuse_color
            bs['Emission Strength'].default_value=2.1 if key=='led' else .84
        if key in ('alloy','metal','chrome','mirror'):
            bs['Metallic'].default_value=.84
            bs['Roughness'].default_value=.199
    # Two passing cars, both travelling in the same lane, with tyre
    # rotations measured from the tread radius. The parked coupe stays put.
    place_collection(models['Reef'],(-.03,15.86,0),0)
    place_collection(models['Arrow'],(-.03,-22.33,0),0)
    for name,crossing,speed in [('Palm',1.22,8.14),('Arrow',11.164,8.02)]:
        body=place_collection(models[name],(-2.96,0,0),pi)
        for t in (0,13):
            move(body,t,(-2.96,speed*(crossing-t),0))
        L.linear_keys(body)
        for ob in body.children:
            if ob.get('joint') not in (23,24):
                continue
            for t in (0,13):
                move(ob,t,rot=(-t*speed/.39,0,0))
            L.linear_keys(ob)


def place_collection(col,loc,angle=0,scale=(1,1,1)):
    # The collections are laid out on review grids. Subtract the grid
    # position, keeping the original offsets between linked storeys.
    parent=empty(col.name,pos=loc,rot=(0,0,angle))
    parent.scale=scale if isinstance(scale,tuple) else (scale,)*3
    grid=col.objects[0].location
    for ob in col.objects:
        if ob.hide_render or ob.type!='MESH':
            continue
        o=ob.copy()
        L.SET.objects.link(o)
        o.parent=parent
        o.location-=grid
    return parent


def avenue():
    city=library('boulevard',['Mariner','Meridian','Breakwater','Crescent','Alameda'])
    shops=library('arcade',['Arcade-deco','Arcade-market','Arcade-office'])
    landscape=library('botany',['palm','sabal'])
    for i,name in enumerate(['Mariner','Breakwater','Crescent','Meridian','Alameda','Mariner','Crescent']):
        y=(i-3)*15.38
        place_collection(city[name],(-24.6,y,.15),Z)
        if i in (0,1,5,6):
            place_collection(city['Mariner'],(15.5,y*1.39,.13),-Z,(1.13,1.3,1.16))
    for s in (1,-1):
        for i,kind in enumerate(['deco','market','office']):
            y=s*(11.2+i*14.76)
            place_collection(shops['Arcade-'+kind],(-13.35,y,.071),Z)
        for i in range(7):
            y=s*(4.+i*7.6)
            for j,x in enumerate((-6.08,4.51)):
                tree='palm' if (i+j)%3 else 'sabal'
                scale=.84+.18*sin(i*1.43+1.72*s+j*.61)
                place_collection(landscape[tree],(x,y,.125),1.93*i+j*4+s,scale)
                cyl('Tree grate',(x,y,.15),.677,.047,'#564540',.012,n=24)
                ring('Brass trim',(x,y,.175),.62,.013,'#c3a679')
    for i,(word,y) in enumerate([('AZUCAR',-11.2),('C A F É',11.2),('Panadería',25.96),('Mercado',-25.96)]):
        colour=material('#fbdeaf' if i%2 else '#c0fff1',.12,.43,1.28)
        lettering(word,(-6.713,y,3.98),4.22,colour,'Serif-BoldItalic' if i!=1 else 'Sans-Bold',
                  (Z,0,Z),deep=.024)
    for m in bpy.data.materials:
        if ' / ' not in m.name or not m.use_nodes:
            continue
        if m.name.partition(' / ')[0] not in (city|shops):
            continue
        inputs=m.node_tree.nodes['Principled BSDF'].inputs
        key=m.name.split(' / ')[-1]
        if key in ('dusk','neon','brass'):
            inputs['Emission Color'].default_value=m.diffuse_color
            inputs['Emission Strength'].default_value=1.69
        elif key in ('glaze','mirror','porch','glass','shop'):
            inputs['Roughness'].default_value=.188
            inputs['Metallic'].default_value=.47
    hotel()


def hotel():
    # Coral stucco with a brass-edged porte-cochère and a deep, lit lobby.
    rose='#d58176'
    mint='#86bfba'
    porcelain='#f1dabc'
    brass=material('#d59957',.65,.22)
    glass=material('#336473',.47,.187)
    glow=material('#ffc98f',.03,.45,4.1)
    mint_light=material('#99fff5',.04,.39,2.13)
    box('Lobby',(-11.36,0,2.2),(4,7.88,4.4),glass,.11)
    box('Court',(-11.36,0,8.32),(5.56,7.88,10.2),rose,.29)
    for s in (-1,1):
        for y in (1.95,3.48):
            cyl('Fluted column',(-7.58,s*y,1.84),.154,3.41,porcelain,.024)
            for z in (.34,3.22):
                cyl('Plinth',(-7.58,s*y,z),.213,.25,brass,.018)
        for i in range(7):
            box('Mullion',(-9.34,s*(.066+i*.61),1.68),(.087,.053,3.11),brass,.016)
        box('Front door',(-9.26,s*.64,1.67),(.05,1.19,2.96),glass,.012)
        rod('Door pull',(-9.19,s*.211,1.22),(-9.19,s*.211,1.85),.023,brass)
        for y in (1.65,2.93):
            box('Lobby sconce',(-9.21,s*y,2.26),(.20,.154,1.3),glow,.069)
        lamp('Lobby light',(-8.95,s*2.42,2.63),(-6,s*.54,.34),56,1.42,'#ffc684')
    for j in range(4):
        z=3.31+2.53*j
        k=0 if j%2 else .24
        box('Terrace',(-8.43,0,z),(1.86+k,8.02,.267),porcelain,.088)
        box('Terrazzo lip',(-7.48-.5*k,0,z),(.077,7.94,.101),mint,.032)
        for i in (-1,0,1):
            y=2.423*i
            box('Balcony room',(-8.55,y,z+1.221),(.15,2.21,2.034),glass,.063)
            for s in (-1,0,1):
                box('Mullion',(-8.44,y+s*1.08,z+1.229),(.076,.042,2.11),porcelain)
        for i in range(-15,16):
            box('Picket',(-7.61,i*.252,z+.59),(.04,.026,.92),porcelain)
        box('Railing',(-7.61,0,z+1.05),(.086,7.91,.071),brass,.034)
    box('Overhang',(-7.57,0,3.24),(4.52,8.86,.319),mint,.14)
    box('Canopy face',(-5.23,0,3.55),(.306,9.03,.83),'#183e48',.122)
    for s in (-1,1):
        box('Neon trim',(-5.06,0,3.54+.352*s),(.037,8.74,.027),mint_light,.009)
        for j in range(4):
            box('Soffit lamp',(-7.35,s*(.41+j*1.02),3.076),(2.72,.043,.032),glow,.013)
    lettering('H O T E L    P A L M    C O U R T',(-5.047,0,3.54),7.985,glow,
              'Sans-Regular',(Z,0,Z),deep=.015)


def paving():
    road=material('#565264',.018,.59)
    bs=road.node_tree.nodes['Principled BSDF']
    n=road.node_tree.nodes.new
    wire=road.node_tree.links.new
    tc=n('ShaderNodeTexCoord')
    texture=n('ShaderNodeTexNoise')
    texture.inputs['Scale'].default_value=64.
    texture.inputs['Detail'].default_value=2.
    bump=n('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.27
    bump.inputs['Distance'].default_value=.0042
    wire(tc.outputs['Object'],texture.inputs['Vector'])
    wire(texture.outputs['Fac'],bump.inputs['Height'])
    wire(bump.outputs[0],bs.inputs['Normal'])
    box('Macadam',(0,0,-.253),(192,192,.5),road)
    for s in (-1,1):
        x=3.76*s-.86
        box('Granite curb',(x,0,.066),(.32,137,.166),'#bdb4a6',.036)
        box('Walkway',(x+s*4.18,0,.051),(8.1,137,.148),'#b69283')
        for y in range(-36,36,2):
            box('Concrete slab',(x+s*1.58,y,.075),(2.79,1.985,.13),'#cfb39d',.02)
        box('Centre stripe',(-.71+s*.073,0,-.003),(.083,155,.006),'#e9b542')
        for y in range(-50,52,6):
            box('Lane divider',(-.71+s*2.33,y,-.003),(.097,2.85,.007),'#ede4cf')
    pole=material('#2a3938',.44,.42)
    lantern=material('#f5d595',.14,.34,3.3)
    for i in range(-4,5):
        for s in (-1,1):
            y=12.75*i+s*3.41
            if abs(y)<4.1:continue
            x=3.85 if s>0 else -5.16
            cyl('Street lamp',(x,y,2.31),.076,4.43,pole,.012,n=12,taper=.63)
            cyl('Base',(x,y,.473),.18,.701,pole,.016,n=12,taper=.73)
            cyl('Shade',(x,y,4.47),.29,.263,lantern,.021,n=20,taper=1.25)
            cyl('Lantern cap',(x,y,4.69),.412,.21,pole,.019,n=20,taper=.22)
            for z in (1.02,1.16,4.33):
                cyl('Brass detail',(x,y,z),.092,.061,'#bf954f',.012,n=12)
    # Faint distant buildings close the ends of the avenue.
    for s in (-1,1):
        for i in range(-6,7):
            y=(65+9*cos(3*i)+8*cos(i))*s
            h=22+19*cos(i*6.9+s*1.83)
            box('Boulevard',(12*i,y,h/2),(11.54,11.6,h),'#927f87')
            for k in range(1,int(h/3)):
                box('Verandah',(12*i,y,3*k),(11.8,11.83,.24),'#dac5b5')


def magic_hour():
    sc=L.SC
    sc.view_settings.exposure=-.39
    world=sc.world.node_tree
    n=world.nodes.new
    wire=world.links.new
    bg=world.nodes['Background']
    tex=n('ShaderNodeTexCoord')
    sep=n('ShaderNodeSeparateXYZ')
    wire(tex.outputs['Normal'],sep.inputs['Vector'])
    ramp=n('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color=linear('#f1cca8')
    ramp.color_ramp.elements[1].color=linear('#8098cb')
    ramp.color_ramp.elements.new(.24).color=linear('#e6bba7')
    ramp.color_ramp.elements.new(.56).color=linear('#a7bcdf')
    wire(sep.outputs['Z'],ramp.inputs['Fac'])
    wire(ramp.outputs['Color'],bg.inputs['Color'])
    bg.inputs['Strength'].default_value=.291
    sun=bpy.data.lights.new('Five to seven','SUN')
    sun.energy=3.14
    sun.angle=R(3.18)
    sun.color=linear('#ffbd81')[:3]
    loc=(1.35,14,5.72)
    L.place(sun.name,sun,loc,L.orient(loc,(2,0,0)))
    lamp('Sand bounce',(5.126,-2.24,3.44),(2.21,.68,1.31),82,3.1,'#fff2e1')
    lamp('Open sky',(4.225,2.99,3.18),(2,-.87,1.54),121,3.04,'#a1ccff')
    lamp('Neon on roof',(-2.43,-1.97,3.91),(.6,-.96,1.08),201,3.13,'#57e2ff')
    lamp('Verandah',(-1.88,3.35,3.76),(1.88,-.06,1.47),302,2.3,'#ff8a4c')
    lamp('Tail light',(-1.15,-3.45,1.91),(2,.24,1.53),114,1.68,'#ffb577')
    lamp('Window bounce',(5.036,.12,2.65),(2,.06,1.53),81,2.19,'#cdeaff')
    for y in (-37,-19,19,37):
        lamp('Road light',(-2.1,y,4.5),(-5.6,y-.66,1.3),330,2.3,'#ffaf6c')


def coverage():
    a=(2.2,.734,1.634)
    b=(2.057,-.74,1.637)
    camera('01   •   Ocean Boulevard',0,[
        (0,(6.94,-4.28,1.09),(.82,-.084,1.15),(1.66,-.18,1.44)),
        (2.375,(6.38,-2.08,1.39),(1.56,.074,1.196),(1.93,.22,1.39))],36,3.1)
    camera('02   •   A place',2.375,[
        (2.375,(3.424,-1.664,1.533),(2.109,.54,1.461),a),
        (5.875,(3.18,-1.63,1.551),(2.13,.596,1.462),a)],51,3.27)
    camera('03   •   We do',5.875,[
        (5.875,(3.097,1.55,1.562),(2.028,-.602,1.498),b),
        (8.5,(3.49,1.82,1.475),(2.024,-.532,1.422),b)],54,3.27)
    camera('04   •   Bayside',8.5,[
        (8.5,(5.324,1.274,1.487),(1.755,-.225,1.286),(2.13,-.633,1.489)),
        (10.12,(5.146,.874,1.439),(1.762,-.131,1.291),(2.03,-.628,1.438)),
        (13,(5.18,-.284,1.42),(1.809,.076,1.265),(2.181,.679,1.512))],41,3.57)


def soundtrack(sc):
    # Include the stereo print in the file so another workstation can
    # play it immediately. A sound strip does not replace the 3D image.
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run([os.getenv('PYTHON','python3'),str(ROOT/'scripts/music/spare_keys.py'),folder],
                       cwd=ROOT,check=True)
        path=str(Path(folder)/'Spare Keys.wav')
        ed=sc.sequence_editor_create()
        take=ed.sequences.new_sound('Spare Keys  •  Final mix',path,1,1)
        take.sound.pack()
        take.sound.filepath='//Spare Keys.wav'
        assert take.sound.packed_file.size>2000000
        assert take.frame_final_duration==sc.frame_end
    sc.sync_mode='AUDIO_SYNC'
    sc.render.use_sequencer=False


def build():
    take=json.loads(subprocess.check_output(['node',str(HERE/'spare_keys.mjs')],text=True,cwd=ROOT))
    L.FPS=take['fps']
    L.factory()
    sc=L.SC
    sc.name='Spare Keys  •  Ocean Boulevard'
    sc.frame_end=take['total']
    sc.render.threads_mode='FIXED'
    sc.render.threads=3
    sc.cycles.samples=12
    sc.cycles.max_bounces=4
    sc.render.filepath='//frames/'
    L.lot('Palm Court  •  Ocean Boulevard')
    for person in take['cast']:
        cast(person)
    vehicles(take['vehicle'])
    paving()
    avenue()
    magic_hour()
    coverage()
    soundtrack(sc)
    sc.frame_set(1)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='MATERIAL'
            view.overlay.show_overlays=False
            view.region_3d.view_perspective='CAMERA'
    bpy.context.preferences.filepaths.save_version=0
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-keys.blend'),compress=True)


if __name__=='__main__':
    build()
