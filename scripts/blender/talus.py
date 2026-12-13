"""Blender talus sculpts. Survey dimensions are metres per unit radius.

Starting with a geodesic net, carve out a tilted cap, joint planes, worn
beds and a fractured toe. The lower skirt adapts to the slope in game.
Reduce each sculpt with the same silhouette and bake cavity after collapse.
"""
import math
import re
import os
from pathlib import Path
import random
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import Model,ROOT,clear,export,linear

sin,cos=math.sin,math.cos
T=math.tau
# Name, position in the library, cut direction, dip, massing, fracturing.
BEDS=[
    ('tor',(-2.12,0,-.93),.301,.31,3.27,.64),
    ('slab',(0,0,-1.13),2.87,-.136,6.42,.91),
    ('split',(2.18,0,-.88),-.73,.28,4.03,1.08),
    ('ledge',(-1.95,0,1.04),1.86,-.16,5.19,.83),
    ('core',(.04,0,.862),-1.34,.37,2.75,.61),
    ('talus',(2.09,0,1.18),2.26,.204,4.84,.95),
]
PALETTE=dict(chert='#908b7d',ash='#807e74',mica='#a7a397',clay='#94826b',
             quartz='#b5ab94',cut='#736856',lichen='#7d815e',moss='#535e42')


def envelope(i,angle,dip,power,fracture):
    rng=random.Random(7331+i*337)
    # An irregular ring of vertical and oblique splits defines the block.
    joints=[]
    n=(6,7,5,6,8,7)[i]
    for k in range(n):
        theta=T*(k+rng.uniform(-.205,.205))/n
        d=rng.uniform(.707,1.024)
        joints.append((V((cos(theta),rng.uniform(-.245,.524),sin(theta))),d))
    for k in range(4):
        theta=angle+T*k/4+rng.uniform(-.49,.49)
        joints.append((V((cos(theta),rng.uniform(.59,1.24),sin(theta))),
                       rng.uniform(1.,1.447)))
    joints.append((V((dip*cos(angle),1.,dip*sin(angle))),.929))
    cracks=[(rng.uniform(-.84,.84),rng.uniform(-.169,.288),rng.uniform(-.09,.16))
            for _ in range(4)]
    fissure=rng.uniform(-.25,.15)
    phase=rng.uniform(-3,3)
    r0=(.862,.864,.889,.929,.881,.834)[i]
    r1=(.772,.727,.768,.69,.789,.84)[i]

    def sculpt(p):
        x,y,z=p
        outer=(abs(x)**power+abs(y)**power+abs(z)**power)**(1/power)
        extent=max(outer,max(p.dot(n)/d for n,d in joints))
        x,y,z=p/extent
        along=x*cos(angle)+z*sin(angle)
        across=z*cos(angle)-x*sin(angle)
        wave=.5*sin(x*9+y*8-z*3)+.31*cos(z*12-y*9+x*2)+.18*sin(z*24+x*21-y*7)
        grit=.54*sin(y*27-z*11+x*2)+.34*cos(z*38+x*18-y*31)+.12*cos(85*x-93*y)
        # Displaced bedding planes continue through differently oriented cuts.
        plane=y+along*dip+sin(across*4+along)*.064+.026*wave
        bed=.024*sin(plane*14+phase)+.018*sin(plane*36+.35*wave)
        lip=0
        for k,(u,v,w) in enumerate(cracks):
            delta=abs((across-u+y*v+along*w) if k%2 else (along-u+y*v+across*w))
            lip+=math.exp(-19*delta)
        rift=abs(across+fissure+.137*along-.068*y+.018*grit)
        split=math.exp(-9.14*rift)*(.142 if i!=2 else .349)*max(0,y+.4)
        side=max(0,min(1,1.25-y))
        loss=fracture*(.034*wave+.031*grit+.043*lip+bed*side+.022*sin(plane*7))
        h=.14+.564*y-.72*split-.627*loss
        if y<0:h=.14+.552*y-.418*loss
        radial=(1-loss-.198*split)*(1-.063*y+.036*wave)
        return (x*r0*radial+.101*y*cos(angle),h,z*r1*radial+.097*y*sin(angle))
    return sculpt


