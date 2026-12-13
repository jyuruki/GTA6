"""Timber trail shelters and individual relief maps for the Breeze route.

Metres. The open side faces local −X. The wood deck stays level over a
sloped verge. The compressed profiles in each trail map are north-up.
"""
from math import sin, cos
from pathlib import Path
import os
import sys
import json
import subprocess

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import clear, export, xyz, TAU, ROOT, Model
from terminal_detail import Fixture, slab, plate, rect
from contact import bake
from avenue import print_strip, bus_badge, insignia

PALETTE=dict(
    ridge='#344942', pine='#173f3a', moss='#799356', hollow='#252e32',
    enamel='#11605c', shade='#503529', timber='#825230', cut='#ca8150',
    cedar='#a76940', grain='#d6a15f', wood='#b37a48', split='#6b3d2b',
    brass='#d39c4f', salt='#ffe7bf', gold='#ffbd45', steel='#62868b',
    metal='#769392', paper='#f6d994', canvas='#f5dec2', pearl='#fcf6eb',
    coast='#38a29b', blue='#486580', glasscell='#25465b', teal='#157976',
    charcoal='#365256', slate='#5c6769', concrete='#988e7e', gravel='#b7ad92',
    sky='#8eced1', coastlight='#abd9cf', river='#80bcc9', water='#5f8dad',
    lift='#d7ca8d', mark='#de5532', terra='#ca5c32', goldleaf='#ffd580',
    glow='#ffe2a2', light='#fff3ca', bright='#dae5da', hint='#83d79e',
    chalk='#ede8d4', navy='#132e3d', paperband='#eab95e', rust='#ae4b2b')


def face(p,x,points,tint):
    p.face([(x,y,z) for z,y in points],tint,(-1,0,0))


def circle(p,x,y,z,r,tint,n=16):
    face(p,x,[(z+cos(i*TAU/n)*r,y+sin(i*TAU/n)*r) for i in range(n)],tint)


def panel(p,x,y,z,w,h,d,c,r=.02,n=2):
    p.loft([[(u,v,w) for w,v in rect(z,y,d,h,r,n)] for u in (x-w/2,x+w/2)],c)


def slope(p,x,y,z,w,h,d,grade,tint):
    def side(k):
        return [(x+t*w,y-t*w*grade+h*k,z+s*d) for t,s in ((-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5))]
    p.loft([side(-.5),side(.5)],tint)


def pin(p,x,y,z,r,col='brass'):
    # Flush bolt heads. The shanks are entirely inside the planks.
    p.face([(x+r*cos(i*TAU/7),y,z+r*sin(i*TAU/7)) for i in range(7)],col,(0,1,0))


def fasten(p,x,y,z):
    circle(p,x-.013,y,z,.027,'hollow',9)
    p.pipe([(x-.008,y,z),(x-.023,y,z)],.016,'brass',6)


def wood_face(p,x,y,z,w,d,col):
    p.face([(u,y,v) for u,v in rect(x,z,w,d)],col,(0,1,0))


def foundation(b,t,d):
    # The lower apron can disappear a full metre into the hillside.
    slab(b,.026,-.629,0,1.371,1.187,3.087,'concrete',.098)
    slab(b,.023,-.003,0,1.505,.112,3.191,'slate',.061,2)
    slab(t,.026,.044,0,1.516,.051,3.205,'gravel',.056,2)
    for j in range(9):
        t.box((-.638+.165*j,.071,0),(.158,.023,3.051),
             ('cut','wood','cedar','timber','wood')[j%5])
    for s in (-1,1):
        t.box((.016,.063,s*1.563),(1.374,.042,.058),'timber')
        for i in range(4):
            print_strip(d,-.736,.024,s*(.179+i*.341),.196,.029,'gold')
    for i in range(4):
        x=-.62+i*.318
        for j in range(5):
            pin(d,x,.086,-1.454+.728*j,.012,'metal')
    # Two shuttered air vents in the face of the foundation.
    for k in [-1,1]:
        panel(t,-.665,-.309,k*.985,.044,.213,.488,'hollow')
        for i in range(4):
            d.box((-.692,-.38+i*.045,k*.985),(.041,.024,.398),'steel')


