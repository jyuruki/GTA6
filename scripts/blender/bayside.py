"""Bayside • A walkable apartment in local metres. The casework, surfaces,
lighting and small props have a common placement list for Blender and game.
Blender 4.3: blender -b -t 2 --python-exit-code 1 -P scripts/blender/bayside.py
"""
from math import cos, sin, pi, sqrt
from pathlib import Path
import os
import random
import sys
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import xyz, game, linear, TAU, section, clear, export
from terminal_detail import Fixture, slab, plate, print_on, tube, disc, rect
from contact import bake

# The front of a piece faces +Z. A quarter turn faces the cook toward +X.
EAST = pi/2
TOP = .962
COLORS = dict(
    spruce='#185253',lagoon='#146968',petrol='#13515a',jade='#25827b',palm='#53998a',
    pool='#6cb0a0',chalk='#efdfc4',rope='#d2b598',brass='#d29a50',honey='#edbf73',
    clay='#c86542',papaya='#ec8154',rust='#a74633',saffron='#e6ab49',butter='#f8cf86',
    green='#59743a',lime='#a9b94f',basil='#6a9741',shade='#2e5432',olive='#847a34',
    lacquer='#125959',teal='#137a7d',mint='#90c0ac',grout='#d5bda8',linen='#e7d4b3',
    pearl='#f4e6d0',foam='#e4eddc',bone='#fef2da',glaze='#ffedca',porcelain='#d1dec9',
    stone='#d7b795',pale='#ebd8c4',white='#fffde8',sun='#f8bf77',tomato='#cd533c',
    wood='#a15937',walnut='#6d3828',edge='#87442e',beech='#bd7548',maple='#d88f57',
    cork='#b77b51',teak='#965436',welt='#b16947',darkwood='#472627',tan='#d5965a',
    metal='#b9c5bd',steel='#6e8389',alloy='#8ea4a3',nickel='#576971',chrome='#dee4ce',
    glass='#1d333e',ink='#17222d',dark='#142633',black='#141925',ocean='#164256',
    graphite='#344857',noir='#11161d',shadow='#372733',iron='#283443',denim='#35485d',
    lamp='#fff0cb',aqua='#8ee8d4',umber='#583634',mocha='#8a4935',rattan='#d19b57',
    wine='#833044',orange='#f19726',coral='#e3594d',rose='#c85657',gold='#e9b24d',
    sand='#e3a067',salmon='#f7906e',pink='#efa699',berry='#ad4766',plum='#643758',
    yacht='#d2d5b2',cotton='#f4e2be',dusk='#33557a',turquoise='#319691',sea='#4aa3ab',
    surf='#70c8be',sky='#70a9bc',laguna='#457e93',tide='#19556a',sunset='#f0a26a',
    bay='#28656e',sage='#92a07c',moss='#847c42',stripe='#316f6c',paisley='#509a91',
    papyrus='#f4e5c9',canvas='#e8c498',velvet='#ad614d',mat='#699385',leather='#bb663b',
    violet='#774164',paper='#fff0c5',aero='#597985',yellow='#fac456',coffee='#59372b')
PAINT = ('#ab6848','#b87453','#b26f50','#be7853','#bf8057','#b6724d','#ab6d4c','#b57152')
COLORS.update({'plank'+str(i):c for i,c in enumerate(PAINT)})
METALS = {'metal','alloy','steel','chrome','brass','gold','nickel'}
TILE = ['petrol','lagoon','jade','palm','pool','mint']
BOOKS = ['saffron','rust','jade','wine','chalk','lagoon','papaya','coral','ocean','bay']


def kit(key):
    return Fixture(key, **COLORS)


def skin(p,x,y,z,w,d,c,r=0,n=1):
    p.face([(a,y,b) for a,b in rect(x,z,w,d,r,n)],c,(0,1,0))


def ring(p,x,y,z,r,c,n=24,inner=0):
    row=section(x,y,z,r,r,n)
    if not inner:
        p.face(row,c,(0,1,0))
        return
    low=section(x,y,z,inner,inner,n)
    for i in range(n):
        p.face([low[i-1],row[i-1],row[i],low[i]],c,(0,1,0))


def lathe(p,x,y,z,profile,color,n=20):
    p.loft([section(x,y+h,z,r,r,n) for h,r in profile],color)


def enamel(p,x,y,z,w,h,d,c,r=.03,lip=.006,n=2):
    p.loft([[(a,u,b) for a,b in rect(x,z,w-2*e,d-2*e,r,n)] for u,e in
            ((y-h*.5,lip),(y-h*.5+lip,0),(y+h*.5-lip,0),(y+h*.5,lip))],c)


