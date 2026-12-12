"""Editable neighborhood activity sets. One collection per prop."""
import os
from math import sin,cos,pi
from pathlib import Path
import sys

import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import clear,xyz,section,TAU,Model,export
from terrier import pup,rig
from contact import bake

palette=dict(day='#ede5cd',teal='#276664',green='#143e45',tag='#f09164',
             gold='#efbc57',metal='#bcc6bc',charcoal='#313034',rubber='#1f2228',
             wood='#915035',top='#e3ae70',warm='#ce8259',light='#ffce7f',
             shade='#16323e',line='#eddfc6',cream='#fff1dd',pink='#eb8f92',
             berry='#cc4854',leaf='#57975f',glass='#8ca4a7',coast='#559d9d',
             water='#509eae',blue='#335583',dusk='#ad6284',sun='#feb676',sugar='#fff9f7')


def ring(p,y,r,t,col,n=16,x=0,z=0):
    path=[(x+r*cos(i*TAU/n),y,z+r*sin(i*TAU/n)) for i in range(n+1)]
    p.pipe(path,t,col,5,False,(0,1,0))


def drum():
    m=Model('Conga',(-.36,0,-.30),palette)
    p=m.part('Staved oak shell')
    profile=[(.002,.103),(.045,.115),(.16,.13),(.43,.182),
             (.57,.188),(.656,.174),(.74,.154),(.77,.156)]
    p.loft([section(0,y,0,r,r,20) for y,r in profile],
        lambda j,i:['wood','warm','wood','berry','wood'][i%5])
    p.build()
    p=m.part('Counterhoop, tension rods and skin')
    p.pipe([(0,.766,0),(0,.789,0)],.157,'day',22)
    ring(p,.728,.162,.015,'metal',20)
    ring(p,.064,.119,.01,'rubber')
    for i in range(5):
        x,z=cos(i*TAU/5),sin(i*TAU/5)
        p.pipe([(.185*x,.56,.185*z),(.194*x,.585,.194*z),(.171*x,.732,.171*z)],.008,'metal',6)
        p.pipe([(.186*x,.57,.186*z),(.192*x,.611,.192*z)],.014,'gold',7)
    p.build()
    # Padded street stand brings the center of the skin to palm height.
    for o in m.objects:
        for v in o.data.vertices:
            v.co.z+=.112
    p=m.part('Low tripod and rubber feet')
    for k in range(3):
        x,z=cos(TAU*k/3),sin(TAU*k/3)
        p.pipe([(.155*x,.016,.155*z),(.087*x,.121,.087*z),(.094*x,.229,.094*z)],.013,'metal',7)
        p.pipe([(.155*x,.004,.155*z),(.149*x,.027,.149*z)],.021,'rubber',7)
    ring(p,.117,.105,.014,'rubber')
    p.build()
    return m


def case():
    m=Model('Weekend',(-1.1,0,-.36),palette)
    p=m.part('Sewn canvas and piping')
    p.loft([section(0,y,0,w,d,16,power=.29) for y,w,d in [
        (.055,.167,.094),(.072,.209,.114),(.103,.223,.12),
        (.541,.223,.12),(.587,.213,.115),(.613,.181,.091)]],
        lambda j,i:'green' if j==0 else 'teal')
    for sign in (-1,1):
        p.pipe([(sign*.152,.051,-.076),(sign*.152,.051,-.026)],.047,'rubber',9)
        p.pipe([(sign*.152,.051,.04),(sign*.152,.051,.085)],.047,'rubber',9)
        p.box((sign*.124,.34,-.119),(.027,.476,.015),'green')
        p.box((sign*.124,.34,.117),(.027,.476,.015),'green')
        p.box((sign*.124,.464,-.133),(.036,.043,.014),'gold')
        p.pipe([(sign*.083,.6,.062),(sign*.083,.879,.062)],.014,'metal')
    p.pipe([(-.1,.877,.063),(.10,.877,.063)],.018,'charcoal',8)
    p.build()
    p=m.part('Ribbon and claim slip')
    p.pipe([(-.034,.875,.063),(-.082,.814,.0),(-.077,.766,-.054)],(.026,.012),'tag',7)
    p.pipe([(-.034,.875,.063),(.034,.828,.034),(.091,.789,.002)],(.022,.012),'tag',6)
    p.oval((-.038,.89,.061),(.042,.03,.023),'tag')
    p.box((0,.368,-.13),(.166,.146,.017),'tag')
    p.box((0,.368,-.141),(.117,.096,.008),'cream')
    for j in range(3):
        p.box((0,.39-j*.024,-.147),(.08-j*.012,.008,.006),'shade')
    p.build()
    return m


