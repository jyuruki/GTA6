"""Handheld items, chair, projector and traveling theater in game metres."""
from pathlib import Path
import math,os,sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from studio import Model,clear,export,linear,xyz,section,TAU,cos,sin
from mathutils import Vector

colors=dict(metal='#98a5a1',glint='#e6d8b8',silver='#c0c1ac',gold='#dfa655',sun='#ffd183',
    paper='#f7e8c8',buff='#d5ba8d',stamp='#ac473d',ink='#293132',type='#5c5350',
    slate='#364448',window='#5a878c',mint='#93c7b4',glass='#244b5a',black='#1e2428',
    green='#397875',wood='#8a4d31',edge='#c57b49',pink='#f28d88',pale='#ffc3ac',
    wax='#b64b38',red='#e36750',lead='#626868',sea='#416877',canvas='#e4d2a7',
    ochre='#c59a4d',sand='#de976e',twilight='#967586',hill='#676678',sky='#84aab5',
    oil='#363341',rope='#b28b5b',tin='#bb6454',jade='#98bd94',light='#fbe090')
parade={}
def model(name,offset):
    m=Model(name,offset,colors)
    parade[name]=m
    return m
def block(p,x,y,z,w,h,d,c):
    p.box((x,y,z),(w,h,d),c)
def panel(p,x,y,z,w,h,c,front=-1):
    p.face([(x+a*w/2,y+b*h/2,z)for a,b in [(-1,-1),(-1,1),(1,1),(1,-1)]],c,(0,0,front))
def disc(p,x,y,z,r,c,n=16,front=-1):
    p.face([(x+r*cos(i*TAU/n),y+r*sin(i*TAU/n),z)for i in range(n)],c,(0,0,front))
def wheel(p,x,y,z,r,w,c,n=16):
    p.pipe([(x,y,z-w/2),(x,y,z+w/2)],r,c,n)
def ring(p,x,y,z,r,inner,c,n=18):
    for j in range(n):
        p.face([(x+radius*cos(i*TAU/n),y+radius*sin(i*TAU/n),z)
                for i,radius in [(j,r),(j+1,r),(j+1,inner),(j,inner)]],c,(0,0,-1))
def moon(p,x,y,z,r,c,back,front=-1):
    # A crescent used as the bus company insignia and the ticket punch.
    disc(p,x,y,z,r,c,20,front)
    disc(p,x+.29*r,y+.22*r,z+front*.001,r*.78,back,18,front)
def chair_stamp(p,x,y,z,k,c):
    for a,b,w,h in [(-.38,.04,.12,1.64),(.32,-.43,.12,.7),(0,-.085,.94,.18),(-.05,.63,.68,.13),(.22,.28,.1,.71)]:
        panel(p,x+a*k,y+b*k,z,k*w,k*h,c)
def key(p):
    p.pipe([(.01+.036*cos(i*TAU/28),-.034+.036*sin(i*TAU/28),-.058) for i in range(29)],.004,'silver',6,False)
    wheel(p,.032,-.071,-.062,.021,.009,'gold')
    disc(p,.032,-.071,-.068,.007,'wood',10)
    block(p,.032,-.124,-.063,.016,.083,.008,'gold')
    for i,w in enumerate([.019,.009,.015]):
        block(p,.04+w/2,-.161+i*.012,-.063,w,.008,.008,'gold')
    panel(p,.028,-.123,-.068,.003,.068,'sun')
    p.loft([section(-.017,y,-.056,w,.009,12,power=.45) for y,w in [(-.15,.008),(-.133,.032),(-.082,.032),(-.065,.008)]],'stamp')
    panel(p,-.017,-.109,-.066,.045,.041,'sun')
    chair_stamp(p,-.017,-.11,-.067,.021,'wood')
    disc(p,-.017,-.078,-.066,.006,'gold',10)
def ticket(p):
    block(p,-.033,.044,-.058,.215,.107,.004,'pink')
    panel(p,-.033,.044,-.0607,.201,.096,'pale')
    panel(p,-.051,.044,-.061,.152,.086,'pink')
    panel(p,-.051,.067,-.062,.143,.011,'ink')
    chair_stamp(p,.049,.041,-.063,.038,'stamp')
    for j in range(10):
        panel(p,.032,.003+j*.009,-.062,.002,.005,'ink')
    for j in range(6):
        panel(p,-.085,.054-.007*j,-.062,.073-.007*(j%2),.003,'stamp')
    for j in range(17):
        a=-.117+j*.0084
        disc(p,a,.083,-.062,.0032,'ink',7)
    moon(p,-.011,.036,-.063,.021,'ink','pink')
    panel(p,-.051,.005,-.062,.143,.004,'ink')
