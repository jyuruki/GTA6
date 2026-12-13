"""Apply the in-game bind-space map and corrective shapes to Blender rigs."""
from math import atan2, pi
from studio import game, xyz

SKIN={'skin','shade','blush','freckle','lip','rose'}
STRANDS={'hair','lock','shine','fade','beard','stubble','brow','lash'}
CLOTH={'coat','hem','tee','panel','pants','wash','seam','stripe','shoe','lace','foxing'}


def smooth(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)


def limit(t):
    return min(.981,max(.019,t))


def uv_map(ob,mara):
    mesh=ob.data
    mesh.uv_layers.new(name='Portrait • fitted')
    mesh.attributes.new('Tint',type='FLOAT',domain='CORNER')
    # Adding the attribute can reallocate a CustomData layer.
    uv=mesh.uv_layers.active.data
    amount=mesh.attributes['Tint'].data
    sx,sy=(.935,.975) if mara else (1.025,1.015)
    for f in mesh.polygons:
        key=mesh.materials[f.material_index].name.split(' / ')[1]
        if key not in SKIN|CLOTH|STRANDS:
            continue
        for k in f.loop_indices:
            x,y,z=game(mesh.vertices[mesh.loops[k].vertex_index].co)
            h=y-1.518
            if key in SKIN:
                u=.5*((0 if mara else 1)+limit(.5+x/(sx*.23)))
                v=.5+.5*limit((h/sy+.008)/.258)
                strength=(1-smooth((z+.075)/.09))*smooth((h+.009)/.021)
            elif key in STRANDS:
                u=.5*(.038+.924*atan2(abs(x)+.00001,-z-.024)/pi)
                v=.5*limit((h-.061*z)/.419)
                strength=.986
            else:
                u=.5+.5*limit(.5+(x+.387*z)/1.04)
                v=.5*limit((y+.049+.14*z)/1.93)
                strength=1-smooth((h-.015)/.009)
            uv[k].uv=(u,v)
            amount[k].value=strength


def surface(mat,key,image,mara):
    # Each pupil already carries a glint. Broad reflections from the
    # solar disc must not erase the gaze in the two tight lenses.
    if key in ('sclera','iris','pupil','glint'):
        bs=mat.node_tree.nodes['Principled BSDF'].inputs
        bs['Specular IOR Level'].default_value=.119
        bs['Coat Weight'].default_value=.087
        bs['Roughness'].default_value=.317
    if key not in SKIN|CLOTH|STRANDS:
        return
    tree=mat.node_tree
    links=tree.links
    def add(kind,x,y,label):
        obj=tree.nodes.new('ShaderNode'+kind)
        obj.label=label
        obj.location=(x,y)
        return obj
    coords=add('UVMap',-1890,728,'Bind surface')
    coords.uv_map='Portrait • fitted'
    data=add('TexImage',-1660,728,'Bayline • packed paint')
    data.image=image
    data.extension='EXTEND'
    links.new(coords.outputs['UV'],data.inputs['Vector'])
    sample=data.outputs['Color']
    if key not in SKIN:
        channel=0 if mara or key in CLOTH else 2 if key in ('stubble','beard') else 1
        split=add('SeparateColor',-1320,716,('Locks and cloth','Coils','Stubble')[channel])
        links.new(sample,split.inputs['Color'])
        sample=split.outputs[channel]
    balance=add('VectorMath',-1085,714,'Neutral at byte 128')
    balance.operation='SCALE'
    links.new(sample,balance.inputs[0])
    balance.inputs['Scale'].default_value=255/128
    power=add('Gamma',-852,704,'Linear light')
    links.new(balance.outputs['Vector'],power.inputs['Color'])
    power.inputs['Gamma'].default_value=1.67
    influence=add('Attribute',-629,945,'Surface mask')
    influence.attribute_name='Tint'
    tint=add('MixRGB',-389,686,'Dyed colour')
    tint.blend_type='MULTIPLY'
    tint.inputs[1].default_value=mat.diffuse_color
    links.new(influence.outputs['Fac'],tint.inputs[0])
    links.new(power.outputs['Color'],tint.inputs[2])
    links.new(tint.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])


def paint_cast(model,atlas):
    mara=model.key=='Mara'
    materials=set()
    for ob in model.objects:
        uv_map(ob,mara)
        materials.update(ob.data.materials)
    for mat in sorted(materials,key=lambda m:m.name):
        surface(mat,mat.name.split(' / ')[1],atlas,mara)


def offsets(point):
    """Relative keys matching shapeMouth in expressions.js, in Y-up space."""
    x,y,z=game(point)
    y-=1.568
    w=abs(x)
    h=abs(y)
    gate=(1-smooth((z+.095)/.037))*(1-smooth((h-.006)/.037))
    smile=gate*smooth((w-.004)/.024)*(1-smooth((w-.032)/.039))
    roundness=gate*(1-smooth((w-.019)/.029))*(1-smooth((h-.005)/.023))
    return (xyz((smile*(.0047 if x>0 else -.0047),smile*.00545,smile*.00143)),
            xyz((roundness*x*-.235,roundness*y*.132,-roundness*.00437)))


def lips(model,expressions):
    for ob in model.objects:
        # Loose ends can touch a cheek. Keep those points in the same
        # local deformation field as the face, just as in the player.
        if ob['joint'] not in (32,38):
            continue
        ob.shape_key_add(name='Rest',from_mix=False)
        values=[offsets(v.co) for v in ob.data.vertices]
        for i,label in enumerate(('Mouth corners','Rounded vowel')):
            shape=ob.shape_key_add(name=label,from_mix=False)
            if not i:
                shape.slider_min=-1
            for k,v in enumerate(shape.data):
                for j in range(3):
                    v.co[j]+=values[k][i][j]
            for frame,controls in enumerate(expressions,1):
                shape.value=controls[i+3] if controls else 0
                shape.keyframe_insert('value',frame=frame)
        keys=ob.data.shape_keys
        keys.name=ob.name+' • Speech'
        for curve in keys.animation_data.action.fcurves:
            for mark in curve.keyframe_points:
                mark.interpolation='LINEAR'
