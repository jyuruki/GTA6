"""Model the Bayline ironwork and sample its relief in a two-metre square."""
import hashlib
import math
import os
from pathlib import Path
import subprocess
from math import sin, cos, pi, tau
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import ROOT, Model, clear, material, xyz
from terminal_detail import rect, slab

# A portable triplet in each texel holds the diffuse value, slope to
# the east and slope to the south. All lights follow the game clock.
VALUES=dict(depth=23, tar=46, scale=57, graphite=68, iron=84, ocean=97,
            worn=116, steel=131, copper=148, brass=169, nickel=188)
COLOURS=dict(depth='#14181d', tar='#342b24', scale='#5d3926', graphite='#30343d',
             iron='#595b60', ocean='#306d73', worn='#777679', steel='#858e90',
             copper='#bd7145', brass='#dca758', nickel='#c2c4be')
SIZE=512


def finish(part, edge=.0018):
    ob=part.build()
    for face in ob.data.polygons:face.use_smooth=False
    if edge:
        bevel=ob.modifiers.new('Rounded casting','BEVEL')
        bevel.width=edge
        bevel.segments=2
        bevel.limit_method='ANGLE'
        bevel.angle_limit=.48
        bevel.harden_normals=True
    return ob


def ring(part,x,z,h,inner,r,seam,slot,n=104):
    def row(k,y):
        return [(x+cos(i*tau/n)*k,y,z+sin(i*tau/n)*k) for i in range(n)]
    if not inner:
        part.loft([row(r,h-seam),row(r,h)],slot)
    else:
        section=[row(k,y) for k,y in [(r,h-seam),(r,h),(inner,h),(inner,h-seam),(r,h-seam)]]
        part.loft(section,slot,False)


def tile(part,x,z,w,d,theta,y,h,slot,r=.003):
    c,s=cos(theta),sin(theta)
    points=rect(0,0,w,d,r,2)
    part.loft([[(x+u*c-v*s,t,z+u*s+v*c) for u,v in points] for t in (y-h,y)],slot)


def bolt(p,x,z,y):
    ring(p,x,z,y-.004,0,.023,.008,'depth',24)
    ring(p,x,z,y-.002,.009,.018,.005,'scale',24)
    ring(p,x,z,y,0,.012,.007,'steel',6)
    tile(p,x,z,.014,.003,.36,y+.0009,.002,'graphite',.0008)


def letters(model,name,text,x,z,size,y,slot='brass',angle=0):
    font=bpy.data.curves.new(name,'FONT')
    font.body=text
    font.size=size
    font.space_character=1.22
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.extrude=.0026
    font.bevel_depth=.00062
    font.bevel_resolution=2
    font.resolution_u=8
    ob=bpy.data.objects.new(name,font)
    model.collection.objects.link(ob)
    ob.location=xyz((model.offset[0]+x,y,model.offset[2]+z))
    ob.rotation_euler.z=-angle
    font.materials.append(material(model.key+' / '+slot,COLOURS[slot]))
    model.objects.append(ob)


def lid(x,harbor=False):
    model=Model('Harbor Water' if harbor else 'Bayline Works',(x,0,-.5),COLOURS)
    frame=model.part('Socket and seating ring')
    for h,inside,outside,slot in [
        (.015,0,.474,'tar'),(.022,0,.453,'depth'),(.032,.421,.448,'scale'),
        (.038,.431,.442,'worn'),(.034,0,.409,'graphite'),(.039,.387,.403,'iron'),
        (.041,.381,.386,'steel'),(.042,.315,.322,'worn'),
        (.043,.149,.165,'copper' if harbor else 'steel')]:
        ring(frame,0,0,h,inside,outside,.013,slot)
    finish(frame,.0013)
    teeth=model.part('Keys, studs and hexagonal plugs')
    for j in range(48):
        a=tau*j/48
        if j%8==0:bolt(teeth,.354*cos(a),.354*sin(a),.044)
        else:tile(teeth,.354*cos(a),.354*sin(a),.032,.011,a,.044,.012,'worn')
    finish(teeth,.00065)
    face=model.part('Herringbone grip' if harbor else 'Radiating ribs')
    if harbor:
        for i in range(-7,8):
            for j in range(-7,8):
                u,v=.041*i,.041*j
                if .186<math.hypot(u,v)<.289:
                    tile(face,u,v,.043,.014,(-1)**(i+j)*pi/4,.045,.013,'worn',.004)
    else:
        for j in range(32):
            a=tau*j/32
            tile(face,.245*cos(a),.245*sin(a),.117,.015,a,.046,.014,'worn')
            b=a+pi/32
            tile(face,.214*cos(b),.214*sin(b),.075,.013,b,.041,.009,'iron')
        for radius in [.226,.288]:
            ring(face,0,0,.043,radius,radius+.009,.012,'steel')
    finish(face,.0015)
    stamp=model.part('Seal • rising tide')
    ring(stamp,0,0,.039,0,.145,.009,'ocean' if harbor else 'iron')
    for i in range(10):
        angle=tau*i/10
        if sin(angle)<.1:
            tile(stamp,.102*cos(angle),.05+.102*sin(angle),.037,.011,angle,.046,.01,'brass')
    ring(stamp,0,.049,.047,0,.058,.01,'brass',48)
    for i in range(3):
        tile(stamp,0,.061+i*.023,.233-.032*i,.018,0,.049,.014,'graphite')
        tile(stamp,0,.054+i*.023,.231-.032*i,.009,0,.051,.01,'nickel')
    finish(stamp,.001)
    letters(model,'Works stamp','WATER' if harbor else 'BAYLINE',0,-.089,.039,.043,'nickel')
    return model

