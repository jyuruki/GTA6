"""Ocean Beach swimming club. X runs down the ramp, Y is height, Z runs along the beach."""
from math import cos, pi, sin
from pathlib import Path
import os
import sys
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import TAU, export, xyz
from terminal_detail import Fixture, rect, slab, tube
from quays import timber, colors as pier, pilaster
from ramp import letter

palette={**pier,'lagoon':'#158b91','deep':'#12606d','roof':'#f9ecce','awning':'#ffb541',
    'ivory':'#fff0cb','coral':'#ec5544','cherry':'#aa3c42','grape':'#684459',
    'cream':'#ffdf9f','board':'#f4764b','tangerine':'#ef8532','peach':'#f9b793',
    'glass':'#32566a','lightpane':'#669597','screen':'#214555','ink':'#123446',
    'lamp':'#fff1c6','aqua':'#bcf4db','wet':'#65514b','rubber':'#1e3240',
    'whitewash':'#d5ede2','berry':'#c84d65','seaweed':'#388577','bead':'#ffd978',
    'latch':'#d8b276','ray':'#ffd765','foil':'#859bac','zip':'#384059',
    'canvas':'#f7d99d','tube':'#ed5733','cord':'#f3ba6b','neck':'#165666'}

deck,depth,lane=2.5,3.25,1.15
run,drop=8,1.21
def cabin(name):
    return Fixture(name,**palette)


def inscription(p,text,x,y,z,w,h,colour='lamp',spacing=1.16):
    # Reuse the triangulated enamel letters from the departure ramp.
    part=p.model.part(text)
    letter(part,text,0,y,0,w,h,spacing)
    for f in part.faces:
        p.face([(x,part.verts[i][2],z+part.verts[i][0]) for i in f],colour,(1,0,0))


def face_panel(p,x,y,z,w,h,thickness,c,r=.042,n=2):
    ring=rect(z,y,w,h,r,n)
    p.loft([[(t,h,v) for v,h in ring] for t in (x-thickness*.5,x+thickness*.5)],c)


def sunrise(p,x,y,z,r):
    def plane(points,c):
        p.face([(x,y+b*r,z-a*r) for a,b in points],c,(1,0,0))
    for i in range(10):
        a,b=pi*i/10,pi*(i+1)/10
        plane([(cos(a),sin(a)),(cos(b),sin(b)),(0,0)],'ray')
    plane([(-1.67,-.114),(1.67,-.114),(1.29,-.36),(-1.29,-.36)],'ivory')
    plane([(-.94,-.51),(.94,-.51),(.12,-.792),(-.12,-.792)],'ivory')