def rail(p,x,y,z,length,vertical=False,color='brass',r=.012):
    def point(i,k):
        return (x if vertical else x+i,y+i if vertical else y,z+k)
    v=length/2
    path=[point(i,k) for i,k in [(-v,0),(-v,.034),(-v+.008,.045),(-v+.022,.049),
                                  (v-.022,.049),(v-.008,.045),(v,.034),(v,0)]]
    tube(p,path,r,color,8,(1,0,0) if vertical else (0,1,0))


def front(p,q,t,x,y,z,w,h,light=False,vertical=False,right=False):
    tone='pale' if light else 'lagoon'
    print_on(p,x,y,z,w,h,'walnut' if light else 'spruce')
    plate(p,x,y,z+.016,w-.014,h-.013,.029,tone,.012)
    border=.045 if light else .034
    # A small reveal at the internal edge and a recessed centre panel.
    print_on(q,x,y,z+.032,w-2*border,h-2*border,'rope' if light else 'spruce',.008)
    print_on(q,x,y,z+.034,w-2*border-.014,h-2*border-.014,'chalk' if light else 'jade',.006)
    tx=x+((w*.5-.08)*(1 if right else -1) if vertical else 0)
    ty=y-h*.5+.111 if light else y+h*.5-.101
    if not vertical and h<.255:ty=y
    rail(t,tx,ty,z+.025,.118 if vertical else min(w*.59,.211),vertical)


def base_unit(w):
    m=kit('Service')
    p,q,t=m.layers
    p.box((0,.063,-.032),(w-.104,.124,1.194),'darkwood')
    p.box((0,.496,-.006),(w-.008,.798,1.244),'spruce')
    for y,h in [(.244,.286),(.532,.286),(.783,.214)]:
        front(p,q,t,0,y,.618,w-.016,h)
    enamel(p,0,TOP-.035,0,w-.002,.07,1.399,'pale')
    q.box((0,TOP-.018,.697),(w-.044,.006,.006),'brass')
    return m.finish()


def tap_unit():
    m=kit('Galley')
    p,q,t=m.layers
    w=1.324
    p.box((0,.062,-.03),(w-.135,.12,1.19),'darkwood')
    p.box((0,.392,-.006),(w-.008,.591,1.242),'spruce')
    for s in (-1,1):
        p.box((s*.562,.792,-.006),(.19,.213,1.242),'spruce')
    p.box((0,.796,.532),(.949,.221,.171),'spruce')
    for s in (-1,1):
        front(p,q,t,s*.328,.498,.617,.656,.786,False,True,s==-1)
    # Open quartz slab and a depressed stainless bowl with a drain.
    for side in (-1,1):
        p.box((side*.537,TOP-.035,0),(.249,.07,1.4),'pale')
    for z,d in ((-.441,.518),(.519,.362)):
        p.box((0,TOP-.035,z),(.825,.07,d),'pale')
    p.loft([[(u,h,v) for u,v in rect(0,.078,w,d,r,4)] for h,w,d,r in (
        (TOP+.002,.906,.637,.098),(TOP+.009,.882,.611,.091),(TOP+.011,.806,.523,.072),
        (TOP+.002,.782,.501,.062),(.752,.733,.462,.093),(.724,.682,.431,.109))],
        lambda j,i:['steel','metal','alloy','steel','alloy'][j],False)
    skin(p,0,.723,.078,.692,.438,'alloy',.103,4)
    for y,r,c in ((.725,.067,'nickel'),(.726,.051,'metal'),(.728,.033,'ink')):
        ring(t,.182,y,.035,r,c,20)
    # Gracefully bent spout with an aerator and a side lever.
    lathe(q,0,TOP,-.339,[(.001,.056),(.011,.056),(.022,.041),(.107,.036),(.12,.031)],'metal',18)
    pipe=[(0,1.053,-.339),(0,1.266,-.339)]
    pipe.extend((0,1.266+.121*sin(pi*i/11),-.218-.121*cos(pi*i/11)) for i in range(1,12))
    tube(q,pipe+[(0,1.167,-.097)],.018,'metal',12)
    lathe(t,0,1.14,-.097,[(0,.018),(.012,.023),(.061,.022)],'brass',12)
    tube(t,[(.033,1.008,-.339),(.066,1.008,-.339),(.081,1.008,-.339)],.021,'metal',10)
    tube(t,[(.071,1.008,-.339),(.098,1.101,-.324)],.008,'metal',8)
    return m.finish()


