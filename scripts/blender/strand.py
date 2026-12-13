"""Ocean Beach. An editable foredune, berm, strandline and bathing shelf.

The boulevard and the existing quays fix the survey. Elevations, moisture
and plant coverage come from the Blender mesh. The same triangulation
supports tyres, pedestrians, station posts and the two materials in game.
"""
import base64
import json
import math
import os
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Vector as V

sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import clear,ROOT,xyz,game,linear
from drift import bake_drift

sin,cos,exp=math.sin,math.cos,math.exp
ORIGIN=5600
TOP=-116
STEP=4
COUNT=228
# Heights at the ends meet the chart. The road bends slightly near station 4.
# Cross-shore coordinates are in metres from X=5600.
COAST=[
    (-116,330.32573913043416),(-92,329.8),(-75,325.46),(-31,301.06),
    (8,294.78),(48,290.2),(89,292.05),(133,290.12),
    (199,293.88),(235,291.87),(261,293.12),(282,289.3),
    (319,272.04),(342,270.29),(371,277.84),(393,277.12),
    (437,268.02),(468,260.12),(488.495,257.8),
    (535,255.9),(599,255.46),(642,259.61),(672,257.61),
    (716,262.52),(748,259.43),(792,261.741712869394),
]
# Each gap runs from a promenade opening to the broad firm sand.
PASSAGES=[(-61,.065),(42,-.087),(155,.125),(266,.175),(403,-.077),
          (488.495,0),(609,-.104),(722,.072)]
INLAND=[0,2.5,5.5,9,13,16,19,22,25,28,31,34,37,40,43,46,49,52,55,58,61,
        64,67,70,73,76,80,85,92,103,116]
TIDELINE=[72,58,45,34,25,18,13,10,7.5,5.3,3.4,1.7,0,-1.9]


def ease(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)


def west(z):
    # Parallel to the surveyed road at its 35 m sandward offset.
    slope=49.8870724637685/747.8716235294119
    return 12.2956521739125+35+max(0,(473.6520282352942-z)*slope+35*(math.hypot(1,slope)-1))


def shore(z):
    for j in range(1,len(COAST)):
        if z>COAST[j][0]:
            continue
        a,u=COAST[j-1]
        b,v=COAST[j]
        p,f=COAST[max(0,j-2)]
        q,g=COAST[min(j+1,len(COAST)-1)]
        t=(z-a)/(b-a)
        s=(b-a)*(v-f)/(b-p)
        e=(b-a)*(g-u)/(q-a)
        return u+t*(s+t*(3*(v-u)-2*s-e+t*(e+s-2*(v-u))))
    return COAST[-1][1]


def form(z,x,left,edge):
    u=x-left
    d=edge-x
    end=ease(TOP,TOP+25,z)*ease(TOP+(COUNT-1)*STEP,TOP+(COUNT-1)*STEP-28,z)
    hall=1-ease(4.72,10,abs(z-488.495))
    road=ease(0,14,u)
    gap=1
    for center,grade in PASSAGES:
        drift=0 if not grade else 3.45*sin(.065*u+center*.67)
        gap=min(gap,ease(3.9,14.7,abs(z-center-u*grade-drift)))
    # Two moving ridges on the landward side, with blowouts between them.
    first=26+4.2*sin(.033*z)+2.69*cos(.066*z)+1.6*sin(.145*z)
    second=56+4.12*cos(.036*z+.542)+2.99*sin(.068*z)
    a=exp(-((u-first)/(8.2+1.93*cos(.11*z)))**2)
    b=exp(-((u-second)/(10.9+3.42*sin(.061*z)))**2)
    basin=exp(-((u-40-6.7*sin(.08*z))/19)**2)
    s=.56+.265*sin(.058*z+.54)+.155*cos(.158*z)+.105*sin(.098*z+.12*u)
    r=.61+.195*cos(.074*z-1.21)+.151*sin(.132*z)+.122*sin(.33*u-.24*z)
    crest=2.13*a*s+1.26*b*r+.675*basin
    dune=crest*gap*road*end
    # Sea oat colonies sit on individual windward faces. Avoid painting
    # broad rectangular patches onto the flat sand between ridges.
    colony=.43+.23*sin(.074*z+.32*u)+.28*sin(.14*z-.162*u)+.14*cos(.37*z+.47*u)
    oats=ease(.36,1.21,crest+.21*cos(.056*z-.51*u))*gap*road*end
    oats*=.47+.53*ease(.185,.72,colony)
    debris=(.47*sin(.156*x+z*.093)+.31*cos(z*.211-.081*x)+
            .23*sin(.19*z+.233*x)+.15*sin(.383*x-.247*z))
    firm=.144+.079*cos(z*.045+x*.091)+.052*debris
    firm*=end*road*(1-.62*(1-gap))
    firm*=.37+.63*ease(72,108,u)
    high=dune*(.92+.096*debris)+firm
    # Keep the first line of umbrellas and the ferry approach at grade.
    high*=ease(12,17,u)*(1-hall)
    h=high*ease(10,29,d)
    # Taper the tidal slope into the chart's flat bank at both ends.
    # The edge at mean sea level becomes a short vertical bank there.
    h+=(.056*d-.62)*(1-ease(10,13,d))*end-.038*(1-end)
    lane=(1-gap)*(1-ease(81,114,u))*end
    colour=(.49+.224*debris+.076*dune)*(1-.15*lane)
    # Match the separate grass and shell-sand runs in the older chart.
    l,r=(202.35,275.81) if z<0 else (111.566,212.348)
    grass=(1-end)*(1-ease(l-2,l+2,x)*ease(r+2,r-2,x))
    return h,oats,colour,.502+.498*lane-.502*grass


