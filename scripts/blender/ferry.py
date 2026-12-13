"""Bayline's 14-metre island packet. Coordinates use the world water level of -.62 m."""
import os
from math import cos, sin, pi
from pathlib import Path
import sys
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import Model, TAU, clear, export, section, xyz

paint=dict(hull='#136773',plimsoll='#1b3f50',chine='#358f8f',gel='#fff0d7',shade='#d8cdb4',
           stripe='#f7ac4b',enamel='#214c59',frame='#487e79',transom='#699e92',
           glass='#345364',sky='#72959e',smoke='#1c3645',chrome='#b5c3c2',metal='#899e9d',
           tyre='#202f36',cord='#d8ba80',safety='#ed6032',canvas='#bf654a',cushion='#da8255',
           gold='#eeb96d',wood='#996547',board='#c0895e',caulk='#6b4b40',pad='#546d72',
           rail='#e1dec8',white='#fffbe3',red='#ff684a',green='#56e8a0',lamp='#ffdaa0')


def band(p,x,y,z,w,d,h,colour,n=12):
    p.loft([section(x,y+dy,z,w,d,n,power=.4) for dy in (-.5*h,.5*h)],colour)


def hull(p,s,low):
    # Rail height, chine and depth vary independently. Keep the painted
    # waterline level as the two narrow bows lift clear of the swell.
    stations=[(-7.23,.052,1.016,-.16),(-6.79,.289,.926,-.64),(-6.10,.485,.86,-.991),
              (-5.29,.633,.74,-1.132),(-3.8,.72,.681,-1.207),(-1.9,.754,.656,-1.265),
              (2.15,.761,.656,-1.258),(5.12,.728,.656,-1.173),(6.52,.651,.644,-.984),
              (6.76,.611,.63,-.938)]
    if low:
        stations=[stations[i] for i in (0,2,4,6,9)]
    def path(z,w,h,b):
        across=[(w,h),(w*1.015,h-.087),(w*.996,h-.159),(w*.974,h-.182),
                (w*.955,h-.29),(.908*w,.019),(.896*w,-.132),(.852*w,-.573),
                (.847*w,b*.57),(.699*w,b*.784),(.48*w,b*.91)]
        if low:
            across=[across[i] for i in (0,2,4,8)]
        return [(1.403*s+x,y,z) for x,y in across+[(0,b)]+[(-x,y) for x,y in across[::-1]]]
    rows=[path(*v) for v in stations]
    for a,b in zip(rows,rows[1:]):
        for i in range(len(a)-1):
            k=min(i,len(a)-2-i)
            colour=(['gel','stripe','hull','plimsoll'] if low else
                    ['gel','tyre','gel','stripe','hull','chine','hull','chine','plimsoll','plimsoll','plimsoll'])[k]
            p.face([a[i],b[i],b[i+1],a[i+1]],colour)
        p.face([a[0],a[-1],b[-1],b[0]],'shade',(0,1,0))
    p.face(rows[0],'gel',(0,0,-1))
    p.face(rows[-1],'hull',(0,0,1))


def platforms(p,low):
    def deck(path,tiers):
        rows=[[(x*w,y,z) for x,z in path] for w,y,material in tiers]
        for j,(r,q) in enumerate(zip(rows,rows[1:])):
            for i in range(len(path)):
                pt=q[i]
                p.face([r[i-1],r[i],q[i],q[i-1]],tiers[j][2],(pt[0],0,pt[2]))
        p.face(rows[0],tiers[0][2],(0,-1,0))
        p.face(rows[-1],tiers[-1][2],(0,1,0))
    def mirror(half):
        return half+[(-x,z) for x,z in half[::-1]]
    path=mirror([(1.31,-5.633),(1.965,-5.34),(2.275,-4.65),(2.335,-3.37),
                 (2.335,5.95),(2.22,6.47),(1.88,6.721)])
    deck(path,[(.915,.243,'shade'),(1,.559,'tyre'),(1,.66,'board')])
    roof=mirror([(1.28,-5.51),(1.92,-5.216),(2.16,-4.6),(2.20,-3.94),
                 (2.20,3.62),(1.89,3.922)])
    deck(roof,[(.988,2.783,'gel'),(1,2.897,'hull'),(1,2.987,'board')])
    if low:
        return
    for x in range(-8,9):
        z0=-5.51+max(0,abs(x)-5)**2*.081
        z1=6.582-max(0,abs(x)-7)*.198
        # Planking is an inset, closed strip. No parallel decal on top.
        for y,z,begin in ((.66,z1,z0),(2.987,3.825 if abs(x)<8 else 3.59,z0+.081)):
            p.box((x*.2575,y+.002,(z+begin)*.5),(.251,.012,z-begin),'board' if x%3 else 'wood')