def cooker():
    m=kit('Range')
    p,q,t=m.layers
    w=1.105
    p.box((0,.071,-.037),(.96,.14,1.23),'noir')
    p.box((0,.512,-.022),(w,.813,1.291),'steel')
    plate(p,0,.48,.629,1.102,.744,.072,'graphite',.024,3)
    plate(q,0,.443,.678,1.052,.526,.041,'iron',.026,2)
    print_on(q,0,.421,.703,.92,.377,'black',.031,2)
    print_on(q,0,.421,.705,.811,.314,'glass',.023,2)
    for i in range(4):
        print_on(t,0,.309+i*.016,.709,.724-i*.013,.006,'nickel')
    print_on(t,0,.153,.669,.86,.048,'noir')
    for i in range(-6,7):
        print_on(t,i*.062,.153,.671,.051,.006,'steel')
    plate(p,0,.803,.661,1.105,.19,.06,'metal',.023,2)
    rail(q,0,.655,.689,.846,False,'metal',.022)
    for x in (-.442,-.288,.288,.442):
        tube(q,[(x,.807,.689),(x,.807,.701),(x,.807,.747)],[.066,.059,.046],'nickel',16)
        disc(t,x,.807,.749,.04,'metal')
        print_on(t,x,.829,.751,.008,.026,'noir')
    print_on(q,0,.807,.697,.342,.113,'black',.012)
    # A seven-segment 7:26 display, wide enough to stay legible over the oven.
    for i,c in enumerate(('abg','abcde','acdefg')):
        x=(-.079,.008,.066)[i]
        for letter,dx,dy,w0,h in [('a',0,.027,.033,.005),('b',.016,.013,.005,.022),
                ('c',0,0,.033,.005),('d',-.016,-.013,.005,.022),('e',0,-.027,.033,.005),
                ('f',-.016,.013,.005,.022),('g',.016,-.013,.005,.022)]:
            if letter in c:print_on(t,x+dx,.807+dy,.699,w0,h,'aqua')
    for y in (.795,.819):disc(t,-.033,y,.699,.004,'aqua',7)
    enamel(p,0,TOP-.033,0,1.118,.066,1.395,'metal')
    slab(p,0,TOP+.005,.047,1.04,.013,1.17,'noir',.041,3)
    for x,z,r in [(-.261,-.226,.197),(.246,-.226,.222),(-.266,.351,.172),(.179,.342,.241)]:
        for j,u in enumerate((r,r*.906)):
            ring(q,x,TOP+.013,.003+z,u,'steel' if not j else 'graphite',36,u-.006)
        ring(t,x,TOP+.013,z,.035,'iron',14,.027)
    for i in range(5):
        ring(t,-.42+.039*i,TOP+.013,.574,.009,'coral' if not i else 'mint',10)
    return m.finish()

def icebox():
    m=kit('Satsuma')
    p,q,t=m.layers
    # Rounded twin doors, "Satsuma" sun motif and postcards held by magnets.
    p.box((0,.08,-.03),(.79,.137,1.145),'darkwood')
    enamel(p,0,1.251,-.056,.901,2.314,1.237,'ocean',.078,.043,4)
    for y,h in ((.812,1.389),(1.99,.927)):
        enamel(p,0,y,.253,.89,h,.814,'laguna',.085,.043,5)
        plate(p,0,y,.631,.877,h-.031,.121,'teal',.071,4)
        plate(q,0,y,.683,.84,h-.062,.054,'jade',.061,4)
    for y in (1.492,1.542):
        plate(q,0,y,.694,.807,.024,.036,'brass',.011,2)
    for y,h in [(1.151,.46),(1.795,.323)]:
        rail(q,-.317,y,.708,h,True,'metal',.023)
    disc(q,0,2.208,.712,.084,'brass',28)
    disc(q,0,2.209,.714,.068,'orange',26)
    for i in range(5):
        print_on(t,0,2.211-.011*i,.716,.266-i*.021,.005,'chalk')
    for i,(x,y) in enumerate([(.158,1.918),(-.052,1.222),(.201,.962)]):
        print_on(q,x,y,.712,.176,.149,'chalk')
        print_on(t,x,y+.011,.714,.152,.105,['papaya','sky','pink'][i])
        disc(t,x+.02,y+.021,.715,.034,'yellow')
        print_on(t,x,y-.011,.716,.152,.032,'ocean')
        print_on(t,x,y-.035,.718,.152,.015,'jade')
        for j in range(3):
            print_on(t,x-.04+j*.043,y-.057,.719,.032,.005,'walnut')
        tube(t,[(x-.027,y+.074,.706),(x-.027,y+.074,.732)],.018,('papaya','honey','sunset')[i],10)
    return m.finish()


def upper():
    m=kit('Larder')
    p,q,t=m.layers
    p.box((0,2.373,-.408),(1.302,.945,.547),'teak')
    for s in (-1,1):
        front(p,q,t,.325*s,2.376,-.13,.646,.919,True,True,s<0)
    q.box((0,2.876,-.389),(1.311,.065,.615),'wood')
    q.box((0,1.866,-.391),(1.314,.074,.615),'wood')
    q.box((0,1.824,-.185),(1.194,.015,.076),'lamp')
    return m.finish()


