"""Close materials for the fitted Bayline cast. Keep the rig geometry intact."""
import bpy
from studio import linear


def grain(material,scale,depth,strength,roughness):
    # Generated texture coordinates stay with the bind mesh through a
    # turn or a fold. Object/world coordinates would slide over the cloth.
    tree=material.node_tree
    links=tree.links
    bsdf=tree.nodes.get('Principled BSDF')
    tex=tree.nodes.new('ShaderNodeTexCoord')
    tex.location=(-921,238)
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.location=(-672,228)
    noise.inputs['Scale'].default_value=scale
    noise.inputs['Detail'].default_value=2.27
    noise.inputs['Roughness'].default_value=.613
    links.new(tex.outputs['Generated'],noise.inputs['Vector'])
    bump=tree.nodes.new('ShaderNodeBump')
    bump.location=(-359,-121)
    bump.inputs['Distance'].default_value=depth
    bump.inputs['Strength'].default_value=strength
    links.new(noise.outputs['Fac'],bump.inputs['Height'])
    links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
    gloss=tree.nodes.new('ShaderNodeMapRange')
    gloss.location=(-356,193)
    gloss.inputs['To Min'].default_value=roughness-.147
    gloss.inputs['To Max'].default_value=roughness+.152
    links.new(noise.outputs['Fac'],gloss.inputs['Value'])
    links.new(gloss.outputs['Result'],bsdf.inputs['Roughness'])


def finish_cast(name):
    for mat in bpy.data.materials:
        if not mat.name.startswith((name+' / ',name+' footwear / ')):continue
        key=mat.name.split(' / ')[-1]
        inputs=mat.node_tree.nodes['Principled BSDF'].inputs
        if key in ('hair','lock','shine','beard','stubble','fade','brow'):
            inputs['Roughness'].default_value=.489
            inputs['Sheen Weight'].default_value=.186
            inputs['Sheen Tint'].default_value=linear('#876463')
            inputs['Anisotropic'].default_value=.325
            if key!='brow':grain(mat,87,.00067,.26,.522)
        elif key in ('iris','sclera','pupil','glint'):
            inputs['Roughness'].default_value=.203
            inputs['Coat Weight'].default_value=.49
            inputs['Coat Roughness'].default_value=.146
            if key=='glint':
                inputs['Emission Color'].default_value=mat.diffuse_color
                inputs['Emission Strength'].default_value=2.49
        elif key in ('skin','blush','shade','lip','rose'):
            gloss=key in ('lip','rose')
            inputs['Roughness'].default_value=.414 if gloss else .514
            inputs['Subsurface Weight'].default_value=.087
            inputs['Subsurface Scale'].default_value=.0046
            if key=='skin':grain(mat,96,.00019,.163,.486)
        elif key in ('coat','hem','tee','panel','wash','pants','seam','shoe','foxing','stripe'):
            inputs['Sheen Weight'].default_value=.11
            inputs['Sheen Tint'].default_value=mat.diffuse_color
            inputs['Roughness'].default_value=.733
            if key in ('coat','pants','hem','shoe'):grain(mat,124,.00081,.32,.683)
        elif key in ('button','gold','metal'):
            inputs['Metallic'].default_value=.776
            inputs['Roughness'].default_value=.253
