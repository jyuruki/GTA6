"""Pebble, the original rigged terrier for Three whistles."""
from math import sin,cos,pi
import bpy
from mathutils import Matrix
from pathlib import Path
import json
import subprocess
from skeleton import SPACE
from studio import Model,xyz,section

COLORS=dict(coat='#b5652d',rufous='#924924',ears='#683a23',tip='#3e2722',
            pepper='#673f33',mask='#b96531',flax='#e7a85c',cream='#f5e4bc',
            white='#fff1d8',pupil='#1e1716',iris='#733924',gloss='#fffadf',
            nose='#30272a',mouth='#42232b',rose='#eb7b7f',pad='#693e35',
            collar='#ce3436',piping='#f55947',gold='#efba55',inside='#ab6152')

# Each tuple is a name, parent index, head and tail in game coordinates.
def bones():
    data=[
        ('Chest',None,(0,.35,0),(0,.36,-.17)),
        ('Skull',0,(0,.44,-.205),(0,.45,-.42)),
        ('Ear.L',1,(-.112,.555,-.224),(-.184,.52,-.235)),
        ('Ear.R',1,(.112,.555,-.224),(.184,.52,-.235)),
        ('Wag',0,(0,.415,.229),(0,.54,.351))]
    for i in range(4):
        x=(-1 if i%2==0 else 1)*(.083 if i<2 else .09)
        z=-.179 if i<2 else .18
        front='Front' if i<2 else 'Hind'
        data.append((front+('.L' if i%2==0 else '.R'),0,(x,.332,z),(x,.17,z+(.018 if i<2 else .043))))
    for i in range(4):
        n,_,a,b=data[i+5]
        data.append((n+' paw',i+5,b,(a[0],.048,a[2])))
    data.append(('Pant',1,(0,.423,-.328),(0,.402,-.427)))
    for i in range(4):
        name,parent,_,(x,y,z)=data[9+i]
        data.append((name+' toes',9+i,(x,y,z),(x,.022,z-.064)))
    return data


