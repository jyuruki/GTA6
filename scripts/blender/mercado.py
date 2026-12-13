"""Walk-in grocers • Palm Grove and Harbor Fresh. Y-up, customer side +Z.
The placement list drives the floor in Blender, WebGL and the CPU rasterizer.
"""
import os
import sys
from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import xyz, TAU, material, clear, export, section
from bayside import (kit, slab, plate, rail, tube, print_on, disc, rect, ring,
                     skin, lathe, enamel, planter, bake, surface, EAST)
from bayside_rooms import cushion

LEAF = 'spruce'
SEA = dict(spruce='#18465a', lagoon='#236076', jade='#2e8290', palm='#52969a',
           pool='#75b0ad', mint='#9ac8bc', stripe='#427b8a', brass='#ca8c4e',
           saffron='#e58e55', clay='#c3644d', rust='#ac534a')


def ribs(p,x,y,z,w,h,n,a='teak',b='beech'):
    # Hollow vertical battens on an inset panel, never on a coplanar face.
    step=w/n
    for j in range(n):
        t=x+(j+.5)*step-w/2
        v=step*.4
        p.face([(t-v,y-h/2,z),(t+v,y-h/2,z),(t+v,y+h/2,z),(t-v,y+h/2,z)],b)
        p.face([(t+v,y-h/2,z),(t+v+.009,y-h/2,z-.015),
                (t+v+.009,y+h/2,z-.015),(t+v,y+h/2,z)],a)


def badge(p,x,y,z,r):
    # A citrus half and two pointed leaves on the front fascia.
    disc(p,x,y,z,r,'honey',18)
    disc(p,x,y,z+.004,r*.838,'chalk',18)
    for j in range(7):
        a=j*TAU/7+.33
        pts=[(x+.086*r*cos(a),y+.086*r*sin(a),z+.008)]
        for k in (-1,0,1):
            pts.append((x+.736*r*cos(a+k*.386),y+.736*r*sin(a+k*.386),z+.008))
        p.face(pts,'saffron' if j%2 else 'orange')
    for s in (-1,1):
        p.face([(x,y+.853*r,z+.008),(x+.28*r*s,y+1.41*r,z+.008),
                (x+.962*r*s,y+1.36*r,z+.008),(x+.65*r*s,y+1.014*r,z+.008)],
               'lime' if s==1 else 'palm',(0,0,1))


def register():
    m=kit('Till')
    p,q,t=m.layers
    slab(p,0,.143,0,3.674,.283,.822,'iron',.085,3)
    enamel(p,0,.542,0,3.818,.761,.984,LEAF,.189,.039,4)
    slab(q,0,.241,0,3.849,.076,1.012,'jade',.195,4)
    slab(q,0,.792,0,3.839,.027,1.005,'brass',.192,4)
    enamel(p,0,.931,0,3.957,.111,1.087,'porcelain',.203,.017,5)
    for s in (-1,1):
        plate(q,s*.943,.512,.491,1.294,.37,.047,'lagoon',.066,3)
        ribs(t,s*.943,.513,.529,1.199,.303,18,'spruce','jade')
        slab(q,s*.894,.563,-.478,1.699,.659,.054,'ink',.018)
        plate(t,s*.894,.558,-.499,1.577,.597,.032,'graphite',.029)
        # Shallow, overlaid handle on the cabinet back.
        tube(t,[(s*.872,.731,-.499),(s*.872,.731,-.544),
                (s*.615,.731,-.544),(s*.615,.731,-.509)],.011,'alloy',6,(0,1,0))
    badge(q,0,.504,.506,.161)
    # The belt, scan window, rollers and bagging rails occupy different planes.
    slab(p,-.934,.995,0,1.781,.048,.756,'ink',.03,2)
    for s in (-1,1):
        plate(q,-.945,1.026,s*.397,1.823,.108,.049,'alloy',.042,3)
        tube(q,[(-1.789,1.078,s*.396),(-.133,1.078,s*.396)],.011,'metal',6)
        x=-.935+s*.867
        tube(q,[(x,1.003,-.368),(x,1.003,.368)],.028,'steel',8)
        # One continuous rail. Buried end stops keep both cut edges off
        # the counter top even in an almost level tracking shot.
        path=[(.438,.959,s*.428),(.438,1.009,s*.428),(.459,1.024,s*.428),
              (1.707,1.024,s*.428)]
        path.extend((1.707+.122*sin(pi*j/12),1.024,s*(.306+.122*cos(pi*j/12)))
                    for j in range(1,7))
        path.extend([(1.829,1.024,s*.227),(1.829,1.014,s*.196),(1.829,.933,s*.196)])
        tube(q,path,.023,'steel',10,(0,0,1))
    slab(p,.134,.999,-.012,.459,.051,.695,'steel',.054,2)
    slab(q,.117,1.025,-.039,.354,.019,.433,'black',.04,2)
    skin(t,.117,1.036,-.039,.202,.342,'glass',.026,2)
    for i in (-1,0,1):
        skin(t,.116+i*.041,1.038,-.039,.012,.299,'tomato')
    # Receipt printer with a small curling paper stub.
    plate(q,1.512,1.116,-.186,.281,.246,.311,'graphite',.046,3)
    slab(t,1.512,1.217,-.185,.205,.055,.247,'iron',.022)
    skin(t,1.512,1.249,-.164,.167,.048,'black')
    for side in (1,-1):
        t.face([(1.45,1.245,-.16),(1.574,1.245,-.16),(1.574,1.346,-.192),
                (1.45,1.346,-.192)],'chalk',(0,0,side))
    return m.finish()


def paperbag():
    m=kit('Takeaway')
    p,q,t=m.layers
    for i in range(4):
        x0,z0=rect(0,0,.296,.184)[i]
        x1,z1=rect(0,0,.296,.184)[(i+1)%4]
        a,b=x0*1.029,z0*1.029
        c,d=x1*1.029,z1*1.029
        p.face([(x0,0,z0),(a,.294,b),(c,.294,d),(x1,0,z1)],'rattan' if i%2 else 'tan')
        p.face([(x1,0,z1),(c,.294,d),(a,.294,b),(x0,0,z0)],'beech')
    skin(p,0,.002,0,.294,.188,'walnut')
    for s in (-1,1):
        tube(q,[(-.061*cos(j*pi/9),.267+.126*sin(j*pi/9),s*.084)
                for j in range(10)],.007,'walnut',6,(0,0,1))
    disc(q,0,.135,.102,.081,LEAF,14)
    badge(t,0,.128,.106,.054)
    return m.finish()