def frame():
    m=cabin('PatrolDeck')
    b,t,d=m.layers
    m.meta.update(deck=deck,depth=depth,lane=lane,run=run,drop=drop,pitch=.25)
    tip=deck+run
    grade=lambda u:-drop*max(0,min(1,(u-deck)/run))
    # The 1:6.61 grade starts exactly on the last level plank.
    def board(p,x0,x1,v0,v1,slot):
        p.face([(u,grade(u),v) for u,v in ((x0,v0),(x0,v1),(x1,v1),(x1,v0))],slot,(0,1,0))
    def side(p,x0,x1,z,h,high,slot):
        p.face([(u,grade(u)+v,z) for u,v in ((x0,h),(x1,h),(x1,high),(x0,high))],slot,(0,0,z))
    def end(p,x,z0,z1):
        p.face([(x,grade(x)+h,v) for h,v in ((0,z0),(-.23,z0),(-.23,z1),(0,z1))],
               'deep',(x,0,0))
    def rail(points,hi,r,c,part):
        path=[(x,grade(x)+hi,z) for x,z in points]
        tube(part,path,r,c,6,(0,1,0))
    for i in range(-10,42):
        span=depth if i<10 else lane
        board(b,i*.25,(i+1)*.25,-span,span,timber[(i+20)%len(timber)])
    for s in (-1,1):
        for bounds in [(-deck,deck,depth*s),(deck,tip,lane*s)]:
            lo,high,z=bounds
            side(b,lo,high,z,-.23,0,'deep')
            side(t,lo,high,z+s*.009,-.076,-.033,'ivory')
        end(b,deck,min(depth*s,lane*s),max(depth*s,lane*s))
    end(b,-deck,-depth,depth)
    end(b,tip,-lane,lane)
    # Pressure-treated trestles. Their buried length covers the full
    # change of beach grade across the three sites.
    for s in (-1,1):
        for u in (-2.217,0,2.186):
            slab(b,u,-.849,s*2.987,.257,1.625,.257,'piling',.027)
        for x in (4.124,7.541):
            slab(b,x,grade(x)-.715,s*.993,.199,1.366,.198,'piling',.017)
        for x in (-2.217,0):
            for sign in (-1,1):
                tube(t,[(x+1.109-.987*sign,-1.245,s*(2.96+.086*sign)),
                        (x+1.109+.987*sign,-.212,s*(2.96+.086*sign))],.076,'wood',6)
        # Smooth continuous handrail, a low kerb and two horizontal cables.
        outline=[(tip-.109,s*1.087),(deck-.078,s*1.087),
                 (deck-.078,s*3.173),(-deck+.08,s*3.173),(-deck+.08,s*.013)]
        rail(outline,1.043,.049,'ivory',b)
        rail(outline,.129,.061,'lagoon',t)
        for level in (.447,.749):rail(outline,level,.017,'wire',t)
        for i,(x,z) in enumerate(zip(outline,outline[1:])):
            steps=(5,2,3,2)[i]
            for j in range(steps):
                u=x[0]+(z[0]-x[0])*j/steps
                v=x[1]+(z[1]-x[1])*j/steps
                y=grade(u)
                b.box((u,y+.5,v),(.089,1.069,.089),'ivory')
                t.box((u,y+.095,v),(.136,.184,.132),'deep')
                d.box((u,y+.917,v),(.096,.121,.096),'coral')
                d.box((u,y+.789,v),(.096,.049,.096),'lagoon')
        u=-deck+.08
        if s==1:b.box((u,.5,0),(.089,1.073,.089),'ivory')
    for z in (-2.795,-.615,1.872):
        b.box((0,-.718,z),(4.654,.874,.102),'wood')
        for j in range(6):
            t.box((0,-.323-j*.135,z-.057),(4.61,.037,.042),'piling')
    # Canvas throw ring and a braided line on the seaward rail.
    def ring(a,r,x=.091):
        return (deck+x,.743+sin(a)*r,2.254+cos(a)*r)
    rows=[[ring(a*TAU/32,.323+.083*cos(j*TAU/7),.091+.076*sin(j*TAU/7)) for j in range(7)]
          for a in range(33)]
    t.loft(rows,lambda j,k:'ivory' if j%8 in (3,4) else 'tube',False)
    for s in (-1,1):
        v=2.254+.18*s
        t.pipe([(2.388,.822,v),(2.401,1.12,v),(2.53,1.139,v),(2.593,1.075,v)],.024,'metal')
    path=[ring(a*TAU/40,.422+.061*cos(a*TAU/20)**2,.126) for a in range(41)]
    d.pipe(path,.012,'cord',5,False)
    for j in range(4):
        a=TAU*(j+.5)/4
        d.pipe([ring(a,.379,.118),ring(a,.441,.136)],.02,'ivory',7)
    # A rescue tube stowed in two canvas webbing loops.
    x,y,z=2.537,.736,-2.166
    t.pipe([(x,y,z+v) for v in (-.603,-.581,-.486,-.371,-.301,.301,.371,.488,.584,.639)],
           [.018,.051,.126,.134,.134,.134,.134,.114,.064,.013],
           lambda j,k:'ivory' if j in (3,5) else 'coral',9)
    for s in (-1,1):
        v=z+.441*s
        d.pipe([(x-.174,1.066,v),(x+.057,1.121,v),(x+.152,.76,v),
                (x+.126,.618,v),(x,.569,v),(x-.114,.719,v)],.019,'neck',6)
    d.pipe([(x,y,z+.614),(x+.121,y-.324,z+.654),(x+.071,y-.576,z+.254),
            (x+.049,y-.162,z-.368)],.012,'cord',5)
    d.box((x+.131,y,z),(.033,.193,.061),'ivory')
    d.box((x+.136,y,z),(.034,.064,.197),'ivory')
    return m.finish()