def pup(low=False):
    m=Model('PebbleLo' if low else 'Pebble',(-1.78,0,1.27),COLORS)
    m.meta=dict(pivots=[b[2] for b in bones()],parents=[b[1] for b in bones()])
    n,k=(7,4) if low else (14,9)
    p=m.part('Rough coat')
    # Horizontal sections run along the spine. Wire coat dips at the waist.
    rings=[]
    for z,y,w,h in [(-.273,.342,.057,.074),(-.222,.342,.115,.134),(-.146,.324,.142,.153),
                    (-.043,.33,.131,.141),(.063,.349,.114,.111),(.172,.337,.123,.127),
                    (.230,.346,.107,.109),(.273,.351,.072,.082),(.296,.345,.027,.041)]:
        rings.append([(x,y-z1,z) for x,y1,z1 in section(0,0,0,w,h,n)])
    p.loft(rings,lambda j,i:'cream' if j<3 and round(n*.29)<=i<=int(n*.67) else
           'rufous' if j>5 else 'pepper' if j in (3,4,5) and min(i,n-1-i)<n*.2 else 'coat')
    p.pipe([(0,.31,-.156),(0,.414,-.19),(0,.49,-.224)],
           [(.115,.109),(.106,.090),(.091,.081)],'cream',n)
    if not low:
        for s in [-1,1]:
            for j in range(5):
                p.pipe([(s*(.028+.014*j),.376,-.239+j*.003),
                        (s*(.035+.015*j),.328,-.254+j*.002),
                        (s*(.05+.012*j),.291+.008*j,-.257+j*.003)],
                       [.026,.019,.001],'white' if j%2 else 'cream',5)
    p.build()
    p=m.part('Nylon collar and brass disk')
    p.pipe([(0,.37,-.187),(0,.402,-.202)],.122,'collar',n)
    if not low:
        p.pipe([(0,.398,-.20),(0,.402,-.202)],.1235,'piping',n)
        p.pipe([(0,.378,-.299),(0,.346,-.306)],.007,'gold',5)
    p.pipe([(0,.34,-.306),(0,.34,-.316)],.022,'gold',9)
    p.build()
    p=m.part('Brows, cheeks and muzzle',1)
    rings=[section(0,y,z,w,d,n,back) for y,z,w,d,back in [
        (.392,-.294,.073,.075,.079),(.43,-.279,.116,.102,.124),(.48,-.265,.143,.131,.135),
        (.533,-.268,.14,.118,.134),(.563,-.256,.133,.111,.129),(.591,-.252,.112,.094,.111),
        (.61,-.246,.085,.067,.093),(.622,-.244,.038,.031,.044)]]
    p.loft(rings,lambda j,i:'cream' if j==0 else 'rufous' if j in (2,3) and i in (1,2,n-3) else 'flax' if j>3 else 'coat')
    for s in (-1,1):
        p.oval((s*.039,.449,-.396),(.059,.048,.064),'cream',n,k,s*-.09)
        if not low:
            for j in range(3):
                p.pipe([(s*(.093+.012*j),.496+j*.013,-.327+j*.011),
                        (s*(.133+.013*j),.477+j*.014,-.316+j*.009),
                        (s*(.14+.014*j),.441+j*.015,-.296+j*.012)],
                       [.033,.024,.002],'flax' if j<1 else 'coat',5)
            p.oval((s*.068,.554,-.364),(.041,.019,.018),'flax',8,4,s*-.2)
            for j in range(3):
                p.oval((s*(.037+.014*j),.446-.009*(j%2),-.459+.005*j),(.003,.003,.003),'pad',5,3)
        p.oval((s*.069,.514,-.367),(.031,.035,.027),'tip',n,k)
        p.oval((s*.065,.515,-.375),(.026,.03,.025),'iris',n,k)
        p.oval((s*.062,.516,-.390),(.018,.022,.013),'pupil',n,k)
        p.oval((s*.054,.525,-.401),(.006,.006,.004),'gloss',6,3)
    p.oval((0,.473,-.448),(.045,.031,.031),'nose',n,k)
    if not low:
        for s in [-1,1]:
            p.oval((s*.021,.471,-.475),(.009,.006,.004),'pupil',8,4)
        p.oval((-.011,.488,-.470),(.011,.004,.004),'pepper',7,3)
        for i in range(-3,4):
            p.pipe([(i*.015,.565,-.344+abs(i)*.004),(i*.016+.003,.592,-.347+abs(i)*.004),
                    (i*.021+.008,.613+cos(i*3.8)*.014,-.345+abs(i)*.003)],
                   [.015,.012,.001],'flax' if i%2 else 'coat',5)
    p.build()
    p=m.part('Jaw and tongue',13)
    p.oval((0,.404,-.378),(.067,.028,.079),'cream',n,k)
    p.oval((0,.414,-.395),(.060,.021,.072),'mouth',n,k)
    p.oval((.004,.402,-.444),(.03,.012,.042),'rose',n,5)
    p.build()
    for j,s in enumerate((-1,1)):
        p=m.part('Folded ear',2+j)
        path=[(s*.084,.541,-.235),(s*.135,.6,-.237),(s*.177,.578,-.26),
              (s*.198,.526,-.279),(s*.186,.481,-.293)]
        p.pipe(path,[(.043,.038),(.044,.033),(.033,.029),(.022,.016),(.004,.004)],'ears',n,True,(0,0,-1))
        if not low:
            p.pipe([(s*.14,.593,-.27),(s*.171,.571,-.296),(s*.187,.527,-.306),(s*.184,.5,-.303)],
                   [.016,.015,.009,.002],'tip',7)
        p.build()
    p=m.part('White-tipped tail',4)
    p.pipe([(0,.405,.215),(0,.436,.289),(0,.47,.345),(0,.525,.372),(0,.599,.355)],
           [.039,.037,.033,.028,.012],'coat',n)
    p.pipe([(0,.518,.371),(0,.575,.371),(0,.619,.351),(0,.651,.322)],
           [.022,.025,.016,.002],'cream',n)
    p.build()
    for i in range(4):
        side=i%2*2-1
        name,parent,shoulder,knee=bones()[i+5]
        x,_,z=shoulder
        front=i<2
        p=m.part(name,5+i)
        p.pipe([(x*.93,.407,z),(x,.391,z),(x,.361,z),(x,.309,z+(-.004 if front else -.016)),
                (x,.28,z+(-.004 if front else -.024)),(x,.235,z+(-.002 if front else -.014)),knee],
               [.008,.037,.051 if front else .064,.06 if front else .075,
                .057 if front else .067,.045,.032],'coat' if front else 'rufous',n)
        p.oval(knee,(.034,.034,.034),'coat',n,4)
        p.build()
        p=m.part(name+' • socks',9+i)
        p.pipe([knee,(x,.105,z+.01),(x,.049,z)],[.032,.03,.029],'cream',n)
        p.build()
        p=m.part(name+' • pads and toes',14+i)
        p.oval((x,.036,z-.015),(.044,.034,.057),'cream',n,k)
        if not low:
            for j in [-1,0,1]:
                p.oval((x+j*.024,.024,z-.057+.009*abs(j)),(.017,.022,.025),'white',7,4)
            p.oval((x,.009,z-.015),(.036,.009,.036),'pad',7,3)
        p.build()
    return m