def tone(i,p,n,angle,dip):
    x,y,z=p
    along=x*cos(angle)+z*sin(angle)
    across=z*cos(angle)-x*sin(angle)
    grain=.6*sin(x*8.73+z*6.33-y*3.93)+.29*cos(z*14-x*6+y*12)+.16*cos(x*27-z*25)
    bed=(y+along*dip*.66+sin(across*4+along)*.036+.014*grain)*11
    strike=.67*cos(bed*3+i)+.32*sin(bed*.84)
    if n.y>-.12 and y>.05 and grain>.71:
        return 'lichen' if n.y>.39 else 'moss'
    if n.y<-.32 or y<-.09:
        return 'cut'
    if strike>.86 and grain>-.3:
        return 'quartz'
    if strike<-.567 and n.y<.57:
        return 'ash'
    if n.y>.53 and grain+.46*strike>.168:
        return 'mica'
    if .78*grain-strike*.4<-.47:
        return 'clay'
    return 'chert'


def ambient(ob):
    mesh=ob.data
    obj=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices for p in mesh.polygons])
    rays=[]
    for i in range(40):
        t=(i+.5)/40
        r=math.sqrt(1-t*t)
        rays.append(V((r*cos(2.4*i),r*sin(2.4*i),t)))
    ao=mesh.attributes.new(name='Ambient visibility',type='FLOAT',domain='POINT')
    tint=mesh.color_attributes.new(name='Mineral tint',type='BYTE_COLOR',domain='POINT')
    shades=[V((0,0,0)) for _ in mesh.vertices]
    weights=[0. for _ in mesh.vertices]
    for face in mesh.polygons:
        col=mesh.materials[face.material_index].diffuse_color
        for i in face.vertices:
            shades[i]+=V(col[:3])
            weights[i]+=1
    for v in mesh.vertices:
        tint.data[v.index].color=tuple(shades[v.index]/max(1,weights[v.index]))+(1.,)
        h=v.co.z
        base=v.co+.0021*v.normal
        occ=0
        for d in rays:
            if v.normal.dot(d)<-.036:
                continue
            dist=obj.ray_cast(base,d,.38)[3]
            if dist is not None:
                occ+=1-dist/.38
        decay=math.exp(-max(0,h)*7)
        ao.data[v.index].value=max(.6,1-.276*decay-.051*occ)


def profile(mesh,low):
    # The Blender collapse respects curvature, but a small feature on
    # the outline can disappear. Compare projected outlines on a sphere
    # of directions and relax the support vertices toward the sculpt.
    # Constrain crest, foot and extremes. Reject folded triangles.
    full=np.array([v.co[:] for v in mesh.data.vertices])
    start=np.array([v.co[:] for v in low.data.vertices])
    fixed=(start==start.max(0)) | (start==start.min(0))
    index=np.array([p.vertices[:] for p in low.data.polygons])
    def normals(v):
        a,b,c=v[index].transpose(1,0,2)
        return np.cross(b-a,c-a)
    original=normals(start)
    minimum=(original**2).sum(1)*.33
    k=np.arange(864)
    z=(k+.5)/432-1
    rad=np.sqrt(1-z*z)
    d=np.stack([np.cos(2.4*k)*rad,np.sin(2.4*k)*rad,z],axis=1)
    aim=(d@full.T).max(1)
    xyz=start.copy()
    for step in range(34):
        support=d@xyz.T
        top=support.argmax(1)
        error=aim-support[k,top]
        delta=np.zeros_like(xyz)
        np.add.at(delta,top,error[:,None]*d)
        xyz+=.75*delta/(np.bincount(top,minlength=len(xyz))[:,None]+1.61)
        xyz+=.024*(start-xyz)
        xyz=np.clip(xyz,np.maximum(start-.078,start.min(0)),
                    np.minimum(start+.078,start.max(0)))
        xyz[fixed]=start[fixed]
        outside=(xyz[:,:2]**2).sum(1)>.985**2
        xyz[outside,:2]=start[outside,:2]
        invalid=(normals(xyz)*original).sum(1)<minimum
        if invalid.any():
            xyz[index[invalid]]=start[index[invalid]]
    assert np.all((normals(xyz)*original).sum(1)>=minimum)
    for v,p in zip(low.data.vertices,xyz):
        v.co=p
    low.data.update()