def drain(z,comb=False):
    model=Model('Sea wall grate' if comb else 'Inland catch basin',(-.36,0,z),COLOURS)
    rim=model.part('Settlement collar')
    slab(rim,0,.008,0,1.20,.013,.448,'tar',.032,5)
    slab(rim,0,.018,0,1.159,.015,.413,'scale',.025,4)
    slab(rim,0,.024,0,1.128,.008,.385,'depth',.018,4)
    for sign in [-1,1]:
        tile(rim,0,sign*.18,1.11,.021,0,.045,.027,'worn')
        tile(rim,sign*.54,0,.031,.329,0,.045,.027,'iron')
        tile(rim,sign*.498,0,.049,.369,0,.043,.018,'worn')
        for side in [-1,1]:bolt(rim,sign*.498,side*.141,.05)
    finish(rim,.0012)
    rails=model.part('Leaf trap')
    if comb:
        for i in range(-4,5):
            tile(rails,0,i*.036,.98,.018,0,.041,.02,'iron')
        for sign in [-1,1]:
            for j in range(3):
                tile(rails,sign*(.07+j*.156),0,.027,.34,0,.046,.027,'worn')
    else:
        for i in range(-8,9):
            tile(rails,.054*i,0,.026,.34,-.15,.041,.025,'iron')
        for i in range(-1,2):
            tile(rails,0,i*.112,.96,.021,0,.045,.022,'steel')
    finish(rails,.0028)
    return model


def curb(z,emergency=False):
    model=Model('Survey marker' if emergency else 'Water connection',(.61,0,z),COLOURS)
    p=model.part('Anchor casting')
    slab(p,0,.0095,0,.666,.015,.44,'tar',.034,4)
    slab(p,0,.017,0,.63,.022,.4,'worn',.026,5)
    slab(p,0,.027,0,.603,.012,.378,'depth',.024,5)
    slab(p,0,.035,0,.582,.014,.355,'ocean' if emergency else 'graphite',.021,5)
    for i in [-1,1]:
        for j in [-1,1]:
            bolt(p,i*.254,j*.142,.046)
        for u in range(-3,4):
            tile(p,i*.213,.034*u,.056,.012,0,.042,.009,'worn',.003)
    finish(p,.0014)
    p=model.part('Raised separator')
    if not emergency:
        for i in range(-4,5):
            tile(p,i*.037,0,.018,.185,0,.045,.012,'iron',.004)
    else:
        ring(p,0,0,.046,.045,.063,.017,'brass',48)
        for i in range(4):
            a=tau*i/4
            tile(p,.055*cos(a),.055*sin(a),.088,.013,a,.047,.014,'nickel')
    finish(p,.0014)
    letters(model,'Badge','SURVEY' if emergency else 'WATER',0,-.133,.05,.039,'brass')
    letters(model,'Bayline county','B • 06',0,.128,.041,.04,'nickel')
    return model