def dune_mesh():
    verts,faces,masks=[],[],[]
    columns=len(INLAND)+len(TIDELINE)
    for row in range(COUNT):
        z=TOP+row*STEP
        left,edge=west(z),shore(z)
        cuts=[left+u for u in INLAND]+[edge-d for d in TIDELINE]
        assert all(u+1<v for u,v in zip(cuts,cuts[1:]))
        for column,x in enumerate(cuts):
            h,oats,colour,lane=form(z,x,left,edge)
            if column==columns-1:
                x=edge
                h=-.726
            verts.append(xyz([round(x,3),round(h,3),z]))
            masks.append((oats,colour,lane))
            if column and row:
                i=len(verts)-1
                faces.extend([(i-columns-1,i-1,i),(i-columns-1,i,i-columns)])
    data=bpy.data.meshes.new('Ocean Beach • graded bed')
    data.from_pydata(verts,[],faces)
    data.update()
    for face in data.polygons:
        face.use_smooth=True
    for channel,tag in enumerate(['Sea oats','Warmth','Grass to public crossings']):
        field=data.attributes.new(name=tag,type='FLOAT',domain='POINT')
        for j,tones in enumerate(masks):
            field.data[j].value=max(0,min(1,tones[channel]))
    obj=bpy.data.objects.new('Salt grass, shell sand and bathing shelf',data)
    obj['map_origin_x']=ORIGIN
    obj['water_level']=-.62
    bpy.context.scene.collection.objects.link(obj)
    for tag,ids in [('West seam',range(0,len(verts),columns)),
                    ('Sea level',range(columns-2,len(verts),columns)),
                    ('Dune stabilisation',[i for i,m in enumerate(masks) if m[0]>.38]),
                    ('Walk-through',[i for i,m in enumerate(masks) if m[2]>.76])]:
        obj.vertex_groups.new(name=tag).add(list(ids),1,'REPLACE')
    return obj


