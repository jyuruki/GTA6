"""Recurring cast. Build the browser portraits, then publish editable rigs."""
import os
from pathlib import Path
import sys,json,subprocess
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from studio import Model,clear,xyz
from portrait_library import publish
from residents import library,base,styled,collection,SUFFIX
from actors import studio
from resident_faces import sculpt
from contact import bake

# jaw, skull width and length, cheekbone, chin, bridge, nostril span,
# eye spacing, inclination, brow line, mouth breadth, lip thickness.
people={
    'Birdie':      (.87,1.021,.965,.07, .007,.026,.013,.001,-.074,.140,1.13,.83),
    'Alma':        (.88,.952,1.019,.012,.004,.018,.014,.001,.061,.156,1.02,1.17),
    'Rosa':        (.98,.951,.984,.008,.005,.023,.011,-.002,.041,.151,1.00,.96),
    'Inez':        (.92,1.006,.985,.05,-.003,.019,.014,.003,.103,.142,1.11,1.14),
    'Nell':        (.86,.944,1.062,-.01,.002,.026,.011,-.001,-.057,.148,.93,.84),
    'June':        (.94,.972,1.042,.039,.006,.024,.010,-.001,-.053,.145,.93,.98),
    'Cleo':        (1.01,.997,.963,.045,.002,.015,.015,.001,.089,.154,1.14,1.22),
    'Nora':        (.93,1.018,.973,.064,.006,.024,.011,.002,.067,.143,1.03,1.08),
    'Pearl':       (.997,1.047,.952,.026,.012,.017,.017,-.002,.056,.151,1.088,1.16),
    'Sol':         (1.08,1.084,1.018,.073,.002,.016,.014,.003,.065,.143,1.09,1.21),
    'Rafe':        (1.14,1.038,1.053,-.01,.011,.026,.011,-.003,-.022,.137,.95,.99),
    'CaptainWard': (1.08,1.083,.986,.059,.007,.029,.015,.002,-.073,.138,1.04,.86),
    'Adrian':      (.964,.956,1.047,.02,.003,.018,.012,.000,.064,.146,1.12,1.03),
    'Cal':         (1.01,1.046,1.018,.063,-.004,.022,.014,.003,-.076,.146,1.11,1.16),
    'Denny':       (1.079,1.082,.952,.02,.004,.023,.011,-.001,.072,.149,1.09,.97),
    'Benji':       (1.16,.995,1.062,.014,.014,.029,.011,-.003,-.055,.138,.97,.85),
    'Dockhand':    (1.06,1.073,.998,.056,.002,.014,.016,.002,.069,.145,1.07,1.24)
}


def portraits(folder):
    models={}
    fields='jaw width height cheek chin bridge nose eyes tilt brow mouth lip'.split()
    for i,(name,values) in enumerate(people.items()):
        pattern=dict(zip(fields,values))
        pattern.update(freckles=name in ('Nell','Rosa','Adrian','Nora','Denny','Pearl'),
                       earring=name in ('Inez','Alma','Birdie','Cleo','Sol','Nora','Pearl'),
                       mature=name in ('CaptainWard','Birdie','Nell','Benji','Pearl'),
                       fold=name in ('CaptainWard','Birdie','Nell','June','Cal','Rafe','Benji','Pearl'),
                       beard=name in ('Sol','Rafe','Cal','CaptainWard'))
        for lod,suffix in enumerate(SUFFIX):
            model=Model(name+suffix,(0,0,0),base,folder)
            sculpt(model,pattern,i<9,name,lod)
            slots={mat.name.split(' / ',1)[1] for obj in model.objects for mat in obj.data.materials}
            model.palette={k:base[k] for k in sorted(slots)}
            bake(model)
            models[model.key]=model
    return models


def build():
    clear()
    kit=collection('Principal sculpts • all distances')
    models=portraits(kit)
    publish(models,'company')
    if os.getenv('KIT_ONLY'):
        return
    library_set=collection('Shared tailoring and hair')
    patterns=library(library_set)
    patterns.update(models)
    library_set.hide_render=library_set.hide_viewport=kit.hide_render=kit.hide_viewport=True
    lineup=subprocess.check_output(['node',str(Path(__file__).with_suffix('.mjs'))])
    presets=json.loads(lineup)
    assert sorted(people)==sorted(x['look']['face'] for x in presets)
    rows=[collection(x) for x in ['Leonida • company A','Leonida • company B']]
    for i,preset in enumerate(presets):
        row=int(i>=9)
        model=styled(patterns,preset,i-9 if row else i-.5,rows[row])
        model.collection['Cast']=preset['person']['company']
        for o in model.collection.objects:
            if o.type=='ARMATURE':
                o.location.y+=row*1.2
                if row:o.location.x+=.36
    camera,orient=studio()
    camera.location=xyz((.18,3.03,-12.2))
    camera.data.type='ORTHO'
    camera.data.ortho_scale=7.86
    orient(camera,(.18,.96,-.49))
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_end=44
    scene.timeline_markers.new('Idle',frame=1)
    scene.timeline_markers.new('Walk',frame=12)
    scene.frame_set(1)
    scene.cycles.samples=int(os.getenv('SAMPLES',12))
    scene.render.resolution_x=2360
    scene.render.resolution_y=852
    for o in scene.objects:
        if o.type=='LIGHT':
            o.location.x*=1.42
            o.location.y*=1.45
            o.data.size*=2.3
            o.data.energy*=2.7
    ground=bpy.data.objects.get('Backdrop')
    ground.location.z=.018
    ground.scale.x=ground.scale.y=3
    ground.hide_set(True)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            from mathutils import Vector
            v=area.spaces.active
            v.region_3d.view_location=Vector(xyz((.18,.96,-.54)))
            v.region_3d.view_distance=7.35
            v.region_3d.view_perspective='ORTHO'
            v.region_3d.view_rotation=Vector(xyz((.1,-.65,1))).to_track_quat('-Z','Y')
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.shading.show_cavity=True
    out=Path(os.environ.get('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-company.blend'),compress=True)
    if os.getenv('RENDER'):
        for i,row in enumerate(rows):
            row.hide_render=False
            rows[1-i].hide_render=True
            camera.location=xyz((.36*i,1.43,-10.2))
            orient(camera,(.36*i,.94,-1.2*i))
            camera.data.ortho_scale=6.88 if i else 7.77
            scene.render.filepath='/tmp/company-'+str(i)+'.png'
            bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    build()