def hut():
    m=cabin('PatrolHut')
    b,t,d=m.layers
    x=-.996
    m.meta.update(center=x,half=[1.285,1.768])
    # The flared glazing leans out from the coral shiplap. All bands
    # share boundaries, including the inset white horizon stripe.
    def skirt(p,rows):
        rings=[]
        for h,w,z,s,mat in rows:
            rings.append([(a,h,c) for a,c in rect(x+s,0,w,z,.122,3)])
        p.loft(rings,lambda k,i:rows[k][-1])
    skirt(b,[(-.035,2.465,3.44,0,'deep'),(.151,2.501,3.45,0,'cherry'),
             (.177,2.523,3.464,0,'coral'),(.643,2.557,3.502,0,'ivory'),
             (.728,2.559,3.502,0,'coral'),(.971,2.564,3.505,0,'deep'),
             (1.077,2.551,3.49,0,'glass'),(1.858,2.739,3.571,.071,'lightpane'),
             (2.247,2.829,3.613,.106,'deep'),(2.359,2.841,3.614,.112,'lagoon'),
             (2.578,2.837,3.614,.118,'screen')])
    for s in (-1,1):
        for y in (.264,.401,.536,.824):
            t.box((x,y,(1.746+.025*y)*s),(2.34,.024,.034),'cherry')
            if s>0:t.box((.262+.046*y,y,0),(.029,.017,3.279),'cherry')
        for v in (.737,1.602):
            b.pipe([(.281,1.006,v*s),(.539,2.332,(v+.05)*s)],.057,'ivory',6)
        b.pipe([(-2.257,1.023,s*1.646),(-2.314,2.385,s*1.684)],.071,'ivory',6)
        for u in (-.41,-1.42):
            t.pipe([(u,1.046,1.751*s),(u+.08,2.25,s*1.808)],.043,'deep',6)
        t.box((x,2.34,1.836*s),(2.8,.161,.141),'ivory')
        # A pair of half-open teal exterior shutters and two cleats.
        for j in range(6):
            d.box((x+.586,1.322+j*.137,1.842*s),(.973,.051,.131),'lagoon')
        d.box((x+.586,2.095,1.851*s),(1.023,.092,.157),'cream')
        d.box((x+.586,1.257,1.842*s),(1.024,.066,.148),'ivory')
        for u in (-1.74,-1.52):
            d.pipe([(u,1.062,1.72*s),(u,1.063,1.89*s)],.027,'metal',7)
        d.box((-1.63,1.062,1.89*s),(.41,.042,.084),'brass')
    # Angled awning with returned edges, a rolled fascia and a rear tray.
    skirt(b,[(2.569,3.08,4.08,.175,'deep'),(2.654,3.412,4.32,.235,'ivory'),
             (2.744,3.441,4.34,.234,'lagoon'),(2.828,3.394,4.303,.236,'roof'),
             (2.875,3.232,4.198,.238,'roof')])
    for s in (-1,1):
        b.box((-.863,2.892,1.976*s),(3.097,.124,.073),'deep')
        t.pipe([(.238,.941,s*1.638),(.476,1.102,s*1.635),(.998,2.323,s*1.75)],
               .048,'deep',7)
    # Nine scallops cover the queue.
    n=9
    def strip(u,j):
        z=-2.064+j*4.128/n
        return (.603+u,2.563-u*.239-.039*sin(pi*u/.917),z)
    for j in range(n):
        slot='awning' if j%2 else 'ivory'
        for i in range(4):
            a=.917*i/4
            c=.917*(i+1)/4
            b.face([strip(a,j),strip(a,j+1),strip(c,j+1),strip(c,j)],slot,(0,1,0))
        u,y,z=strip(.917,j)
        w=4.128/n
        path=[(u,y,z),(u,y,z+w)]
        path.extend((u+.026,y-.128-.084*sin(pi*i/7),z+w*(1-i/7)) for i in range(8))
        t.face(path,slot,(1,0,0))
    t.pipe([(1.493,2.339,-2.117),(1.493,2.339,2.117)],.034,'alloy',8)
    # Enamel crest and notice desk. The three stations can share
    # identical architecture without tripling the glass and brass.
    face_panel(b,.702,3.116,0,3.053,.553,.219,'deep',.096,3)
    face_panel(t,.816,3.119,0,2.976,.481,.026,'lagoon',.068,3)
    inscription(t,'OCEAN  BEACH',.847,3.113,-.171,2.194,.253)
    sunrise(t,.847,3.098,1.147,.136)
    slab(b,.45,1.024,0,.628,.093,2.933,'ivory',.05,3)
    slab(t,.461,.963,0,.471,.041,2.737,'lagoon',.032)
    face_panel(b,.321,.493,0,1.761,.562,.126,'deep')
    inscription(t,'SWIM',.41,.517,0,1.168,.239,'ivory',1.3)
    for j in range(3):
        t.box((.401,.332,(-1+j)*.278),(.025,.028,.203),('cream','awning','coral')[j])
    for s in (-1,1):
        u=.469
        # Ashlar trim and an angled gooseneck lamp.
        t.pipe([(u,2.11,s*1.43),(.723,2.098,s*1.43),(.755,2.006,s*1.43)],.025,'metal',7)
        t.pipe([(.755,2.047,s*1.43),(.755,1.963,s*1.43)],[.039,.115],'deep',12)
        d.oval((.755,1.973,s*1.43),(.076,.032,.076),'foam',10,4)
        # Three sand weights stabilise the counter top shade.
        for j in range(3):d.box((.445,1.094+j*.032,s*1.081),(.243,.029,.227),('deep','coral','cream')[j])
    # Rear access, louvered vent and solar rack.
    face_panel(b,-2.351,1.154,-.56,1.254,2.31,.19,'ivory')
    face_panel(t,-2.456,1.124,-.56,1.091,2.127,.047,'deep')
    face_panel(t,-2.491,1.579,-.56,.869,.986,.055,'glass')
    d.box((-2.526,.931,-.951),(.142,.058,.229),'brass')
    for j in range(8):
        d.box((-2.41,1.369+j*.094,.823),(.121,.042,.781),'lagoon')
    for side in (-1,1):
        z=.831*side
        slab(t,-.679,2.91,z,1.913,.046,1.506,'foil',.027)
        for i in range(5):
            for j in range(3):
                d.box((-.679+.366*(i-2),2.948,z+(j-1)*.472),(.349,.029,.446),'screen')
    b.pipe([(-1.828,2.84,-1.462),(-1.828,4.453,-1.462)],[.049,.028],'metal',8)
    t.oval((-1.828,4.489,-1.462),(.065,.067,.065),'brass',9,5)
    return m.finish()