def deli():
    m=kit('Catch')
    p,q,t=m.layers
    slab(p,0,.113,0,2.958,.221,.823,'iron',.14,3)
    slab(p,0,.53,0,3.063,.723,.969,'walnut',.117,3)
    ribs(q,0,.489,.506,2.751,.503,32)
    enamel(p,0,.838,0,3.167,.162,1.04,LEAF,.151,.026,3)
    slab(q,0,.804,0,3.183,.034,1.052,'brass',.154,3)
    enamel(p,0,.928,0,3.228,.114,1.089,'metal',.124,.02,3)
    slab(q,-.283,.992,.057,2.272,.099,.731,'steel',.084,3)
    for j in (-1,0,1):
        x=-.286+j*.738
        slab(q,x,1.042,.074,.686,.032,.569,'chrome',.089,3)
        slab(q,x,1.056,.074,.638,.009,.524,'stone',.078,3)
        plate(q,x,.849,.534,.581,.176,.057,'darkwood',.023,2)
        for s in (-1,1):
            t.oval((x+.253*s,.848,.563),(.009,.012,.005),'brass',6,3)
    # Cantilever light. The cook and customer's sight lines stay open.
    for x in (-1.45,.881):
        tube(q,[(x,.975,-.19),(x,1.779,-.19),(x,1.956,-.093),
                (x,2.072,.286)],.024,'metal',10)
        tube(q,[(x,1.664,-.19),(x,2.064,.119)],.014,'steel',7)
    slab(q,-.281,2.091,.197,2.408,.062,.262,'alloy',.057,3)
    slab(t,-.281,2.052,.216,2.177,.035,.172,'lamp',.043)
    # Brass hanging scale on a steel base.
    slab(q,1.225,1.048,.047,.462,.141,.599,'jade',.077,3)
    plate(t,1.225,1.047,.338,.349,.091,.037,'ink',.021)
    print_on(t,1.176,1.049,.359,.211,.042,'aqua')
    for j in range(2):disc(t,1.316+j*.042,1.047,.361,.016,'papaya',8)
    lathe(q,1.225,1.116,.043,[(0,.083),(.104,.055),(.149,.12),(.192,.236),
                                    (.206,.236),(.188,.196),(.162,.132)],'metal',20)
    return m.finish()


def produce():
    m=kit('Orchard')
    p,q,t=m.layers
    for s in (-1,1):
        for z in (-.477,.477):
            slab(p,1.318*s,.194,z,.14,.386,.135,'walnut',.012)
            slab(q,1.318*s,.088,z,.153,.074,.158,'steel',.014)
    slab(p,0,.391,0,3.066,.37,1.171,LEAF,.062,2)
    slab(q,0,.229,0,3.104,.089,1.213,'lagoon',.067,2)
    for s in (-1,1):
        for j in range(7):
            x=(j-3)*.423
            plate(q,x,.391,s*.589,.388,.185,.032,'jade',.091,3)
            t.box((x,.39,.611*s),(.259,.055,.012),'ink')
    slab(p,0,.593,0,3.288,.119,1.398,'edge',.044,2)
    for s in (-1,1):
        slab(p,0,.735,s*.628,3.276,.233,.104,'beech',.035,2)
        slab(q,0,.841,s*.625,3.284,.033,.122,'maple',.042,2)
        slab(q,s*1.59,.74,0,.089,.246,1.255,'tan',.018)
        slab(t,s*1.553,.739,.671,.129,.231,.043,'brass',.013)
        for y in (.691,.79):disc(t,s*1.55,y,.699,.015,'walnut',8)
    for x in (-.53,.53):q.box((x,.713,0),(.033,.171,1.165),'tan')
    plate(q,0,.713,.707,1.12,.294,.096,'walnut',.041,2)
    return m.finish()

def shelf():
    m=kit('Gondola')
    p,q,t=m.layers
    slab(p,0,.131,0,4.699,.236,.894,'iron',.07,2)
    slab(p,0,.902,0,4.471,1.424,.217,'shadow',.041)
    for x in (-2.161,0,2.161):
        slab(p,x,.934,0,.107,1.399,.969,'walnut',.024)
        for s in (-1,1):
            slab(q,x,.91,s*.478,.123,1.392,.081,'beech',.022)
    for i,y in enumerate((.229,.575,.912,1.259,1.583)):
        slab(p,0,y,0,4.491,.043,1.074,'beech',.029,2)
        for s in (-1,1):
            q.box((0,y-.008,.526*s),(4.421,.066,.031),'jade' if i<4 else 'brass')
            if i==4:continue
            for j in range(10):
                x=(j-4.5)*.408+(-.104 if j<5 else .104)
                t.box((x,y-.004,.548*s),(.127,.048,.017),'butter' if (j+3*i)%5==0 else 'paper')
    for s in (-1,1):
        # Rounded timber endcap with three small front-facing trays.
        x=2.187*s
        slab(p,x,.92,0,.101,1.378,.943,LEAF,.029,2)
        for y in (.25,.675,1.094):
            slab(q,2.309*s,y,0,.207,.067,.954,'beech',.036,2)
            slab(q,2.388*s,y+.058,0,.053,.123,.952,'tan',.021,2)
        for j in (-1,1):
            slab(q,2.255*s,.886,.447*j,.107,1.382,.079,'maple',.03,2)
            slab(q,2.324*s,.931,.423*j,.071,1.387,.051,'brass',.024)
    enamel(p,0,1.601,0,4.817,.092,1.154,LEAF,.135,.023,3)
    return m.finish()


def tin(p,t,x,y,z,r,h,c,detail=True):
    lathe(p,x,y,z,[(.001,r),(.932*h,r),(.945*h,r*1.027),(h,r*1.027)],
          lambda j,i:c if not j else 'metal',8)
    # The label uses the cylinder's central facets instead of a separate card.
    if detail:
        z+=r+.003
        for d in (-1,1):
            t.face([(x,y+h*.264,z),(x+d*.707*r,y+h*.264,z-.293*r),
                    (x+d*.707*r,y+h*.689,z-.293*r),(x,y+h*.689,z)],
                   'cotton' if c!='cotton' else 'jade',(0,0,1))