def canopy():
    m=kit('Extractor')
    p,q,t=m.layers
    slab(p,0,2.668,-.402,.483,1.175,.396,'steel',.029,2)
    p.loft([[(u,y,v) for u,v in rect(0,z,w,d,r,3)] for y,z,w,d,r in [
        (1.974,-.174,1.029,1.012,.067),(2.086,-.174,1.028,1.011,.067),
        (2.113,-.192,.995,.962,.058),(2.314,-.401,.514,.445,.037)]],'metal')
    plate(q,0,2.031,.329,.903,.054,.016,'graphite',.014)
    for i in range(5):
        disc(t,(i-2)*.045,2.033,.339,.012,'aqua' if i==2 else 'metal')
    for x in (-.31,.31):
        lathe(q,x,1.955,.185,[(0,.054),(.014,.062),(.026,.064)],'lamp',16)
    for i in range(12):
        q.box((0,1.968,-.447+i*.045),(.829,.009,.033),'nickel')
    return m.finish()


def splash():
    m=kit('Kingfisher')
    p,q,t=m.layers
    p.box((0,1.656,-.683),(4.513,1.537,.031),'grout')
    rng=random.Random(451)
    # Hand-laid glazes, offset joins. An inset wave runs the length of the wall.
    for j in range(11):
        cols=19+j%2
        step=4.5/19
        for i in range(cols):
            w=step*.5 if j%2 and i in (0,cols-1) else step
            x=-2.25+step*(i+(.5 if j%2==0 else .25 if i==0 else -.25 if i==cols-1 else 0))
            y=1.035+j*.127
            index=rng.choice((2,3,4,3,5,4))
            if j==3 or j==4 and i%3==0:index=rng.choice((0,1,2))
            print_on(q,x,y,-.664,w-.006,.12,TILE[index])
            if index<2:
                print_on(t,x,y-.011,-.662,w-.028,.012,'brass')
    p.box((0,1.004,-.632),(4.501,.086,.053),'rope')
    return m.finish()


def stoneware(p,x,y,z,c='glaze',r=.07,h=.106):
    lathe(p,x,y,z,[(0,r*.67),(.04*h,r*.78),(.29*h,r),(.55*h,r*1.018),
                    (h,r),(.999*h,r-.006),(.901*h,r-.007)],c,14)


def mug(p,x,y,z,c='chalk'):
    stoneware(p,x,y,z,c,.058,.126)
    tube(p,[(x+.048+.053*sin(pi*i/9),y+.071+.041*cos(pi*i/9),z) for i in range(10)],.0085,c,7,(0,0,1))
    ring(p,x,y+.117,z,.049,'coffee',16)


def planter(p,q,x,y,z,size):
    lathe(p,x,y,z,[(0,.129*size),(.033*size,.157*size),(.37*size,.216*size),
        (.38*size,.224*size),(.409*size,.224*size),(.414*size,.199*size),(.37*size,.191*size)],
        lambda j,i:['teak','clay','papaya','rust','papaya','clay'][j],17)
    ring(q,x,y+.393*size,z,.19*size,'darkwood')
    for i in range(13):
        a=i*2.4
        h=(1.05+.172*sin(7.119*i)+.32*(i%2))*size
        d=(.42+.16*cos(i)+.065*(i%2))*size
        def point(t,v=0):
            r=d*(.169+t**1.54)
            return (x+r*cos(a)+v*sin(a)*size,y+.363*size+h*(1.55*t-.609*t**3)-abs(v)*.53*size,
                    z+r*sin(a)-v*cos(a)*size)
        tube(q,[point(0),point(.244),point(.459)],.0076*size,'leaf')
        for j in range(5):
            u=.349+j*.13
            v=u+.13
            def width(k):
                return .112*sin((k-.347)*pi/.655)**.65
            for s in (-1,1):
                # Folded elliptical blades, front and underside in different greens.
                a0,a1,b0,b1=point(u),point(v),point(u,s*width(u)),point(v,s*width(v))
                face=[a0,b0,b1,a1]
                p.face(face,('green','basil','shade','leaf','lime')[i%5],(0,1,0))
                p.face([(a,b-size*.0026,c) for a,b,c in face],'shade',(0,-1,0))


def crock():
    m=kit('Crock')
    p,q,t=m.layers
    for j in range(3):
        x=(j-1)*.168
        h=.172+j*.046
        stoneware(p,x,0,0,['glaze','honey','coral'][j],.072,h)
        lathe(q,x,h,0,[(0,.071),(.016,.074),(.024,.067),(.026,.018),(.041,.017)],'walnut',14)
        print_on(t,x,h*.605,.074,.041,.034,'wood',.009)
    return m.finish()