def camera(p):
    block(p,-.069,.041,-.062,.241,.146,.093,'slate')
    for y in [-.023,.108]:block(p,-.069,y,-.064,.245,.016,.097,'metal')
    block(p,-.11,.13,-.066,.089,.029,.067,'metal')
    block(p,-.117,.132,-.101,.045,.019,.011,'glass')
    block(p,.022,.042,-.067,.048,.122,.114,'black')
    p.pipe([(.021,.111,-.074),(.021,.129,-.074)],[.022,.021],'silver',14)
    for z,r,w,c in [(-.121,.065,.025,'black'),(-.139,.059,.013,'silver'),(-.154,.057,.02,'lead'),(-.171,.056,.013,'metal')]:
        wheel(p,-.08,.043,z,r,w,c,24)
    for n,(r,c) in enumerate([(.049,'black'),(.039,'glass'),(.029,'window'),(.023,'ink')]):
        disc(p,-.08,.043,-.179-n*.001,r,c,24)
    disc(p,-.097,.067,-.184,.009,'mint',12)
    disc(p,-.015,.081,-.113,.008,'red',12)
def recorder(p):
    block(p,-.006,.011,-.056,.096,.176,.045,'slate')
    for x in [-.051,.039]:block(p,x,.011,-.056,.007,.177,.048,'metal')
    panel(p,-.006,.047,-.08,.073,.051,'mint')
    for i in range(7):panel(p,-.034+i*.009,.038,-.081,.006,.01+.005*(i%4),'green')
    for i in range(4):panel(p,-.024,.001-i*.009,-.081,.033,.004,'metal')
    wheel(p,.014,-.016,-.081,.015,.005,'black')
    disc(p,.014,-.016,-.085,.011,'red')
    for x in [-.031,.019]:
        p.pipe([(x,.098,-.055),(x,.149,-.055)],.019,'silver',10)
        for j in range(4):panel(p,x,.114+j*.008,-.075,.028,.003,'lead')
    panel(p,-.005,-.055,-.08,.072,.011,'black')
def reel(p):
    x,y,z=-.028,.054,-.078
    wheel(p,x,y,z+.014,.118,.021,'type',32)
    for n in range(3):ring(p,x,y,z+.002,.108-n*.01,.106-n*.01,'ink',28)
    ring(p,x,y,z,.131,.105,'metal',32)
    ring(p,x,y,z-.002,.042,.013,'silver',20)
    for j in range(6):
        a=j*TAU/6
        p.face([(x+r*cos(a)-w*sin(a),y+r*sin(a)+w*cos(a),z-.0025)
                for r,w in [(.036,.009),(.036,-.009),(.113,-.015),(.113,.015)]],'silver',(0,0,-1))
        disc(p,x+.117*cos(a),y+.117*sin(a),z-.0035,.004,'black',7)
    block(p,x+.085,y-.12,z-.002,.014,.10,.004,'ink')
    for j in range(6):panel(p,x+.085,y-.16+j*.013,z-.005,.009,.005,'buff')
def tape(p):
    block(p,-.014,.011,-.057,.17,.11,.036,'black')
    panel(p,-.014,.018,-.076,.151,.078,'paper')
    panel(p,-.014,.044,-.077,.14,.014,'stamp')
    for x in [-.055,.023]:
        disc(p,x,.011,-.079,.022,'ink')
        disc(p,x,.011,-.080,.012,'buff')
        disc(p,x,.011,-.081,.008,'slate')
    for x in [-.09,.062]:
        for y in [-.035,.055]:disc(p,x,y,-.077,.003,'silver',8)
    panel(p,-.014,-.03,-.078,.117,.011,'lead')
def letter(p):
    block(p,-.038,.028,-.062,.225,.133,.01,'buff')
    p.face([(-.149,.092,-.068),(.073,.092,-.068),(-.038,.007,-.068)],'paper',(0,0,-1))
    panel(p,.047,.065,-.069,.034,.038,'stamp')
    moon(p,.047,.065,-.07,.013,'sun','stamp')
    for i in range(3):panel(p,-.023,.013-i*.012,-.071,.068-i*.007,.003,'type')
    disc(p,-.108,.006,-.07,.022,'wax')
    chair_stamp(p,-.108,.006,-.071,.019,'sun')