def number(i):
    m=cabin('WatchNumber%d'%i)
    b,t,d=m.layers
    x,y,z=.518,1.588,1.174
    face_panel(b,x,y,z,.634,.682,.096,'deep',.118,3)
    face_panel(b,x+.052,y,z,.578,.629,.021,'ivory',.088,2)
    inscription(b,'0%d'%i,x+.081,y+.056,z,.461,.296,'cherry',1.052)
    for j in range(i):
        b.box((x+.074,y-.172,z+(j-(i-1)/2)*.127),(.012,.043,.092),'lagoon')
    for j in (-1,1):
        for k in (-1,1):
            d.pipe([(x+.049,y+j*.247,z+k*.224),(x+.078,y+j*.247,z+k*.224)],.017,'brass',6)
    return m.finish()


def flag():
    m=cabin('BeachPennant')
    b,t,d=m.layers
    m.meta.update(socket=[-1.828,4.401,-1.462])
    def fold(u,h):
        return ((.103+.033*h)*sin(TAU*u)*u**.63,-h*(.582-.483*u)-.104*u+.064*sin(pi*u),
                u*1.372+.021)
    def panel(k,v):
        u=k/13
        w=(k+1)/13
        b.face([fold(a,y/3) for a,y in ((u,v),(w,v),(w,v+1),(u,v+1))],
               'ivory' if k in (2,3) else 'coral' if v!=2 else 'awning',(1,0,0))
    for i in range(13):
        for j in range(3):panel(i,j)
    for y in (-.049,-.547):
        t.pipe([(0,y-.027,0),(0,y+.027,0)],.047,'brass',8)
    return m.finish()