def export(obj,file):
    mesh=obj.data
    width=len(INLAND)+len(TIDELINE)
    packed=bytearray()
    fields=[mesh.attributes[key].data for key in ['Sea oats','Warmth','Grass to public crossings']]
    for i,v in enumerate(mesh.vertices):
        x,h,z=game(v.co)
        # Millimetre accuracy across the beach, with a 3-byte unsigned
        # offset from the local map origin. Heights fit in a signed short.
        assert abs(z-(TOP+STEP*(i//width)))<.0001
        packed.extend(round(1000*x).to_bytes(3,'little'))
        packed.extend(struct.pack('<hBBB',round(1000*h),*[round(255*p[i].value) for p in fields]))
    encoded=base64.b64encode(packed).decode('ascii')
    survey=dict(x=ORIGIN,z=TOP,step=STEP,n=COUNT,width=width,walks=PASSAGES,texture=file,
                caps=[COAST[0][1],COAST[-1][1]])
    js='// Exported by scripts/blender/strand.py\nexport const profile='+json.dumps(survey,separators=(',',':'))+';\n'
    js+='export const bed="'+encoded+'";\n'
    (ROOT/'studio-strand.js').write_text(js)
    print(len(mesh.vertices),'vertices',len(mesh.polygons),'triangles',len(js),'bytes',file)


def finish(obj,grain):
    data=obj.data
    tint=data.color_attributes.new(name='Drift colour',type='BYTE_COLOR',domain='POINT')
    sand=V(linear('#e1c49b')[:3])
    foam=V(linear('#987659')[:3])
    oats=V(linear('#958147')[:3])
    for i,v in enumerate(data.vertices):
        h=v.co.z
        wet=1-ease(-.62,.031,h)
        warm=data.attributes['Warmth'].data[i].value
        grass=data.attributes['Sea oats'].data[i].value
        grass=max(grass,1-2*data.attributes['Grass to public crossings'].data[i].value)
        shade=sand.lerp(foam,wet*.8).lerp(oats,grass*.674)
        tint.data[i].color=tuple(shade*(.778+.44*warm))+(1,)
    mat=bpy.data.materials.new('Shell bank • foredunes and wet sand')
    mat.diffuse_color=linear('#d8ba96')
    mat.use_nodes=True
    data.materials.append(mat)
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.83

    def node(kind,x,y):
        p=mat.node_tree.nodes.new('ShaderNode'+kind)
        p.location=(x,y)
        return p

    link=mat.node_tree.links.new
    local=node('TexCoord',-1460,229)
    vector=node('VectorMath',-1240,212)
    vector.operation='MULTIPLY'
    vector.inputs[1].default_value=(1/5.6,1/5.6,1)
    link(local.outputs['Object'],vector.inputs[0])
    image=node('TexImage',-1040,210)
    image.image=grain
    link(vector.outputs[0],image.inputs[0])
    rgb=node('SeparateColor',-744,212)
    link(image.outputs[0],rgb.inputs[0])
    gain=node('Math',-557,241)
    gain.operation='MULTIPLY_ADD'
    gain.inputs[1].default_value=1.22
    gain.inputs[2].default_value=.366
    link(rgb.outputs[0],gain.inputs[0])
    color=node('VertexColor',-780,450)
    color.layer_name='Drift colour'
    mix=node('MixRGB',-315,414)
    mix.blend_type='MULTIPLY'
    mix.inputs[0].default_value=1
    link(color.outputs[0],mix.inputs[1])
    noise=node('TexNoise',-1002,696)
    noise.inputs['Scale'].default_value=.12
    noise.inputs['Detail'].default_value=6
    noise.inputs['Roughness'].default_value=.71
    link(local.outputs['Object'],noise.inputs['Vector'])
    sand=node('Math',-550,610)
    sand.operation='MULTIPLY_ADD'
    sand.inputs[1].default_value=.88
    link(noise.outputs[0],sand.inputs[0])
    link(gain.outputs[0],sand.inputs[2])
    gain.inputs[2].default_value=-.044
    link(sand.outputs[0],mix.inputs[2])
    link(mix.outputs[0],bs.inputs['Base Color'])
    bump=node('Bump',-338,-36)
    bump.inputs['Strength'].default_value=.355
    bump.inputs['Distance'].default_value=.023
    link(rgb.outputs[0],bump.inputs['Height'])
    link(bump.outputs[0],bs.inputs['Normal'])


def view(obj):
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.render.engine='CYCLES'
    scene.render.resolution_x=1400
    scene.render.resolution_y=798
    scene.render.resolution_percentage=100
    scene.cycles.samples=16
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=False
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Atlantic morning')
    scene.world.color=(.486,.688,1.)
    bpy.ops.mesh.primitive_plane_add(size=1,location=(320,-334,-.62))
    sea=bpy.context.object
    sea.name='Mean sea level • preview'
    sea.scale=(790,908,1)
    mat=bpy.data.materials.new('Waterline')
    mat.diffuse_color=linear('#329e9b')
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=linear('#28a5a5')
    bs.inputs['Roughness'].default_value=.18
    tex=mat.node_tree.nodes.new('ShaderNodeTexNoise')
    tex.location=(-566,0)
    tex.inputs['Scale'].default_value=186
    bend=mat.node_tree.nodes.new('ShaderNodeBump')
    bend.location=(-300,0)
    bend.inputs['Strength'].default_value=.6
    bend.inputs['Distance'].default_value=.154
    mat.node_tree.links.new(tex.outputs[0],bend.inputs['Height'])
    mat.node_tree.links.new(bend.outputs[0],bs.inputs['Normal'])
    sea.data.materials.append(mat)
    bpy.ops.object.light_add(type='SUN',location=(200,-92,85))
    sun=bpy.context.object
    sun.rotation_euler=V((-1.,-.083,-.17)).to_track_quat('-Z','Y').to_euler()
    sun.data.energy=9.17
    sun.data.color=(1.,.649,.367)
    sun.data.angle=.095
    eye=V((75.,-359.,18.62))
    focus=V((108.,-319.,1.34))
    rotation=(focus-eye).to_track_quat('-Z','Y')
    bpy.ops.object.camera_add(location=eye)
    scene.camera=cam=bpy.context.object
    cam.data.lens=28
    cam.data.clip_end=3100
    cam.rotation_euler=rotation.to_euler()
    for a in bpy.context.screen.areas if bpy.context.screen else []:
        if a.type!='VIEW_3D':
            continue
        v=a.spaces.active
        v.clip_end=cam.data.clip_end
        v.overlay.show_overlays=False
        v.shading.color_type='VERTEX'
        v.shading.show_shadows=True
        v.shading.show_cavity=True
        v.shading.cavity_type='BOTH'
        v.region_3d.view_location=V((180,-311,0))
        v.region_3d.view_rotation=V((-.335,.68,-.7)).to_track_quat('-Z','Y')
        v.region_3d.view_distance=390
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=obj


if __name__=='__main__':
    clear()
    terrain=dune_mesh()
    grain,filename=bake_drift()
    finish(terrain,grain)
    export(terrain,filename)
    view(terrain)
    dest=Path(os.getenv('BLENDER_OUT','/tmp'))
    dest.mkdir(exist_ok=True,parents=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Bayline-strand.blend'),compress=True)