def light():
    m=Model('Lantern',(.37,0,-.41),palette)
    p=m.part('Bamboo hoop and reed foot')
    p.pipe([(0,.005,0),(0,.073,0),(0,.118,0)],[.18,.145,.06],'green',12)
    p.pipe([(0,.113,0),(0,.718,0)],.032,'wood',9)
    for j in range(4):
        y=.23+j*.042
        ring(p,y,.036,.009,'gold',8)
    p.build()
    p=m.part('Pleated paper and ribs')
    p.loft([section(0,.685+j*.047,0,.127+sin(pi*j/10)*.103,.127+sin(pi*j/10)*.103,16)
        for j in range(11)],lambda j,i:'light' if i%4 else 'tag')
    for j in range(0,11,2):
        ring(p,.685+j*.047,.127+sin(pi*j/10)*.103,.008,'tag')
    p.pipe([(0,1.154,0),(0,1.197,0),(0,1.21,0)],[.122,.09,.04],'green',12)
    p.pipe([(.076*cos(pi*j/10),1.205+.126*sin(pi*j/10),0) for j in range(11)],.008,'metal',6)
    p.build()
    return m


def cake():
    m=Model('Cake',(-.69,.784,.78),palette)
    p=m.part('Enamel pedestal and plate')
    p.pipe([(0,.003,0),(0,.016,0),(0,.033,0)],[.213,.225,.231],'day',22)
    ring(p,.032,.227,.008,'gold',22)
    p.build()
    for j,(y,r) in enumerate([(.034,.183),(.169,.128),(.287,.076)]):
        p=m.part('Vanilla sponge '+str(j+1),j)
        h=[.134,.118,.099][j]
        p.loft([section(0,y+rise,0,r*ratio,r*ratio,20) for rise,ratio in
            [(0,.93),(.011,1),(.035,1),(h-.014,1),(h,.94)]],
            lambda k,i:'pink' if k==1 else 'sugar')
        ring(p,y+.022,r,.007,'berry',20)
        for i in range(8-j*2):
            a=i*TAU/(8-j*2)+j*.16
            x,z=cos(a)*r*.86,sin(a)*r*.86
            p.oval((x,y+h+.005,z),(.021,.021,.021),'berry' if i%2==0 else 'pink',7,4)
            p.oval((x+.015,y+h+.012,z+.006),(.019,.008,.011),'leaf',5,3,.44)
        p.build()
    p=m.part('Strawberry topper',2)
    p.oval((0,.412,0),(.033,.036,.033),'berry',10,5)
    p.oval((.012,.448,0),(.022,.009,.015),'leaf',6,3,.33)
    p.build()
    return m


def cart():
    m=Model('PastryCart',(1.59,0,-.47),palette)
    p=m.part('Mint enamel bakery trolley')
    p.box((0,.526,0),(1.09,.51,.587),'teal')
    p.box((0,.81,0),(1.215,.072,.682),'cream')
    for side in [-1,1]:
        p.box((0,.535,side*.295),(.865,.328,.011),'day')
        p.box((0,.535,side*.306),(.817,.279,.012),'green')
        p.pipe([(0,.535,side*.306),(0,.535,side*.324)],.102,'gold',15)
        p.pipe([(0,.535,side*.315),(0,.535,side*.335)],.085,'teal',15)
        p.box((0,.54,side*.339),(.087,.015,.013),'day')
        for x in [-.47,.47]:
            p.pipe([(x,.206,.25*side),(x,.206,.31*side)],.196,'charcoal',15)
            p.pipe([(x,.206,.309*side),(x,.206,.318*side)],.136,'cream',15)
            p.pipe([(x,.206,.319*side),(x,.206,.346*side)],.041,'metal',8)
    p.pipe([(.51,.67,-.213),(.86,.778,-.213),(.88,.795,-.15),
            (.88,.795,.15),(.86,.778,.213),(.51,.67,.213)],.021,'gold',8)
    for j in range(9):
        x=-.64+j*.16
        p.box((x,1.79,0),(.16,.064,.877),'pink' if j%2 else 'sugar')
        for s in [-1,1]:
            p.box((x,1.707,s*.424),(.16,.135,.028),'berry' if j%2 else 'cream')
            p.pipe([(x,1.65,s*.416),(x,1.65,s*.441)],.077,'berry' if j%2 else 'cream',10)
    for side in [-1,1]:
        p.pipe([(side*.527,.83,.273),(side*.527,1.81,.273)],.023,'gold',8)
    p.build()
    return m