def framing(b,t,d):
    for s in [-1,1]:
        z=s*1.409
        for x,h in [(.551,2.35),(-.546,2.579)]:
            b.box((x,.087+h/2,z),(.143,h+.091,.166),'timber')
            slab(t,x,.165,z,.218,.196,.23,'ridge',.025,1)
            slab(t,x,.278,z,.18,.042,.206,'brass')
            slab(t,x,h-.139,z,.161,.174,.197,'charcoal')
            fasten(d,x-.076,h-.144,z)
            fasten(d,x-.104,.158,z)
            for i in [-1,1]:
                print_strip(d,x-.075,h*.507,z+i*.058,.014,h*.761,'wood')
                d.box((x-.047,h*.51,z+i*.081),(.021,h*.714,.012),'cedar')
        # The short triangular knee braces leave the front open.
        for x,sign in [(.516,-1),(-.521,1)]:
            path=[(x,1.982-x*.19,z),(x+sign*.449,2.397-(x+sign*.449)*.19,z)]
            t.pipe(path,.088,'cedar',4,True,(0,0,1))
        for j in range(7):
            x=-.422+j*.136
            t.box((x,.541,z),(.095,.822,.076),'wood' if j%3 else 'timber')
        slab(t,0,.98,z,1.056,.086,.132,'grain',.013)
        slab(t,0,.937,z,1.021,.043,.149,'pine',.012)
        for j in [0,1,2]:
            t.box((.11,1.25+.178*j,z),(.712,.039,.064),'pine')
    b.box((.517,1.219,0),(.116,2.216,2.719),'shade')
    for i in range(15):
        u=-1.232+i*.176
        t.box((.461,1.21,u),(.074,2.153,.164),('timber','wood','cedar','cedar')[i%4])
        t.box((.572,1.204,u),(.064,2.116,.156),('cedar','wood','timber')[i%3])
        for j in range(2):
            print_strip(d,.419,1.223,u-.047+j*.081,.009,1.898-.233*((i+j)%3),'split')
    for u in [-.085,.949]:
        t.box((.651,1.216,u),(.126,2.231,.119),'timber')
    for x in [.509,-.524]:
        b.box((x,2.315-.19*x,0),(.155,.149,3.318),'wood')
        t.box((x-.073,2.319-.19*x,.004),(.026,.114,3.285),'cedar')


def roof(b,t,d):
    # Taper the metal drip edge. Two rows of photovoltaic collectors sit
    # above the standing seams, clear of the polished copper flashing.
    def run(p,x,z,h,w,thick,depth,col):
        slope(p,x,h-x*.19,z,w,thick,depth,.19,col)
    run(b,-.098,0,2.483,2.14,.123,3.628,'pine')
    run(t,-.098,0,2.54,2.192,.063,3.679,'rust')
    run(t,-.098,0,2.586,2.206,.047,3.717,'terra')
    run(t,-.086,0,2.61,2.066,.032,3.633,'ridge')
    for j in range(13):
        run(t,-.091,-1.741+j*.29,2.629,1.98,.028,.026,'metal')
    for z in [-1.143,1.143]:
        run(t,-.11,z,2.372,1.87,.127,.107,'cedar')
    for z in [-1.62,-.616,0,.616,1.62]:
        run(t,-.094,z,2.389,1.872,.086,.086,'cut')
    for z in [-.736,.736]:
        run(t,-.12,z,2.674,1.47,.08,1.391,'steel')
        run(t,-.12,z,2.721,1.39,.027,1.356,'hollow')
        for row in range(5):
            for i in range(5):
                cell=rect(-.66+i*.271,z-.536+row*.269,.26,.257)
                d.face([(u,2.7425-.19*u,v) for u,v in cell],
                       'glasscell' if (i+row)%4 else 'blue',(0,1,0))
    for s in [-1,1]:
        z=s*.807
        t.box((-.304,2.433,z),(.244,.071,.798),'charcoal')
        slab(t,-.309,2.39,z,.172,.04,.757,'light',.036,2)
        for i in [-1,1]:
            d.box((-.318,2.374,z+i*.271),(.192,.018,.018),'steel')
    # Rain gutter and two booted downpipes.
    t.pipe([(.999,2.307,-1.793),(.999,2.307,1.793)],.058,'brass',9)
    for s in [-1,1]:
        z=s*1.467
        t.pipe([(.997,2.301,z),(.974,2.128,z),(.749,1.942,z),(.714,1.87,z),
                (.714,.206,z),(.773,.144,z),(.951,.126,z)],.04,'brass',8)
        for y in [.32,1.662]:
            slab(d,.698,y,z,.174,.048,.105,'pine')
            d.pipe([(.711,y-.041,z),(.711,y+.041,z)],.054,'charcoal',8)


