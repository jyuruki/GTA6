"""Rosa's glass carrier. A full-size pane travels diagonally on a short wheelbase."""
import os
import sys
from pathlib import Path
from math import sin,cos,pi
import bpy
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE/'picture')]
from studio import Model,clear,export,xyz,game,material
from sunburst import sunrise,colors,HEIGHT,WIDTH
from coachwork import script
from motors import SPECS,PALETTE,build_shell,assemble,build_wheel
from cockpits import cockpit_library

HEADING=pi+.743
TILT=.071
BASE=1.225
CENTRE=1.39
enamel='#236668'
tones={**colors,'teal':enamel,'crema':'#f2deac','stripeRed':'#bb4936',
       'alloyRack':'#9caba8','rail':'#32434a','oak':'#a5784c',
       'strap':'#df7335','stitching':'#fdc567','ink':'#183338','ebony':'#272d32'}


def place(q):
    x,y,z=q
    a=cos(HEADING)
    b=sin(HEADING)
    c=cos(TILT)
    s=sin(TILT)
    u=z*c+(y-HEIGHT/2)*s
    return (x*a-u*b,BASE+y*c-z*s,CENTRE+x*b+u*a)


def plate(part,x,y,z,w,h,d,key):
    part.loft([[place((x+i*w*.5,y+k*h*.5,z+j*d*.5))
                for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for k in (-1,1)],key)


def carrier(model,low):
    # The back of the Relay cab ends at z=.357. Keep the floor below
    # the window stops and the marker lamps clear of the outer rails.
    parts=model.part('Dropside • enamel and oak')
    parts.box((0,1.115,1.414),(2.058,.143,2.091),'teal')
    parts.box((0,1.149,1.416),(2.066,.032,2.095),'crema')
    if not low:
        for i in range(-7,8):
            parts.box((.134*i,1.192,1.414),(.131,.022,1.989),'oak' if i%3 else 'crate')
    parts.box((0,1.225,2.414),(2.024,.232,.09),'rail')
    parts.box((0,1.24,2.468),(1.888,.163,.028),'crema')
    for j in (-1,1):
        parts.box((j*.881,1.235,2.489),(.106,.119,.023),'stripeRed')
        parts.box((j*.685,1.245,2.485),(.218,.023,.011),'stripeRed')
        parts.box((j*1.004,1.224,1.421),(.052,.101,2.051),'rail')
    if not low:
        script(parts,'ROSA',lambda x,y:(x,1.24+y,2.49),.024,'teal')
        for s in (-1,1):
            for x in (.39,.79):
                parts.box((s*x,1.119,2.489),(.107,.068,.025),'alloyRack')
                parts.pipe([(s*x-.065,1.115,2.498),(s*x+.065,1.115,2.498)],.014,'ink',6,axis=(0,1,0))
    parts.build()
    rack=model.part('Cradle • rubber feet and diagonal bracing')
    plate(rack,0,.031,.084,WIDTH*.983,.068,.102,'rail')
    plate(rack,0,HEIGHT-.046,.084,WIDTH*.94,.081,.102,'rail')
    for s in (-1,1):
        xx=s*.838
        plate(rack,xx,HEIGHT*.5,.081,.084,HEIGHT-.112,.089,'teal')
        plate(rack,xx,HEIGHT*.5,.030,.091,HEIGHT-.181,.021,'pad')
        plate(rack,xx,-.018,-.015,.184,.044,.163,'alloyRack')
        plate(rack,xx,-.006,-.013,.173,.026,.117,'pad')
        plate(rack,xx,.038,-.079,.117,.09,.041,'rail')
        # Foot of each stay is on the steel frame, inside the bed.
        x,y,z=place((xx,.0,.151))
        start=(x+.226,1.182,z-.239)
        end=place((xx,1.308,.112))
        rack.pipe([start,end],.033,'alloyRack',5 if low else 8)
        if not low:
            rack.box(start,(.186,.065,.173),'teal')
            rack.pipe([place((xx,.178,.143)),place((-xx,1.658,.143))],.017,'alloyRack',6)
            plate(rack,xx,.463,.145,.123,.15,.048,'teal')
            for h in (.068,.473,1.283,1.904):
                rack.oval(place((xx,h,.173)),(.017,.017,.017),'foil',6,3)
    rack.build()
    ties=model.part('Lashings • padded corners and ratchet',0,'transit')
    for s in (-1,1):
        x=s*.838
        # Give each strap physical thickness. The highest point on a
        # pane is 52 mm above the glass, including the brass studs.
        plate(ties,x,HEIGHT*.5,-.069,.048,HEIGHT+.106,.014,'strap')
        plate(ties,x,HEIGHT+.046,.048,.048,.014,.228,'strap')
        plate(ties,x,HEIGHT*.5,.159,.048,HEIGHT+.079,.014,'strap')
        for q in (-1,1):
            plate(ties,s*(WIDTH*.5-.086),HEIGHT*.5+q*(HEIGHT*.5-.043),-.06,.167,.103,.034,'pad')
            if not low:
                plate(ties,x+.015*q,HEIGHT*.5,-.078,.0037,HEIGHT-.03,.004,'stitching')
                for height in (.074,HEIGHT-.074):
                    plate(ties,x+q*.063,height,-.057,.069,.156,.029,'end')
        if not low:
            plate(ties,x,.496,-.083,.084,.125,.036,'rail')
            plate(ties,x,.526,-.112,.057,.105,.029,'alloyRack')
            ties.pipe([place((x-.053,.473,-.122)),place((x+.053,.473,-.122))],
                      .012,'crema',6,axis=(0,1,0))
    ties.build()
    model.meta={'heading':HEADING,'tilt':TILT,'base':BASE,'center':CENTRE}
    return model

def finish():
    for mat in bpy.data.materials:
        key=mat.name.partition(' / ')[2]
        if not key or not mat.use_nodes:continue
        tree=mat.node_tree
        bsdf=tree.nodes.get('Principled BSDF')
        if not bsdf:continue
        port=bsdf.inputs
        if key in ('glass','tint'):
            # Thin panes use a near-unity IOR so the single shell does
            # not refract the dashboard as though it were under water.
            port['Transmission Weight'].default_value=.885
            port['IOR'].default_value=1.049
            port['Roughness'].default_value=.082
            port['Coat Weight'].default_value=.32
            port['Coat Roughness'].default_value=.075
            port['Base Color'].default_value=(.59,.759,.802,1)
            mat.diffuse_color[3]=.35
        elif key in ('shade','paint','teal','light','crema'):
            port['Metallic'].default_value=.282
            port['Roughness'].default_value=.297
            port['Coat Weight'].default_value=.53
            port['Coat Roughness'].default_value=.176
        elif key in ('metal','alloyRack','alloy','chrome','mirror','rail','hub'):
            port['Metallic'].default_value=.875
            port['Roughness'].default_value=.157 if key in ('chrome','mirror') else .325
        elif key in ('amber','red','reverse','led','stripeRed','wine'):
            port['Roughness'].default_value=.176
            port['Coat Weight'].default_value=.74
        elif key in ('rubber','sidewall','pad'):
            port['Roughness'].default_value=.721
        elif key in ('oak','crate') and mat.name.startswith('Carrier /'):
            port['Roughness'].default_value=.44
            def node(name,x,y):
                part=tree.nodes.new('ShaderNode'+name)
                part.location=(x,y)
                return part
            uv=node('TexCoord',-1140,270)
            scale=node('VectorMath',-926,270)
            scale.operation='MULTIPLY'
            scale.inputs[1].default_value=(29,2.04,33)
            noise=node('TexNoise',-721,270)
            noise.inputs['Scale'].default_value=2.34
            noise.inputs['Detail'].default_value=3.2
            noise.inputs['Roughness'].default_value=.572
            tint=node('ValToRGB',-492,269)
            ramp=tint.color_ramp.elements
            for i,k in enumerate((.49,1.35)):
                ramp[i].position=.28+.444*i
                ramp[i].color=[c*k for c in mat.diffuse_color[:3]]+[1]
            bump=node('Bump',-480,18)
            bump.inputs['Strength'].default_value=.26
            bump.inputs['Distance'].default_value=.0012
            for src,out,dst,inp in [(uv,'Object',scale,0),(scale,0,noise,0),
                    (noise,0,tint,0),(noise,0,bump,'Height'),
                    (tint,0,bsdf,'Base Color'),(bump,0,bsdf,'Normal')]:
                tree.links.new(src.outputs[out],dst.inputs[inp])


def build():
    clear()
    scene=bpy.context.scene
    store=bpy.data.collections.new('Distance and wheel models')
    scene.collection.children.link(store)
    glass=sunrise(Model('Sunrise',(0,0,0),colors),False,bezel=True)
    body=carrier(Model('Carrier',(0,0,0),tones),False)
    small=sunrise(Model('SunriseLo',(0,0,0),colors,store),True)
    basic=carrier(Model('CarrierLo',(0,0,0),tones,store),True)
    export([glass,body,small,basic],'studio-glazier.js')
    if os.getenv('CARRIER_ONLY'):return
    # Assemble the high cab and articulated wheels from the same
    # sources as the traffic library. Nothing is copied into the pack.
    spec=SPECS['Relay']
    model=Model('Relay',(0,0,0),dict(PALETTE,paint=enamel,shade='#1c5253',light='#277274'))
    model.meta={'belt':spec[2],'front':-1.38,'roof':spec[3],'mid':.5*(spec[4]+spec[5])}
    build_shell(model,spec)
    wheel=Model('Five',(0,0,0),PALETTE,store)
    build_wheel(wheel)
    modules={m.key:m for m in cockpit_library(PALETTE,store)}
    assemble(model,wheel,None,spec,modules)
    from glassworks import hammered
    for obj in glass.objects:
        for slot in obj.data.materials:hammered(slot,slot.name.split(' / ')[1])
        for v in obj.data.vertices:
            v.co=xyz(place(game(v.co)))
    finish()
    store.hide_viewport=store.hide_render=True
    for obj in list(glass.objects)+list(body.objects):
        for p in obj.data.polygons:p.use_smooth=False
    from actors import studio
    camera,orient=studio()
    camera.name='Rosa • collection'
    camera.location=xyz((-7.72,5.012,9.235))
    camera.data.lens=50
    orient(camera,(0,1.337,.025))
    scene.name='Gellhorn • glazing truck'
    scene.render.resolution_x=1600
    scene.render.resolution_y=900
    scene.cycles.max_bounces=4
    scene.cycles.samples=26
    for o in scene.objects:
        if o.type=='LIGHT':
            o.location*=2.09
            o.data.size*=2.1
            o.data.energy*=5.68
        if o.type=='MESH' and o.get('library')=='Relay':
            for f in o.data.polygons:f.use_smooth=False
        if o.name=='Backdrop':
            o.location.z=.021
            o.scale=(5,5,1)
            o.data.materials.clear()
            o.data.materials.append(material('Port • floor','#2a474e'))
    for name,loc,energy,size,color in [
            ('Cargo • key',(-3.46,4.917,3.463),318,3.22,(1.,.889,.741)),
            ('Steel • edge',(3.15,4.841,-2.191),422,2.117,(.616,.789,1.))]:
        source=bpy.data.lights.new(name,type='AREA')
        source.size=size
        source.energy=energy
        source.color=color
        ob=bpy.data.objects.new(name,source)
        scene.collection.objects.link(ob)
        ob.location=xyz(loc)
        orient(ob,(0,1.131,.478))
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.overlay.show_overlays=False
            view.shading.color_type='MATERIAL'
            view.region_3d.view_perspective='CAMERA'
            view.region_3d.view_camera_zoom=14
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(exist_ok=True,parents=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-glazier.blend'),compress=True)


if __name__=='__main__':
    build()