def gates():
    m=cabin('SprintBuoy')
    b,t,d=m.layers
    pilaster(b,0,0,[(-.367,.089,'wet'),(-.213,.282,'coral'),(-.076,.341,'tangerine'),
                    (.138,.341,'ivory'),(.212,.322,'tangerine'),(.493,.178,'coral'),
                    (.549,.114,'deep'),(.58,.107,'deep')],12)
    pilaster(t,0,0,[(.527,.036,'brass'),(.617,.064,'ivory'),(.844,.057,'coral'),
                    (.902,.052,'ivory'),(.936,.044,'foam'),(1.07,.05,'foam'),(1.092,.03,'foam')],10)
    for j in range(4):
        a=TAU*j/4
        p=[(r*cos(a),y,r*sin(a)) for r,y in ((.228,.338),(.289,.351),(.287,.411),(.211,.399))]
        d.pipe(p,.018,'tube',5)
        a+=TAU/8
        t.face([(r*cos(a+k),y,r*sin(a+k)) for r,y,k in ((.317,.244,-.103),(.317,.244,.103),
               (.236,.403,.139),(.236,.403,-.139))],'ivory')
    m.meta.update(r=.341)
    return m.finish()


def float_ball():
    m=cabin('SwimFloat')
    b,t,d=m.layers
    pilaster(b,0,0,[(-.111,.047,'coral'),(-.029,.13,'ivory'),(.022,.13,'coral'),
                    (.099,.095,'coral'),(.133,.042,'coral')],8)
    t.pipe([(-.042,.122,0),(-.039,.162,0),(.039,.162,0),(.042,.122,0)],.013,'ivory',5,axis=(0,0,1))
    return m.finish()


def turnaround():
    m=cabin('TurnBuoy')
    b,t,d=m.layers
    pilaster(b,0,0,[(-.412,.32,'wet'),(-.183,.483,'tube'),(.14,.472,'ivory'),
                    (.259,.466,'coral'),(.826,.402,'tube'),(.868,.398,'ivory'),
                    (1.062,.371,'tube'),(1.16,.307,'coral'),(1.198,.23,'coral')],12)
    for j in range(4):
        a=j*pi/2
        ca,sa=cos(a),sin(a)
        # Split each chevron on the seam of the 12-sided float.
        def point(y,z):
            r=.473-.113*(y-.26)-.26795*abs(z)
            return (r*ca-z*sa,y,r*sa+z*ca)
        for s in (-1,1):
            t.face([point(y,s*z) for y,z in ((.732,.0),(.567,.192),(.43,.192),(.596,0))],
                   'ivory',(ca,0,sa))
        t.pipe([(x*ca,y,x*sa) for x,y in ((.448,.292),(.526,.316),(.516,.39),(.442,.41))],.024,'tube',6)
    pilaster(b,0,0,[(1.192,.06,'neck'),(1.238,.078,'brass'),(1.267,.074,'foam'),
                    (1.376,.078,'foam'),(1.422,.053,'foam')],9)
    return m.finish()


def start():
    m=cabin('StartSail')
    b,t,d=m.layers
    b.pipe([(0,-.15,0),(0,1.136,0),(0,2.611,0),(0,2.749,.087),(0,2.801,.198)],
           [.031,.03,.026,.026,.026],'alloy',7)
    # A feather cut, with hem and a white chevron inset in each panel.
    def point(u,v):
        edge=.53+.093*sin(v*pi)
        top=2.807-.269*u**3
        foot=.689+.677*u**2
        x=.085*sin(pi*u)*(.342+.658*sin(pi*v))+.072*u*v
        return (x,foot+v*(top-foot)+(.222-.32*v)*sin(pi*u)*sin(pi*v),.008+edge*u)
    for k in range(6):
        for j in range(13):
            slot='ivory' if j in (4,5,8) else 'awning' if j<4 or j>10 else 'coral'
            b.face([point(u/6,v/13) for u,v in ((k,j),(k+1,j),(k+1,j+1),(k,j+1))],slot,(1,0,0))
    for s in (-1,1):
        t.pipe([(0,.633,0),(.551*s,.013,.443*s)],.012,'cord',5)
        t.pipe([(.531*s,-.066,.417*s),(.581*s,.101,.474*s)],.025,'deep',6)
    t.pipe([(0,.053,0),(0,.129,0)],.067,'lagoon',8)
    d.pipe([point(1,v/13) for v in range(14)],.014,'ivory',6)
    return m.finish()