def boulder(i,name,origin,angle,dip,power,fracture):
    m=Model(name,origin,PALETTE)
    net=bmesh.new()
    bmesh.ops.create_icosphere(net,subdivisions=4,radius=1.)
    net.verts.index_update()
    fn=envelope(i,angle,dip,power,fracture)
    coords=[V(fn(v.co.normalized())) for v in net.verts]
    scale=.67/max(p.y for p in coords)
    width=min(1,.969/max(math.hypot(p.x,p.z) for p in coords))
    for p in coords:
        p.y*=scale
        p.x*=width
        p.z*=width
    source=m.part(name.title()+' • mineral face',2)
    for face in net.faces:
        a,b,c=[coords[v.index] for v in face.verts]
        n=(b-a).cross(c-a).normalized()
        source.face([a,b,c],tone(i,(a+b+c)/3,n,angle,dip))
    net.free()
    mesh=source.build()
    for level,target in [(1,104),(0,24)]:
        low=mesh.copy()
        low.data=mesh.data.copy()
        low.name=name.title()+(' • trail distance' if level else ' • far bank')
        low['joint']=level
        m.collection.objects.link(low)
        m.objects.append(low)
        bpy.context.view_layer.objects.active=low
        mod=low.modifiers.new('Profile retention','DECIMATE')
        mod.ratio=(target+.22)/len(mesh.data.polygons)
        mod.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        # Keep the origin at ground level. Fit both sides independently
        # so the support, cap and four projected extents do not jump.
        for axis in range(3):
            for side in (-1,1):
                before=max(side*v.co[axis] for v in mesh.data.vertices)
                after=max(side*v.co[axis] for v in low.data.vertices)
                for v in low.data.vertices:
                    if side*v.co[axis]>0:
                        v.co[axis]*=before/after
        # A collapse can push the lower skirt outside the circular
        # reserve at two corners. Keep the marked endpoints intact.
        for v in low.data.vertices:
            x,y=v.co.xy
            if math.hypot(x,y)>.985:
                def endpoint(k):
                    return abs(v.co[k])==max(math.copysign(1,v.co[k])*p.co[k]
                                              for p in low.data.vertices)
                assert not (endpoint(0) and endpoint(1))
                if endpoint(1):v.co.x=math.copysign(math.sqrt(.985**2-y*y),x)
                elif endpoint(0):v.co.y=math.copysign(math.sqrt(.985**2-x*x),y)
                else:v.co.xy=v.co.xy.normalized()*.985
        profile(mesh,low)
    for ob in m.objects:
        ambient(ob)
    return m


