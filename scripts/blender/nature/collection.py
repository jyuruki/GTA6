"""Regenerate the three detail levels and the wildlife gallery in Blender."""
from pathlib import Path
import os
import json
import sys
here=Path(__file__).resolve().parent
sys.path[:0]=[str(here),str(here.parent)]
import bpy
from studio import clear,export
from sculpt import animal
from gallery import make_rigs,gallery


def collection(name):
    folder=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(folder)
    return folder


def build():
    clear()
    src=Path(os.environ.get('WILDLIFE_DATA','/tmp/bayline-wildlife.json'))
    data=json.loads(src.read_text())
    archive=collection('Distance meshes and antlerless deer')
    public=collection('Natural history • 48 species')
    small,portraits,exhibits=[],[],[]
    for key,record in data.items():
        distant=key.endswith('Far')
        small.append(animal(key,record,0 if distant else 1,archive))
        if distant:
            continue
        visible=key!='doe'
        model=animal(key+'Focus',record,2,public if visible else archive)
        portraits.append(model)
        if visible:exhibits.append((model,record))
    export(small,'studio-field.js',precision=50000)
    export(portraits,'studio-field-portraits.js',precision=50000)
    if os.getenv('DATA_ONLY'):
        return
    archive.hide_viewport=archive.hide_render=True
    print('Binding gallery',flush=True)
    make_rigs(exhibits)
    gallery()
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-wildlife.blend'),compress=True)


if __name__=='__main__':
    build()