def parasol():
    m=cabin('BeachShade')
    b,t,d=m.layers
    b.pipe([(0,-.179,0),(0,1.34,0),(0,2.482,0)],[.046,.043,.031],'ivory',7)
    # Ten stitched panels with scallops at the taped hem. One continuous
    # surface serves as lining and outer, so a long lens sees no z-fighting.
    n=10
    def at(j,u,v):
        s=sin(u*pi)
        r=.071+(1.324-.06*s)*v
        h=2.438-(.326+.047*s)*v**1.62
        a=(j+u)*TAU/n
        return r*cos(a),h,r*sin(a)
    def fringe(j,u):
        x,y,z=at(j,u,1)
        return x*.98,y-.095-.062*sin(pi*u),z*.98
    for j in range(n):
        slot='lagoon' if j%2 else 'ivory'
        for i in range(4):
            u,w=i*.25,(i+1)*.25
            for k in range(3):
                b.face([at(j,s,v/3) for s,v in ((u,k),(w,k),(w,k+1),(u,k+1))],slot,(0,1,0))
            b.face([at(j,u,1),at(j,w,1),fringe(j,w),fringe(j,u)],slot,at(j,.5,1))
        path=[at(j,0,v/3) for v in range(4)]
        t.pipe([(x,h-.022,z) for x,h,z in path],.017,'canvas',5,axis=(0,1,0))
        t.pipe([(0,1.809,0),at(j,0,.647)],.014,'ivory',5,axis=(0,1,0))
        d.pipe([fringe(j,i*.25) for i in range(5)],.012,'cream',5,axis=(0,1,0))
        x,y,z=path[-1]
        d.oval((x,y-.02,z),(.027,.026,.025),'latch',6,3)
    pilaster(b,0,0,[(2.39,.09,'deep'),(2.443,.103,'latch'),(2.514,.044,'brass')],9)
    pilaster(t,0,0,[(1.764,.074,'latch'),(1.862,.063,'deep'),(1.893,.067,'ivory')],7)
    for y in (.102,.927):t.pipe([(0,y,0),(0,y+.073,0)],.063,'deep',8)
    d.pipe([(0,1.782,0),(-.053,1.549,.062),(.054,1.28,.14),(.036,1.256,.202),
            (-.047,1.294,.181),(-.022,1.346,.127)],.012,'cord',5)
    return m.finish()


def recliner():
    m=cabin('BeachSling')
    b,t,d=m.layers
    # Cross-legged folding chair with a stretched deck, soft head roll
    # and braided ties. X points towards the toes.
    for s in (-1,1):
        h=.34*s
        b.pipe([(-.894,1.013,h),(-.487,.343,h),(-.352,.283,h),(.326,.346,h),
                (.907,.227,h)],[.032,.032,.032,.028,.032],'ivory',6,axis=(0,0,1))
        for k in (-1,1):
            x=.548*k+.027
            z=h+.033*s
            a,c,d0,e=(-.614,.533,-.199,.294) if k<0 else (.286,.332,.883,.239)
            b.pipe([(a,c,h),(a,c,z),(x+.237,-.103,z)],.026,'neck',5,axis=(0,1,0))
            b.pipe([(d0,e,h),(d0,e,z+.037*s),(x-.244,-.105,z+.037*s)],.027,'ivory',5,axis=(0,1,0))
            u=(e+.105)/(d0-x+.244)
            v=(c+.103)/(a-x-.237)
            left=((e-u*d0)-(c-v*a))/(v-u)
            t.pipe([(left,e+u*(left-d0),z-.023*s),(left,e+u*(left-d0),z+.084*s)],.039,'latch',7)
    def cover(i,u):
        x,y,w=[(-.887,1.027,.006),(-.62,.513,.049),(-.457,.343,.061),(-.331,.301,.056),
               (.014,.299,.052),(.352,.372,.03),(.683,.304,.019),(.921,.249,.012)][i]
        return x,y-w*sin(pi*u),.679*(u-.5)
    for i in range(7):
        for j in range(9):
            c='canvas' if j%2 else 'berry'
            b.face([cover(a,u/9) for a,u in ((i,j),(i,j+1),(i+1,j+1),(i+1,j))],c,(1,1,0))
    for j in (0,3,7):
        u,y,_=cover(j,0)
        b.pipe([(u,y,-.356),(u,y,.356)],.033,'ivory',6)
    # Neck roll sits at the head end of the sloped canvas. Bounds are
    # measured from the shirt, neck and hair of all six resting guests.
    t.pipe([(-.799,.909,z) for z in (-.25,-.236,-.207,.207,.236,.25)],
           [.019,.028,.030,.030,.028,.019],
           lambda j,k:'ivory' if j in (1,3) else 'berry',10)
    for s in (-1,1):
        d.pipe([(-.799,.909,.235*s),(-.824,.913,.315*s),(-.842,.903,.342*s),
                (-.812,.876,.35*s),(-.793,.844,.326*s)],.009,'cord',6)
    return m.finish()