def pour_over():
    m=kit('Café')
    p,q,t=m.layers
    enamel(p,0,.031,0,.316,.062,.376,'metal')
    enamel(p,0,.209,-.09,.295,.407,.207,'teal')
    enamel(p,0,.375,0,.322,.145,.348,'jade',.033,.023,4)
    plate(q,0,.373,.178,.262,.084,.014,'iron',.014)
    for i in range(3):
        disc(q,-.044+.044*i,.378,.189,.014,('honey','aqua','coral')[i])
    tube(q,[(0,.313,.09),(0,.286,.09),(0,.279,.089)],[.046,.041,.037],'metal',12)
    tube(t,[(0,.297,.09),(-.147,.278,.227)],[.014,.024],'walnut',10)
    tube(t,[(.115,.307,.089),(.162,.271,.127),(.186,.235,.142),(.193,.113,.133)],.008,'metal',8)
    mug(q,0,.062,.089,'papaya')
    return m.finish()


def torpedo():
    m=kit('Counter')
    p,q,t=m.layers
    p.box((0,.088,0),(2.351,.162,.901),'walnut')
    enamel(p,0,.59,-.073,2.524,.991,1.015,'teak',.11,.031,5)
    for i in range(32):
        x=-1.126+i*2.252/31
        slab(q,x,.608,.439,.043,.919,.035,'beech',.013,2)
    enamel(p,0,1.147,0,2.771,.12,1.263,'pale',.139,.017,5)
    for z in (-.627,.627):
        q.box((0,1.152,z),(2.496,.012,.012),'brass')
    # Long rail kept below the seat pans.
    tube(q,[(-1.092,.266,.389),(-1.092,.266,.562),(-1.04,.266,.624),(1.04,.266,.624),
            (1.092,.266,.562),(1.092,.266,.389)],.021,'brass',10,(0,1,0))
    for i in range(3):
        plate(q,(i-1)*.771,.559,-.586,.759,.792,.031,'wood',.025)
        plate(q,(i-1)*.771,.561,-.607,.698,.716,.019,'beech',.012)
        x=(i-1)*.771
        tube(t,[(x-.09,.833,-.614),(x-.09,.833,-.655),
                (x+.09,.833,-.655),(x+.09,.833,-.614)],.012,'brass')
    return m.finish()


def stool():
    m=kit('Stool')
    p,q,t=m.layers
    lathe(p,0,0,0,[(.005,.233),(.031,.237),(.049,.218),(.064,.113),(.089,.056),
        (.152,.031),(.576,.031),(.648,.059),(.678,.172),(.698,.171)],'nickel',20)
    lathe(q,0,0,0,[(.214,.038),(.236,.041),(.243,.038)],'brass',16)
    tube(q,[(0,.226,0),(-.186,.226,-.166),(-.178,.226,-.206),(.178,.226,-.206),
            (.186,.226,-.166),(0,.226,0)],.013,'brass',9,(0,1,0))
    lathe(p,0,0,0,[(.682,.212),(.699,.253),(.724,.273),(.79,.275),(.818,.251),
                     (.833,.209),(.834,.164)],lambda j,i:'mint' if j==3 else 'jade',28)
    for x in (-.174,.174):
        tube(q,[(x,.698,.123),(x,.807,.204),(x,.961,.213)],.014,'brass',9)
    plate(q,0,1.003,.207,.46,.19,.086,'jade',.081,4)
    for x in (-.143,.143):
        disc(t,x,1.006,.253,.012,'brass')
    return m.finish()


def luminaire():
    m=kit('Cane')
    p,q,t=m.layers
    tube(p,[(0,0,0),(0,-.738,0)],.008,'walnut')
    lathe(p,0,0,0,[(-.049,.062),(-.032,.093),(-.003,.093)],'brass',16)
    lathe(p,0,0,0,[(-1.009,.105),(-.974,.139),(-.899,.148),(-.807,.131),
                    (-.755,.093),(-.721,.064),(-.705,.055)],'lamp',24)
    for y,r in [(-1.019,.23),(-.872,.237),(-.781,.159),(-.73,.073)]:
        # The bands are open on the inside. Solid caps cut through the bulb
        # and leave a one-pixel, high-contrast seam at normal playing distance.
        q.loft([section(0,h,0,d,d,32) for h,d in (
            (y,r),(y+.019,r+.003),(y+.019,r-.007),(y,r-.009),(y,r))],'beech',False)
    for i in range(15):
        a=i*TAU/15
        tube(t,[(r*cos(a),y,r*sin(a)) for r,y in (
            (.068,-.718),(.17,-.789),(.237,-.864),(.251,-.929),(.231,-1.011))],
            .012,'rattan',7,(-sin(a),0,cos(a)))
    return m.finish()

