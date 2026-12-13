"""Road grip, calibrated finger arcs, and in-car armature review."""
from pathlib import Path
from math import sin, cos
import json
import os
import sys
import subprocess
import bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, ROOT, TAU, clear, export, section, xyz
from fabric import weight_layer, bend
from actors import palettes


def driving_hand(model, s, slim):
    """Lay four separated finger arcs around the same tube as the steering rig."""
    j=int(s>0)
    fit=.866 if slim else 1.01
    wrist=(s*(.235 if slim else .26), .916, -.032)
    x,y,z=wrist
    def pt(u,h,d):
        return x+u*s, y+h, z+d
    # The ten vertices of this cuff are the exported forearm's final ring.
    p=model.part('Palm and heel • driver',39+j)
    rows=[(.086,.005,-.008,.012,.031),(.078,.007,-.008,.015,.04),
          (.067,.008,-.007,.017,.043),(.055,.006,-.006,.019,.042),
          (.042,.005,-.004,.022,.038),(.023,.003,-.001,.023,.034),
          (.009,.001,0,.024,.031),(0,0,0,.025,.030)]
    rings=[section(x+s*a,y-h,z+d,r*fit,w*fit,10) for h,a,d,r,w in rows]
    p.loft(rings,'skin',False)
    p.face(rings[0],'skin')
    p.oval(pt(-.006,-.036,-.017),(.015*fit,.019,.018*fit),'skin',10,5)
    weight_layer(p.build(), lambda a,h,d: bend(y-h,.046)-1)
    # A thumb curves down from the driver's side of the wheel and meets
    # the index finger inside the rim. The nail sits on its distal segment.
    thumb=model.part('Thumb • driver',45+j)
    nodes=[(-.005,-.022,-.014),(-.009,-.034,-.026),(-.016,-.042,-.033),
           (-.028,-.047,-.04),(-.039,-.050,-.043),(-.049,-.055,-.044),
           (-.056,-.063,-.045),(-.058,-.068,-.045)]
    radii=[.013,.014,.014,.013,.012,.0118,.0104,.0067]
    thumb.pipe([pt(*v) for v in nodes],[r*(.94 if slim else 1) for r in radii],'skin',10,True,(0,0,1))
    # The short, slightly convex nail follows the thumb pad.
    for a,b in [(4,5),(5,6)]:
        def nail(i,h):
            w=(.003,.005,.0034)[i-4]
            u,v,d=nodes[i]
            r=radii[i]*(.94 if slim else 1)
            return pt(u+h*w,v-h*w*.5,d-r-(.0005 if h==0 else -.0003))
        for k in (-1,0):
            thumb.face([nail(a,k),nail(a,k+1),nail(b,k+1),nail(b,k)],'blush',(0,0,-1))
    thumb.build()
    # Rounded knuckles turn into slightly narrower fingertips. The ends
    # clear the underside of the rim, including the raised thumb pads.
    fingers=model.part('Wrapped fingertips • driver',41+j)
    for k,extent in enumerate((3.45,3.69,3.51,3.11)):
        d=-.008+(-.029+.0192*k)*fit
        cx=-.028-(d+.008)**2/.34
        r=(.0095,.0097,.0091,.0083)[k]*fit
        rings=[]
        for step in range(13):
            t=step/12
            a=-.43+(extent+.43)*t
            radius=r*(1.06-.16*t if step<11 else .77 if step==11 else .42)
            thickness=.0204+r+.002*cos(a)**2
            center=(cx+thickness*cos(a),-.083-thickness*sin(a))
            depth=d+(k-1.5)*.0015*t
            rings.append([pt(center[0]+radius*sin(i*TAU/8)*cos(a),
                             center[1]-radius*sin(i*TAU/8)*sin(a),
                             depth+s*radius*cos(i*TAU/8)) for i in range(8)])
        fingers.loft(rings,'skin')
        for a,b in zip(rings[9:11],rings[10:12]):
            for q in (1,2):
                points=[(u-s*.0006,h,w) for u,h,w in (a[q],b[q],b[q+1],a[q+1])]
                fingers.face(points,'blush',(-s,0,0))
    fingers.build()


def build():
    clear()
    library=[]
    from contact import bake
    for i,key in enumerate(('Mara','Ellis')):
        model=Model(key,(0,0,0),{k:v for k,v in palettes[key].items() if k in ('skin','blush')})
        for s in (-1,1):
            driving_hand(model,s,i==0)
        bake(model)
        library.append(model)
    export(library,'studio-grips.js')
    if not os.getenv('GRIPS_ONLY'):
        review(library)

