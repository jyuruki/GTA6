"""Bayline Motor House. Photograph the turntable and its illumination.

The app renders the moving car over the empty set using the same 58 mm
camera. Run after motors.py, botany.py and wheelshop.py. Set BLENDER_OUT
to choose a working directory. See scripts/blender/README.md.
"""
from math import pi, sin, cos, radians
from pathlib import Path
import os
import sys
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import ROOT, clear, material, linear, TAU

SOURCE=Path(os.getenv('BLENDER_SOURCE',ROOT/'art'))
OUTPUT=Path(os.getenv('BLENDER_OUT',ROOT/'art'))
CURRENT=None


def group(name):
    global CURRENT
    collection=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    CURRENT=collection
    return collection


def item(name,position,data=None,rotation=(0,0,0),parent=None):
    obj=bpy.data.objects.new(name,data)
    CURRENT.objects.link(obj)
    obj.location=position
    obj.rotation_euler=rotation
    obj.parent=parent
    return obj


def dye(name,color,metal=0,rough=.5,power=0):
    m=material(name,color)
    p=m.node_tree.nodes.get('Principled BSDF').inputs
    p['Metallic'].default_value=metal
    p['Roughness'].default_value=rough
    if power:
        p['Emission Color'].default_value=m.diffuse_color
        p['Emission Strength'].default_value=power
    return m


def matte(name,color,rough,scale,grain):
    m=dye(name,color,rough=rough)
    tree=m.node_tree
    link=tree.links.new
    p=tree.nodes.get('Principled BSDF')
    coords=tree.nodes.new('ShaderNodeTexCoord');coords.location=(-780,-40)
    noise=tree.nodes.new('ShaderNodeTexNoise');noise.location=(-524,-40)
    noise.inputs['Scale'].default_value=scale
    noise.inputs['Detail'].default_value=3.5
    link(coords.outputs['Object'],noise.inputs['Vector'])
    bump=tree.nodes.new('ShaderNodeBump');bump.location=(-296,-73)
    bump.inputs['Strength'].default_value=.27
    bump.inputs['Distance'].default_value=grain
    link(noise.outputs['Fac'],bump.inputs['Height'])
    link(bump.outputs['Normal'],p.inputs['Normal'])
    return m


def mesh(name,verts,faces,m,pos,bevel=0,angle=0):
    geom=bpy.data.meshes.new(name)
    geom.from_pydata(verts,[],faces)
    geom.materials.append(m)
    geom.update()
    obj=item(name,pos,geom,(0,0,angle))
    if bevel:
        bevels=obj.modifiers.new('Radiused edge','BEVEL')
        bevels.width=bevel
        bevels.segments=3
        bevels.harden_normals=True
        obj.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return obj


def box(name,pos,size,m,bevel=0,angle=0):
    x,y,z=(k*.5 for k in size)
    points=[(i,j,h) for h in [-z,z] for i,j in [(-x,-y),(x,-y),(x,y),(-x,y)]]
    faces=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    return mesh(name,points,faces,m,pos,bevel,angle)


def column(name,pos,r,h,m,bevel=.01,n=96):
    verts=[(r*cos(i*TAU/n),r*sin(i*TAU/n),z) for z in [-h*.5,h*.5] for i in range(n)]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    obj=mesh(name,verts,faces,m,pos,bevel)
    for p in obj.data.polygons:
        p.use_smooth=p.index>1
    return obj


def tube(name,points,r,m,closed=False):
    curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D'
    path=curve.splines.new('POLY')
    path.points.add(len(points)-1)
    for p,point in zip(path.points,points):
        p.co=tuple(point)+(1.,)
    path.use_cyclic_u=closed
    curve.bevel_depth=r
    curve.bevel_resolution=2
    curve.resolution_u=1
    curve.materials.append(m)
    return item(name,(0,0,0),curve)


def ring(name,r,h,width,m):
    return tube(name,[(r*cos(i*TAU/192),r*sin(i*TAU/192),h) for i in range(192)],width,m,True)


def aim(obj,point):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()


def source(name,groups):
    path=SOURCE/('Bayline-'+name+'.blend')
    with bpy.data.libraries.load(str(path),link=False) as (a,b):
        b.collections=list(groups)
    return {k:list(col.objects) for k,col in zip(groups,b.collections)}

