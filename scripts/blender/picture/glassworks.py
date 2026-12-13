"""A working glass shop in Gellhorn. Coordinates are in Blender space."""
from math import pi, sin, cos
import bpy
import lot as L
from lot import box, ball, cyl, rod, material, lettering, lamp, camera
from studio import Model,linear
from sunburst import colors,lights,sunrise,WIDTH,HEIGHT

gold=material('#cf9c5a',.74,.32)
ink=material('#193237',.19,.38)
bulb=material('#ffda93',0,.27,4.35)
maple=material('#d7a677',0,.437)
wood=material('#744536',0,.417)


def hammered(mat,key):
    # A subtle texture locked to the pane as the lens crosses it.
    if key not in lights and key not in ('lead','foil','bronze','brass'):return
    tree=mat.node_tree
    bs=tree.nodes['Principled BSDF']
    p=bs.inputs
    if key not in lights:
        p['Metallic'].default_value=.67
        p['Roughness'].default_value=.28
        return
    p['Roughness'].default_value=.251
    p['Coat Weight'].default_value=.428
    p['Coat Roughness'].default_value=.193
    p['Emission Color'].default_value=mat.diffuse_color
    p['Emission Strength'].default_value=.816 if key!='cream' else 1.12
    def add(type,x,y):
        n=tree.nodes.new('ShaderNode'+type)
        n.location=(x,y)
        return n
    uv=add('TexCoord',-1040,32)
    noise=add('TexNoise',-815,42)
    noise.inputs['Scale'].default_value=22
    noise.inputs['Detail'].default_value=2.63
    noise.inputs['Roughness'].default_value=.68
    tree.links.new(uv.outputs['Object'],noise.inputs['Vector'])
    relief=add('Bump',-428,-127)
    relief.inputs['Strength'].default_value=.39
    relief.inputs['Distance'].default_value=.006
    tree.links.new(noise.outputs['Fac'],relief.inputs['Height'])
    tree.links.new(relief.outputs['Normal'],p['Normal'])
    tree.links.new(relief.outputs['Normal'],p['Coat Normal'])
    var=add('ValToRGB',-521,283)
    for element,n in zip(var.color_ramp.elements,(.27,1.33)):
        element.color=(*[n*c for c in mat.diffuse_color[:3]],1)
    tree.links.new(noise.outputs['Fac'],var.inputs[0])
    tree.links.new(var.outputs['Color'],p['Base Color'])
    tree.links.new(var.outputs['Color'],p['Emission Color'])


def pane():
    item=sunrise(Model('Sunrise',(0,0,0),colors),False)
    # The playable window is mounted on the same bench, in metres.
    for ob in item.objects:
        ob.location=(-1.034,.025,.242)
        ob.rotation_euler.z=-pi/2
        for poly in ob.data.polygons:poly.use_smooth=False
        for mat in ob.data.materials:
            hammered(mat,mat.name.split(' / ')[1])
    box('Stand • rail',(-1.18,0,.158),(.481,2.92,.148),wood,.012)
    box('Cork mat',(-1.18,0,.236),(.472,2.841,.012),ink,.003)
    for j in (-1,1):
        box('Toe stop',(-.974,1.078*j,.277),(.092,.132,.079),maple,.009)
        box('Glazing horse',(-1.177,j*.842,1.197),(.112,.097,2.378),maple,.009)
        box('Brace',(-1.474,.842*j,.844),(.061,.096,1.69),wood,.004,(0,.377,0))
        box('Leg',(-1.41,.842*j,.061),(.909,.117,.113),maple,.008)
        for k in (-1,1):
            cyl('Caster',(-1.41+k*.371,.922*j,.059),.055,.046,ink,.006,(pi/2,0,0))
    box('Glazing horse • back',(-1.246,0,1.54),(.074,2.48,.141),wood,.008)


def works(s):
    # Slatted shade, draughting counter, stock bins and a row of samples.
    box('Plaster return',(-.81,s*3.196,1.965),(7,.12,4), '#437170',.01)
    for j in range(8):
        x=-2.4+j*.45
        box('Clerestory',(x,s*3.114,2.674),(.399,.068,1.303),
            material('#a9e5ed' if s==1 else '#ffe2ad',0,.323,1.5),.012)
        box('Frame',(x-.225,s*3.06,2.674),(.062,.074,1.359),ink,.004)
    for j in range(8):
        box('Shade',(-.792,s*3.015,2.028+.164*j),(3.86,.135,.042),wood,.005,(s*.404,0,0))
    box('Sill',(-.81,s*3.012,1.951),(3.966,.246,.083),maple,.009)
    box('Draughting bench',(-.672,s*2.684,.482),(3.853,.724,.964),ink,.022)
    box('Jarrah top',(-.672,s*2.684,.995),(3.942,.816,.076),wood,.014)
    for i in range(6):
        x=-2.231+i*.627
        for j in range(4):
            z=.177+j*.214
            box('Sample drawer',(x,s*2.306,z),(.602,.026,.191),wood,.009)
            box('Card',(x,s*2.285,z),(.18,.015,.065),gold,.004)
            box('Label',(x,s*2.273,z),(.158,.014,.045),'#f5e8c4',.002)
            rod('Pull',(x-.103,s*2.247,z-.055),(x+.103,s*2.247,z-.055),.011,ink)
    for i in range(17):
        x=-2.464+i*.116
        h=.486+.275*(.5+.49*sin(32*i))
        box('Opaline sample',(x,s*2.889,1.024+.5*h),(.106,.119,h),
            material(colors[lights[(i+(4 if s==1 else 1))%len(lights)]],0,.217,.117),.008)
    for z in (1.168,1.354):
        box('Brass gallery',(-1.527,s*2.796,z),(2.052,.024,.026),gold,.007)
    for i in range(7):
        x=-.335+.07*i
        h=.378+.106*sin(i*1.48)
        cyl('Rolled detail',(x,s*2.833,1.032+.5*h),.035,h,'#eee1ca',.003,(s*.127,0,0))
        cyl('Twine',(x,s*2.833,1.032+.5*h),.037,.018,wood,0,(s*.127,0,0))
    for i in range(3):
        cyl('Tin',(.474+.113*i,s*2.662,1.111),.052,.156,ink,.004)
        cyl('Tin cap',(.474+.113*i,s*2.662,1.192),.055,.021,gold,.002)
    for i in range(4):
        x=-2.216+i*.815
        rod('Drop',(x,s*2.451,3.6),(x,s*2.451,2.39),.008,ink)
        cyl('Holder',(x,s*2.451,2.324),.043,.129,gold,.005)
        ball('Opal lamp',(x,s*2.451,2.215),(.063,.063,.079),bulb)
        cyl('Shade',(x,s*2.451,2.266),.224,.116,ink,.006,taper=.23)