def trinkets():
    m=kit('SpareKeys')
    p,q,t=m.layers
    lathe(p,0,0,0,[(.001,.147),(.013,.171),(.037,.224),(.059,.231),(.068,.227),
                    (.071,.216),(.055,.212),(.022,.16)],lambda j,i:'brass' if j in (4,5) else 'jade',32)
    for i in range(16):
        a=TAU*i/16
        ring(t,.194*cos(a),.047,.194*sin(a),.008,'pearl',7)
    path=[(.031*cos(i*TAU/20),.031,.041+.031*sin(i*TAU/20)) for i in range(21)]
    tube(q,path,.0039,'brass',6,(0,1,0))
    slab(q,-.062,.037,.047,.112,.023,.066,'black',.021,4)
    slab(t,-.064,.049,.046,.094,.005,.056,'metal',.017,3)
    for i in range(3):
        slab(t,-.091+.026*i,.053,.046,.021,.004,.038,['noir','noir','coral'][i],.004)
    ring(q,.057,.037,.033,.023,'gold',17,.011)
    q.box((.102,.034,.033),(.067,.009,.014),'gold')
    for i,b in enumerate([.016,.021,.013]):
        t.box((.1+i*.015,.034,.031-b*.5),(.008,.009,b),'gold')
    # The same tiny chair stamp as the key passed between the two leads.
    tube(t,[(0,.034,.023),(.002,.037,-.036)],.004,'metal')
    slab(q,.003,.035,-.073,.077,.015,.105,'papaya',.024,3)
    ring(t,.003,.044,-.041,.009,'brass',12)
    ring(t,.003,.045,-.041,.004,'wood',10)
    skin(q,.003,.044,-.086,.056,.061,'honey',.007,2)
    # Clip the bars to the frame at each joint. Overlapping faces at this
    # scale would leave dark spots on the engraving in the close-up.
    for l,r,low,high in [(-.445,-.313,-.78,.846),(.259,.379,-.78,-.175),
                         (-.313,.471,-.175,.005),(-.313,.276,.568,.696),
                         (.166,.276,.005,.568)]:
        skin(t,.003-.014*(l+r),.045,-.086-.014*(low+high),.028*(r-l),.028*(high-low),'walnut')
    return m.finish()


def fruit():
    m=kit('CaraCara')
    p,q,t=m.layers
    lathe(p,0,0,0,[(0,.103),(.022,.139),(.058,.178),(.113,.21),(.127,.211),(.127,.196),
                    (.111,.19),(.058,.154),(.031,.115)],lambda j,i:'honey' if j==3 else 'glaze')
    for i in range(8):
        a=i*TAU/8
        x,z=.137*cos(a),.137*sin(a)
        p.oval((x,.108,z),(.056,.057,.056),['orange','saffron','lime'][i%3],12,7)
        t.oval((x,.161,z),(.006,.007,.006),'olive',6,3)
    for i in range(4):
        a=i*TAU/4+.28
        x,z=.074*cos(a),.074*sin(a)
        q.oval((x,.179,z),(.06,.063,.061),'orange' if i%2 else 'papaya',14,8)
        tube(t,[(x,.238,z),(x-.006,.256,z)],.005,'leaf')
        t.oval((x+.018,.239,z-.012),(.038,.004,.015),'green',8,4,.178)
    q.oval((.009,.212,.013),(.052,.059,.062),'honey',12,7)
    return m.finish()


def kitchen():
    return [icebox(),tap_unit(),base_unit(1.287),cooker(),upper(),canopy(),splash(),crock(),
            pour_over(),torpedo(),stool(),luminaire(),trinkets(),fruit()]


def layout():
    parts=[]
    def put(key,x,y,z,a=0,size=(1,1,1),**more):
        row=dict(model=key,x=x,y=y,z=z,a=a,**more)
        if size!=(1,1,1):row.update(width=size[0],height=size[1],depth=size[2])
        parts.append(row)
    def line(key,z,s=1):
        put(key,6.056,0,z,EAST,(s,1,1))
    line('Satsuma',-2.888)
    line('Galley',-1.769)
    line('Service',-.46)
    line('Range',.744)
    line('Service',1.698,.61)
    line('Larder',-1.768)
    line('Larder',-.458)
    line('Larder',1.696,.599)
    line('Extractor',.744)
    line('Kingfisher',-.174)
    put('Crock',6.374,TOP+.001,-.427,EAST)
    put('Café',6.158,TOP+.001,1.711,EAST-.121)
    put('Counter',2.91,0,-1.95)
    put('SpareKeys',2.55,1.208,-1.621,-.372)
    put('CaraCara',3.591,1.208,-2.117)
    for i in (-1,1):
        put('Stool',2.89+i*.72,0,-.562,-i*.138)
        put('Cane',2.91+i*.598,3.273,-1.936)
    for key,x,y,z,a,size in [
        ('Skillet',5.711,.978,.923,EAST-.456,1.07),
        ('Plate',5.681,TOP+.002,1.701,.341,1.024),
        ('Board',5.699,TOP+.001,-.46,EAST-.095,1.51),
        ('avocado',5.608,1.007,-.598,.447,1.069),
        ('tomato',5.626,1.007,-.492,.178,1.146),
        ('bread',5.742,1.007,-.353,.289,1.0)]:
        put(key,x,y,z,a,(size,size,size),grocery=True)
    from bayside_rooms import decorate
    decorate(put)
    return parts