def perch(b,t,d):
    """Two cantilever seats. Planks are level in spite of the bank."""
    for z in [.027,1.101]:
        slab(b,.121,.277,z,.147,.371,.111,'pine')
        slab(t,.087,.121,z,.403,.087,.159,'ridge',.023)
        plate(t,.044,.438,z,.499,.118,.082,'enamel',.035,2)
        for x in [-.062,.242]:
            pin(d,x,.166,z,.026)
        t.pipe([(.314,.44,z),(.392,.601,z),(.422,1.011,z)],.052,'ridge',7,True,(0,0,1))
    b.box((.069,.478,.563),(.492,.083,1.398),'split')
    for i in range(5):
        x=-.159+i*.11
        slab(t,x,.531,.565,.105,.056,1.426,('grain','cut','cedar','wood','cut')[i],.01 if i==0 else 0,2)
        for s in [-1,1]:
            pin(d,x,.564,.561+s*.536,.014)
            wood_face(d,x+s*.021,.561,.552+s*.242,.009,.493+.107*s*(-1)**i,'timber')
    # A brass end plate wraps the arm loop. Leave a clear central bay
    # for an extra passenger or bag.
    for z in [-.118,1.24]:
        t.pipe([(.319,.727,z),(.221,.774,z),(-.107,.774,z),(-.166,.728,z),
                (-.166,.532,z)],.026,'pine',8,True,(0,0,1))
        slab(t,.052,.786,z,.379,.032,.085,'brass',.031,2)
        t.pipe([(-.166,.494,z),(-.166,.586,z)],.038,'teal',8)
    b.box((.384,.814,.57),(.047,.438,1.36),'timber')
    for i in range(4):
        x=.328+i*.009
        y=.647+i*.119
        panel(t,x,y,.567,.06,.106,1.427,('cut','cedar','wood','grain')[i],.016 if i==3 else 0)
        for z in [.027,1.101]:
            circle(d,x-.033,y+.011,z,.014,'brass',7)


def marker(b,t,d):
    """A projecting enamel flag, readable above the front gutter."""
    b.box((-.523,2.883,-1.412),(.08,1.243,.084),'pine')
    panel(b,-.531,3.284,-1.412,.095,.655,.549,'pine',.064,3)
    panel(t,-.558,3.285,-1.411,.067,.62,.515,'brass',.058,3)
    print_strip(t,-.599,3.292,-1.412,.481,.575,'teal',.053)
    bus_badge(t,-.607,3.288,-1.412)
    print_strip(d,-.612,3.528,-1.412,.249,.02,'gold',.009)
    for s in [-1,1]:
        for y in [3.079,3.51]:
            circle(d,-.611,y,-1.412+s*.188,.012,'metal',8)
    slab(t,-.52,2.843,-1.417,.205,.209,.151,'charcoal',.032)
    slab(t,-.527,2.943,-1.417,.193,.04,.157,'brass',.027)
    # A metal blade projects down the lane, perpendicular to the flag.
    plate(t,-.196,3.272,-1.406,.584,.42,.071,'pine',.039,3)
    plate(t,-.162,3.271,-1.405,.492,.376,.085,'brass',.025,2)
    for side in [-1,1]:
        z=-1.405+side*.048
        d.face([(x,y,z) for x,y in rect(-.166,3.273,.47,.351,.028,2)],'enamel',(0,0,side))
        insignia(d,lambda u,v,k:(u,v,z+side*.007),-.162,3.26,.179,'paper')