def cooler():
    m=cabin('SodaChest')
    b,t,d=m.layers
    slab(b,0,.146,0,.398,.392,.634,'lagoon',.052,2)
    slab(b,0,.376,0,.436,.087,.668,'ivory',.052,2)
    t.box((.221,.324,0),(.038,.107,.097),'ink')
    t.box((.246,.319,0),(.019,.061,.062),'latch')
    t.pipe([(0,.207,-.343),(.098,.128,-.347),(.216,.127,-.318),(.259,.134,-.281),
            (.259,.134,.281),(.216,.127,.326),(.098,.128,.347),(0,.207,.343)],
           .021,'neck',6,axis=(0,0,1))
    # Two paper cups, crimped lids and bent drinking straws.
    for i,(x,z) in enumerate([(.037,.186),(-.052,.011)]):
        pilaster(t,x,z,[(.415,.039,'ivory'),(.456,.041,'coral' if i else 'awning'),(.509,.053,'ivory'),
                        (.563,.061,'whitewash'),(.577,.066,'cream')],8)
        d.pipe([(x,.547,z),(x,.629,z),(x+.045,.67,z-.014)],.006,'coral',5)
    # A sun-bleached paperback, bookmark tucked into the pages.
    for j,c in enumerate(('cherry','ivory','coral')):
        d.box((.016,.425+j*.017,-.172),(.207,.017 if j==1 else .009,.141),c)
    d.box((.063,.47,-.173),(.072,.016,.106),'canvas')
    d.box((-.105,.443,-.183),(.103,.007,.022),'awning')
    return m.finish()

def materials():
    for mat in bpy.data.materials:
        if ' / ' not in mat.name or not mat.use_nodes:continue
        prefix,slot=mat.name.split(' / ',1)
        if prefix not in ('PatrolDeck','PatrolHut','SprintBuoy','BeachShade','BeachSling',
                          'BeachPennant','TurnBuoy','SwimFloat','SodaChest','StartSail'):continue
        bs=mat.node_tree.nodes['Principled BSDF'].inputs
        if slot in ('foil','metal','brass','alloy','latch','wire'):
            bs['Metallic'].default_value=.796
            bs['Roughness'].default_value=.228
        if slot in ('glass','lightpane'):
            bs['Roughness'].default_value=.116
            bs['Metallic'].default_value=.529
            bs['Coat Weight'].default_value=.76
            bs['Coat Roughness'].default_value=.108
        if slot in ('foam','lamp'):
            bs['Emission Color'].default_value=mat.diffuse_color
            bs['Emission Strength'].default_value=3 if slot=='foam' else .253
        if prefix in ('BeachSling','BeachShade','BeachPennant','StartSail'):
            bs['Sheen Weight'].default_value=.304
        elif slot in ('ivory','coral','roof','lagoon','deep','tube','neck','brass'):
            bs['Coat Weight'].default_value=.486
            bs['Coat Roughness'].default_value=.258


def layout(L,models):
    # Shared linked mesh data for the source scene and swim sequence.
    used=set()
    def place(name,x,y,z,ang=0,parent=None):
        m=models[name]
        base=L.empty(name+'   •   position',parent,xyz((x,y,z)),(0,0,-ang))
        for source in m.objects:
            if name not in used:
                obj=source
            else:
                obj=source.copy()
                m.collection.objects.link(obj)
            obj.parent=base
            obj.location=(0,0,0)
        used.add(name)
        return base
    return place