def saloon(p,low):
    # Rounded forward corners and a continuous band of tinted lights.
    outline=[(1.19,-5.274),(1.62,-5.109),(1.915,-4.763),(1.961,-4.13),
             (1.961,3.154),(1.73,3.466)]
    outline+=[(-x,z) for x,z in outline[::-1]]
    accents=[(.66,.965,0,'shade'),(.823,1,0,'gel'),(1.104,1,0,'frame'),(1.204,1,0,'gel'),
             (1.323,.994,0,'smoke'),(1.389,.994,0,'glass'),(2.24,.991,.034,'sky'),
             (2.44,.988,.043,'smoke'),(2.495,1,.051,'gel'),(2.783,1,.118,'gel')]
    if low:
        accents=[accents[i] for i in (0,1,4,5,7,8,9)]
    p.loft([[(x*width,h,z+offset) for x,z in outline] for h,width,offset,_ in accents],
           lambda j,i:accents[j][3],False)
    for s in (-1,1):
        for z in [-4.075,-2.849,-1.68,-.501,.667,1.832,3.062]:
            p.box((s*1.948,1.907,z),(.047,1.173,.109 if low else .082),'gel')
    if low:
        return
    for x in (-1.201,-.6,0,.6,1.201):
        p.pipe([(x,1.32,-5.28),(x,2.49,-5.225)],.047,'gel',5)
    for x in (-1.58,-1.03,-.482,.482,1.03,1.58):
        p.box((x,1.92,3.506),(.061,1.16,.094),'gel')
    p.box((0,1.606,3.555),(1.009,1.879,.102),'enamel')
    p.box((0,1.605,3.618),(.915,1.841,.028),'gel')
    p.box((0,1.889,3.643),(.72,1.04,.03),'glass')
    p.box((.348,1.529,3.685),(.109,.038,.062),'metal')
    for s in (-1,1):
        for z in (-3.48,-2.254,-1.076,.086,1.249,2.436):
            x=s*1.963
            p.box((x,1.317,z),(.059,.055,1.092),'enamel')
        # A split metallic rubbing rail below the sheer.
        p.pipe([(1.413*s,1.152,-5.196),(1.949*s,1.152,-4.774),
                (1.977*s,1.152,-4.13),(1.977*s,1.152,3.178),(1.74*s,1.152,3.49)],
               .033,'metal',5)

