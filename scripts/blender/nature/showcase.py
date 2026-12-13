"""Blender gallery and game meshes for both wildlife campuses."""
from pathlib import Path
import json
import os
import subprocess
import sys

here=Path(__file__).resolve().parent
sys.path[:0]=[str(here),str(here.parent)]
import bpy
from mathutils import Vector
from studio import clear,export,xyz
from anatomy import Anatomy
from collection import collection
from gallery import make_rigs,gallery
from reserve import mammal,bird
from lagoon import chelonian,alligator,fish,ray,eel,seahorse,jelly,octopus,nautilus,horseshoe

RESERVE=[
    ('giraffe','Reticulated giraffe','walk',mammal),
    ('elephant','African savanna elephant','walk',mammal),
    ('zebra','Plains zebra','walk',mammal),
    ('rhino','Black rhinoceros','walk',mammal),
    ('okapi','Okapi','walk',mammal),
    ('ibex','Alpine ibex','walk',mammal),
    ('tapir','Malayan tapir','walk',mammal),
    ('capybara','Capybara','walk',mammal),
    ('otter','North American river otter','walk',mammal),
    ('flamingo','American flamingo','wader',bird),
    ('pelican','White pelican','wader',bird),
    ('macaw','Scarlet macaw','perch',bird),
    ('tortoise','Aldabra giant tortoise','walk',chelonian),
    ('gator','American alligator','walk',alligator),
    ('penguin','King penguin','swimmer',bird),
    ('turtle','Green sea turtle','swimmer',chelonian),
    ('shark','Reef shark','swimmer',fish),
    ('hammerhead','Scalloped hammerhead','swimmer',fish),
    ('reef','Anemonefish','swimmer',fish),
    ('sardine','Spanish sardine','swimmer',fish),
    ('ray','Spotted eagle ray','swimmer',ray),
    ('eel','Goldentail moray','swimmer',eel),
    ('seahorse','Lined seahorse','swimmer',seahorse),
    ('jelly','Sea nettle','swimmer',jelly),
    ('octopus','Caribbean reef octopus','benthic',octopus),
    ('nautilus','Chambered nautilus','swimmer',nautilus),
    ('horseshoe','Atlantic horseshoe crab','benthic',horseshoe)
]


def place(rigs,data):
    # Each model retains its full scale in the source. The gallery instances
    # have individual scale factors to keep small fish visible.
    for i,(rig,(model,record)) in enumerate(zip(rigs,data)):
        low,high=map(Vector,model.meta['bounds'])
        ratio=rig['gallery_scale']
        centre=(low+high)*.5
        centre.y=low.y
        rig.rotation_euler.z=-1.037
        row,col=divmod(i,7)
        lift=.492 if record['gait']=='swimmer' else .045
        if row==3:col+=.5
        pos=Vector(xyz(((col-3)*4.223,lift,(row-1.5)*4.97)))
        rig.location=pos-(rig.rotation_euler.to_matrix()@Vector(xyz(centre)))*ratio
    sc=bpy.context.scene
    sc.camera.data.ortho_scale=30.16
    sc.render.resolution_x=2304
    sc.render.resolution_y=1296
    sc.camera.name='Sundown • proof table'


def main():
    clear()
    modest=collection('Distance pieces')
    close=collection('Sundown Wildlife Park and Vice City Oceanarium')
    medium,portraits,reference=[],[],{}
    for kind,name,gait,sculpt in RESERVE:
        for level in (0,1,2):
            a=Anatomy(kind,name,gait,level,close if level==2 else modest)
            sculpt(a)
            model=a.build()
            if level==2:
                portraits.append(model)
                reference[kind]=dict(id=kind,name=name,gait=gait,joints=[
                    dict(o=o,parent=parent,channel=channel) for o,parent,channel in a.joints])
                assert a.joints==medium[-1].meta['rig']==medium[-2].meta['rig'],kind
            else:
                medium.append(model)
    export(medium,'studio-exhibits.js',precision=50000)
    export(portraits,'studio-exhibits-close.js',precision=50000)
    if os.getenv('DATA_ONLY'):return
    contents=subprocess.check_output(['node',str(here/'aquaria.mjs')],input=json.dumps(reference),text=True)
    poses=json.loads(contents)
    if os.getenv('EXHIBIT_RECORDS'):Path(os.environ['EXHIBIT_RECORDS']).write_text(contents)
    models=[(m,poses[key]) for m,key in zip(portraits,reference)]
    modest.hide_viewport=modest.hide_render=True
    rigs=make_rigs(models)
    gallery()
    place(rigs,models)
    folder=Path(os.getenv('BLENDER_OUT','/tmp'))
    folder.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Bayline-exhibits.blend'),compress=True)


if __name__=='__main__':
    main()