def chart_case(b,t,d):
    y,z=1.408,-.716
    b.box((.361,y,z),(.141,1.427,1.061),'pine')
    panel(t,.271,y,z,.123,1.525,1.117,'charcoal',.039,3)
    panel(t,.211,y,z,.033,1.479,1.069,'brass',.031)
    print_strip(t,.189,y,z,1.028,1.431,'pine',.021)
    print_strip(t,.182,y-.044,z,.956,1.291,'canvas',.014)
    print_strip(t,.175,y+.542,z,.962,.211,'navy',.017)
    print_strip(t,.171,y+.424,z,.963,.018,'gold')
    print_strip(t,.176,y-.588,z,.952,.178,'pine',.012)
    for s in [-1,1]:
        for v in [-1,1]:
            circle(d,.183,y+v*.673,z+s*.501,.014,'metal',8)
    # A lipped rain hood and pamphlet box under the chart.
    slope(t,.194,2.18,z,.328,.048,1.163,-.115,'ridge')
    panel(t,.281,.441,z,.211,.316,.783,'pine',.041)
    for i in range(4):
        u=z+(i-1.5)*.169
        panel(d,.155,.476+.018*sin(i*14),u,.077,.284,.151,'paper',0)
        print_strip(d,.111,.566+.018*sin(i*14),u,.142,.073,'teal' if i%2 else 'rust')
    panel(t,.115,.396,z,.104,.189,.752,'wood',.021)
    panel(t,.059,.449,z,.044,.082,.755,'brass',.014)


def mural(t,d):
    """Paint a five-ridge sunset print over the bench."""
    z=.571
    y=1.746
    panel(t,.397,y,z,.041,.808,1.258,'ridge',.031,3)
    print_strip(t,.373,y,z,1.214,.773,'paper',.024)
    def block(layer,u,v,w,h,col):
        print_strip(d,.366-.004*layer,y+v,z+u,w,h,col)
    def cut(layer,points,col):
        face(d,.366-.004*layer,[(z+u,y+v) for u,v in points],col)
    block(0,0,.103,1.131,.48,'gold')
    block(1,0,.224,1.131,.238,'terra')
    circle(d,.358,y+.101,z+.214,.172,'salt',31)
    for n in range(3):
        block(3,.205,.038-.031*n,.403,.011,'gold')
    for k,(level,peaks,col) in enumerate([
        (-.096,[(-.565,.077),(-.469,.168),(-.347,.081),(-.194,.209),(-.108,.16),(-.039,.177),
                (.091,.082),(.197,.044),(.308,.094),(.419,.138),(.565,.009)],'rust'),
        (-.11,[(-.565,.046),(-.311,.204),(-.201,.09),(-.139,.118),(.064,-.005),
               (.197,-.046),(.361,.025),(.565,.104)],'blue'),
        (-.135,[(-.565,.126),(-.435,.052),(-.316,.008),(-.247,.026),(-.129,-.048),
                (.208,-.089),(.391,-.043),(.565,.027)],'teal')]):
        # A quad per slope avoids concave triangulation across the valley.
        for (u,v),(s,r) in zip(peaks,peaks[1:]):
            cut(4+k,[(u,level),(s,level),(s,r),(u,v)],col)
    cut(6,[(-.39,.151),(-.311,.206),(-.239,.129),(-.301,.157),(-.318,.139),(-.341,.157)],'pearl')
    block(7,0,-.23,1.13,.237,'water')
    for i in range(6):
        block(8,.154+sin(i*2.72)*.033,-.133-i*.031,.221-.021*i,.014,'paper' if i%2 else 'sky')
    cut(9,[(-.565,-.349),(.316,-.349),(-.565,-.139)],'pine')
    cut(10,[(.008,-.349),(.565,-.349),(.565,-.173)],'ridge')
    for j,(u,v,h) in enumerate([(-.378,-.232,.389),(-.481,-.198,.304),(-.232,-.263,.217),
                                  (.342,-.299,.189),(.468,-.278,.332)]):
        c='pine' if u<0 else 'ridge'
        block(11,u,v+h*.254,.014,h*.52,c)
        for i in range(3):
            r=h*(.254-.053*i)
            base=v+h*(.18+.182*i)
            cut(12+i+(j%2)*3,[(u-r,base),(u+r,base),(u,base+h*.436)],c)
    for j in range(3):
        u=-.018+j*.078
        v=.245+sin(1.746*j)*.038
        for side in [-1,1]:
            cut(11,[(u,v),(u+side*.024,v+.021),(u+side*.022,v+.014)],'navy')
            cut(11,[(u+side*.024,v+.021),(u+side*.046,v+.018),(u+side*.022,v+.014)],'navy')