def stone_finish():
    # Match the park sheet. Embed it in the working file as well, so a
    # sculptor can edit this collection without the rest of the checkout.
    text=(ROOT/'studio-escarpment.js').read_text()[:300]
    asset=re.search(r'rockFile="(.*?)"',text).group(1)
    image=bpy.data.images.load(str(ROOT/'art'/asset))
    image.colorspace_settings.name='Non-Color'
    image.pack()
    image.filepath='//'+asset
    for mat in bpy.data.materials:
        if not mat.use_nodes or ' / ' not in mat.name:
            continue
        bs=mat.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Roughness'].default_value=.84
        def node(kind,x,y):
            item=mat.node_tree.nodes.new('ShaderNode'+kind)
            item.location=(x,y)
            return item
        link=mat.node_tree.links.new
        local=node('TexCoord',-1630,235)
        def chip(k,f,y):
            p=node('VectorMath',-1370,y)
            p.operation='MULTIPLY'
            p.inputs[1].default_value=(k,k,k*f)
            link(local.outputs['Object'],p.inputs[0])
            sheet=node('TexImage',-1090,y)
            sheet.image=image
            sheet.projection='BOX'
            sheet.projection_blend=.364
            link(p.outputs[0],sheet.inputs[0])
            tone=node('SeparateColor',-764,y)
            link(sheet.outputs[0],tone.inputs[0])
            return tone.outputs[0]
        base=chip(.31,1.44,503)
        fine=chip(1.58,1.25,62)
        scale=node('Math',-533,379)
        scale.operation='MULTIPLY_ADD'
        scale.inputs[1].default_value=.31
        link(fine,scale.inputs[0])
        link(base,scale.inputs[2])
        dry=node('MixRGB',-311,372)
        dry.blend_type='MULTIPLY'
        dry.inputs[0].default_value=1
        color=node('VertexColor',-821,-258)
        color.layer_name='Mineral tint'
        oxide=node('VectorMath',-556,-268)
        oxide.operation='SCALE'
        oxide.inputs['Scale'].default_value=1.56
        link(color.outputs[0],oxide.inputs[0])
        link(oxide.outputs[0],dry.inputs[1])
        link(scale.outputs[0],dry.inputs[2])
        link(dry.outputs[0],bs.inputs['Base Color'])
        bump=node('Bump',-318,39)
        bump.inputs['Strength'].default_value=.76
        bump.inputs['Distance'].default_value=.063
        link(scale.outputs[0],bump.inputs['Height'])
        link(bump.outputs[0],bs.inputs['Normal'])


def present(models):
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.world=bpy.data.worlds.new('Forest sky')
    scene.world.color=(.435,.602,.74)
    scene.render.engine='CYCLES'
    scene.cycles.samples=23
    scene.cycles.use_denoising=False
    scene.render.resolution_x=1320
    scene.render.resolution_y=852
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    bpy.ops.mesh.primitive_plane_add(size=180,location=(0,0,-.079))
    stage=bpy.context.object
    stage.name='Stone room • work plane'
    sandstone=bpy.data.materials.new('Limestone ground')
    sandstone.diffuse_color=linear('#aea68b')
    stage.data.materials.append(sandstone)
    stage.hide_set(True)
    focus=V((0,.18,.088))
    eye=V((1.66,-6.794,4.762))
    rotation=(focus-eye).to_track_quat('-Z','Y')
    bpy.ops.object.camera_add(location=eye)
    scene.camera=cam=bpy.context.object
    cam.rotation_euler=rotation.to_euler()
    cam.data.lens=37
    bpy.ops.object.light_add(type='SUN',location=(-4,3,5))
    sun=bpy.context.object
    sun.rotation_euler=V((.87,-.56,-.73)).to_track_quat('-Z','Y').to_euler()
    sun.data.angle=.131
    sun.data.energy=4.88
    sun.data.color=(1,.789,.55)
    for m in models:
        for ob in m.objects:
            if ob['joint']!=2:
                ob.hide_render=True
                ob.hide_set(True)
    for a in bpy.context.screen.areas if bpy.context.screen else []:
        if a.type!='VIEW_3D':
            continue
        v=a.spaces.active
        v.overlay.show_overlays=False
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_shadows=True
        v.shading.show_cavity=True
        v.shading.cavity_type='BOTH'
        v.region_3d.view_location=focus
        v.region_3d.view_rotation=rotation
        v.region_3d.view_distance=7.42
    bpy.ops.object.select_all(action='DESELECT')


if __name__=='__main__':
    clear()
    models=[boulder(i,*bed) for i,bed in enumerate(BEDS)]
    export(models,'studio-talus.js')
    stone_finish()
    present(models)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(exist_ok=True,parents=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-talus.blend'),compress=True)