def carton(p,t,x,y,z,w,h,d,c,mark='chalk',top=False):
    roof=h*.197 if top else 0
    p.box((x,y+.5*(h-roof),z),(w,h-roof,d),c)
    if roof:
        p.loft([[(u,v,zz) for u,zz in rect(x,z,w,dd)] for v,dd in
                ((y+h-roof,d),(y+h-.017,.021),(y+h,.021))],
               lambda j,i:mark if j or i%2 else c,False)
    z+=d*.5
    print_on(t,x,y+.614*h,z+.004,w*.768,.146*h,mark)
    print_on(t,x,y+.166*h,z+.004,w*.913,.093*h,'butter' if c!='saffron' else LEAF)
    if top:disc(t,x,y+.349*h,z+.004,w*.185,'palm',6)


def provisions():
    m=kit('Provisions')
    p,q,t=m.layers
    # Four runs of 10 products in a two-metre display. Clear sight lines
    # through the gaps make this read as separate packages on the walk by.
    colors=('jade','rust','saffron','tide','papaya','palm','wine','sky')
    for row,y in enumerate((.251,.597,.934,1.281)):
        for j in range(10):
            x=(j-4.5)*.194
            z=.019*sin(2.4*j+row*6)
            c=colors[(j//(2+row%2)+row*3)%8]
            if row in (0,3) and j>=(3 if row else 6):
                tin(p,t,x,y,z,.081,.198+.027*(j//3%2),c)
            elif row==2 and j<5:
                tin(p,t,x,y,z,.073,.232,c,False)
                disc(t,x,y+.125,z+.079,.039,'paper' if j%2 else 'butter',7)
            else:
                carton(p,q,x,y,z,.164,.222+.043*((j//3+row)%2),.169,c,'paper',row==1)
    return m.finish()


def garden():
    m=kit('Growers')
    p,q,t=m.layers
    colors=(('plum','berry','wine'),('moss','lime','basil'),('papaya','saffron','orange'),
            ('tomato','rust','salmon'),('linen','tan','bone'),('palm','shade','green'))
    for i,y in enumerate((.251,.597,.934,1.281)):
        for j in range(3):
            x=(j-1)*.665
            key=(i*4+j)%6
            # The cutout tray has a darker body and folded up lip.
            slab(p,x,y+.063,0,.629,.12,.302,'teak',.017)
            q.box((x,y+.133,.149),(.641,.053,.032),'tan')
            print_on(t,x,y+.088,.173,.151,.081,'paper')
            for k in range(4):
                u=x+(k-1.5)*.146
                large=key in (0,1,5)
                r=.073+.009*sin(i*2.15+j+k*2.4)
                a=(.095 if large else .078)
                c=colors[key][(k+j)%3]
                p.oval((u,y+.174,.018*cos(i*16+k*6.84)),
                       (r,a,.103),c,6,3,.288*sin(i+j+k))
                if (j+k)%2==0:
                    t.face([(u,y+.148+a,0),(u+.053,y+.182+a,.017),
                            (u+.077,y+.177+a,.051),(u+.03,y+.16+a,.055)],
                           'leaf',(0,1,1))
    return m.finish()


def endstock(green):
    m=kit('VegBox' if green else 'Sundries')
    p,q,t=m.layers
    for j in range(3):
        y=.284+j*.422
        for k in range(4):
            x=(k-1.5)*.194
            if green:
                color=['shade','lime','olive','plum','rust','berry'][(j*2+k%2)%6]
                p.oval((x,y+.115,0),(.09,.123,.086),color,7,4,.188*cos(k+j))
                tube(q,[(x,y+.209,0),(x+.043,y+.267,0)],.012,'leaf',5)
            elif j==1:
                tin(p,q,x,y,0,.089,.264,['wine','saffron'][k//2])
            else:
                carton(p,q,x,y,0,.171,.23+j*.029,.149,
                       ['tide','turquoise','tomato','rust'][(j+k//2)%4],'paper',j==2)
    return m.finish()


def chiller():
    m=kit('Cooler')
    p,q,t=m.layers
    slab(p,0,.152,0,1.248,.286,.882,'iron',.043,2)
    plate(p,0,1.151,-.377,1.306,2.025,.195,'iron',.073,3)
    for s in (-1,1):
        plate(p,.612*s,1.149,-.012,.087,2.019,.898,'aero',.032,2)
        tube(q,[(.612*s,.293,.426),(.612*s,2.033,.426)],.029,'metal',8)
        q.box((.551*s,1.131,.311),(.031,1.747,.051),'aqua')
    for j,y in enumerate((.251,.66,1.067,1.481)):
        slab(p,0,y,.061,1.21,.067,.862,'steel',.016)
        slab(q,0,y,.487,1.181,.069,.042,'metal',.014)
        for i in range(6):
            print_on(t,(i-2.5)*.188,y,.512,.116,.044,'butter' if (j+i)%4==1 else 'white')
    plate(p,0,1.988,.004,1.309,.318,.969,LEAF,.043,3)
    q.box((0,1.811,.318),(1.111,.047,.211),'lamp')
    plate(q,0,1.983,.488,1.173,.236,.037,'lagoon',.035,2)
    plate(q,0,.128,.422,1.226,.196,.096,'graphite',.038,2)
    for j in range(3):print_on(t,0,.088+j*.039,.479,1.104,.021,'ink')
    return m.finish()


def dairy(second=False):
    m=kit('GroveDairy' if second else 'NorthPoint')
    p,q,t=m.layers
    for row,y in enumerate((.285,.694,1.101,1.515)):
        for j in range(6):
            x=(j-2.5)*.181
            z=.253+.031*cos(j+row)
            color=('papaya','rust','lagoon','sky','jade','tide','saffron','stripe')[(row*2+int(second)+j//3)%8]
            if (row+second)%3==0:
                carton(p,q,x,y,z,.158,.271 if row==3 else .313,.174,color,'cotton',True)
            elif row==1 or row==3:
                lathe(p,x,y,z,[(.002,.079),(.17,.081),(.226,.045),(.251,.044),(.283,.044)],
                      lambda i,k:'chalk' if i==1 or i==2 else color,7)
                disc(t,x,y+.107,z+.087,.048,'bone',8)
            else:
                for i in (0,1):
                    lathe(p,x,y+i*.164,z,[(.001,.067),(.132,.082),(.154,.086)],
                          lambda j,k:'cotton' if not j else color,7)
                    print_on(t,x,y+.077+i*.164,z+.081,.076,.067,color)
    return m.finish()

def bakehouse():
    m=kit('Breadbox')
    p,q,t=m.layers
    slab(p,0,.102,0,4.136,.183,.827,'darkwood',.062,2)
    slab(p,0,.326,0,4.26,.347,.964,'walnut',.071,2)
    ribs(q,0,.308,.502,4.057,.223,43)
    plate(p,0,1.123,-.404,4.301,1.449,.14,'edge',.104,3)
    for x in (-2.101,-.697,.697,2.101):
        plate(p,x,1.102,-.003,.082,1.374,.951,'beech',.028,2)
        q.box((x,1.089,.471),(.093,1.243,.041),'maple')
    for i,y in enumerate((.48,.872,1.264)):
        slab(p,0,y,.011,4.299,.07,.991,'beech',.027,2)
        plate(q,0,y+.051,.488,4.261,.094,.032,'tan',.021,2)
        for x in (-1.403,0,1.403):
            plate(q,x,y+.03,.505,.458,.159,.021,LEAF,.011,2)
            q.box((x,y+.323,.159),(1.18,.014,.112),'lamp')
    enamel(p,0,1.679,0,4.423,.124,1.087,'beech',.091,.02,3)
    slab(q,0,1.661,0,4.438,.032,1.109,'brass',.086,2)
    return m.finish()


def bread():
    m=kit('Boules')
    p,q,t=m.layers
    for row in range(3):
        y=.515+row*.392
        # Long seeded batards, then a shelf of dinner rolls.
        for j in range(4+(row==1)):
            x=(j-1.5-(row==1)*.5)*(.237 if row==1 else .302)
            short=row==1
            c=('tan','beech','maple','cork','tan')[(row+j)%5]
            for n in range(2 if short else 1):
                z=.338-.224*n if short else .126
                p.oval((x,y+.081,z),(.109 if short else .129,.113,.111 if short else .317),
                       c,8,5,.083*cos(2.73*row+j))
                if short:
                    skin(t,x,y+.195,z,.086,.033,'honey')
                else:
                    for k in (-1,0,1):
                        v=z+k*.129
                        h=y+.20-abs(k)*.012
                        q.face([(x-.057,h-.019,v+.029),(x+.019,h,v-.043),
                                (x+.053,h-.013,v-.038),(x-.032,h-.008,v+.049)],
                               'butter',(0,1,0))
    return m.finish()


def bench():
    m=kit('Waiting')
    p,q,t=m.layers
    for x in (-.601,.601):
        tube(p,[(x,.033,.277),(x,.344,.219),(x,.34,-.24),(x,.022,-.276)],.043,'brass',8)
        tube(q,[(x,.076,-.266),(x,.706,-.27),(x,.849,-.319)],.031,'brass',8)
    slab(p,0,.364,0,1.626,.084,.654,'walnut',.066,2)
    for i in (-1,1):
        x=.387*i
        cushion(p,x,.491,.044,.765,.193,.576,'jade',.028,0,False,12)
        cushion(p,x,.747,-.209,.764,.114,.474,'palm',-.152,0,True,12)
        t.oval((x,.75,-.148),(.024,.022,.012),'mint',8,4)
        tube(q,[(i*.779,.402,.165),(i*.779,.68,.131),
                (i*.779,.681,-.226),(i*.779,.41,-.24)],.022,'brass',7)
        slab(q,.778*i,.704,-.03,.105,.059,.454,'beech',.044,3)
    return m.finish()


def plant():
    m=kit('Palm')
    p,q,t=m.layers
    planter(p,q,0,0,0,.896)
    return m.finish()


def barlight():
    m=kit('AisleLight')
    p,q,t=m.layers
    for x in (-1.146,1.146):
        tube(p,[(x,.071,0),(x,.441,0)],.015,'ink')
        slab(q,x,.39,0,.168,.088,.143,'iron',.044,2)
    # One bevelled profile with shared seams from diffuser to enamel.
    # A dark edge peeking out below a separate trim ring was subpixel wide.
    sections=[(-.037,3.46,.286),(-.016,3.52,.337),(.013,3.593,.411),
              (.037,3.593,.411),(.089,3.593,.411),(.134,3.534,.358)]
    p.loft([[(x,y,z) for x,z in rect(0,0,w,d,.139,4)] for y,w,d in sections],
           lambda j,i:['lamp','butter','brass','jade',LEAF][j])
    for x in (-1.616,1.616):
        disc(t,x,.067,.21,.02,'brass')
    return m.finish()


def lamp():
    m=kit('Bell')
    p,q,t=m.layers
    tube(p,[(0,.22,0),(0,.72,0)],.014,'graphite')
    lathe(p,0,0,0,[(.017,.238),(.044,.235),(.128,.17),(.158,.091),
                    (.226,.056),(.251,.054)],lambda i,j:'brass' if i in (0,4) else LEAF,14)
    lathe(q,0,0,0,[(.011,.224),(.021,.224)],'lamp',14)
    p.oval((0,.019,0),(.092,.069,.091),'lamp',10,5)
    return m.finish()


def plankwall():
    m=kit('Cypress')
    p,q,t=m.layers
    slab(p,0,1.499,0,3.82,2.965,.055,'darkwood')
    ribs(q,0,1.508,.042,3.798,2.926,26,'edge','beech')
    slab(p,0,2.945,0,3.848,.125,.197,'walnut',.035)
    slab(t,0,2.871,.068,3.792,.014,.027,'lamp')
    return m.finish()


def valance():
    m=kit('Canopy')
    p,q,t=m.layers
    for i in range(19):
        x=(i-9)*.233
        c=LEAF if i%2==0 else 'chalk'
        edge=[(.393,-.042),(.262,.356),(.209,.471),(.103,.557),(.053,.577)]
        for j,(v,z) in enumerate(edge[1:]):
            u,b=edge[j]
            for side in (-1,1):
                p.face([(x-.1165,u,b),(x+.1165,u,b),(x+.1165,v,z),(x-.1165,v,z)],
                       c,(0,side,side))
        # Compact scallops in real silhouette with a dark back.
        shape=[(x-.1165,.056,.578),(x+.1165,.056,.578)]
        for j in range(7):
            a=pi*j/6
            shape.append((x+.1165*cos(a),.001-.094*sin(a),.578))
        for s in (-1,1):p.face(shape,c,(0,0,s))
    tube(q,[(-2.254,.006,.537),(2.254,.006,.537)],.021,'brass',8)
    return m.finish()


def marker():
    m=kit('Hanging')
    p,q,t=m.layers
    for x in (-.688,.688):
        tube(p,[(x,.244,0),(x,1.376,0)],.015,'iron',7)
        tube(q,[(x,.267,0),(x,.424,0)],.027,'brass',8)
    plate(p,0,0,0,2.136,.759,.092,'walnut',.096,4)
    plate(q,0,0,0,2.087,.698,.116,'brass',.076,4)
    plate(q,0,0,0,2.033,.646,.137,LEAF,.065,3)
    return m.finish()


def panel():
    m=kit('Marquee')
    p,q,t=m.layers
    plate(p,0,0,0,4.251,1.014,.169,'walnut',.093,3)
    plate(q,0,0,0,4.18,.952,.191,'brass',.078,3)
    plate(q,0,0,0,4.108,.891,.22,LEAF,.068,3)
    badge(q,-1.749,-.036,.125,.194)
    return m.finish()


def line():
    m=kit('Cove')
    p,q,t=m.layers
    slab(p,0,0,0,3.899,.472,.132,LEAF,.03)
    for y in (-.198,.198):q.box((0,y,.074),(3.897,.046,.041),'brass')
    q.box((0,-.223,.108),(3.762,.028,.059),'lamp')
    return m.finish()


def shoreline():
    """A relief of the harbor and the groves in coloured veneers."""
    m=kit('FromTheKeys')
    p,q,t=m.layers
    plate(p,0,0,0,8.146,2.016,.077,'walnut',.142,5)
    plate(q,0,0,.039,8.066,1.947,.032,'brass',.114,4)
    print_on(p,0,0,.061,7.996,1.861,'surf',.091,4)
    def tile(pts,z,c):
        q.face([(x,y,z) for x,y in pts],c,(0,0,1))
    def coast(z,c,top,base):
        for a,b in zip(top,top[1:]):
            tile([a,b,(b[0],base),(a[0],base)],z,c)
    disc(q,-.694,.195,.072,.609,'butter',42)
    disc(q,-.694,.195,.076,.533,'orange',40)
    for x,y,k in ((-3.13,.612,.82),(-1.61,.39,1.08),(.407,.497,.956),(2.237,.688,.69),(2.802,.309,.824)):
        for j in range(3):
            print_on(t,x-.14*k*j,y-.059*j,.082+j*.004,k*(.302+.308*sin(pi*j*.41)),.062,
                     'foam',.031,3)
    coast(.096,'laguna',[(-3.935,.115),(-3.04,.224),(-2.17,.091),(-1.88,.174),(-1.413,.098),
          (-.563,.024),(.434,.095),(1.757,.268),(2.456,.142),(3.937,.321)],-.857)
    coast(.103,'jade',[(-3.934,.129),(-2.957,.014),(-1.862,.102),(-.813,-.053),(.046,.031),
          (.691,.022),(1.764,.156),(2.296,.044),(3.232,.215),(3.937,.022)],-.861)
    print_on(p,0,-.435,.112,7.903,.841,'sea',.036,3)
    # A broken reflection under the sun and two boats racing the tide.
    for j in range(9):
        print_on(t,-.699+.064*sin(2.4*j),-.077-.072*j,.126,
                 (1-j/11)*.915,.05-.003*j,'butter' if j<4 else 'salmon',.022,2)
    for x,y,k in ((.643,-.33,.948),(-1.723,-.196,.563)):
        def hull(pts,c,z):tile([(x+k*u,y+k*v) for u,v in pts],z,c)
        hull([(-.31,.018),(.357,.018),(.207,-.075),(-.198,-.075)],'ocean',.133)
        hull([(-.266,.064),(-.033,.064),(-.035,.559)],'cotton',.134)
        hull([(.002,.069),(.366,.062),(.002,.489)],'salmon',.134)
        print_on(t,x,y-.124,.148,k*.766,.023,'foam')
    for j in range(4):
        x=.997+j*.222
        y=.655+.092*cos(3.33*j)
        for s in (-1,1):tile([(x,y),(x+s*.1,y+.089),(x+s*.027,y+.057)],.129,'tide')
    coast(.153,'spruce',[(-3.933,-.178),(-3.177,-.219),(-2.286,-.395),(-1.899,-.756),(-1.097,-.871)],-.881)
    coast(.154,'shade',[(.596,-.817),(1.362,-.488),(2.169,-.294),(2.616,-.186),(3.938,.055)],-.882)
    coast(.157,'basil',[(1.717,-.844),(2.951,-.399),(3.94,-.307)],-.881)
    for x,y,k in ((-3.239,-.548,1.105),(-2.476,-.43,.78),(3.231,-.443,.981)):
        u=x+.241*k
        v=y+.946*k
        tile([(x-.091,y),(x+.067,y),(u+.026,v),(u-.037,v)],.166,'edge')
        for j in range(7):
            a=j*pi/3.5+.234
            dx=.585*k*cos(a)
            dy=.363*k*sin(a)
            tile([(u,v),(u+dx*.496-.095*sin(a),v+dy*.51+.091*cos(a)+.044),
                  (u+dx,v+dy-.106),(u+dx*.515+.08*sin(a),v+dy*.526-.061*cos(a))],
                 .173+j*.004,['shade','jade','stripe','spruce'][j%4])
    # Low spreading citrus boughs with individual blossoms.
    for j,(x,y,r) in enumerate(((-3.542,-.56,.276),(-3.121,-.581,.244),
                (-2.68,-.651,.199),(2.518,-.387,.323),(2.104,-.556,.271),(1.683,-.632,.199))):
        disc(q,x,y,.21+j*.005,r,'moss' if j%2 else 'green',12)
        for i in range(4):
            u=x+.591*r*sin(i*1.47+j)
            v=y+.578*r*cos(i*1.47+j)
            disc(t,u,v,.25,r*.226,'saffron' if i%2 else 'orange',8)
    return m.finish()

def swingdoor():
    m=kit('Stockroom')
    p,q,t=m.layers
    plate(p,0,1.369,0,1.804,2.738,.145,'edge',.076,3)
    plate(q,0,1.332,.056,1.668,2.664,.084,'tan',.062,3)
    plate(p,0,1.295,.106,1.532,2.589,.08,LEAF,.049,3)
    plate(q,0,1.773,.148,.543,.691,.055,'alloy',.122,4)
    plate(q,0,1.773,.167,.478,.629,.036,'glass',.096,4)
    plate(t,0,1.773,.188,.439,.578,.017,'ink',.091,4)
    plate(q,0,.198,.149,1.487,.316,.025,'steel',.027,2)
    plate(q,0,1.089,.163,1.192,.103,.073,'graphite',.035,3)
    rail(t,0,1.112,.171,1.044,color='alloy',r=.028)
    for s in (-1,1):
        disc(t,s*.636,.106,.168,.019,'ink')
        for y in (.437,1.155,2.372):
            tube(t,[(.786*s,y-.094,.131),(.786*s,y+.094,.131)],.022,'steel',8)
    return m.finish()


def fender():
    m=kit('Skirting')
    p,q,t=m.layers
    slab(p,0,.697,0,3.889,.521,.087,'lagoon',.019)
    slab(q,0,.951,0,3.89,.081,.128,'spruce',.016)
    slab(q,0,.995,0,3.891,.047,.135,'brass',.014)
    for i in range(10):
        t.box(((i-4.5)*.388,.694,.048),(.296,.356,.017),'jade')
    return m.finish()


def front():
    m=kit('CitrusWindow')
    p,q,t=m.layers
    for j in range(4):
        slab(p,(j-1.5)*1.7366,1.398,0,.083,1.918,.109,'walnut',.018)
        q.box(((j-1.5)*1.7366,1.4,.058),(.045,1.827,.029),'beech')
    for h in (.458,2.33):
        enamel(p,0,h,0,5.394,.13,.163,'walnut',.049,.014,2)
        slab(q,0,h,.071,5.382,.084,.095,'beech',.03,2)
    for h in (1.285,1.377):
        q.box((0,h,.004),(5.146,.048,.023),'honey')
    for x in (-1.737,0,1.737):
        disc(q,x,1.321,.031,.184,LEAF,19)
        badge(t,x,1.309,.038,.124)
    return m.finish()


def poster_frame():
    m=kit('Chalkboard')
    p,q,t=m.layers
    plate(p,0,0,0,2.287,2.287,.121,'edge',.079,3)
    plate(q,0,0,.049,2.219,2.219,.047,'tan',.059,3)
    plate(q,0,0,.074,2.161,2.161,.029,'brass',.037,3)
    return m.finish()


def entry_panel():
    m=kit('Welcome')
    p,q,t=m.layers
    plate(p,0,0,0,4.982,1.392,.096,LEAF,.113,4)
    plate(q,0,0,.047,4.899,1.311,.038,'brass',.075,3)
    return m.finish()


def layout():
    items=[]
    signs=[]
    lights=[]
    def put(model,x,z,y=0,a=0,size=1,local=False,**options):
        obj=dict(model=model,x=x,y=y,z=z,a=a,**options)
        if size!=1:obj['size']=size
        if local:obj['stock']=True
        items.append(obj)
    def stock(key,x,y,z,a=pi,size=1):put(key,x,z,y,a,size,True)
    def title(x,y,z,w,h,caption,note='',bg='spruce',**options):
        signs.append([x,y,z,w,h,caption,note,bg,options])
    put('Till',5.5,3.7)
    stock('Checkout',6.22,.988,3.78,pi+.182,1.201)
    stock('Basket',4.256,1.019,3.698,.21,1.106)
    put('Takeaway',6.583,3.651,.989,-.124)
    put('Takeaway',6.691,3.952,.989,.133)
    put('Catch',8.33,-1.68)
    for i,key in enumerate(('shrimp','snapper','chicken')):
        x=8.044+(i-1)*.738
        stock(key,x,1.061,-1.606,pi,1.831)
        title(x,.849,-1.107,.465,.144,['Gulf shrimp','Snapper','Chicken'][i],bg='spruce')
    for i,(x,caption,sub) in enumerate(((-1.95,'02  •  Garden','ONIONS   /   PEPPERS   /   GARLIC'),
            (2.25,'03  •  Pantry','RICE   /   BEANS   /   PASTA'))):
        put('Gondola',x,-.3,a=-EAST)
        for s in (-1,1):
            for d in (-1,1):
                put('Provisions' if i else 'Growers',x+s*.309,-.3+1.071*d,a=-s*EAST)
            put('Sundries' if i else 'VegBox',x,-.3+2.317*s,a=0 if s==1 else pi)
        title(x,1.538,1.96,.732,.171,'Staples' if i else 'Garden')
        put('Hanging',x,2.034,2.547)
        title(x,2.547,2.113,1.982,.552,caption,sub)
    for j,key in enumerate(['rice','beans','pasta','coconut']):
        stock(key,2.25+(j-1.5)*.212,1.649,1.817,pi,1.16)
    for j,key in enumerate(['tomato','pepper','garlic','mushroom','onion']):
        stock(key,-1.95+(j-2)*.179,1.649,1.838,pi,1.329)
    for i,z in enumerate((-4.9,-1.45,1.85)):
        put('Orchard',-7.64,z)
        for j in (-1,0,1):
            stock(['Limes','Oranges','Tomatoes'][i],-7.64+j*1.048,.654,z,0,.974)
        title(-7.64,.711,z+.764,1.038,.237,['Key limes','Oranges','Tomatoes'][i])
    put('Breadbox',-2.76,-7.15)
    put('Canopy',-2.76,-7.683,2.157)
    put('Canopy',-7.612,-7.683,2.157)
    for i,key in enumerate(['Batards','Seeded loaf','Sourdough']):
        x=-2.76+(i-1)*1.402
        put('Boules',x,-7.15)
        for j,y in enumerate((.51,.902,1.294)):
            title(x,y,-6.626,.397,.118,['Farm loaf','Dinner rolls',key][j])
    stock('bread',-2.969,1.741,-6.941,.31,1.34)
    stock('tortilla',-2.458,1.741,-6.941,.06,1.218)
    for j in range(5):
        x=3.52+j*1.34
        put('Cooler',x,-7.1)
        put('NorthPoint' if j%2 else 'GroveDairy',x,-7.1)
        title(x,1.98,-6.579,1.119,.191,['Dairy','Farm eggs','Drinks','Yogurt','Juice'][j],bg='lagoon')
        lights.append([x,1.894,-6.468,'#abd9e7'])
    for key,x,z,a in [('milk',3.954,-6.829,3.38),('eggs',4.326,-6.82,2.988),
                       ('cheese',4.816,-6.931,3.24),('yogurt',5.161,-6.87,2.915)]:
        stock(key,x,2.148,z,a,1.665)
    for i,(x,text,sub) in enumerate(((-7.614,'Fruit stand','LEONIDA GROWN'),
                      (-2.76,'Bakehouse','BAKED DAILY'),(1.906,'@market','LOCAL FOOD   •   LOCAL PEOPLE'),
                      (6.585,'04  •  Chilled','MILK   /   EGGS   /   CHEESE'))):
        put('Marquee',x,-7.778,3.023)
        title(x+.231,3.023,-7.652,3.535,.744,text,sub)
    for x in (-7.619,-2.76):put('Cypress',x,-7.869)
    put('Hanging',5.531,3.414,2.624,size=.876)
    title(5.531,2.624,3.482,1.739,.492,'01   •   Checkout','CASH AND CARD')
    put('Hanging',8.189,-1.845,2.731)
    title(8.189,2.731,-1.766,1.986,.551,'@deli','@lunch')
    for x in (-9.82,9.74):put('Palm',x,6.96)
    put('Waiting',-7.13,6.33,a=pi)
    for x in (-7,0,7):
        for z in (-4.201,4.891):
            put('AisleLight',x,z,3.458)
            lights.append([x,3.408,z,'#ffe9bc'])
    for x in (-5.57,5.57):
        for z in (-5.665,-2.113,1.76,5.585):
            put('Bell',x,z,3.163)
            lights.append([x,3.123,z,'#ffce92'])
    for s in (-1,1):
        for j in range(4):put('Cove',s*10.805,(j-1.5)*3.903,3.396,a=s*EAST)
    put('FromTheKeys',-10.812,-3.194,2.123,-EAST)
    put('CitrusWindow',-10.646,4.42,a=-EAST)
    put('Stockroom',10.809,.06,a=EAST)
    for z in (-4.3,4.24):put('Chalkboard',10.831,z,2.145,EAST,size=.972)
    for s in (-1,1):
        for j in range(4):put('Skirting',10.808*s,(j-1.5)*3.897,a=s*EAST)
        for j in range(2):put('Skirting',(3.822+j*3.897)*s,7.801,a=pi)
    for x in (5.6,-4.27):put('Welcome',x,7.813,2.17,pi)
    lights.extend([[7.985,2.057,-1.491,'#ffdaa4'],[-2.667,1.595,-6.549,'#ffbd76']])
    return dict(placements=items,signs=signs,lights=lights,harbor=SEA)

def fixtures():
    return [register(),paperbag(),deli(),produce(),shelf(),provisions(),garden(),endstock(True),
        endstock(False),chiller(),dairy(False),dairy(True),bakehouse(),bread(),bench(),plant(),
        barlight(),lamp(),plankwall(),valance(),marker(),panel(),line(),shoreline(),swingdoor(),
        fender(),front(),poster_frame(),entry_panel()]


def structure():
    m=kit('Market hall')
    p,q,t=m.layers
    p.box((0,-.074,0),(22.04,.148,16.15),'linen')
    p.box((0,3.997,0),(22.02,.194,16.12),'foam')
    p.box((0,1.95,-8.024),(22,3.9,.15),'stone')
    p.box((11,1.95,0),(.15,3.9,16),'stone')
    for s in (-1,1):
        p.box((s*6.3,1.95,8),(9.4,3.9,.15),'stone')
        q.box((s*6.3,.229,7.873),(9.396,.452,.091),LEAF)
        q.box((s*10.819,.236,0),(.237,.472,16),LEAF)
        q.box((s*1.687,1.422,7.913),(.154,2.844,.235),'jade')
    p.box((0,3.367,8),(3.2,1.066,.15),'stone')
    p.box((-11,1.95,-3.094),(.15,3.9,9.812),'stone')
    p.box((-11,1.95,7.517),(.15,3.9,.965),'stone')
    p.box((-11,.236,4.42),(.15,.472,5.228),LEAF)
    p.box((-11,3.118,4.42),(.15,1.554,5.228),'stone')
    # Set the grout into the ground without coplanar overlaps at corners.
    for x in range(-9,10,2):
        skin(q,x,.001,0,.011,15.812,'stone')
    for z in range(-6,7,2):
        skin(q,0,.0016,z,21.81,.011,'stone')
    skin(q,0,.003,3.14,21.4,.082,LEAF)
    return m.finish()


def wordmarks(stage,signs):
    c=bpy.data.collections.new('Shop lettering')
    stage.collection.children.link(c)
    m=kit('Show cards')
    palette=m.palette
    p=m.layers[0]
    names={'@market':'Palm Grove Market','@deli':'Grove kitchen','@lunch':'LUNCH SPECIAL'}
    def note(text,x,y,z,width,size,bright=False,facing=0):
        text=names.get(text,text)
        letters=bpy.data.curves.new(text,'FONT')
        letters.body=text
        letters.align_x='CENTER'
        letters.align_y='CENTER'
        letters.size=min(size,width*1.61/len(text))
        letters.space_character=1.04
        letters.extrude=.0016
        letters.bevel_depth=.0004
        ob=bpy.data.objects.new(text,letters)
        ob.location=xyz((x,y,z))
        ob.rotation_euler=(pi/2,0,-facing)
        paint='chalk' if bright else 'butter'
        letters.materials.append(material('Marquee / '+paint,palette[paint]))
        c.objects.link(ob)
    for x,y,z,w,h,title,sub,color,opts in signs:
        print_on(p,x,y,z,w,h,color)
        note(title,x,y+h*.106*bool(sub),z+.006,w*.91,h*(.429 if sub else .551),True)
        if sub:note(sub,x,y-h*.196,z+.006,w*.8,h*.166)
    m.finish()
    # The two grocery posters and the signs above the workshop and entrance.
    for i,z in enumerate((-4.3,4.24)):
        item=kit('Market poster '+str(i+1))
        p,q,t=item.layers
        print_on(p,0,0,0,2.057,2.057,LEAF)
        disc(q,0,-.077,.008,.514,'butter',32)
        if i:
            disc(t,-.104,-.14,.017,.306,'orange',24)
            disc(t,.201,-.183,.028,.212,'papaya',22)
            for s in (-1,1):
                t.face([(-.132,.175,.03),(-.106+s*.136,.339,.03),
                        (-.104+s*.33,.372,.03),(-.12+s*.223,.209,.03)],'shade',(0,0,1))
        else:
            t.oval((.039,-.066,.039),(.441,.218,.038),'salmon',18,8,.111)
            t.face([(-.637,.109,.043),(-.33,-.122,.043),(-.637,-.381,.043)],'rust',(0,0,1))
            disc(t,.303,.003,.103,.033,'ocean')
            for j in range(3):print_on(t,0,-.356-j*.069,.035,.481-j*.105,.039,'surf',.017,2)
        for ob in item.finish().objects:
            ob.location=xyz((10.73,2.145,z))
            ob.rotation_euler[2]=-EAST
        note('PALM GROVE',10.715,2.986,z,1.518,.111,False,EAST)
        note('Grove to table' if i else 'Market catch',10.715,2.764,z,1.816,.193,True,EAST)
        note('PICKED IN AMBROSIA' if i else 'FROM THE HARBOR DELI',10.715,1.355,z,1.636,.118,False,EAST)
    for x,title,subtitle in ((5.6,'Thank you','LOCAL FOOD   •   LOCAL PEOPLE'),
                              (-4.27,'Market hours','OPEN DAY AND NIGHT')):
        item=kit('Exit '+title)
        print_on(item.layers[0],0,0,0,4.77,1.189,'lagoon')
        for ob in item.finish().objects:
            ob.location=xyz((x,2.17,7.727))
            ob.rotation_euler[2]=pi
        note(title,x,2.304,7.706,4.03,.491,True,pi)
        note(subtitle,x,1.901,7.706,4.04,.182,False,pi)
    note('Stockroom',10.635,2.363,.06,1.067,.152,True,EAST)


def lights(stage,lamps):
    c=bpy.data.collections.new('Palm Grove • Morning')
    stage.collection.children.link(c)
    stage.world=bpy.data.worlds.new('Outside')
    stage.world.use_nodes=True
    sky=stage.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value=(.51,.775,1,1)
    sky.inputs['Strength'].default_value=1.21
    def area(name,x,y,z,power,width,height,color,normal=(0,-1,0)):
        light=bpy.data.lights.new(name,'AREA')
        light.shape='RECTANGLE'
        light.size=width
        light.size_y=height
        light.energy=power
        light.color=color
        ob=bpy.data.objects.new(name,light)
        ob.location=xyz((x,y,z))
        ob.rotation_euler=Vector(xyz(normal)).to_track_quat('-Z','Y').to_euler()
        c.objects.link(ob)
    area('From the street',0,2.21,8.181,629,4,2.64,(.68,.85,1),(0,-.29,-1))
    area('Front windows',-11.2,1.837,4.42,844,4.93,2.12,(1,.87,.619),(1,-.132,-.23))
    area('Checkout bounce',4.33,3.491,.884,144,3.482,1.277,(.764,.883,1))
    area('Fruit bounce',-6.328,3.491,.884,166,3.488,1.326,(.74,.873,1))
    area('Middle aisle',0,3.658,.021,203,4.73,2.636,(.794,.911,1))
    for x,y,z,col in lamps:
        if y>3.4:area('Strip',x,y-.038,z,216,2.97,.37,(1,.818,.623))
        elif y>3:area('Pendant',x,y-.052,z,67,.352,.328,(1,.73,.521))
        elif z<-6 and x>0:area('Cold',x,y-.059,z,8,.903,.209,(.585,.829,1))
        else:area('Warm',x,y-.033,z,36,2.046,.17,(1,.742,.432))
    sun=bpy.data.lights.new('Sunshine','SUN')
    sun.energy=3.165
    sun.color=(1,.823,.581)
    sun.angle=.052
    ob=bpy.data.objects.new('Sunshine',sun)
    ob.rotation_euler=Vector(xyz((1,-.474,-.323))).to_track_quat('-Z','Y').to_euler()
    c.objects.link(ob)


def views(stage):
    c=bpy.data.collections.new('Inspection cameras')
    stage.collection.children.link(c)
    def view(title,eye,at,lens):
        data=bpy.data.cameras.new(title)
        data.lens=lens
        data.clip_start=.024
        ob=bpy.data.objects.new(title,data)
        ob.location=xyz(eye)
        ob.rotation_euler=(Vector(xyz(at))-ob.location).to_track_quat('-Z','Y').to_euler()
        c.objects.link(ob)
        return ob
    stage.camera=view('Saturday',(-.308,1.581,6.938),(.01,1.385,-.892),17.61)
    view('Fresh',(-4.617,1.729,4.504),(-7.977,1.2,-2.603),21)
    view('Bakery',(-5.139,1.734,-3.148),(-2.34,1.279,-6.824),24)
    view('Checkout',(2.579,1.593,5.481),(5.549,1.212,3.516),25)
    view('Shelf',(-.188,1.474,1.828),(2.336,1.097,-1.192),25)
    view('Cold',(1.055,1.645,-3.447),(5.579,1.388,-7.082),23)
    view('Catch',(6.273,1.544,1.389),(8.29,1.395,-1.517),23)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':continue
        v=area.spaces.active
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_cavity=True
        v.overlay.show_overlays=False
        v.region_3d.view_perspective='CAMERA'
        v.region_3d.view_camera_zoom=15


def arrange(stage,models,floor):
    import market
    stage.name='Palm Grove  •  Early shift'
    stage.render.engine='CYCLES'
    stage.cycles.samples=64
    stage.cycles.max_bounces=6
    stage.cycles.use_denoising=True
    stage.render.resolution_x,stage.render.resolution_y=1920,1080
    stage.render.resolution_percentage=100
    stage.view_settings.view_transform='AgX'
    stage.view_settings.look='AgX - Medium High Contrast'
    stage.view_settings.exposure=.055
    items=floor['placements']
    table={m.key:m for m in models}
    wanted={v['model'] for v in items}
    market.models.clear()
    for fn in (market.fixtures,market.chiller,market.produce,market.pantry,market.counter,market.fruit_displays):
        fn()
    for m in market.models:
        if m.key not in wanted:
            for src in m.objects:bpy.data.objects.remove(src,do_unlink=True)
            bpy.data.collections.remove(m.collection)
            continue
        table[m.key]=m
        for src in m.objects:
            for face in src.data.polygons:face.use_smooth=False
    used=set()
    for item in items:
        key=item['model']
        for src in table[key].objects:
            ob=src.copy() if key in used else src
            if ob is not src:table[key].collection.objects.link(ob)
            ob.location=xyz((item['x'],item['y'],item['z']))
            ob.scale=(item.get('size',1),)*3
            ob.rotation_euler[2]=-item['a']
        used.add(key)
    assert set(table)==used
    structure()
    wordmarks(stage,floor['signs'])
    if not os.getenv('SKIP_WINDOW'):
        from bayside_sun import bake_floor
        bake_floor(stage,origin=(-11.2,-8.2),span=(22.4,16.4),base=.021,
                   directions=((-1,.309,.482),(-1,.61,-.261),(.296,.362,1)),
                   output='studio-grovesun.js')
    lights(stage,floor['lights'])
    views(stage)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-mercado.blend'),compress=True)


def build():
    clear()
    models=fixtures()
    floor=layout()
    models[0].meta=floor
    for model in models:
        surface(model)
        bake(model)
    export(models,'studio-mercado.js',20000)
    if os.getenv('DATA_ONLY'):return
    stage=bpy.context.scene
    arrange(stage,models,floor)


if __name__=='__main__':
    build()