def table():
    m=Model('GardenTable',(-.69,0,.78),palette)
    p=m.part('Enamel bistro table')
    p.pipe([(0,.733,0),(0,.762,0),(0,.783,0)],[.487,.505,.49],'day',28)
    ring(p,.751,.495,.009,'gold',28)
    p.pipe([(0,.069,0),(0,.146,0),(0,.68,0),(0,.74,0)],[.091,.053,.042,.117],'green',12)
    for j in range(4):
        x,z=cos(TAU*j/4),sin(TAU*j/4)
        p.pipe([(.379*x,.014,.379*z),(.361*x,.064,.361*z),(.16*x,.083,.16*z),(0,.129,0)],
               [.019,.026,.03,.035],'green',8)
    p.build()
    p=m.part('Bud vase and bougainvillea')
    x,z=.355,.039
    p.loft([section(x,y,z,r,r,12) for y,r in [(.783,.044),(.797,.068),(.875,.057),(.93,.031),(.944,.038)]],'teal')
    for j in range(5):
        a=TAU*j/5
        end=(x+.073*cos(a),1.051+.055*cos(a*2),z+.073*sin(a))
        p.pipe([(x,.934,z),end],.004,'leaf',5)
        p.oval(end,(.048,.039,.044),'berry' if j%2 else 'pink',7,4)
    p.build()
    return m


def flag():
    m=Model('CourseFlag',(2.54,0,-.6),palette)
    p=m.part('Recycled rubber ballast and fiberglass spar')
    p.pipe([(0,.006,0),(0,.055,0),(0,.076,0)],[.174,.159,.101],'charcoal',10)
    p.pipe([(0,.076,0),(0,1.469,0)],[.018,.011],'metal',6)
    p.oval((0,1.465,0),(.026,.031,.026),'gold',7,3)
    p.build()
    p=m.part('Double-sided silk pennant')
    for k in range(6):
        def v(i,top):
            return (.36*i/6,1.433 if top else 1.005+.174*i/6,.061*sin(i*.8))
        face=[v(k,True),v(k,False),v(k+1,False),v(k+1,True)]
        p.face(face,'tag' if k!=1 else 'line')
        p.face([(x,y,z-.002) for x,y,z in face[::-1]],'tag' if k!=1 else 'line')
    p.build()
    return m


def cone():
    m=Model('Cone',(-.11,0,.81),palette)
    p=m.part('Race marker')
    p.box((0,.021,0),(.294,.042,.294),'charcoal')
    p.loft([section(0,y,0,r,r,10) for y,r in [(.038,.123),(.129,.096),(.207,.073),
        (.281,.051),(.329,.038),(.395,.024)]],lambda j,i:'tag' if j%2==0 else 'line')
    p.build()
    return m


def board():
    m=Model('PitchBoard',(.64,0,.79),palette)
    p=m.part('Raised board with cut-out and reveal')
    # Cut the round opening into the inclined plane, including its inner wall.
    def v(x,z,h=0):
        return (x,.201-z*.164+h,z)
    for j in range(32):
        def pt(k,ring,depth=0):
            x,z=cos(k*TAU/32),sin(k*TAU/32)
            r=ring or .24/max(abs(x),abs(z))
            return v(r*x,r*z-.32,depth)
        for r,t,col in [(.106,.14,'line'),(.14,.176,'tag'),(.176,None,'top')]:
            p.face([pt(j,r),pt(j+1,r),pt(j+1,t),pt(j,t)],col,(0,1,0))
        p.face([pt(j,.106),pt(j,.106,-.038),pt(j+1,.106,-.038),pt(j+1,.106)],'wood',
               (-cos((j+.5)*TAU/32),0,-sin((j+.5)*TAU/32)))
    for x,X,z,Z,col in [(-.36,-.24,-.61,.61,'teal'),(.24,.36,-.61,.61,'teal'),
                    (-.24,.24,-.61,-.56,'top'),(-.24,.24,-.08,.39,'top'),
                    (-.24,.24,.39,.435,'tag'),(-.24,.24,.435,.61,'top')]:
        p.face([v(x,z),v(X,z),v(X,Z),v(x,Z)],col,(0,1,0))
    for side in [-1,1]:
        p.box((side*.289,.135,-.54),(.064,.27,.063),'wood')
        p.box((side*.289,.046,.52),(.064,.092,.063),'wood')
        p.face([v(.36*side,-.61),v(.36*side,.61),v(.36*side,.61,-.043),v(.36*side,-.61,-.043)],
               'green',(side,0,0))
        p.face([v(-.36,.61*side),v(.36,.61*side),v(.36,.61*side,-.043),v(-.36,.61*side,-.043)],
               'green',(0,0,side))
    p.build()
    return m