def surface(model):
    for ob in model.objects:
        for mat in ob.data.materials:
            slot=mat.name.split(' / ')[-1]
            bsdf=mat.node_tree.nodes.get('Principled BSDF')
            rough=.554
            if slot in METALS:
                bsdf.inputs['Metallic'].default_value=.727
                rough=.238
            if slot in ('lamp','aqua'):
                bsdf.inputs['Emission Color'].default_value=mat.diffuse_color
                bsdf.inputs['Emission Strength'].default_value=3.15 if slot=='lamp' else .875
            if slot in ('glaze','noir','glass','jade','pearl','lagoon','pale','porcelain') or model.key=='Kingfisher':
                bsdf.inputs['Coat Weight'].default_value=.278
                bsdf.inputs['Coat Roughness'].default_value=.197
                rough=.278
            if slot in ('canvas','linen','yacht','cotton','mat','stripe','velvet','leather'):
                bsdf.inputs['Sheen Weight'].default_value=.264
                rough=.786
            bsdf.inputs['Roughness'].default_value=rough


def assemble(stage,models,places):
    wanted={q['model'] for q in places}
    import market
    market.models.clear()
    for fn in (market.fixtures,market.pantry,market.counter,market.produce):
        fn()
    table={m.key:m for m in models}
    for m in market.models:
        if m.key in wanted:
            table[m.key]=m
            for ob in m.objects:
                for face in ob.data.polygons:face.use_smooth=False
        else:
            for ob in m.objects:
                bpy.data.objects.remove(ob,do_unlink=True)
            bpy.data.collections.remove(m.collection)
    used=set()
    for q in places:
        key=q['model']
        model=table[key]
        for src in model.objects:
            ob=src
            if key in used:
                ob=src.copy()
                model.collection.objects.link(ob)
            ob.location=xyz((q['x'],q['y'],q['z']))
            ob.scale=(q.get('width',1),q.get('depth',1),q.get('height',1))
            ob.rotation_euler[2]=-q.get('a',0)
            if q.get('spin'):
                for frame in (1,241):
                    ob.rotation_euler[2]=-q['a']-q['spin']*(frame-1)/30
                    ob.keyframe_insert('rotation_euler',index=2,frame=frame)
                for k in ob.animation_data.action.fcurves[0].keyframe_points:k.interpolation='LINEAR'
        used.add(key)
    assert set(table)==used, set(table)-used
    preview_shell()


def preview_shell():
    # A mock-up of the walkable shell. The runtime inserts the real front door,
    # exterior walls and panorama at the address in the player's map.
    shell=kit('Shell')
    p=shell.layers[0]
    for i in (-1,1):p.box((i*6.83,1.64,-.016),(.11,3.28,10.668),'chalk')
    p.box((0,3.265,.05),(13.6,.146,10.8),'pearl')
    p.box((0,-.055,.05),(13.6,.11,10.8),'beech')
    p.box((0,-.069,-6.64),(13.6,.114,2.66),'pale')
    p.box((0,3.08,-5.34),(13.61,.42,.25),'chalk')
    for x,w in ((-5.38,2.85),(5.88,1.88)):p.box((x,1.49,-5.34),(w,2.98,.22),'chalk')
    for x,w in ((-3.79,6.041),(3.87,5.881)):p.box((x,1.64,5.312),(w,3.28,.12),'pale')
    p.box((.09,2.875,5.312),(1.68,.823,.12),'pale')
    return shell.finish()