def shop(sc):
    sc.view_settings.exposure=-.819
    sc.world.node_tree.nodes['Background'].inputs[1].default_value=.271
    sc['plank_height']=.02355
    sc.world.name='Morning over the port'
    box('Bed',(-.12,0,-.086),(9,6.641,.119),'#445157')
    for i in range(34):
        box('Floor oak',(-.11,-3.234+i*.196,sc['plank_height']-.018),(8.914,.195,.036),
            material(('#a87856','#ba8863','#aa7352','#aa7f62','#94644e')[i%5],0,.59),.0012)
    box('Back wall',(-3.159,0,2.03),(.189,6.259,4.111),'#24545a')
    for k in range(23):
        box('Moulding',(-3.036,(k-11)*.272,2),(.052,.034,4),'#123239',.006)
    box('Ledger',(-2.997,0,2.686),(.086,6.2,.093),maple,.007)
    lettering('ROSA    /    GLASS',(-2.961,0,2.294),2.46,'#f4cf89','Serif-Regular',(pi/2,0,pi/2),sp=1.26)
    for side in (-1,1):
        works(side)
        for i in range(9):
            y=side*(1.542+i*.148)
            h=1.488+.314*cos(2.32*i)
            box('Cut stock',(-2.479,y,h*.5+.17),(.683,.063,h),material(colors[lights[(i+9)%16]],0,.22,.057),
                .006,(side*.164,0,0))
        box('Stock bin',(-2.36,side*2.054,.267),(.91,1.719,.534),wood,.009)
    pane()
    lamp('Ceiling silk',(1.431,-.341,3.282),(-.131,0,1.282),57,2.08,'#ffedda')
    lamp('Window',(2.35,2.597,2.594),(-.534,-.875,1.3),182,1.38,'#ffd5a7')
    lamp('Port side',(1.804,-2.692,2.302),(-.472,.841,1.44),118,1.621,'#c0e8ff')
    lamp('High left rim',(-1.51,1.92,3.345),(-.13,.366,1.58),126,1.23,'#ffe5b3')
    lamp('High right rim',(-1.61,-1.84,3.373),(-.05,-.63,1.43),126,1.62,'#8de5ff')
    lamp('Bounce',(2.61,0,.943),(-.132,0,1.597),16,1.916,'#ffe4cf')
    # One warm slant of sunlight rakes the timber and the tiled light.
    sun=lamp('Transom',(2.987,4.8,5.085),(-1.27,-1.88,0),.763,.022,'#ffe2ae',typ='SUN')
    sun.data.angle=.044


def coverage():
    def cut(name,start,stop,a,b,focus,end,mm,dof):
        camera(name,(start-1)/24,[((start-1)/24,a,focus),(stop/24,b,end)],mm,dof)
    cut('01 • The commission',1,28,(4.71,.198,1.215),(4.459,.12,1.25),
        (-.18,.193,1.007),(-.18,0,1.013),38,8.)
    cut('02 • One delivery',29,80,(.305,-1.498,1.553),(.461,-1.298,1.591),
        (.019,.721,1.509),(.013,.712,1.548),59,4.6)
    cut('03 • Sunrise',81,116,(1.281,.217,1.388),(1.158,.038,1.422),
        (-1.02,.076,1.38),(-1.02,-.053,1.106),39,5.6)
    cut('04 • The warning',117,150,(.543,-.396,1.682),(.497,-.372,1.701),
        (.045,.737,1.631),(.042,.733,1.634),56,5.0)
    cut('05 • No shortcuts',151,200,(.398,.491,1.574),(.29,.369,1.618),
        (-.113,-.747,1.612),(-.127,-.744,1.607),52,5.6)
    cut('06 • A promise',201,223,(.365,-.454,1.634),(.343,-.439,1.616),
        (.027,.726,1.619),(.033,.73,1.631),56,5.6)
    cut('07 • Morning sun',224,240,(2.94,-.049,1.477),(3.08,-.09,1.507),
        (-.571,0,1.447),(-.611,.015,1.451),39,8)