def bag():
    m=Model('Beanbag',(.96,.22,.83),palette)
    p=m.part('Seamed duck cloth')
    p.loft([section(0,y,0,r,r,12,power=.33) for y,r in
        [(-.038,.043),(-.024,.071),(-.003,.083),(.004,.083),(.025,.07),(.038,.041)]],
        lambda j,i:'cream' if j==2 else 'tag')
    p.build()
    return m


def print_edition(index):
    m=Model(['Afterglow','CloudSail','SugarPines'][index],(1.41+.49*index,0,.805),palette)
    p=m.part('Cotton mounting board')
    outer=[(-.22,-.176),(.22,-.176),(.22,.176),(-.22,.176)]
    inner=[(-.193,-.136),(.193,-.136),(.193,.136),(-.193,.136)]
    bottom=[(x,-.007,z) for x,z in outer]
    border=[(x,.009,z) for x,z in outer]
    p.loft([bottom,border], 'cream',caps=False)
    p.face(bottom,'cream',(0,-1,0))
    p.loft([border,[(x,.009,z) for x,z in inner]],'cream',caps=False)
    # Hand-cut color planes in the sky, water and silhouette. Each band is
    # continuous across the card so far views do not shimmer over underpaint.
    if index==0:
        def shore(x):return .005
        line=[-.193+i*.386/24 for i in range(25)]
        col=['dusk','water','sun','coast']
    elif index==1:
        def shore(x):return .01
        def hill(x):return -.018-max(0,1-abs(x-.01)*12)*.109
        line=[-.193,-.088,.01,.095,.193]
        col=['water','water','cream','blue']
    else:
        def shore(x):return .043+.017*cos(38*x)
        def hill(x):return max(-.118,-.057+abs(x+.07)*.76-.069) if x<.03 else abs(x-.083)*.82-.069
        line=[-.193,-.166,-.111,-.07,-.01,.03,.083,.156,.193]
        col=['green','coast','blue','sun']
    def row(x):
        if index==0:
            r=max(0,.051**2-(x-.045)**2)**.5
            return [.136,shore(x),-.061+r,-.061-r,-.136]
        return [.136,shore(x),hill(x),-.136]
    for x,X in zip(line,line[1:]):
        a,b=row(x),row(X)
        for j in range(len(a)-1):
            c=col[j if index==0 or j<2 else 3]
            if index==1 and j==1:c='cream' if X>-.088 and x<.095 else 'blue'
            p.face([(x,.009,a[j]),(X,.009,b[j]),(X,.009,b[j+1]),(x,.009,a[j+1])],c,(0,1,0))
    p.build()
    return m


def build():
    clear()
    models=[pup(),pup(True),drum(),case(),light(),cake(),cart(),table(),flag(),cone(),board(),bag()]
    models.extend(print_edition(i) for i in range(3))
    for m in models:
        if m.key in ['Pebble','Cake','PastryCart','GardenTable','Weekend','Conga']:bake(m)
    export(models,'studio-corners.js')
    models[1].collection.hide_render=models[1].collection.hide_viewport=True
    rig(models[0])
    for m in models[2:]:
        for o in m.objects:
            for p in o.data.polygons:p.use_smooth=False
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO';v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((.27,.61,.17))
            v.region_3d.view_distance=6.2
            v.region_3d.view_rotation=Vector(xyz((-.32,-.7,-1))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-corners.blend'),compress=True)


if __name__=='__main__':
    build()