def light_set(stage):
    stage.world=bpy.data.worlds.new('Biscayne morning')
    stage.world.use_nodes=True
    env=stage.world.node_tree.nodes['Background']
    env.inputs['Color'].default_value=(.645,.848,1,1)
    env.inputs['Strength'].default_value=1.68
    col=bpy.data.collections.new('Sun, bounce and practicals')
    stage.collection.children.link(col)
    def light(name,pos,at,c,energy,w=1,h=1):
        lamp=bpy.data.lights.new(name,'SUN' if name=='Morning' else 'AREA')
        lamp.energy=energy
        lamp.color=linear(c)[:3]
        if lamp.type=='AREA':
            lamp.shape='RECTANGLE'
            lamp.size=w
            lamp.size_y=h
        else:lamp.angle=.044
        ob=bpy.data.objects.new(name,lamp)
        col.objects.link(ob)
        ob.location=xyz(pos)
        ob.rotation_euler=(Vector(xyz(at))-ob.location).to_track_quat('-Z','Y').to_euler()
    light('Morning',(-8,4.1,-9),(1.7,.1,1.7),'#ffd19b',6.44)
    light('Sky',(.15,1.953,-5.075),(1.21,.368,1.6),'#d7ecff',822,8.82,2.1)
    for x in (2.312,3.508):light('Pendant',(x,2.236,-1.936),(x,0,-1.936),'#ffd093',26,.344,.344)
    for z,w in ((-1.768,1.17),(-.458,1.17),(1.696,.677),(.744,.823)):
        light('Counter',(5.954,1.751,z),(6.252,.697,z),'#ffdfa7',19,.142,w)
    light('Dining',(2.31,3.17,1.882),(2.08,.38,2.175),'#ffe4c4',276,3.109,2.859)
    light('Lounge bounce',(-3.393,3.07,1.269),(-4.076,.67,.527),'#ffefdf',241,3.37,2.21)
    light('Galley bounce',(3.214,2.074,.058),(6,1.178,-.147),'#ffedd5',125,2.54,1.249)
    light('Breakfast bounce',(-1.145,2.045,-2.241),(2.24,1.15,-1.13),'#ffead7',181,1.871,1.479)


def cameras(stage):
    views=bpy.data.collections.new('Viewpoints')
    stage.collection.children.link(views)
    def camera(name,location,look,lens):
        data=bpy.data.cameras.new(name)
        ob=bpy.data.objects.new(name,data)
        views.objects.link(ob)
        ob.location=xyz(location)
        ob.rotation_euler=(Vector(xyz(look))-ob.location).to_track_quat('-Z','Y').to_euler()
        data.lens=lens
        data.clip_start=.018
        return ob
    stage.camera=camera('Kitchen',(1.186,1.63,2.843),(4.622,1.46,-.921),24)
    camera('Daybreak',(.724,1.607,4.226),(.103,1.288,-1.471),17.5)
    camera('Breakfast',(3.472,1.739,2.524),(5.898,1.163,-.331),25.5)
    camera('By the stove',(4.918,1.485,.446),(5.898,1.138,-.094),29)
    camera('B side',(-2.971,1.331,2.963),(-2.168,1.129,4.368),34)
    camera('Keys',(2.341,1.714,-1.426),(2.545,1.252,-1.62),43)
    camera('The stamp',(2.539,1.429,-1.633),(2.521,1.252,-1.701),55)
    camera('Veranda',(-.691,1.472,-6.976),(-4.244,.927,-6.802),31)
    camera('Lounge',(.684,1.388,-3.276),(-4.371,1.166,.412),23)
    camera('Guest room',(.421,1.473,1.297),(4.052,1.112,3.821),24)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':continue
        space=area.spaces.active
        space.shading.color_type='MATERIAL'
        space.shading.light='STUDIO'
        space.shading.show_cavity=True
        space.overlay.show_overlays=False
        space.region_3d.view_perspective='CAMERA'


def build():
    clear()
    from bayside_rooms import rooms
    models=kitchen()+rooms()
    places=layout()
    for m in models:
        surface(m)
        bake(m)
    models[0].meta['placements']=places
    export(models,'studio-bayside.js',20000)
    if os.getenv('DATA_ONLY'):return
    stage=bpy.context.scene
    stage.name='Bayside  •  Daybreak'
    stage.frame_start,stage.frame_end=1,240
    stage.render.fps=30
    stage.render.engine='CYCLES'
    stage.cycles.samples=64
    stage.cycles.max_bounces=7
    stage.cycles.use_denoising=True
    stage.render.resolution_x,stage.render.resolution_y=1920,1080
    stage.render.resolution_percentage=100
    stage.view_settings.view_transform='AgX'
    stage.view_settings.look='AgX - Medium High Contrast'
    assemble(stage,models,places)
    if not os.getenv("SKIP_WINDOW"):
        from bayside_sun import bake_floor
        bake_floor(stage)
    from bayside_rooms import surroundings
    surroundings()
    light_set(stage)
    cameras(stage)
    stage.frame_set(1)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-bayside.blend'),compress=True)


if __name__=='__main__':
    build()