def rig(m):
    data=bpy.data.armatures.new('Pebble • terrier controls')
    obj=bpy.data.objects.new('Pebble • walk and wag',data)
    m.collection.objects.link(obj)
    obj.location=xyz(m.offset)
    data.display_type='STICK'
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.mode_set(mode='EDIT')
    joints=[]
    for i,(name,parent,a,b) in enumerate(bones()):
        joint=data.edit_bones.new(name)
        joint.head,joint.tail=xyz(a),xyz(b)
        if parent is not None:
            joint.parent=joints[parent]
        joints.append(joint)
    bpy.ops.object.mode_set(mode='OBJECT')
    for part in m.objects:
        group=part.vertex_groups.new(name=bones()[part['joint']][0])
        group.add(list(range(len(part.data.vertices))),1,'REPLACE')
        mod=part.modifiers.new('Terrier controls','ARMATURE')
        mod.object=obj
        part.parent=obj
        part.location=(0,0,0)
    path=Path(__file__).with_name('terrier-motion.mjs')
    frames=json.loads(subprocess.check_output(['node',str(path),json.dumps(m.meta)]))
    C=SPACE.to_4x4()
    for frame,values in enumerate(frames,1):
        world={}
        for i,(name,parent,a,b) in enumerate(bones()):
            pos=values[i]
            transform=Matrix([pos[0:4],pos[4:8],pos[8:12],[0,0,0,1]])
            rest=data.bones[name].matrix_local
            world[i]=C @ transform @ C.inverted() @ rest
            basis=rest.inverted()
            if parent is not None:
                basis=basis @ data.bones[bones()[parent][0]].matrix_local @ world[parent].inverted()
            location,rotation,_=(basis @ world[i]).decompose()
            bone=obj.pose.bones[name]
            if frame>1 and bone.rotation_quaternion.dot(rotation)<0:
                rotation.negate()
            bone.location, bone.rotation_quaternion=location,rotation
            for field in ('location','rotation_quaternion'):
                bone.keyframe_insert(field,frame=frame,group=name)
    obj.animation_data.action.name='Pebble • trotting'
    bpy.context.scene.frame_start=1
    bpy.context.scene.frame_end=48
    bpy.context.scene.frame_set(1)