def studio(scene):
    group('01  /  Turntable')
    azure=dye('Deep Atlantic enamel','#123247',.32,.32)
    fluted=dye('Blue ceramic','#235066',.18,.315)
    bronze=dye('Bronze reveal','#c69259',.79,.29)
    brass=dye('Brushed gold','#eac177',.89,.21)
    bronze_light=dye('Warm diffuser','#ffdc99',.15,.25,3)
    lamp=dye('Pearl diffuser','#fff5dc',.07,.19,4)
    edge=dye('Brushed steel','#6b7680',.72,.32)
    shoe=dye('Neoprene','#142430',.11,.68)
    shell=matte('Oyster shell plaster','#f5dbbc',.73,23,.008)
    satin=matte('Pearl slip','#b8b6ac',.37,31,.003)
    stone=matte('Serpentine terrazzo','#506673',.268,24,.017)
    box('Studio slab',(0,0,-.316),(22,17,.249),stone)
    column('Recessed plinth',(0,0,-.145),2.883,.102,shoe,.012,192)
    column('Bezel',(0,0,-.085),2.919,.069,bronze,.009,192)
    ring('Inner cove',2.918,-.088,.009,bronze_light)
    column('Spun turntable',(0,0,-.027),2.9,.054,satin,.012,192)
    ring('Hairline',2.798,.0004,.004,bronze)
    ring('Inlay',2.752,.0004,.0018,brass)
    ring('Recess lip',2.966,-.192,.012,edge)

    group('02  /  Curved gallery')
    box('Entry wall',(0,-7.86,2.138),(17,.325,5.17),shell,.012).visible_camera=False
    box('Roof',(0,-.53,4.861),(16.5,11.67,.282),shell,.016)
    # Profile runs across the wall, around the corner, and along the cove.
    profile=[(.88,4.98),(-3.17,4.98)]
    for i in range(1,49):
        t=pi*.5+pi*.5*i/48
        profile.append((-3.17+1.84*cos(t),3.14+1.84*sin(t)))
    profile.append((-5.01,-7.8))
    def skin(name,points,base,top,paint):
        v=[(x,y,z) for x,y in points for z in (base,top)]
        f=[(i+2,i,i+1,i+3) for i in range(0,len(v)-2,2)]
        return mesh(name,v,f,paint,(0,0,0))
    skin('Deep cove',profile,-.21,4.78,azure)
    for a,b in zip(profile,profile[1:]):
        u,v=Vector(a),Vector(b)
        n=max(1,round((v-u).length/.082))
        for i in range(n):
            pt=u+(v-u)*(i+.5)/n
            column('Fluted tile',(pt.x,pt.y,2.25),.030,4.65,fluted,.0,12)
    inset=[(x+.052*max(0,min(1,(-3.17-x)/1.84)),
            y-.052*max(0,min(1,(y-3.14)/1.84))) for x,y in profile]
    for z,r,t in [(-.10,.063,bronze),(.148,.023,brass),(.201,.012,bronze_light),
                  (2.859,.021,brass),(2.926,.061,lamp),(3.055,.023,brass)]:
        tube('Belt',[(x,y,z) for x,y in inset],r,t)

    for i in [-1,0,1]:
        x=-4.886+i*.245
        box('Edge light',(x,1.6,2.138),(.068,.068,4.65),lamp,.023)
    box('End panel',(.811,4.91,2.24),(.096,.266,4.91),brass,.015)
    box('Vertical line',(.911,4.94,2.24),(.052,.121,4.91),bronze_light,.013)

    letters=bpy.data.curves.new('Letterset','FONT')
    letters.body='BAYLINE'
    letters.align_x=letters.align_y='CENTER'
    letters.space_character=1.37
    letters.size=.403
    letters.extrude=.027;letters.bevel_depth=.004
    letters.materials.append(dye('Backlit enamel','#ffebbb',.38,.23,.87))
    item('Bayline wall lettering',(-1.552,4.874,2.22),letters,(pi*.5,0,0))
    for x in (-3.073,-.031):
        box('Pinstripe',(x,4.898,2.226),(.469,.04,.023),brass,.006)
    # Bronze frame with a wide opening towards the water.
    group('03  /  Shaded glazing')
    box('Ribbon sill',(4.223,5.199,.154),(6.53,.42,.694),shell,.016)
    box('Terrazzo cap',(4.231,5.151,.513),(6.623,.612,.047),satin,.012)
    box('Ribbon soffit',(4.232,5.199,4.05),(6.59,.485,1.44),shell,.012)
    for i in range(6):
        x=.997+i*1.345
        box('Mullion',(x,5.04,1.95),(.064,.172,3.13),bronze,.009)
        box('Glazing stop',(x+.034,5.06,1.952),(.038,.13,3.128),shoe,.004)
    for i in range(9):
        x=1.067+i*.806
        box('Louvre',(x,5.58,1.938),(.063,.638,3.14),shell,.016,-.458)
    for i in range(4):
        box('Spandrel',(7.30-i*.164,-1.46,4.056-i*.406),(.053,13.234,.203),edge,.013)
    for i in range(6):
        box('Side bay',(7.34,5.043-i*2.043,2.20),(.42,.24,5.069),shell,.035)
    box('Side cill',(7.34,-1.035,.179),(.44,13.14,.737),shell,.026)
    box('Sea wall',(0,7.832,-.316),(16,2.16,.249),stone,.02)
    box('Cream parapet',(0,8.684,.14),(16,.101,.68),shell,.012)
    for i in range(4):
        tube('Promenade rail',[(-7,8.66,.617+i*.148),(7,8.66,.617+i*.148)],.016,edge)
    for i in range(8):
        box('Rail',(7-i*1.49,8.66,.733),(.032,.066,.548),edge,.005)

    group('04  /  Inlet')
    ocean=matte('Lagoon','#3896b1',.23,2,.094)
    box('Channel',(24,76,-.849),(186,136,.176),ocean)
    distant=[dye('Coast '+str(i),col,0,.48) for i,col in enumerate(['#d3cfc1','#96b0bb','#b2bfc0'])]
    for i in range(31):
        h=(sin(i*3.149)*.26+sin(i*13.31)+1.4)*2.99
        x=i*2.438-7.93
        box('Shoreline',(x,60+5*cos(i*1.47),.5*h-1),(2.2,4.7,h),distant[i%3],.079)
        for j in range(1,max(1,int(h/.87))):
            box('Balcony',(x,60+5*cos(i*1.47)-2.11,j*.87-.901),(2.15,.31,.172),edge,.008)
    sail=dye('Sailcloth','#ffefd9',0,.6)
    for i,x in enumerate((5.646,10.961)):
        k=1.12 if i else .89
        yacht=(x,17.25+i*3.57,-.74)
        box('Day sailor',(x,yacht[1],-.718),(2.54*k,.67,.31),azure,.131)
        tube('Mast',[(x,yacht[1],-.72),(x,yacht[1],3.7*k)],.016,edge)
        mesh('Foresail',[(0,.0,.53),(0,.0,4.23*k),(-1.08*k,.14,.69)],[(0,1,2)],sail,yacht)
        mesh('Mainsail',[(.08,0,.74),(.08,0,4.47*k),(1.01*k,-.25,.94)],[(0,1,2)],sail,yacht)
    palms=source('botany',['palm','sabal'])
    for index,(key,x,y,s) in enumerate([('palm',2.567,8.145,.362),('sabal',5.211,8.07,.305),
                                         ('palm',6.067,8.096,.651),('sabal',12.25,1.91,.573),
                                         ('palm',13.584,-3.37,.75)]):
        for template in palms[key]:
            if template.get('joint')!=0:continue
            obj=item('Fan palm '+str(index),(x,y,-.194),template.data,(0,0,.813+index*2.32))
            obj.scale=(s,s,s)
    scene.world=bpy.data.worlds.new('Marina light')
    scene.world.use_nodes=True
    tree=scene.world.node_tree
    node=tree.nodes.new
    direction=node('ShaderNodeTexCoord');direction.location=(-850,10)
    out=node('ShaderNodeSeparateXYZ');out.location=(-620,26)
    color=node('ShaderNodeValToRGB');color.location=(-416,51)
    color.color_ramp.elements[0].color=(.7,.893,1.,1.)
    color.color_ramp.elements[1].color=(.134,.373,.701,1.)
    color.color_ramp.elements[1].position=.503
    tree.links.new(direction.outputs['Normal'],out.inputs['Vector'])
    tree.links.new(out.outputs['Z'],color.inputs['Fac'])
    bg=tree.nodes['Background']
    tree.links.new(color.outputs['Color'],bg.inputs['Color'])
    bg.inputs['Strength'].default_value=.882
    group('05  /  Soft boxes')
    def soft(name,place,target,energy,w,h,col):
        data=bpy.data.lights.new(name,'AREA')
        data.shape='RECTANGLE';data.size=w;data.size_y=h
        data.energy=energy;data.color=col
        lamp=item(name,place,data)
        aim(lamp,target)
        return lamp
    soft('Canopy',(0,.597,4.372),(0,0,.28),481,5.83,2.236,(1.,.89,.781))
    soft('Atrium',(-3.87,-1.442,3.184),(.281,0,.912),347,3.94,1.138,(.718,.856,1.))
    soft('Key',(3.742,-3.267,3.414),(.06,.226,1.11),452,4.138,2.13,(1.,.864,.691))
    soft('Desk',(-1.621,-1.112,3.821),(-1.6,4.91,2.23),282,3.692,.637,(1.,.724,.473))
    for sign in [-1,1]:
        box('Flag',(sign*3.71,-5.72,1.917),(2.327,.182,3.887),shoe,.014,sign*.657).visible_camera=False
        box('Linear reflection',(sign*1.84,0,4.712),(.225,7.026,.046),lamp,.018)
        box('Reflected pillar',(sign*2.31,-7.47,2.241),(.716,.15,4.289),lamp,.026).visible_camera=False
    sun=bpy.data.lights.new('Golden hour','SUN')
    sun.angle=radians(3.99);sun.energy=2.284;sun.color=(1,.823,.586)
    aim(item('Late sun',(8,7.54,5.08),sun),(-.284,0,0))

