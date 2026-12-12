"""Bayline arboretum. Seven original canopy forms and five understory groups."""
import math
import os
import sys
import random
from pathlib import Path

import bpy
from mathutils import Vector as V
sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, clear, export, xyz, section
from boughs import LAYERS, twig, stamp, packed, preview

sin,cos,TAU=math.sin,math.cos,math.tau
UP=V((0,1,0))
COLORS=dict(bark='#76583e',root='#634f40',barkLight='#a48764',scar='#98764a',
            needle='#40714c',branch='#668944',cypress='#748d4e',frond='#60903c',
            fan='#77933a',fern='#4e8e47',reed='#959c49',grass='#859842',bloom='#6f8a38')
TREES={
    'fir':(6.2,'#45724e'),'slash':(8.8,'#587c48'),'oak':(12.6,'#618342'),
    'mangrove':(13.2,'#568442'),'swamp':(8.3,'#718948'),
    'sabal':(10.1,'#62863d'),'palm':(10.8,'#6f943f')
}


def out(a):
    return V((cos(a),0,sin(a)))


def limb(p,path,width,key='bark',sides=5):
    p.pipe(path,width,key,sides,caps=False)


def card(p,a,b,width,across,leaf,taper=1):
    # Projection masks and Blender share a lower-left to upper-left winding.
    across=V(across).normalized()*width*.5
    p.face([a-across,a+across,b+across*taper,b-across*taper],leaf)


def tuft(p,point,end,spread,angle,key,full):
    axis=out(angle+TAU/4)
    card(p,point,end,spread,axis+UP*.22,key)
    card(p,point,end,spread*.84,UP+axis*.21,key)
    if full:
        card(p,point,end+UP*.22,axis.length*spread*.78,axis-UP*.76,key)