def assembly(place,L,x,y,z,angle=0,i=2):
    house=place('PatrolDeck',x,y,z,angle)
    place('PatrolHut',0,0,0,0,house)
    place('WatchNumber%d'%i,0,0,0,0,house)
    pennant=place('BeachPennant',-1.828,4.401,-1.462,0,house)
    for f in range(1,L.SC.frame_end+7,6):
        t=(f-1)/L.FPS
        L.move(pennant,t,None,(0,0,-.212-.258*sin(t*pi)-.104*sin(t*2.5*pi)))
    return house


def install(L,models):
    sc=L.SC
    place=layout(L,models)
    assembly(place,L,0,0,0)
    for i in (1,3):
        # Spare signs are available from the Outliner.
        models['WatchNumber%d'%i].collection.hide_render=True
        models['WatchNumber%d'%i].collection.hide_viewport=True
    place('BeachShade',4.559,-.866,-5)
    place('BeachSling',4.379,-.857,-4.225,.237)
    place('BeachSling',4.663,-.869,-5.693,-.214)
    place('SodaChest',5.187,-.94,-4.949)
    place('StartSail',9.713,-1.159,-3.015,pi)
    place('StartSail',9.713,-1.159,3.015)
    for j,name in enumerate(('SprintBuoy','SwimFloat','SwimFloat','SwimFloat','TurnBuoy')):
        x,z=18+j*1.5,j*.435
        marker=place(name,x,-1.498,z)
        for f in range(1,sc.frame_end+8,6):
            t=(f-1)/L.FPS
            L.move(marker,t,xyz((x,-1.498+.034*sin(t*pi+j),z)),
                   (.056*cos(pi*t+j),.059*sin(1.5*pi*t+j),.011))
    L.box('Sand',(-3,0,-.994),(81,165,.969),'#ead3aa',0,(0,.057,0))
    L.box('Lagoon',(21.86,0,-1.906),(12,161,.82),L.material('#279aa6',.179,.193))
    materials()
    from studio import linear
    sc.world.node_tree.nodes['Background'].inputs[0].default_value=linear('#d6edfc')
    sc.world.node_tree.nodes['Background'].inputs[1].default_value=.743
    sun=bpy.data.lights.new('Sea breeze','SUN')
    sun.color=linear('#fff0d5')[:3]
    sun.energy=5.68
    sun.angle=.19
    L.place('Morning sun',sun,(4.6,-5,8),L.orient((4.6,-5,8),(0,0,0)))
    L.lamp('Bounce',(6,2.27,4.21),(0,0,1.51),328,4,'#ffe3ba')
    for time,title,a,b,aim,mm in [
            (0,'Approach',(17,-13,8.49),(16,-14,7.75),(3.72,.47,.56),36),
            (2,'Watch desk',(6.927,1.139,1.519),(6.719,-.909,1.574),(.627,0,1.725),34),
            (4,'Turn marks',(23.68,-9.519,1.916),(24.537,-9.647,1.82),(21.173,-.947,-.917),39),
            (6,'Afternoon',(9.228,8.263,1.251),(9.771,8.492,.859),(4.432,4.786,.311),42)]:
        L.camera(title,time,[(time,a,aim),(time+2,b,aim)],mm,7)
    sc.frame_set(1)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=14


def build():
    sys.path.insert(0,str(Path(__file__).resolve().parent/'picture'))
    import lot as L
    L.FPS=30
    L.factory()
    L.SC.name='Ocean Beach  •  Watch 02'
    L.SC.frame_end=240
    L.SC.cycles.samples=28
    L.lot('South beach')
    pieces=[frame(),hut(),number(1),number(2),number(3),flag(),gates(),float_ball(),turnaround(),
            start(),parasol(),recliner(),cooler()]
    for item in pieces:
        if item.key=='BeachSling':item.meta={'roll':[.799,.909,.03,.25]}
    export(pieces,'studio-watch.js')
    install(L,{m.key:m for m in pieces})
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-watch.blend'),compress=True)


if __name__=='__main__':build()