def bridge(p,low):
    # Forward glass leans out at the top. The eave and eyebrow follow it.
    marks=[(1.013,-1.936),(1.429,-1.64),(1.542,-1.244),(1.542,.835),(1.37,1.05)]
    marks+=[(-x,z) for x,z in marks[::-1]]
    profile=[(2.994,.97,.926,'gel'),(3.528,1,1,'hull'),(3.689,1,1,'smoke'),
             (3.764,1,1,'glass'),(4.595,1.036,1.13,'sky'),(4.816,1.04,1.16,'smoke'),
             (4.902,1.04,1.16,'gel'),(5.045,1.046,1.16,'hull'),
             (5.09,1.16,1.25,'hull'),(5.156,1.134,1.24,'transom')]
    if low:
        profile=[profile[i] for i in [0,2,3,5,6,8,9]]
    def pt(y,w,d,x,z):
        return (x*w,y,-3.043+z*d)
    rings=[[pt(y,w,d,x,z) for x,z in marks] for y,w,d,_ in profile]
    p.loft(rings,lambda j,i:profile[min(j,len(profile)-1)][3])
    for x in (-1.013,-.345,.345,1.013):
        p.pipe([pt(3.71,1,1,x,-1.942),pt(4.88,1.04,1.158,x,-1.942)],.045,'gel',5)
    for s in (-1,1):
        for z in (-1.245,-.275,.832):
            p.pipe([pt(3.695,1,1,1.548*s,z),pt(4.88,1.04,1.158,1.548*s,z)],.047,'gel',5)
    if low:
        p.pipe([(0,5.14,-3.93),(0,6.56,-3.76)],[.116,.067],'gel',5)
        p.box((0,6.022,-3.82),(1.24,.132,.165),'gel')
        return
    for x in (-.739,-.454,.454,.739):
        p.box((x,4.282,-1.896),(.054,1.22,.201),'gel')
    p.box((0,3.977,-1.847),(.858,1.958,.058),'enamel')
    p.box((0,3.965,-1.805),(.788,1.885,.048),'gel')
    p.box((0,4.309,-1.77),(.662,.958,.034),'glass')
    p.box((.258,3.674,-1.735),(.169,.033,.059),'metal')
    for x in (-.7,0,.7):
        p.pipe([(x,3.725,-5.023),(x+.193,4.264,-5.159)],.013,'tyre',5)
        p.pipe([(x-.201,4.044,-5.125),(x+.257,4.372,-5.208)],.018,'tyre',4)
    for s in (-1,1):
        p.pipe([(1.655*s,4.83,-4.411),(1.925*s,4.875,-4.018),(1.933*s,4.514,-4.018)],
               .027,'metal',5)
        p.box((1.95*s,4.441,-4.018),(.122,.331,.175),'smoke')
        p.box((1.95*s,4.441,-3.921),(.099,.293,.022),'sky')
        p.box((s*1.361,5.216,-3.784),(.265,.142,.423),'gel')
        band(p,s*1.361,5.345,-3.884,.087,.096,.125,'red' if s<0 else 'green',8)
    p.box((0,5.184,-3.669),(1.217,.13,.948),'gel')
    for s in (-1,1):
        p.pipe([(.48*s,5.219,-3.464),(.092*s,6.129,-3.734),(.052*s,6.649,-3.801)],
               [.073,.058,.032],'gel',7)
        p.pipe([(.819*s,5.13,-2.61),(.815*s,6.487,-2.513)],[.024,.01],'metal',5)
    p.box((0,6.105,-3.747),(1.44,.104,.179),'gel')
    band(p,0,6.722,-3.802,.082,.079,.153,'lamp',8)
    band(p,0,5.334,-4.964,.138,.129,.33,'metal',10)


def buoys(p,x,y,z):
    def loop(r,angle,dx=0):
        return (x+dx,y+r*cos(angle),z+r*sin(angle))
    for j in range(4):
        at=pi/4+j*pi/2
        arc=[loop(.286,at-.594+.2376*i) for i in range(6)]
        p.pipe(arc,.076,'safety',7,False)
        p.pipe([arc[-1],loop(.286,at+.786),loop(.286,at+pi/2-.594)],.079,'white',7,False)
    p.pipe([loop(.393+.031*cos(i*pi*.25),TAU*i/32) for i in range(33)],.015,'cord',4,False)
    for j in range(4):
        at=j*pi*.5
        p.pipe([loop(.359,at,-.052),loop(.428,at),loop(.359,at,.052)],.017,'cord',5)


def gate(p,side):
    # Each leaf travels along the gunwale. Open width is 1.28 m.
    x=side*2.231
    for z in (4.262,5.494):
        p.pipe([(x,.679,z),(x,1.584,z)],.035,'rail',6)
    for y in (.843,1.195,1.581):
        p.pipe([(x,y,4.262),(x,y,5.494)],.035,'rail' if y<1.5 else 'stripe',6)


step_count=10
step_run=.213
bottom_step=5.946
step_up=(2.995-.668)/(step_count+1)