def tree(key,index):
    w,tint=TREES[key]
    pos=[(-11.5,0,-5.3),(-4.2,0,-9.2),(6.1,0,-8.4),
         (11.4,0,1.47),(-11.9,0,3.2),(-2.5,0,2.42),(3.25,0,6.17)][index]
    palette={**COLORS,key:tint}
    if key=='mangrove':
        palette['branch']='#51823f'
    elif key=='slash':
        palette['needle']='#61854e'
    m=Model(key,pos,palette)
    m.meta={'height':10,'width':w,'tint':tint}
    for lod in range(2):
        p=m.part('Fine canopy' if lod==0 else 'Grove canopy',lod)
        rng=random.Random(209+index)
        full=lod==0
        if key in ['fir','slash']:
            slash=key=='slash'
            drift=V((.303,0,.106)) if slash else V((.12,0,-.135))
            def trunk(y):
                return drift*(y/10)**2+UP*y
            hs=[-.67,.47,2.6,5.96,8.11,9.54] if full else [-.67,5.99,9.49]
            limb(p,[trunk(y) for y in hs],[.353,.238,.211,.145,.089,.032] if full else [.27,.164,.05],
                 'bark',7 if full else 4)
            if full:
                for j in range(5):
                    r=out(TAU*j/5)
                    limb(p,[trunk(.83),r*.25+UP*.19,r*.617-UP*.075],[.115,.164,.052],'root',4)
                for j in range(13):
                    y=1.41+j*.38
                    r=out(2.4*j)
                    q=trunk(y)
                    limb(p,[q,q+r*rng.uniform(.14,.47)+UP*.135],[.064,.019],'barkLight',3)
            for j in range(39 if full else 16):
                t=j/(39 if full else 16)
                a=j*2.399+rng.uniform(-.17,.17)
                r=out(a)
                y=(5.18+3.89*t if slash else 2.62+6.35*t)+rng.uniform(-.104,.104)
                length=(3.44*(1-t**2)**.66 if slash else 2.49*(1-t*.88))*rng.uniform(.72,1.12)
                rise=(.69+.23*t if slash else -.38+1.15*t)+.21*cos(j*.49)
                base=trunk(y)
                tip=base+r*length+UP*rise
                mid=base.lerp(tip,.43)+UP*(-.252 if slash else .05)
                if full:
                    limb(p,[base,mid,tip],[.086*(1-t*.49),.039,.01],'bark',4)
                    for s in (-1,1):
                        end=mid+(tip-mid)*.94+out(a+s*1.22)*length*.36+UP*.38
                        tuft(p,mid,end,.664+.34*length,a+s*.82,'needle',False)
                tuft(p,base if not full else base.lerp(mid,.43),tip+UP*.48,
                     (.72+length*.47)*(1 if full else 1.64),a,'needle',full)
        elif key in ('oak','mangrove','swamp'):
            wet=key=='mangrove'
            cyp=key=='swamp'
            count=21 if cyp else 17
            spread=2.94 if cyp else 5.12 if wet else 4.79
            drift=out(.7)*(.184 if cyp else .72)
            def trunk(y):
                return UP*y+drift*(y*.145)**1.12 if y>0 else UP*y
            top=8.93 if cyp else 7.58
            steps=[-.71,.04,.88,2.71,5.1,top] if full else [-.71,2.78,top]
            radii=[.62,.473,.321,.246,.157,.077] if full else [.482,.282,.108]
            limb(p,[trunk(y) for y in steps],radii,'root',8 if full else 4)
            if full:
                for i in range(12 if wet or cyp else 6):
                    r=out(i*2.4)
                    if wet:
                        root=trunk(rng.uniform(2.3,4.65))
                        foot=r*rng.uniform(1.2,3.3)-UP*.325
                        limb(p,[root,root.lerp(foot,.54)+UP*.94,foot],[.15,.094,.042],'bark',5)
                    elif cyp:
                        y=rng.uniform(1.56,3.62)
                        limb(p,[trunk(y),r*.39+UP*.644,r*.686-UP*.104],[.126,.19,.151],'barkLight',4)
                    else:
                        limb(p,[trunk(1.04),r*.35+UP*.274,r*.921-UP*.143],[.163,.203,.08],'root',5)
            for j in range(count if full else 11):
                t=j/(count if full else 11)
                step=j*2.399+index
                r=out(step)
                length=spread*(1-t**1.48)**.78*rng.uniform(.64,1.11)
                h=3.18+t*5.2 if cyp else (1.62 if wet else 2.74)+t*3.82
                apex=trunk(h)
                tip=trunk(h*.94)+r*length+UP*(1.23 if cyp else 2.13+rng.uniform(-.55,.73))
                hinge=apex.lerp(tip,.56)+UP*(.63 if not wet else .28)
                start=hinge.lerp(apex,.44) if not full else hinge
                if full:
                    limb(p,[apex,apex.lerp(hinge,.47)+UP*.27,hinge,tip],[.159,.117,.091,.026],'bark',5)
                    for k in (-1,1):
                        v=step+k*.719
                        end=tip*.52+hinge*.48+out(v+k*.766)*(.57+.147*length)+UP*(.414+.24*sin(j*4.19))
                        limb(p,[hinge,end],[.069,.021],'barkLight',3)
                        tuft(p,hinge-UP*.32,end+UP*.52,1.71 if cyp else 2.46,v,'cypress' if cyp else 'branch',True)
                        if cyp or not wet and j%4==0:
                            card(p,end-UP*rng.uniform(.91,2.31),end+UP*.34,.504,out(v),'cypress')
                tuft(p,start-UP*.287,tip+UP*.658,(1.84 if cyp else 3.27)*(1 if full else 1.36),
                     step,'cypress' if cyp else 'branch',full)
                if full:
                    card(p,tip-UP*.587,tip+UP*1.17,1.939 if cyp else 2.834,out(step+1.5),'cypress' if cyp else 'branch')
        else:
            sabal=key=='sabal'
            h=7.61
            def trunk(y):
                return UP*y+out(.22)*(.58 if sabal else .975)*(max(y,0)/h)**1.9
            steps=[-.79,.081,1.01,2.3,4.43,6.1,7.28,7.76] if full else [-.79,3.95,7.76]
            limb(p,[trunk(y) for y in steps],[.37,.322,.239,.216,.185,.17,.178,.225] if full else [.29,.231,.156],'barkLight',8 if full else 4)
            if full:
                for i in range(20):
                    y=.48+i*.344
                    limb(p,[trunk(y),trunk(y+.063)],[.269-i*.0042,.258-i*.0042],'bark',7)
            for j in range(22 if full else 14):
                a=j*2.4
                f=j/(22 if full else 14)
                r=out(a)
                base=trunk(h)
                d=(3.3 if sabal else 4.08)*(1-f*.563)*rng.uniform(.837,1.146)
                tip=base+r*d+UP*(-1.91+f*4.63)
                mid=base.lerp(tip,.48)+UP*(.49 if sabal else 1.066)
                if full:
                    limb(p,[base,mid,tip],[.064,.044,.012],'scar',4)
                across=out(a+math.pi/2)+UP*.17
                if sabal:
                    card(p,base.lerp(mid,.436) if full else base,tip+UP*.22,2.14,across,'fan')
                elif full:
                    card(p,base,mid,1.12,across,'frond')
                    card(p,mid.lerp(base,.12),tip,1.28,across,'frond')
                else:
                    card(p,base,tip,1.73,across,'frond')
        p.build()
    p=m.part('Horizon crossing',2)
    for a in (0,math.pi*.5):
        card(p,V((0,0,0)),UP*10,w,out(a),key)
    p.build()
    stamp(m)
    return m