def charts(origin):
    """Keep each printable map as its own editable mesh."""
    sheets=json.loads(subprocess.check_output(['node','scripts/blender/waystation.mjs'],cwd=ROOT))
    assert len(sheets)==6
    x,y,z=origin
    book=bpy.data.collections.new('Print rack • show one sheet at a time')
    bpy.context.scene.collection.children.link(book)
    for i,sheet in enumerate(sheets):
        title=sheet['code']+' • '+sheet['title']
        stock=Model(title,(x,y,z),{},folder=book)
        ink=stock.part(title)
        for poly,col in sheet['faces']:
            ink.face([(-w,v,u) for u,v,w in poly],col,(-1,0,0))
        sheet_mesh=ink.build().data
        for material in sheet_mesh.materials:
            bsdf=material.node_tree.nodes.get('Principled BSDF')
            bsdf.inputs['Emission Color'].default_value=material.diffuse_color
            bsdf.inputs['Emission Strength'].default_value=.47
        stock.collection.hide_viewport=stock.collection.hide_render=i!=0


def studio():
    scene=bpy.context.scene
    data=bpy.data.cameras.new('Visitor on the verge')
    camera=bpy.data.objects.new(data.name,data)
    scene.collection.objects.link(camera)
    camera.location=xyz((-7.47,3.675,4.121))
    eye=Vector(xyz((-.038,1.661,0)))
    camera.rotation_euler=(eye-camera.location).to_track_quat('-Z','Y').to_euler()
    data.lens=48
    scene.camera=camera
    # Only the sample bank and the live route sheets stay in the Blender file.
    demo=bpy.data.collections.new('Review • level ground')
    scene.collection.children.link(demo)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=2.67,depth=.241,location=(0,0,-.146))
    base=bpy.context.object
    base.name='Grass verge • display plinth'
    base.users_collection[0].objects.unlink(base)
    demo.objects.link(base)
    from studio import material
    base.data.materials.append(material('Pine needle mat','#87905a'))
    bevel=base.modifiers.new('Soft edge','BEVEL')
    bevel.width,bevel.segments=.046,3
    for name,point,power,size,hue in [('Late afternoon',(-5,6,4),992,4.1,(1,.84,.62)),
                                    ('Forest sky',(-3,2,-5),610,4.4,(.78,.88,1)),
                                    ('Roof light',(3,6,-1),1203,4.7,(1,.91,.74))]:
        lamp=bpy.data.lights.new(name,'AREA')
        lamp.energy=power
        lamp.shape='DISK'
        lamp.size=size
        lamp.color=hue
        light=bpy.data.objects.new(name,lamp)
        scene.collection.objects.link(light)
        light.location=xyz(point)
        light.rotation_euler=(eye-light.location).to_track_quat('-Z','Y').to_euler()
    scene.world=bpy.data.worlds.new('Forest clearing')
    scene.world.color=(.21,.282,.341)
    scene.render.engine='CYCLES'
    scene.render.resolution_x=1420
    scene.render.resolution_y=1140
    scene.render.resolution_percentage=100
    scene.cycles.samples=40
    scene.cycles.max_bounces=5
    scene.cycles.use_denoising=True
    for area in bpy.context.screen.areas:
        if area.type!='VIEW_3D':continue
        v=area.spaces.active
        v.overlay.show_overlays=False
        v.shading.type='SOLID'
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_cavity=True
        v.shading.cavity_type='BOTH'
        v.region_3d.view_location=eye
        v.region_3d.view_camera_zoom=14
        v.region_3d.view_distance=6.2
        v.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
        v.lens=50
        v.clip_start=.017
        v.clip_end=308
    bpy.ops.object.select_all(action='DESELECT')


def build():
    clear()
    m=Fixture('Waystation',**PALETTE)
    b,t,d=m.layers
    m.meta.update(seat=.559,places=[.216,.91],floor=.0825,lamps=[-.309,2.358,.807],
                  chart=[.168,1.408,-.716])
    foundation(b,t,d)
    framing(b,t,d)
    roof(b,t,d)
    perch(b,t,d)
    marker(b,t,d)
    chart_case(b,t,d)
    mural(t,d)
    m.finish()
    bpy.context.view_layer.update()
    if not os.getenv('QUICK'):
        bake(m)
    export([m],'studio-waystation.js')
    if not os.getenv('QUICK'):
        charts(m.meta['chart'])
    studio()
    target=Path(os.getenv('BLENDER_OUT','/tmp'))/'Bayline-waystation.blend'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)


if __name__=='__main__':
    build()