def stairs(p):
    # Eleven risers and a clear lower landing. Leave a full 65 cm
    # between the newel and aft rail for the turn out of the companionway.
    for s in (-1,1):
        x=s*.519
        p.pipe([(x,.725,6.017),(x,2.946,3.79)],.066,'frame',5)
        p.pipe([(x,.668,5.968),(x,1.667,5.968),(x,3.932,3.747),(x,3.93,3.621)],
               .037,'rail',6)
        p.pipe([(x,1.053,5.963),(x,3.314,3.751)],.021,'metal',5)
        for i in (3,6,9):
            y=.744+i*step_up
            z=5.963-step_run*i
            p.pipe([(x,y,z),(x,y+.947,z)],.026,'rail',5)
    for i in range(step_count):
        y=.668+step_up*(i+1)
        z=bottom_step-step_run*i
        p.box((0,y-.044,z),(1.086,.088,step_run+.009),'gel')
        p.box((0,y-.005,z+.065),(.911,.02,.056),'pad')


def railing(p):
    for s in (-1,1):
        x=2.142*s
        for z in (-4.68,-3.713,-2.676,-1.64,-.628,.405,1.433,2.47,3.52):
            p.pipe([(x,2.923,z),(x,4.056,z)],.028,'rail',6)
        for y,r,col in ((4.048,.036,'gel'),(3.694,.021,'rail'),(3.293,.021,'rail')):
            p.pipe([(1.498*s,y,-4.924),(2.019*s,y,-4.876),(x,y,-4.651),
                    (x,y,3.469),(1.895*s,y,3.747),(.543*s,y,3.747)],r,col,6)
        # A wide boarding gate lies between two stanchions on each hull.
        for z in (3.233,4.186,5.579,6.261):
            p.pipe([(2.247*s,.633,z),(2.247*s,1.597,z)],.035,'gel',6)
        for y,r in ((.813,.023),(1.169,.019),(1.603,.033)):
            p.pipe([(1.75*s,y,3.355),(2.247*s,y,3.217),(2.247*s,y,4.19)],r,'rail',6)
            p.pipe([(2.247*s,y,5.578),(2.247*s,y,6.215),(2.05*s,y,6.5),
                    (1.832*s,y,6.628),(.517*s,y,6.628)],r,'rail',6)
        buoys(p,s*2.239,3.542,-.61)
        for z in (-3.954,2.704):
            x=2.335*s
            p.pipe([(x*.913,1.159,z),(x,.736,z),(x,.439,z)],.023,'cord',5)
            p.pipe([(x,.617,z),(x,.552,z),(x,-.029,z),(x,-.101,z)],
                   [.06,.151,.151,.061],'tyre',9)
            p.pipe([(x,.553,z),(x,.441,z)],.155,'enamel',9)


def benches(p):
    # Three forward rows either side of a clear aisle. Keep feet and
    # hands at the same heights as the public transport seat skeleton.
    for s in (-1,1):
        x=s*1.317
        for z in (-.289,1.09,2.51):
            for side in (-1,1):
                u=x+side*.507
                p.box((u,3.203,z-.04),(.077,.445,.439),'enamel')
                p.pipe([(u,3.338,z-.213),(u,3.536,z-.253),(u,3.602,z-.19),
                        (u,3.602,z+.168),(u,3.511,z+.245)],.032,'metal',5)
            p.box((x,3.313,z-.074),(1.162,.117,.461),'frame')
            band(p,x,3.396,z-.09,.616,.285,.12,'cushion',14)
            p.loft([section(x,y,z+d,.63,w,12,power=.34) for y,d,w in
                    ((3.416,.153,.064),(3.493,.179,.097),(3.861,.259,.081),(3.93,.263,.048))],
                   lambda j,i:('canvas','cushion','canvas')[j])
            p.pipe([(x-.494,3.853,z+.305),(x-.488,3.918,z+.368),
                    (x+.488,3.918,z+.368),(x+.494,3.853,z+.305)],.019,'metal',6)
        # Recessed deck lights are placed under the eaves.
        for z in (-3.717,-1.496,.796,2.918):
            p.box((s*2.012,2.694,z),(.11,.054,.385),'lamp')