def understory(key,i):
    m=Model(key+'Bed',(-8+i*3.76,0,8.43),COLORS)
    m.meta={'height':2,'width':4,'tint':COLORS[key]}
    for lod in range(2):
        p=m.part('Leaf clump' if lod==0 else 'Ground silhouette',lod)
        for j in range((8 if lod==0 else 3) if key in ('fern','fan') else (5 if lod==0 else 2)):
            a=j*2.4
            ht=(.92 if key=='fern' else 2.04 if key=='reed' else 1.44 if key=='fan' else 1.19)
            low=V((0,-.137,0))
            end=out(a)*(1.74 if key in ['fern','fan'] else .673)+UP*(ht*(.84+.17*cos(a)))
            if key=='fern' and j%2:
                end=end*.54+UP*.524
            width=(1.23 if key=='fern' else 1.84 if key=='fan' else 2.13)*(1 if lod==0 else 1.12)
            card(p,low,end,width,out(a+1.57),key)
        p.build()
    return m


def studio():
    """Leave a complete rendered preview camera in the editable collection."""
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=16
    scene.cycles.use_denoising=False
    scene.cycles.transparent_max_bounces=36
    scene.render.resolution_x=1440
    scene.render.resolution_y=760
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Clear morning')
    scene.world.color=(.63,.78,.91)
    bpy.ops.object.light_add(type='SUN',location=(4,0,20))
    sun=bpy.context.object
    sun.data.energy=4.5
    sun.data.angle=math.radians(7)
    sun.rotation_euler=(.56,-.5,0)
    bpy.ops.mesh.primitive_plane_add(size=72,location=(0,0,0))
    floor=bpy.context.object
    mat=bpy.data.materials.new('Warm studio stone')
    mat.diffuse_color=(.51,.54,.43,1)
    floor.data.materials.append(mat)
    floor.hide_set(True)
    bpy.ops.object.camera_add(location=(17,-43,16))
    camera=bpy.context.object
    camera.rotation_euler=(V((.8,.9,3.6))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=35.7
    scene.camera=camera


if __name__=='__main__':
    clear()
    for slot in LAYERS[:8]+['bloom']:
        twig(slot)
    models=[tree(k,i) for i,k in enumerate(TREES)]
    models.extend(understory(k,i) for i,k in enumerate(['fern','fan','grass','reed','bloom']))
    export(models,'studio-botany.js',precision=1000)
    packed()
    preview(models)
    for m in models:
        for ob in m.objects:
            ob.hide_viewport=ob.hide_render=ob['joint']!=0
            for face in ob.data.polygons:
                face.use_smooth=False
    studio()
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((0,4.1,0))
            v.region_3d.view_distance=39.2
            v.region_3d.view_rotation=V(xyz((.164,-.44,-1))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-botany.blend'),compress=True)

    if os.getenv('RENDER')=='1':
        bpy.context.scene.render.filepath=str(out/'arboretum.png')
        bpy.ops.render.render(write_still=True)
