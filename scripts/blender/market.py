"""Bayline market and apartment cookware. Props are upright, in metres."""
from math import cos, sin, pi
from pathlib import Path
import sys
import os

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import TAU, Model, clear, export, section, xyz


models = []


def prop(key, title, place=None):
    n = len(models)
    if place is None:
        place = ((n % 7 - 3)*.31, 0, (n//7-1)*.36)
    model = Model(key, place, {})
    models.append(model)
    return model.part(title)


def turn(p, shape, color, n=14, x=0, z=0, power=1):
    rings = [section(x, y, z, r, depth[0] if depth else r, n, power=power) for y, r, *depth in shape]
    p.loft(rings, color)


def leaf(p, x, y, z, a, length, color='#639454'):
    def point(dx, dy, dz):
        return (x+length*(dx*cos(a)-dz*sin(a)), y+dy*length, z+length*(dx*sin(a)+dz*cos(a)))
    root, mid, tip = point(0,0,0), point(.43,.22,0), point(1,.24,0)
    for sign in (-1,1):
        edge = point(.39,.096,.24*sign)
        p.face([root,edge,mid], color, (0,1,0))
        p.face([mid,edge,tip], color, (0,1,0))


def produce():
    # The first market aisle. Silhouettes and accent colours are distinct
    # enough to identify the produce from the other side of the room.
    p=prop('avocado','Hass avocado')
    turn(p,[(.001,.017),(.01,.031),(.034,.045),(.063,.041),(.103,.027),(.125,.018),(.132,.009)],
         lambda j,i:['#3f5926','#56672a','#546e2e','#6d7e36'][(j+i//4)%4],12)
    p.pipe([(0,.13,0),(.004,.143,0)],[.006,.004],'#644d31')
    leaf(p,.002,.138,0,2.61,.046)
    p.build()
    for key, title, size, color in [('orange','Sweet grove orange',.051,'#f79824'),
                                      ('lime','Key lime',.035,'#98bc3e')]:
        p=prop(key,title)
        r=size
        p.oval((0,r,0),(r,r,r*.97),color,12,7)
        p.pipe([(0,r*1.94,0),(.004,2.17*r,0)],[.004,.003],'#607438')
        leaf(p,.002,2.08*r,0,.5,r*1.14,'#588144')
        leaf(p,.002,2.10*r,0,3,r*.8,'#5e9c46')
        p.build()
    p=prop('tomato','Cluster tomato')
    turn(p,[(.002,.021),(.013,.04),(.034,.052),(.056,.049),(.075,.037),(.079,.021),(.073,.006)],
         lambda j,i:'#bd3729' if j<2 else '#ec4a2d',14)
    for i in range(6):
        leaf(p,0,.074,0,i*TAU/6,.035,'#62803b')
    p.pipe([(0,.073,0),(-.004,.096,.006)],[.005,.003],'#517331')
    p.build()
    p=prop('onion','Red onion')
    turn(p,[(.001,.013),(.01,.028),(.034,.045),(.055,.044),(.075,.029),(.089,.012),(.099,.008)],
         lambda j,i:['#873059','#b04c72','#ae395d','#ad507c'][i%4],16)
    p.pipe([(0,.095,0),(.002,.11,0),(-.006,.118,.002)],[.008,.004,.001],'#cc936e')
    p.build()
    p=prop('pepper','Sweet bell pepper')
    rings=[]
    for y,w in [(.001,.019),(.009,.032),(.032,.038),(.08,.046),(.103,.042),(.112,.025),(.102,.008)]:
        rings.append([(x*(1+.081*cos(i*pi*.4)),y,z*(1+.081*cos(i*pi*.4))) for i,(x,y,z) in
                      enumerate(section(0,y,0,w,w,20))])
    p.loft(rings,lambda j,i:'#d4671a' if j<2 else '#f7a62a' if i%5 else '#ea8c1d')
    p.pipe([(0,.098,0),(0,.12,0),(-.008,.132,0),(-.019,.139,.004)],[.014,.008,.006,.005],'#729143')
    p.build()
    p=prop('garlic','Garlic bulb')
    for i in range(7):
        x=.019*cos(i*TAU/7)
        z=.019*sin(i*TAU/7)
        p.pipe([(x*.76,.004,z*.76),(x,.023,z),(x*.93,.042,z*.93),(x*.39,.059,z*.39)],
               [.007,.016,.014,.006],['#eee2c8','#f7e0cd','#e3cbbb'][i%3],7)
    p.pipe([(0,.029,0),(0,.062,0),(.005,.084,0)],[.017,.009,.004],'#eddac0')
    p.build()
    p=prop('mushroom','Brown beech mushrooms')
    for x,z,s in [(-.031,.016,1),(.029,-.005,.82),(-.021,-.036,.54)]:
        turn(p,[(0,.012*s),(.016*s,.015*s),(.045*s,.011*s)],'#f1dfc9',8,x,z)
        turn(p,[(.036*s,.027*s),(.045*s,.032*s),(.06*s,.025*s),(.069*s,.011*s)],
             lambda j,i:['#996644','#b9835a','#d49b65'][j],10,x,z)
    p.build()


def wrap(p,x,y,z,w,h,colors):
    # A framed ingredient label and a simplified sprouting-leaf emblem.
    a,b,c=colors
    p.box((x,y,z),(w,h,.0014),a)
    for side in (-1,1):
        p.box((x,y+side*h*.398,z-.001),(w*.9,h*.044,.0014),b)
    p.oval((x,y+.049*h,z-.0015),(w*.231,h*.217,.0018),b,10,4)
    p.oval((x-w*.066,y+.066*h,z-.0033),(w*.08,h*.124,.0015),c,7,4,.46)
    p.oval((x+w*.066,y+.048*h,z-.0033),(w*.07,h*.091,.0015),c,7,4,-.65)
    p.box((x,y-.241*h,z-.001),(w*.58,h*.06,.001),b)


def pantry():
    cream='#f3dfb4'
    for key,title,colors in [
            ('rice','Rice paper sack',('#367662',cream,'#77844a')),
            ('pasta','Penne rigate',('#2d4d76','#f4cf6e','#a44032'))]:
        p=prop(key,title)
        turn(p,[(.001,.056,.023),(.015,.069,.036),(.122,.066,.034),(.18,.059,.021),
                (.198,.064,.005),(.207,.063,.003)],lambda j,i:colors[0] if j in [0,3] else cream,
             n=12,power=.41)
        wrap(p,0,.074,-.037,.089,.083,colors)
        p.build()
    for key,title,colors in [
            ('beans','Black bean tin',('#a43e2e',cream,'#75473f')),
            ('coconut','Coconut milk',('#298989','#fcf2cc','#23745b'))]:
        p=prop(key,title)
        turn(p,[(0,.032),(.003,.038),(.007,.037),(.01,.036),(.018,.036),(.095,.036),
                (.107,.036),(.11,.038),(.113,.037),(.114,.032)],
             lambda j,i:colors[0] if j==4 else cream if j in (3,5) else '#a9a895',14)
        p.oval((0,.114,.01),(.007,.001,.012),'#757d79',9,3)
        wrap(p,0,.056,-.0367,.043,.057,colors)
        p.build()
    p=prop('bread','Scored country loaf')
    turn(p,[(0,.101,.046),(.017,.138,.061),(.05,.136,.059),(.074,.11,.047),(.091,.063,.025),(.093,.024,.012)],
         lambda j,i:['#a2612b','#c77c35','#df9b4a','#df9747','#e9a85d'][j],16)
    for i in range(-2,3):
        x=i*.042
        y=.096-.015*abs(i/2)**2
        p.pipe([(x-.012,y-.023,-.041),(x,y,0),(x+.012,y-.014,.036)],
               [.002,.007,.002],'#f7d197',7)
    p.build()
    p=prop('tortilla','Stack of corn tortillas')
    for n in range(6):
        y=.007*n
        turn(p,[(y,.083),(y+.003,.087),(y+.007,.083)],lambda j,i:['#d2954c','#f3ce8c'][j],
             14,.001*sin(n))
    for i in range(12):
        r=.012+.005*i
        p.oval((r*cos(i*2.6),.042,r*sin(i*2.6)),(.009,.001,.004),'#c48a49',6,3)
    p.build()


def chiller():
    p=prop('milk','Gable top milk carton')
    p.box((0,.087,0),(.094,.174,.094),'#f4f1df')
    p.box((0,.019,0),(.095,.024,.095),'#497f9a')
    p.loft([[(x,y,z) for x,z in [(-.047,-w),(.047,-w),(.047,w),(-.047,w)]]
            for y,w in [(.174,.047),(.21,.004),(.223,.004)]],'#4f91ad')
    p.pipe([(.021,.191,-.021),(.021,.202,-.034)],.013,'#eeebd2',10)
    wrap(p,0,.101,-.048,.066,.097,('#4574a1','#fbf3dd','#b76047'))
    p.build()
    p=prop('eggs','Half-dozen island eggs')
    turn(p,[(.001,.069,.044),(.029,.087,.06),(.035,.088,.06),(.038,.084,.056)],
         lambda j,i:'#bda880' if j==0 else '#d3c4a3',12,power=.38)
    for x in (-.052,0,.052):
        for j,z in enumerate((-.024,.024)):
            p.oval((x,.046,z),(.023,.032,.023),['#edd2ac','#e6b78e'][j],9,6,.08)
    p.build()
    p=prop('cheese','Aged white cheddar')
    corners=[(-.073,-.039),(.07,-.039),(.07,.045)]
    p.loft([[(x,y,z) for x,z in corners] for y in (0,.058)],'#ffe1a3')
    p.box((.0695,.029,.003),(.006,.061,.086),'#db8137')
    for x,y,r in [(-.044,.023,.009),(-.014,.043,.011),(.018,.022,.006),(.039,.029,.013)]:
        p.oval((x,y,-.039),(r,.78*r,.001),'#e2a458',9,4)
    p.build()
    p=prop('yogurt','Farmhouse yogurt')
    turn(p,[(0,.028),(.015,.03),(.02,.031),(.082,.041),(.09,.041),(.092,.045),(.096,.045)],
         lambda j,i:'#407273' if j>=4 else '#e9dfcc',14)
    wrap(p,0,.052,-.040,.046,.054,('#476f68','#f1e7c5','#a06748'))
    p.build()


def counter():
    for key,title in [('chicken','Chicken fillets'),('shrimp','Gulf shrimp'),('snapper','Snapper fillet')]:
        p=prop(key,title)
        turn(p,[(.001,.089,.054),(.024,.102,.068),(.03,.103,.068),(.031,.097,.062),(.025,.086,.051)],
             lambda j,i:['#254057','#31707d','#e1ba65','#233948'][j],16,power=.46)
        if key=='chicken':
            for side in (-1,1):
                p.pipe([(-.077,.042,.02*side),(-.042,.049,.026*side),(.026,.047,.027*side),(.068,.044,.022*side)],
                       [(.007,.006),(.023,.021),(.021,.018),(.004,.004)],'#e4a18d',10,True,(0,0,1))
        if key=='shrimp':
            for i in range(3):
                x=(i-1)*.052
                path=[(x+.02*cos(.9+j*.66),.041,-.009+.032*sin(.9+j*.66)) for j in range(8)]
                p.pipe(path,[.008,.012,.013,.013,.011,.009,.006,.003],'#fb9c77',8)
                p.oval((path[-1][0],.042,path[-1][2]+.004),(.011,.004,.013),'#ca5b3a',8,3)
                for k in (1,3,5):
                    px,y,z=path[k]
                    p.oval((px,y+.010,z),(.008,.003,.004),'#ffe3cc',5,3)
        if key=='snapper':
            p.pipe([(-.08,.031,0),(-.039,.044,0),(.015,.042,0),(.066,.037,0),(.084,.033,0)],
                   [(.014,.006),(.043,.021),(.036,.021),(.021,.009),(.012,.006)],'#e77657',12,True,(0,0,1))
            for j in range(4):
                x=-.056+j*.027
                h=.066-.004*abs(j-1)
                p.pipe([(x,h-.011,-.024),(x+.014,h,0),(x,h-.011,.024)],.002,'#ffc39c',5)
        p.build()


def fixtures():
    p=prop('Basket','Open market basket',(-.71,0,.89))
    turn(p,[(0,.172,.109),(.021,.181,.119)],'#438473',16,power=.39)
    for side in (-1,1):
        for j in range(12):
            x=(j/11-.5)*.297
            p.pipe([(x,.014,side*.113),(x,.206,side*.146)],(.007,.013),'#549889',5)
        for j in range(7):
            z=(j/6-.5)*.178
            p.pipe([(side*.176,.014,z),(side*.207,.205,z)],(.009,.012),'#428676',5)
    p.loft([section(0,y,0,w,d,20,power=.36) for y,w,d in
            [(.175,.207,.147),(.202,.214,.151),(.207,.204,.139),(.176,.198,.135)]],
           lambda j,i:['#22675f','#82bd9e','#22675f'][j],False)
    for side in (-1,1):
        p.pipe([(side*.214,.187,-.045),(side*.173,.354,-.004),(side*.13,.37,-.004),
                (0,.37,0),(-side*.008,.37,0)],.012,'#1a3541',7)
        p.oval((side*.219,.188,-.045),(.005,.018,.018),'#efa855',8,4)
    p.build()
    p=prop('Checkout','Card reader and till display',(-.07,0,.91))
    turn(p,[(.001,.145,.096),(.026,.12,.083)],'#263341',12,power=.48)
    p.pipe([(0,.014,0),(0,.24,0)],.033,'#45525a',9)
    p.box((0,.292,0),(.412,.269,.056),'#20303c')
    p.box((0,.292,-.03),(.378,.229,.007),'#80bbac')
    p.box((0,.38,-.035),(.365,.042,.006),'#33756e')
    for j in range(4):
        p.box((-.065,.328-j*.029,-.036),(.148,.008,.002),'#447e75')
        p.box((.135,.328-j*.029,-.036),(.052,.009,.002),'#e7efd9')
    p.box((0,.203,-.036),(.358,.028,.003),'#edcc84')
    p.box((.205,.052,-.109),(.147,.10,.186),'#31414a')
    p.box((.205,.109,-.055),(.116,.019,.045),'#9bcdc3')
    for i in range(3):
        for j in range(4):
            p.box((.166+.039*i,.108,-.104-.025*j),(.028,.019,.019),
                  '#e3d7bd' if j<3 else ['#db6750','#dfb54a','#54a784'][i])
    p.build()
    p=prop('Skillet','Enamel skillet and brass handle',(.57,0,.89))
    turn(p,[(0,.122),(.011,.135),(.061,.167),(.069,.17),(.07,.163),(.018,.127)],
         lambda j,i:['#1e2f3b','#227c77','#d4a044','#cccfbe','#383d45'][j],20)
    p.pipe([(.14,.044,0),(.203,.057,0),(.223,.071,0)],(.019,.009),'#c89e61',8,True,(0,0,1))
    p.pipe([(.205,.062,0),(.241,.072,0),(.39,.084,0),(.404,.085,0)],
           [(.016,.014),(.025,.018),(.022,.017),(.014,.012)],'#63432f',10,True,(0,0,1))
    p.build()
    p=prop('Plate','Glazed stoneware',(.34,0,1.37))
    turn(p,[(0,.09),(.005,.093),(.014,.122),(.032,.155),(.033,.148),(.02,.123),(.012,.095)],
         lambda j,i:['#bba88c','#e3dcbb','#f3e5c7','#247b72','#f0dfc2','#f4eddb'][j],24)
    p.build()
    p=prop('Board','Carved cutting board',(-.27,0,1.37))
    turn(p,[(0,.221,.138),(.024,.226,.141),(.028,.221,.136)],
         lambda j,i:'#9e6337' if j==0 else '#d59054',24,power=.35)
    for i in range(-4,5):
        p.box((0,.0284,i*.026),(.393,.001,.001),'#b47747')
    p.build()



def garnish(p,x,y,z):
    for a in (0,1.5,3.5):
        leaf(p,x,y,z,a,.035,'#60883a')


def citrus(p,x,y,z):
    turn(p,[(y,.025),(y+.006,.026),(y+.008,.021)],lambda j,i:['#79a537','#c7d375'][j],12,x,z)
    for i in range(6):
        a=i*TAU/6
        p.face([(x,y+.0084,z),(x+.020*cos(a),y+.0084,z+.020*sin(a)),
                (x+.020*cos(a+.82),y+.0084,z+.020*sin(a+.82))],'#e0e9a2',(0,1,0))


def dishes():
    titles=['parfait','sunrise','melt','ricebowl','omelet','tacos','island','penne','scampi','toast','soup','grove']
    for i,title in enumerate(titles):
        spot=((i%6-2.5)*.4,0,1.85+(i//6)*.39)
        p=prop('dish-'+title,'Plated '+title,spot)
        turn(p,[(0,.09),(.005,.093),(.014,.122),(.032,.155),(.033,.148),(.02,.123),(.012,.095)],
             lambda j,i:['#bba88c','#e3dcbb','#f3e5c7','#247b72','#f0dfc2','#f4eddb'][j],20)
        p.build()
        p=models[-1].part('Serving · '+title,1)
        if title in ['parfait','soup','ricebowl']:
            turn(p,[(.014,.058),(.018,.06),(.052,.094),(.093,.114),(.096,.115),(.096,.108),(.08,.10)],
                 lambda j,i:['#20786e','#e8cf97','#e5dab8','#f2e3c2','#448177','#f0d299'][j],16)
            turn(p,[(.079,.103),(.089,.105)],['#f8edd2','#e3b782','#f9dfac'][['parfait','soup','ricebowl'].index(title)],16)
            for j in range(13):
                x=.018*j**.5*cos(j*2.4)
                z=.023*j**.5*sin(j*2.4)
                if title=='ricebowl':
                    p.oval((x,.091,z),(.010,.006,.014),'#613b32' if j%4 else '#dc4528',6,3,j*.7)
                elif title=='soup':
                    if j%2:p.box((x,.091,z),(.026,.014,.02),'#bf7b3c')
                elif j%2:
                    p.oval((x,.093,z),(.021,.012,.017),['#ffb132','#f8811d'][(j//2)%2],7,3)
            garnish(p,-.006,.106,-.02)
        if title in ['sunrise','toast']:
            for j,(y,r,d,col) in enumerate([(.017,.101,.066,'#b57231'),(.033,.098,.065,'#eaba73'),(.04,.09,.058,'#91ad4f')]):
                turn(p,[(y,r,d),(y+.012,r*.94,d*.94)],col,14,power=.56)
            if title=='sunrise':
                p.oval((.013,.056,0),(.072,.008,.055),'#fff2d1',14,4)
                p.oval((.012,.066,0),(.031,.021,.031),'#f5a729',12,5)
            else:
                for j in range(-1,2):
                    p.pipe([(j*.055+.019*cos(.4+k*.72),.064,.031*sin(.4+k*.72)) for k in range(8)],
                           [.008,.012,.013,.013,.011,.009,.006,.003],'#e47751',7)
            garnish(p,-.043,.067,.025)
        if title in ['omelet','melt','tacos']:
            if title=='tacos':
                for x in (-.057,.012,.078):
                    arc=[(x+.027*cos(k*pi/8),.086-.055*sin(k*pi/8)) for k in range(9)]
                    for (a,b),(c,d) in zip(arc,arc[1:]):
                        p.face([(a,b,-.073),(c,d,-.073),(c,d,.066),(a,b,.066)],'#edaf52')
                    for j in range(6):
                        p.oval((x,.065+.005*sin(j),-.052+j*.021),(.021,.018,.018),
                               ['#ed8642','#8fa740','#e5c585','#a24b62'][j%4],7,3)
            else:
                for j,(r,y,col) in enumerate([(.112,.022,'#dd953b'),(.109,.031,'#ffc34c'),(.105,.047,'#ffd268')]):
                    shape=[(r*cos(k*pi/14),r*sin(k*pi/14)-.049) for k in range(15)]
                    p.loft([[(x,h,z) for x,z in shape] for h in (y,y+.009)],col)
                for j in range(-4,5):
                    p.box((j*.021,.043,-.053),(.017,.014,.015),'#cb4733' if j%2 else '#7b9443')
                if title=='melt':
                    for j in range(-2,3):p.box((j*.029,.057,.002),(.006,.001,.053),'#d38c34')
            garnish(p,-.031,.092 if title=='tacos' else .057,.027)
            citrus(p,.034,.023,-.084)
        if title in ['island','grove']:
            p.oval((-.053,.034,0),(.063,.04,.069),'#fff1cd',13,6)
            for j in range(3):
                x=.046+.026*(j-1)
                p.oval((x,.039,0),(.026,.022,.073),'#af5728' if title=='grove' else '#ca8641',10,5,.35)
                for z in [-.019,.012,.043]:
                    p.box((x-.004,.06-abs(z)*.11,z),(.028,.003,.006),'#753823')
            garnish(p,-.051,.075,0)
            citrus(p,.004,.029,-.091)
        if title in ['penne','scampi']:
            for k in range(23):
                a=k*2.4
                r=.021*k**.5
                x=r*cos(a);z=r*sin(a)
                y=.06-.28*r
                dx=.02*cos(a*3);dz=.02*sin(a*3)
                p.pipe([(x-dx,y,z-dz),(x+dx,y+.008,z+dz)],.009,
                       '#e3a546' if title=='scampi' else ['#cc542f','#e08a49','#df6b31'][k%3],6)
            if title=='scampi':
                for j in range(-1,2):
                    p.pipe([(j*.047+.018*cos(.4+k*.72),.074-j*j*.012,.032*sin(.4+k*.72)) for k in range(8)],
                           [.008,.012,.013,.013,.011,.009,.006,.003],'#ec8359',6)
            garnish(p,.012,.082,.011)
        p.build()

def fruit_displays():
    # Each whole slatted crate uses one mesh. Six-sided distant fruits are
    # an inexpensive match for the individual products seen on close-up.
    colors=[('#435d29','#7b993c','#67954e'),('#ec7a1f','#f09526','#ebaa35'),('#cb4336','#dd4932','#cd3428')]
    for i,label in enumerate(['Limes','Oranges','Tomatoes']):
        p=prop(label,label+' in a wooden market tray',((i-1)*1.21,0,2.85))
        p.box((0,.027,0),(.99,.052,.86),'#725030')
        for d in (-1,1):
            p.box((.49*d,.108,0),(.044,.218,.887),'#b3804b')
            for h in (.081,.171):
                p.box((0,h,.424*d),(.98,.072,.032),'#d19c63' if h>.1 else '#ba8d5f')
            for z in (-.375,.375):
                p.box((.437*d,.143,z),(.063,.231,.062),'#a77041')
        for row in range(5):
            for k in range(5):
                x=(k-2)*.165+.017*(row%2)
                z=(row-2)*.152
                y=.155+.023*cos(k*17+row*14)
                r=.082+.007*sin(k*5+row*7)
                p.oval((x,y,z),(r,.081+(i==0)*.016,.08),colors[i][(row+k*2)%3],7,4,.13*sin(k+row))
                if (row+k)%3==0:
                    leaf(p,x,y+.079,z,3.52*k,.065,'#517638')
        p.build()


def build():
    clear()
    models.clear()
    produce()
    pantry()
    chiller()
    counter()
    fixtures()
    dishes()
    fruit_displays()
    export(models,'studio-market.js',20000)
    for model in models:
        for obj in model.objects:
            for poly in obj.data.polygons:
                poly.use_smooth=False
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((0,.08,1.30))
            v.region_3d.view_distance=5.53
            v.region_3d.view_rotation=Vector(xyz((.065,-.96,.62))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-market.blend'),compress=True)


if __name__=='__main__':
    build()