def review(grips):
    """Pair two moving driver rigs with the wheel actions saved in Motors."""
    from actors import studio
    from portrait import portrait
    from skeleton import skeleton
    from tailoring import dress

    scene=bpy.context.scene
    scene.frame_start=1
    scene.frame_end=97
    scene.render.fps=24
    source=ROOT/'art'/'Bayline-motors.blend'
    with bpy.data.libraries.load(str(source),link=False) as (_,linked):
        linked.collections=['Fiore','Duval']
    cars={c.name:c for c in linked.collections}
    for col in cars.values():
        scene.collection.children.link(col)
    def steering_wheel(col):
        return next(o for o in col.objects if o.get('joint')==21 and o.get('variants')=='driver')
    turns=[]
    for frame in range(1,98):
        scene.frame_set(frame)
        a,b=(steering_wheel(c).rotation_axis_angle[0] for c in cars.values())
        assert abs(a-b)<1e-6
        turns.append(a)
    scene['wheel_turns']=turns
    samples=json.loads(subprocess.check_output(
        ['node',str(Path(__file__).with_suffix('.mjs'))],text=True,input=json.dumps(turns)))
    camera,orient=studio()
    camera.name='Pair • overhead'
    camera.data.lens=45
    camera.location=xyz((.37,6.3,-2.7))
    orient(camera,(0,.63,0))
    for obj in scene.objects:
        if obj.type=='LIGHT' and obj.data.type=='AREA':
            obj.location*=1.45
            obj.data.energy*=3.8
            obj.data.size*=1.42
    for i,(driver,record) in enumerate(zip(grips,samples)):
        name=record['name']
        assert name==driver.key
        car=cars[record['shell']]
        center=next(o.location.copy() for o in car.objects if o.get('library')==car.name and o.get('joint')==1)
        offset=(-1.355 if i==0 else 1.355,0,0)
        shift=Vector(xyz(offset))-center
        for obj in car.objects:
            obj.location+=shift
            if obj.get('joint') in (38,39):
                # Solid mode cannot show through a window. Keep the pane
                # editable but out of the way, and use thin glass in Cycles.
                obj.hide_viewport=True
                for mat in obj.data.materials:
                    node=mat.node_tree.nodes.get('Principled BSDF')
                    if node:
                        node.inputs['Alpha'].default_value=.094
                        node.inputs['Roughness'].default_value=.105
            if obj.get('joint')==4:
                for mat in obj.data.materials:
                    if not mat.name.startswith(('Meter /','ClassicCluster /','SportCluster /')):
                        continue
                    node=mat.node_tree.nodes.get('Principled BSDF')
                    if node and mat.name.split(' / ')[-1] not in ('metal','ink','chrome'):
                        node.inputs['Emission Color'].default_value=mat.diffuse_color
                        node.inputs['Emission Strength'].default_value=1.48
            if obj.type=='CAMERA':
                # In this file the driver is visible from the passenger side.
                obj.location=xyz((offset[0]+.269,1.332,-.151))
                obj.data.lens=28
                orient(obj,(offset[0]-.397,1.052,-.161))
                obj.name='Passenger • '+name
        driver.offset=tuple(a+b for a,b in zip(offset,record['seat']))
        driver.palette=palettes[name]
        keep=set(driver.objects)
        portrait(driver,i==0,False)
        dress(driver,i==0,False)
        for obj in driver.objects[:]:
            if obj in keep:
                continue
            if 39<=obj['joint']<=46 or obj['variants'] in ('tee','closed','open'):
                driver.objects.remove(obj)
                bpy.data.objects.remove(obj,do_unlink=True)
        skeleton(driver,record['frames'],continuous='Wheel check')
        lens=bpy.data.cameras.new('Quarter • '+name)
        lens.lens=38
        lens.clip_start=.04
        view=bpy.data.objects.new(lens.name,lens)
        driver.collection.objects.link(view)
        view.location=xyz((offset[0]-1.496,1.514,-.24))
        orient(view,(offset[0]-.405,1.062,-.112))
        if i==0:
            scene.camera=view
    for frame,label in [(1,'Straight'),(25,'Right lock'),(49,'Straight · speed peak'),
                        (73,'Left lock'),(97,'Straight · rest')]:
        scene.timeline_markers.new(label,frame=frame)
    scene.frame_set(25)
    scene.render.resolution_x=1440
    scene.render.resolution_y=900
    scene.cycles.samples=24
    scene.view_settings.look='AgX - Medium High Contrast'
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':
            continue
        v=area.spaces.active
        v.region_3d.view_perspective='CAMERA'
        v.region_3d.view_camera_zoom=8
        v.shading.show_cavity=False
        v.overlay.show_overlays=False
    bpy.context.preferences.filepaths.save_version=0
    target=Path(os.getenv('BLENDER_OUT','/tmp'))/'Bayline-drivers.blend'
    target.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)


if __name__=='__main__':
    build()
