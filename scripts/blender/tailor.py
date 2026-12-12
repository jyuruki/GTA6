"""Author the interchangeable clothing collection and the editable line-up."""
import bpy
import os
import json
import subprocess
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from actors import palettes,studio
from studio import Model,clear,export,material,xyz
from patterns import TOPS,BOTTOMS,SHOES,EYEWEAR,upper,lower,footwear,eyewear
from contact import bake

extra=dict(band='#ef754f',sock='#efe9cb',buck='#c99955',foxing='#77503e',toe='#a46041',
           rim='#422a26',lens='#273548',enamel='#5a7883')


def patterns():
    clear()
    models=[]
    for name,palette in palettes.items():
        slim=name=='Mara'
        for low in (False,True):
            for style in (*TOPS,*BOTTOMS,*SHOES,*EYEWEAR):
                if low and style in EYEWEAR:continue
                m=Model(name+style+('Lo' if low else ''),(0,0,0),dict(palette,**extra))
                if style in TOPS:upper(m,slim,low,style)
                if style in BOTTOMS:lower(m,slim,low,style)
                if style in SHOES:footwear(m,slim,low,style)
                if style in EYEWEAR:eyewear(m,slim,style)
                used={mat.name.split(' / ')[-1] for o in m.objects for mat in o.data.materials}
                m.palette={k:v for k,v in m.palette.items() if k in used}
                bake(m)
                models.append(m)
    export(models,'studio-patterns.js')



def review():
    from portrait import portrait
    from skeleton import skeleton
    from tailoring import arms

    clear()
    source=Path(__file__).with_name('outfit-poses.mjs')
    line=json.loads(subprocess.check_output(['node',str(source)],text=True))
    for i,entry in enumerate(line):
        look=entry['look']
        slim=entry['person']['lead']=='Lucia'
        name='Mara' if slim else 'Ellis'
        palette={**palettes[name],**extra,**look['colors'],**look['trousers']}
        offset=((2-i%5)*.865,i//5*2.04,i//5*.39)
        model=Model(look['face'],offset,palette)
        portrait(model,slim,False)
        for s in (-1,1):
            arms(model,slim,False,s)
        top=look['top']
        short=top in ('Hoops','Camp')

        def keep(ob):
            style=ob['variants']
            if style=='tee':return short
            if style in ('jacket','closed'):return False
            if ob['joint'] in (12,13):return top=='Camp'
            return short or not ob.name.startswith('Timepiece')

        def discard(ob):
            model.objects.remove(ob)
            bpy.data.objects.remove(ob,do_unlink=True)

        for ob in list(model.objects):
            if not keep(ob):discard(ob)
        upper(model,slim,False,top)
        lower(model,slim,False,look['bottom'])
        if top=='Blazer':
            for ob in list(model.objects):
                if ob['variants']=='waist':discard(ob)
        # The laces on a windbreaker and a high-top have separate finishes.
        # Give the shoe its own material datablocks without splitting the rig.
        group=Model(model.key+' footwear',offset,{**palettes[name],**extra,**look['footwear']},
                    folder=model.collection)
        footwear(group,slim,False,look['shoe'])
        model.objects.extend(group.objects)
        if look['eyes']:eyewear(model,slim,look['eyes'])
        skeleton(model,entry['frames'],narrow=slim)

    scene=bpy.context.scene
    scene.name='Bayline  •  Changing room'
    scene.render.fps=30
    scene.frame_end=44
    scene.timeline_markers.new('At rest',frame=1)
    scene.timeline_markers.new('Stride',frame=12)
    scene.frame_set(1)
    camera,aim=studio()
    scene.render.resolution_x=1560
    scene.render.resolution_y=1440
    camera.data.type='ORTHO'
    camera.data.ortho_scale=4.66
    camera.location=xyz((.4,2.37,-11))
    aim(camera,(0,1.96,0))
    # Keep each softbox in front of the wall. A narrow strip just behind
    # the shelf picks out hair and seams without bleaching the upper row.
    key,fill,edge=(bpy.data.objects[n] for n in ('Softbox • key','Window • fill','Warm edge'))

    def light(ob,at,target,power,size):
        ob.data.energy=power
        ob.data.size=size
        ob.location=xyz(at)
        aim(ob,target)
    light(key,(2.39,4.39,-3.23),(0,2.19,0),362,3.64)
    light(fill,(-2.02,2.23,-3.7),(0,1.95,0),226,3.32)
    light(edge,(0,4.6,1.04),(0,3.3,-.21),131,4.6)
    edge.data.shape='RECTANGLE'
    edge.data.size_y=.51
    strip=edge.copy()
    strip.data=edge.data.copy()
    scene.collection.objects.link(strip)
    strip.name='Shelf light'
    light(strip,(0,1.85,.325),(0,1.115,-.41),31,4.24)
    strip.data.size_y=.135

    def plinth(title,at,size,color):
        bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(at))
        part=bpy.context.object
        part.name=title
        part.dimensions=tuple(abs(n) for n in xyz(size))
        part.data.materials.append(material(title,color))
    plinth('Sea glass',(0,1.96,.44),(4.47,.16,1.24),'#355560')
    plinth('Satin brass',(0,2.045,.44),(4.47,.025,1.24),'#dda665')
    plinth('Ink wall',(0,1.91,1.43),(9,5,.09),'#142835')
    bpy.ops.object.select_all(action='DESELECT')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-tailor.blend'),compress=True)


if __name__=='__main__':
    patterns()
    if not os.getenv('PATTERNS_ONLY'):
        review()