def paper(p):
    block(p,-.062,.045,-.062,.36,.253,.027,'buff')
    panel(p,-.062,.046,-.077,.351,.239,'paper')
    panel(p,-.062,.127,-.078,.312,.036,'ink')
    for i in range(4):panel(p,-.174+.075*i,.126,-.079,.062-(i%3)*.012,.015,'canvas')
    panel(p,-.139,.026,-.078,.116,.103,'window')
    panel(p,-.139,.043,-.079,.084,.018,'buff')
    disc(p,-.112,.058,-.08,.01,'light')
    for row in range(7):
        for start in [-.022,.055]:panel(p,start,.083-row*.020,-.078,.061-(row%3)*.006,.006,'type')
def print_photo(p):
    block(p,-.036,.048,-.066,.245,.173,.009,'paper')
    panel(p,-.036,.052,-.072,.225,.142,'window')
    panel(p,-.036,.012,-.073,.216,.036,'slate')
    panel(p,-.036,.096,-.074,.216,.011,'ink')
    for k in range(4):
        x=-.119+.054*k
        panel(p,x,.062,-.074,.042,.052,'stamp' if k==3 else 'slate')
        panel(p,x,.062,-.075,.029,.038,'window' if k==3 else 'buff')
        panel(p,x,.062,-.076,.004,.039,'stamp' if k==3 else 'slate')
def tin(p):
    for y,w,h,d,c in [(.004,.221,.104,.136,'tin'),(.056,.229,.027,.141,'green'),(.071,.222,.008,.132,'sun')]:
        block(p,-.048,y,-.083,w,h,d,c)
    for y in [-.039,.028]:panel(p,-.048,y,-.152,.213,.005,'sun')
    block(p,-.046,.026,-.159,.044,.05,.012,'gold')
    disc(p,-.046,.025,-.166,.008,'ink')
    panel(p,-.046,.015,-.166,.005,.01,'ink')
    for x in [-.115,.019]:chair_stamp(p,x,-.004,-.154,.03,'paper')
def bowl(p):
    for a,b,c in [(-.056,.03,'green'),(-.033,.063,'mint'),(.004,.094,'paper'),(.01,.097,'green')]:
        p.pipe([(-.033,a,-.085),(-.033,a+.007,-.085)],b,c,22)
    p.loft([section(-.033,y,-.085,r,r,20) for y,r in [(-.051,.03),(-.025,.071),(.007,.096)]],'paper')
    p.oval((-.033,.016,-.085),(.088,.021,.088),'light',18,6)
    for i in range(26):
        a=i*2.399;r=.074*(i/27)**.5
        p.oval((-.033+cos(a)*r,.037-r*.2,-.085+sin(a)*r),(.008,.006,.006),['wood','stamp','red','jade'][i%4],6,3)

def chair(p):
    for x in [-.196,.196]:
        for z in [-.18,.18]:
            p.pipe([(x*1.13,.008,z*1.19),(x,.385,z),(x,.454,z)],[.013,.024,.021],'wood',10)
            p.pipe([(x*1.12,.03,z*1.18),(x*1.106,.069,z*1.16)],.016,'gold',10)
        p.pipe([(x,.452,.18),(x,.635,.19),(x,.81,.225),(x,.966,.24)],[.022,.016,.018,.021],'wood',10)
        p.oval((x,.969,.24),(.028,.036,.028),'edge',9,5)
        block(p,x,.39,0,.034,.074,.364,'wood')
    for z in [-.18,.18]:block(p,0,.389,z,.39,.072,.036,'wood')
    p.loft([section(0,y,0,r,r,20,power=.38) for y,r in [(.424,.209),(.44,.248),(.462,.254),(.474,.239)]],'edge')
    p.loft([section(0,y,-.013,r,r*.88,24,power=.62) for y,r in [(.474,.217),(.502,.218),(.516,.203),(.519,.16)]],'green')
    for x in [-.122,-.061,0,.061,.122]:
        p.pipe([(x,.46,.186),(x,.675,.188),(x,.868,.227)],[.013,.009,.012],'edge',8)
    block(p,0,.854,.232,.413,.055,.031,'wood')
    block(p,0,.918,.233,.41,.081,.035,'edge')
    block(p,0,.961,.234,.401,.014,.043,'gold')
    moon(p,0,.916,.214,.035,'sun','edge')