def packet(low):
    model=Model('Osprey14'+('Lo' if low else ''),(0,0,0),paint)
    hulls=model.part('Twin bows • hard chine')
    for s in (-1,1):
        hull(hulls,s,low)
    hulls.build()
    body=model.part('Mahogany cap • passenger saloon')
    platforms(body,low)
    saloon(body,low)
    body.build()
    pilot=model.part('Pilot house • forward rake')
    bridge(pilot,low)
    pilot.build()
    if low:
        trim=model.part('Distant rails and seats')
        for s in (-1,1):
            trim.box((s*2.152,4.019,-.613),(.075,.093,8.484),'rail')
            for z in (-4.48,.028,3.518):
                trim.box((s*2.151,3.501,z),(.068,1.041,.084),'rail')
            for z in (-.289,1.09,2.51):
                trim.box((s*1.317,3.713,z+.229),(1.229,.419,.174),'canvas')
        trim.build()
    else:
        for title,draw in [('Rails • port and starboard',railing),('Upper saloon • cedar benches',benches),
                           ('Flybridge • stern companionway',stairs)]:
            part=model.part(title)
            draw(part)
            part.build()
        for s in (-1,1):
            leaf=model.part('Boarding • '+('port' if s<0 else 'starboard'),1 if s<0 else 2)
            gate(leaf,s)
            leaf.build()
        sweep=model.part('Mast • aerial rotor',3)
        sweep.box((0,5.575,-4.964),(1.556,.156,.137),'white')
        for side in (-1,1):
            sweep.box((side*.663,5.575,-4.964),(.062,.163,.149),'frame')
        # Give the contrasting end caps their own proud surfaces.
        sweep.build()
    model.meta=dict(length=13.99,beam=4.67,sea=-.62,deck=.668,sundeck=2.995,
                    stairs=[[.668+step_up*(i+1),bottom_step-step_run*i] for i in range(step_count)],
                    seats=[[s*1.317+k*.293,3.456,z] for z in (-.289,1.09,2.51)
                           for s in (-1,1) for k in (-1,1)],
                    gate=4.878,travel=-1.312,mast=[0,5.575,-4.964])
    for ob in model.objects:
        for poly in ob.data.polygons:
            poly.use_smooth=False
    return model


def animate(model):
    for obj in model.objects:
        if obj['joint'] in (1,2):
            for frame,z in [(1,0),(12,0),(48,model.meta['travel']),(91,model.meta['travel']),(127,0)]:
                obj.location.y=-z
                obj.keyframe_insert('location',frame=frame)
        if obj['joint']==3:
            point=Vector(xyz(model.meta['mast']))
            for v in obj.data.vertices:
                v.co-=point
            obj.location=point
            for frame in (1,145):
                obj.rotation_euler.z=(frame-1)*TAU/72
                obj.keyframe_insert('rotation_euler',frame=frame)
            for curve in obj.animation_data.action.fcurves:
                for key in curve.keyframe_points:
                    key.interpolation='LINEAR'


def build():
    clear()
    models=[packet(low) for low in (False,True)]
    export(models,'studio-ferry.js')
    models[1].collection.hide_render=models[1].collection.hide_viewport=True
    animate(models[0])
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        key=mat.name.split(' / ')[-1]
        bs=mat.node_tree.nodes['Principled BSDF'].inputs
        if key in ('glass','sky','smoke'):
            bs['Roughness'].default_value=.109
            bs['Metallic'].default_value=.58
        if key in ('gel','frame','stripe','enamel','hull'):
            bs['Coat Weight'].default_value=.56
            bs['Coat Roughness'].default_value=.178
            bs['Roughness'].default_value=.355
        if key in ('red','green','lamp'):
            bs['Emission Color'].default_value=mat.diffuse_color
            bs['Emission Strength'].default_value=3.3
    scene=bpy.context.scene
    scene.frame_end=144
    scene.frame_set(1)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.region_3d.view_location=xyz((0,2.14,0))
            v.region_3d.view_distance=14.35
            v.region_3d.view_rotation=Vector(xyz((-.813,-.409,.587))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-ferry.blend'),compress=True)


if __name__=='__main__':
    build()