def relief(models,out):
    deps=bpy.context.evaluated_depsgraph_get()
    verts,triangles,slots=[],[],[]
    for m in models:
        for ob in m.objects:
            evaluated=ob.evaluated_get(deps)
            mesh=evaluated.to_mesh()
            mesh.calc_loop_triangles()
            base=len(verts)
            verts.extend(evaluated.matrix_world @ v.co for v in mesh.vertices)
            palette=[VALUES[mat.name.split(' / ')[-1]] for mat in mesh.materials]
            for tri in mesh.loop_triangles:
                triangles.append(tuple(base+i for i in tri.vertices))
                slots.append(palette[tri.material_index])
            evaluated.to_mesh_clear()
    print('Evaluated',len(verts),'points and',len(triangles),'triangles',flush=True)
    tree=BVHTree.FromPolygons(verts,triangles,all_triangles=True)
    n=SIZE*2
    y=np.zeros((n,n),np.float32)
    mask=np.full((n,n),57.,np.float32)
    down=Vector((0,0,-1))
    for j in range(n):
        for i in range(n):
            pt,_,index,_=tree.ray_cast(Vector(((i+.5)*2/n-1,1-(j+.5)*2/n,.15)),down)
            if pt is not None:
                mask[j,i]=slots[index]
                y[j,i]=pt.z
    def shift(x,z):
        return np.roll(y,(x,z),axis=(1,0))
    # Average neighbouring bands for oxidised recesses and a shallow
    # rounded edge on the ribs. Compress the two slopes independently.
    occlusion=np.zeros_like(y)
    for width in (2,6,15):
        for u,v in ((width,0),(-width,0),(0,width),(0,-width)):
            occlusion+=np.clip((shift(u,v)-y)*n/(width*2),0,1)
    mask*=1-.045*occlusion
    def slope(i,j):
        return np.clip((shift(i,j)-shift(-i,-j))*n/8,-1,1)
    result=np.ones((n,n,4),np.float32)
    result[:,:,0]=mask/255
    for k,(i,j) in enumerate(((1,0),(0,1)),1):
        result[:,:,k]=.5+.36*slope(i,j)+.13*slope(i*3,j*3)
    chart=result.reshape(SIZE,2,SIZE,2,4).mean(axis=(1,3))
    # The two slopes feed a filtered normal. Retain six bits for the
    # iron itself and five for each slope, with an exact neutral value.
    for k in range(3):
        step=4 if not k else 8
        chart[:,:,k]=np.clip(np.rint(chart[:,:,k]*(255/step)),0,256/step-1)*step/255
    tex=bpy.data.images.new('Bayline • albedo and relief',width=SIZE,height=SIZE,alpha=False)
    tex.colorspace_settings.name='Non-Color'
    tex.pixels.foreach_set(chart[::-1].ravel())
    tex.update()
    scratch=out/'foundry.png'
    tex.filepath_raw=str(scratch)
    tex.file_format='PNG'
    tex.save()
    encoded=out/'foundry.webp'
    subprocess.run(['ffmpeg','-y','-nostdin','-loglevel','error','-i',str(scratch),
                    '-c:v','libwebp','-compression_level','6','-lossless','1',
                    '-pix_fmt','bgra',str(encoded)],check=True)
    digest=hashlib.sha256(encoded.read_bytes()).hexdigest()[:12]
    path=out/f'foundry-{digest}.webp'
    encoded.replace(path)
    bpy.data.images.remove(tex)
    chart=bpy.data.images.load(str(path))
    chart.name='Bayline • albedo and relief'
    chart.colorspace_settings.name='Non-Color'
    chart.pack()
    chart.use_fake_user=True
    scratch.unlink()
    print('Relief chart',path.name,path.stat().st_size,flush=True)


def gallery(models,out):
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=10
    scene.cycles.max_bounces=4
    scene.cycles.use_denoising=False
    scene.render.resolution_x=1320
    scene.render.resolution_y=1170
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('North skylight')
    scene.world.color=(.166,.231,.338)
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.unit_settings.system='METRIC'
    backdrop=Model('Display bed',(0,0,0),{'slate':'#353940'})
    bed=backdrop.part('Mineral slab')
    slab(bed,0,-.073,0,9,.13,9,'slate')
    finish(bed,0)
    def point(ob,position,target=(0,0,.015)):
        ob.location=position
        ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
        scene.collection.objects.link(ob)
    for name,pos,colour,power,size in [
        ('Loading door',(-2,1.2,2.6),(1,.73,.55),265,2.1),
        ('Skylight',(1.9,1.6,2),(.62,.84,1),200,2.8),
        ('Blue edge',(.48,-2,1.1),(.62,.7,1),82,.7)]:
        a=bpy.data.lights.new(name,'AREA')
        a.energy=power
        a.color=colour
        a.shape='DISK'
        a.size=size
        point(bpy.data.objects.new(name,a),pos)
    camera=bpy.data.cameras.new('Steelwork')
    camera.type='ORTHO'
    camera.ortho_scale=2.43
    scene.camera=bpy.data.objects.new(camera.name,camera)
    point(scene.camera,(.354,-2.46,4.52))
    for m in bpy.data.materials:
        key=m.name.split(' / ')[-1]
        if key not in VALUES:continue
        bsdf=m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Metallic'].default_value=.25 if key in ('tar','ocean','depth') else .76
        bsdf.inputs['Roughness'].default_value=.303 if key in ('steel','brass','worn') else .49
        noise=m.node_tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=197
        noise.inputs['Detail'].default_value=2.9
        noise.location=(-708,-260)
        coords=m.node_tree.nodes.new('ShaderNodeTexCoord')
        coords.location=(-920,-260)
        bump=m.node_tree.nodes.new('ShaderNodeBump')
        bump.location=(-440,-250)
        bump.inputs['Distance'].default_value=.0018
        bump.inputs['Strength'].default_value=.488
        m.node_tree.links.new(coords.outputs['Object'],noise.inputs['Vector'])
        m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        m.node_tree.links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_perspective='CAMERA'
                space.shading.color_type='MATERIAL'
                space.overlay.show_overlays=False
                space.shading.show_cavity=True
                space.shading.cavity_type='BOTH'
    scene.render.filepath='//Foundry.png'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-foundry.blend'),compress=True)
    if os.environ.get('RENDER'):
        bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    clear()
    folder=Path(os.environ.get('BLENDER_OUT',ROOT/'art')).resolve()
    folder.mkdir(exist_ok=True,parents=True)
    models=[lid(-.5),lid(.5,True),drain(.25),drain(.75,True),curb(.25),curb(.75,True)]
    relief(models,folder)
    gallery(models,folder)