def projector(m):
    p=m.part('Walnut field desk • folding legs')
    for x in [-.324,.324]:
        for z in [-.179,.179]:
            p.pipe([(x*1.12,0,z*1.28),(x,.616,z)],[.02,.027],'lead')
        block(p,x,.24,0,.039,.041,.404,'lead')
    block(p,0,.64,0,.812,.065,.485,'wood')
    block(p,0,.68,0,.845,.023,.52,'edge')
    block(p,0,.726,0,.59,.069,.289,'ink')
    block(p,-.013,.926,0,.521,.364,.253,'green')
    for i in range(9):
        for side in [-1,1]:panel(p,-.187+i*.021,.94,.13*side,.013,.146,'black',side)
    for x in [.048,.16]:
        for side in [-1,1]:
            disc(p,x,.966,.134*side,.035,'gold',14,side)
            disc(p,x,.966,.137*side,.016,'black',12,side)
            panel(p,x,.855,.131*side,.06,.04,'light',side)
    for x,r,w,c in [(.265,.1,.09,'slate'),(.324,.081,.059,'silver'),(.384,.066,.071,'black'),(.426,.08,.02,'gold'),(.438,.063,.006,'paper')]:
        p.pipe([(x-w/2,.97,0),(x+w/2,.97,0)],r,c,16)
    for x in [-.23,.23]:
        p.pipe([(x*.59,1.035,0),(x,1.322,0)],.028,'ink')
        p.pipe([(x,1.322,-.134),(x,1.322,.134)],.026,'silver')
    p.build()
    for i,x in enumerate([-.23,.23]):
        p=m.part('Supply spindle' if i==0 else 'Take-up spindle',i+1)
        wheel(p,x,1.322,0,.174,.078,'type',24)
        wheel(p,x,1.322,0,.06,.128,'silver',18)
        for side in [-1,1]:
            z=side*.059
            ring(p,x,1.322,z,.201,.172,'metal',28)
            for j in range(6):
                a=j*TAU/6
                p.face([(x+u*cos(a)-v*sin(a),1.322+u*sin(a)+v*cos(a),z) for u,v in [(.049,.019),(.049,-.019),(.183,-.024),(.183,.024)]],'metal',(0,0,side))
            disc(p,x,1.322,z+side*.007,.028,'gold',12,side)
        p.build()

def stage(m,palace):
    p=m.part('Cast feet • brass poles')
    for x in [-1.48,1.48]:
        block(p,x,.103,0,.29,.076,.77,'lead')
        for z in [-.28,.28]:block(p,x,.041,z,.157,.082,.145,'ink')
        p.pipe([(x,.13,0),(x,.27,0),(x,2.20,0)],[.095,.065,.059],'slate',10)
        p.pipe([(x,.196,0),(x,.241,0)],.094,'gold',10)
    if palace:
        block(p,0,1.175,0,3.23,1.51,.16,'wood')
        block(p,0,1.953,.03,3.36,.17,.24,'edge')
        block(p,0,2.10,.01,3.09,.14,.20,'green')
        block(p,0,2.194,.01,2.68,.069,.18,'gold')
        for j in range(20):disc(p,-1.52+j*.16,1.954,.155,.035,'light',10,1)
        for i in range(4):
            x=-1.14+i*.76
            block(p,x,1.165,.096,.685,1.25,.075,'edge')
            block(p,x,1.155,.139,.555,1.09,.035,'slate')
            block(p,x,1.084,.186,.565,.048,.033,'rope')
            block(p,x,1.145,.186,.034,1.09,.031,'rope')
            block(p,x,1.804,.12,.68,.066,.11,'gold')
        block(p,0,.46,.045,3.34,.12,.24,'gold')
        p.build()
        for i,c in enumerate(['ochre','tin','window','jade']):
            p=m.part('Window '+str(i+1),i+1)
            x=-1.14+i*.76
            panel(p,x,1.155,.16,.551,1.087,c,1)
            disc(p,x+.098,1.521,.162,.097,'light',15,1)
            p.face([(x-.265,.638,.165),(x+.092,1.242,.165),(x+.267,.638,.165)],'green',(0,0,1))
            panel(p,x, .748,.168,.544,.246,'sea',1)
            for j in range(4):panel(p,x-.196+j*.126,.69+(j%2)*.104,.17,.079,.016,'paper',1)
            p.build()
    else:
        block(p,0,1.5,0,3.26,1.9,.11,'ink')
        block(p,0,1.50,.062,3.03,1.66,.018,'canvas')
        for a in [-1,1]:
            x=1.608*a
            block(p,x,1.499,0,.074,2.06,.148,'wood')
            p.oval((x,2.554,0),(.068,.094,.068),'gold',10,5)
            for j in range(12):disc(p,x,.624+j*.162,.077,.024,'light',8,1)
        for y in [.57,2.422]:
            block(p,0,y,.051,3.27,.07,.084,'edge')
            block(p,0,y,.094,3.14,.017,.014,'gold')
        p.build()
        p=m.part('Projected harbor',1)
        panel(p,0,1.5,.078,2.99,1.627,'sand',1)
        disc(p,1.036,1.984,.082,.19,'light',20,1)
        for x,peak,w,c in [(-.726,1.74,.766,'hill'),(.14,1.67,.745,'twilight'),(.694,1.79,.797,'lead')]:
            p.face([(x-w,1.143,.085),(x+.06,peak,.085),(x+w,1.143,.085)],c,(0,0,1))
        panel(p,0,.999,.089,2.98,.615,'sea',1)
        for i in range(15):panel(p,-1.366+i*.19,.797+(i%4)*.11,.091,.14,.019,'buff',1)
        p.build()
        p=m.part('Mae’s barge',2)
        p.face([(-1.025,1.33,.11),(1.05,1.33,.11),(.731,1.067,.11),(-.709,1.067,.11)],'type',(0,0,1))
        panel(p,0,1.53,.113,1.46,.40,'paper',1)
        panel(p,0,1.741,.116,1.649,.056,'ink',1)
        panel(p,0,1.31,.117,1.955,.026,'red',1)
        for i in range(4):
            x=-.53+i*.35
            panel(p,x,1.516,.119,.22,.21,'slate',1)
            panel(p,x,1.517,.121,.17,.166,'ochre',1)
        for x in [-.65,-.15,.35]:
            disc(p,x,1.376,.13,.047,'black',12,1)
            panel(p,x,1.278,.132,.064,.139,'ink',1)
        p.build()