def berlinetta(scene):
    group('06  /  Berlinetta')
    body=source('motors',['Novanta'])['Novanta']
    rims=source('wheelshop',['Corner','Petal'])
    root=item('Berlinetta • 10 second turn',(0,0,-.022))
    root.empty_display_size=.24
    base=next(p.location.copy() for p in body if p.get('joint')==1 and p.get('library')=='Novanta')
    pigments={'paint':'#c34246','shade':'#9c3538','light':'#dc4b4e','seat':'#774630'}
    for obj in body:
        if obj.hide_render or obj.get('joint') in (23,24):continue
        clone=obj.copy()
        clone.location=obj.location-base
        clone.parent=root
        CURRENT.objects.link(clone)
        for m in clone.data.materials:
            key=m.name.split(' / ')[-1]
            bs=m.node_tree.nodes.get('Principled BSDF').inputs
            if key in pigments:
                m.diffuse_color=linear(pigments[key])
                bs['Base Color'].default_value=m.diffuse_color
            if key in ('paint','shade','light'):
                bs['Metallic'].default_value=.456
                bs['Roughness'].default_value=.244
                bs['Coat Weight'].default_value=.317
                bs['Coat Roughness'].default_value=.148
            if key in ('chrome','metal','mirror'):
                bs['Metallic'].default_value=.88;bs['Roughness'].default_value=.177
            if key in ('glass','tint'):
                bs['Base Color'].default_value=(.71,.836,.878,1)
                bs['Roughness'].default_value=.089
                bs['Transmission Weight'].default_value=.965
                bs['IOR'].default_value=1.046
            if key in ('led','red'):
                bs['Emission Color'].default_value=m.diffuse_color
                bs['Emission Strength'].default_value=1.97 if key=='led' else .67
    for side in [-1,1]:
        for z in [-2.31*.59,2.31*.58]:
            for part in rims['Corner']+rims['Petal']:
                obj=item('Axle  /  '+part.name,(side*.984,-z,.397),part.data,parent=root)
                # The negative-X wheel keeps readable moulded type.
                obj.scale=(side*.375,side*.375 if part.name.startswith('07  ') else .375,.375)
    for frame,turn in [(1,0),(241,TAU)]:
        root.rotation_euler.z=pi-1.09+turn
        root.keyframe_insert(data_path='rotation_euler',index=2,frame=frame)
    for fc in root.animation_data.action.fcurves:
        for k in fc.keyframe_points:k.interpolation='LINEAR'
    scene.frame_start=1;scene.frame_end=240;scene.render.fps=24
    scene.frame_set(1)


def build():
    clear()
    scene=bpy.context.scene
    studio(scene)
    berlinetta(scene)
    group('07  /  Cameras')
    cam=item('Catalogue',(0,-10.15,2.56),bpy.data.cameras.new('58 mm'))
    aim(cam,(0,0,.92));cam.data.lens=58;cam.data.sensor_width=36
    pano=item('Reflection',(0,0,.979),bpy.data.cameras.new('Dome'),(pi*.5,0,0))
    pano.data.type='PANO';pano.data.panorama_type='EQUIRECTANGULAR'
    close=item('Forged lip',(-1.342,-4.942,.762),bpy.data.cameras.new('88 mm'))
    aim(close,(-.759,-1.487,.411));close.data.lens=88
    scene.camera=cam
    scene.render.resolution_x=1440;scene.render.resolution_y=860
    scene.render.resolution_percentage=100
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.max_bounces=6
    scene.cycles.use_denoising=True
    scene.view_settings.look='AgX - Medium High Contrast'
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_perspective='CAMERA'
    OUTPUT.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT/'Bayline-showroom.blend'),compress=True)


if __name__=='__main__':
    build()