def build():
    clear()
    for i,fn in enumerate([key,ticket,tin,bowl,tape,camera,reel,recorder,letter,paper,print_photo]):
        name='print' if fn==print_photo else fn.__name__
        m=model(name,((i%6-2.5)*.39,1.028-(i//6)*.41,-.458))
        p=m.part('Insert • '+name,17)
        fn(p)
        p.build()
    p=model('chair',(-1.63,0,-.26)).part('Seat seventeen')
    chair(p)
    p.build()
    projector(model('projector',(1.74,0,-.24)))
    stage(model('palace',(1.85,0,1.75)),True)
    stage(model('screen',(-1.85,0,1.75)),False)
    for m in parade.values():
        for o in m.objects:
            for poly in o.data.polygons:poly.use_smooth=False
        m.palette={c:colors[c] for c in sorted({mat.name.split(' / ')[1] for o in m.objects for mat in o.data.materials})}
    export(parade.values(),'studio-supper.js',20000)
    from actors import studio
    cam,orient=studio()
    scene=bpy.context.scene
    for k in ['screen','palace']:
        for o in parade[k].objects:o.rotation_euler.z=math.pi
    cam.location=xyz((0,2.916,-9.4))
    orient(cam,(0,1.26,.71))
    cam.data.type='ORTHO'
    cam.data.ortho_scale=7.6
    scene.render.resolution_x=1520
    scene.render.resolution_y=658
    scene.cycles.samples=int(os.getenv('SAMPLES',12))
    scene.render.resolution_percentage=100
    ground=bpy.data.objects.get('Backdrop')
    ground.location.z=-.01
    ground.scale.x=ground.scale.y=4
    ground.hide_set(True)
    for lamp in [o for o in scene.objects if o.type=='LIGHT']:
        lamp.data.energy*=3
        lamp.data.size*=2
        lamp.location*=1.7
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-supper.blend'),compress=True)
    if os.getenv('RENDER'):
        scene.render.filepath='/tmp/supper-stage.png'
        bpy.ops.render.render(write_still=True)
        cam.location=xyz((0,1.19,-3.76))
        orient(cam,(0,.827,-.48))
        cam.data.ortho_scale=2.51
        scene.render.resolution_y=634
        scene.render.filepath='/tmp/supper-hand.png'
        bpy.ops.render.render(write_still=True)

if __name__=='__main__':build()
