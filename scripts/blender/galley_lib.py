"""Objects for the insert camera in the Bayside kitchen.

Every moving piece has its origin at the contact point, in local metres.
Held utensils are built along +Y with a shared palm centre.
"""
from math import cos, sin, tau, sqrt
from terminal_detail import Fixture, slab, tube, rect
from studio import section
import random


DYES=dict(
    spruce='#164644',vermilion='#d65021',teal='#126a64',glaze='#f9e8c4',porcelain='#ffefd2',
    jasper='#e38542',nickel='#c3cfcd',gold='#deb259',brass='#bc8940',wine='#842d35',
    beech='#d79553',amber='#b35d2b',maple='#e7b470',cocoa='#744128',char='#542c24',
    plum='#843153',cream='#fff2cb',milk='#f6f2df',dill='#4d882f',pea='#84a633',
    zest='#d9d858',lime='#98b13f',flesh='#d6e994',seed='#ecf0b8',pear='#b8c553',
    sauce='#c93d23',tomato='#f0502b',juice='#f86c25',rind='#fb8715',pulp='#ffa22a',
    pith='#ffcf69',lemon='#f6b22c',honey='#da7724',toast='#cf7738',crust='#ad622b',
    wheat='#ebc179',pepper='#eb9033',yolk='#ffad0f',egg='#ffcc3e',butter='#ffdf88',
    yolkEdge='#f58716',pasta='#edb54e',inside='#c78b35',rice='#fce4a7',salmon='#fc945d',
    pink='#f78e72',coral='#d84c32',shell='#f7d0a2',peel='#a64463',lilac='#eea0ad',
    bean='#753b37',beanLight='#9a5141',beanDark='#4b2b28',skin='#b15a30',biscuit='#e1a55c',
    meat='#c67942',roast='#b25c22',sear='#8b421f',gloss='#ffbf70',broth='#e3b07a',
    foam='#fff1d3',brine='#ffb990',garlic='#f0c790',herb='#75a948',fish='#edd6ab',
    herbStem='#427835',celery='#5b9843',auburn='#b53f27',coffee='#38241c')
MODELS=[]


def model(name,grip=None):
    m=Fixture(name,**DYES)
    if grip is not None:m.meta['grip']=grip
    MODELS.append(m)
    return m.layers


def lathe(p,profile,color,n=20,x=0,z=0,rounded=1,cap=True):
    rings=[section(x,y,z,r,extra[0] if extra else r,n,power=rounded) for y,r,*extra in profile]
    p.loft(rings,(lambda j,i:color[j]) if isinstance(color,list) else color,cap)


def utensils():
    # Tapered handles, with the same brass collar and contrasting end stripe.
    def stem(p,q,colour,start,w=.014,stop=.307):
        lathe(p,[(start,.008),(start+.006,w*.9),(.165,w),(.248,w*.89),(stop-.007,w*1.18),
                 (stop-.002,w*1.1),(stop,w*.74)],colour,12)
        for y,r,h,c in [(start+.012,w,.009,'gold'),(stop-.021,w*1.17,.004,'brass')]:
            lathe(q,[(y,r),(y+.001,r+.0006),(y+h,r+.0005)],c,12)
    p,q,t=model('Whisk',.219)
    stem(p,q,'teal',.131,.015)
    lathe(q,[(.112,.007),(.115,.012),(.14,.014),(.148,.014)],'nickel',14)
    for i in range(5):
        a=i*tau/10
        path=[]
        for k in range(19):
            v=tau*k/18
            r=(.0245+.004*cos(v))*sin(v)
            path.append((r*cos(a),.061+.057*cos(v)+.0016*(i%2),r*sin(a)))
        tube(t,path,.00155,'nickel',6)
    p,q,t=model('BeechSpoon',.21)
    # Concave spoon face with a pale, rolled lip.
    lathe(p,[(.003,.012,.013),(.009,.024,.023),(.024,.034,.029),(.041,.036,.030),
             (.05,.034,.028),(.053,.032,.026),(.047,.028,.021),(.033,.022,.017),(.023,.006,.005)],
          ['amber','beech','beech','beech','maple','maple','beech','amber'],18)
    tube(q,[(0,.027,.019),(0,.056,.022),(0,.093,.009),(0,.135,0)],
         [.009,.012,.009,.011],'beech',10)
    stem(q,t,'cocoa',.124)
    p,q,t=model('Turner',.215)
    # Four continuous rails and three real slots in the enamel turner.
    for z,w in [(-.037,.011),(.037,.011),(0,.016)]:
        slab(p,0,.006,z,.081,.006,w,'spruce',.004,3)
    for i in range(4):
        for sign in (-1,1):
            slab(q,(i-1.5)*.0238,.006,sign*.0198,.0098,.0051,.027,'spruce',.001,2)
    # Bend the shaft away from the pan, without tilting the blade.
    from mathutils import Vector
    from studio import game, xyz
    base=Vector((.006,.015,.056))
    axis=Vector((.554,.68,.471)).normalized()
    roll=Vector((0,1,0)).rotation_difference(axis)
    m=MODELS[-1]
    m.meta.update(shaft=list(axis),seat=list(base+m.meta['grip']*axis))
    starts=[len(q.verts),len(t.verts)]
    stem(q,t,'vermilion',.114)
    for part,start in zip((q,t),starts):
        for i in range(start,len(part.verts)):
            part.verts[i]=xyz(base+roll@Vector(game(part.verts[i])))
    tube(p,[(.004,.006,.031),(.005,.006,.05),base,base+axis*.026,base+axis*.125],
         [(.019,.002),(.012,.002),(.008,.003),(.006,.004),(.008,.005)],'nickel',10)
    p,q,t=model('Baster',.2)
    stem(p,t,'beech',.103,stop=.285)
    lathe(p,[(.057,.03,.012),(.066,.032,.013),(.087,.031,.011),(.102,.011,.009),(.117,.01,.009)],
          ['teal','nickel','nickel','teal'],16,rounded=.43)
    for i in range(11):
        x=(i-5)*.0054
        for a in (-1,1):
            tube(q,[(x,.067,a*.005),(x*1.08,.03,a*.006),(x*1.12,.004+.001*cos(i*2.61),a*.006+.009)],
                 [(.0025,.0048),(.0026,.0044),(.0024,.003)],'honey' if i%4 else 'juice',6)
    p,q,t=model('Press',.194)
    stem(p,t,'teal',.094,stop=.267)
    lathe(q,[(.034,.016),(.05,.012),(.099,.008),(.111,.008)],'nickel',12)
    for i in (-1,0,1):
        x=i*.019
        tube(q,[(0,.047,0),(x,.031,0),(x,.014,0),(x,.004,0)],.0036,'nickel')
        slab(p,x,.005,0,.013,.007,.057,'nickel',.004,2)
    # Rocking bench scraper for garlic and the tomato dice.
    p,q,t=model('Scraper',.123)
    plate=[(-.071,.001),(.071,.001),(.07,.056),(.066,.071),(-.066,.071),(-.071,.056)]
    p.loft([[(x,y,z) for x,y in plate] for z in (.0018,-.0018)],'nickel')
    for i in (-1,1):
        for j in range(13):
            z=i*.0021
            slab(t,(j-6)*.01,.064,z,.0009,.009 if j%5 else .014,.00048,'steel')
    tube(p,[(-.065,.069,0),(-.059,.105,0),(-.048,.122,0),(.048,.122,0),(.059,.105,0),(.065,.069,0)],
         .009,'brass',10)
    tube(q,[(-.065,.123,0),(-.057,.123,0),(.057,.123,0),(.065,.123,0)],
         [.008,.015,.015,.008],'teal',12,axis=(0,1,0))
    p,q,t=model('Zester',.183)
    slab(p,0,.018,0,.042,.03,.013,'teal',.006,3)
    slab(p,0,.074,0,.039,.113,.006,'nickel',.002,2)
    for j in range(8):
        for k in range(4):
            x=(k-1.5)*.008
            z=.0036
            t.box((x,.034+j*.011,z),(.005,.003,.0016),'steel')
    stem(q,t,'cocoa',.124,stop=.248)
    p,q,t=model('Spoonful',.182)
    # The serving spoon carries a visible dollop or the last topping.
    lathe(p,[(0,.015,.019),(.008,.031,.038),(.023,.042,.051),(.025,.041,.05),
             (.022,.037,.046),(.009,.023,.024)],['nickel','nickel','glaze','nickel','alloy'])
    tube(p,[(0,.017,.037),(0,.032,.048),(0,.078,.027),(0,.119,0)],
         [(.011,.003),(.008,.004),(.005,.004),(.006,.005)],'nickel',10)
    stem(q,t,'teal',.109,stop=.261)


def vessels():
    p,q,t=model('BlueBowl')
    lathe(p,[(0,.054),(.006,.057),(.009,.056),(.016,.067),(.037,.087),(.069,.103),
             (.091,.111),(.098,.113),(.101,.112),(.101,.107),(.097,.105),(.075,.097),
             (.064,.092),(.036,.072),(.021,.053),(.018,.041)],
          ['spruce','glaze','teal','teal','teal','glaze','teal','jasper','glaze','porcelain',
           'porcelain','glaze','glaze','glaze','glaze'],40)
    for i in range(26):
        a=tau*i/26
        x,z=cos(a),sin(a)
        for j in (-1,1):
            tube(t,[(x*.1037,.068,z*.1037),
                    (x*.0958-j*z*.0081,.052,z*.0958+j*x*.0081),
                    (x*.094-j*z*.009,.049,z*.094+j*x*.009)],.0014,'jasper' if i%3 else 'gold',5)
    p,q,t=model('PinchBowl')
    lathe(p,[(0,.033),(.005,.034),(.019,.045),(.046,.06),(.051,.059),(.05,.055),
             (.034,.048),(.012,.032)],['spruce','jasper','jasper','teal','glaze','glaze','glaze'],20)
    p,q,t=model('Creamer',.058)
    lathe(p,[(.001,.03),(.005,.043),(.042,.053),(.078,.048),(.106,.034),(.12,.041),
             (.12,.036),(.105,.032),(.078,.042),(.071,.042)],
          ['teal','glaze','porcelain','porcelain','teal','glaze','glaze','porcelain','milk'],20)
    tube(q,[(.034,.086,0),(.065,.095,0),(.084,.083,0),(.084,.063,0),
            (.073,.038,0),(.046,.03,0)],.0074,'teal',10)
    p.loft([ [(-r,.094,z) for r,z in [(.04,-.018),(.044,0),(.04,.018)]],
             [(-r,.119,z) for r,z in [(.036,-.016),(.064,0),(.036,.016)]] ],'porcelain',False)
    p,q,t=model('CreamStream')
    lathe(p,[(-.004,.005),(.001,.0052),(.031,.0041),(.081,.0048),(.115,.005),(.134,.0048)],'milk',8)
    p,q,t=model('PepperMill',.117)
    lathe(p,[(0,.024),(.004,.032),(.012,.032),(.014,.03),(.021,.032),(.032,.03),
             (.066,.019),(.073,.021),(.079,.021),(.084,.02),(.09,.028),(.102,.031),
             (.125,.027),(.141,.008),(.146,.005)],
          ['cocoa','cocoa','gold','teal','teal','teal','gold','teal','brass','cocoa',
           'beech','beech','gold','gold'],16)
    p,q,t=model('Stoneware')
    lathe(p,[(0,.084),(.002,.091),(.008,.092),(.012,.105),(.021,.141),(.033,.164),(.037,.166),
             (.039,.164),(.04,.157),(.036,.15),(.023,.129),(.016,.103),(.015,.084)],
          ['teal','spruce','teal','glaze','glaze','teal','glaze','teal','glaze','glaze','glaze','glaze'],40)
    for i in range(40):
        a=i*tau/40
        x,z=cos(a),sin(a)
        p.face([(x*.142-z*.004,.0319,z*.142+x*.004),(x*.148,.0351,z*.148),
                (x*.142+z*.004,.0319,z*.142-x*.004)],'jasper',(0,1,0))


def fruit():
    # Slice through a little of the pith under each wedge. Slightly different
    # lengths give the individual segments their own tips and juice vesicles.
    rng=random.Random(877)
    for name,r,shell,skin,centre,slices in [
        ('LimeWheel',.026,'lime','seed','flesh',8),
        ('OrangeWheel',.039,'rind','pith','pulp',10)
    ]:
        p,q,t=model(name)
        lathe(p,[(0,r*.91),(.0014,r),(.006,r),(.0073,r*.97),(.008,r*.862)],
              [shell,shell,shell,skin],28)
        for i in range(slices):
            a=tau*i/slices
            p1=[(.0025*cos(a+.29),.00826,.0025*sin(a+.29))]
            for k in range(5):
                v=a+(.056+.89*k/4)*tau/slices
                w=r*rng.uniform(.735,.837)
                p1.append((w*cos(v),.00832,w*sin(v)))
            q.face(p1,'lemon' if centre=='pulp' and i%3==1 else centre,(0,1,0))
            for j in range(2):
                v=a+(.26+j*.35)*tau/slices
                t.face([(cos(v-d)*l*r,.0085,sin(v-d)*l*r)
                        for l,d in ((.26,.034),(.55,-.029),(.71,-.01),(.62,.024))],skin,(0,1,0))
    p,q,t=model('OrangeSlice')
    profile=[]
    for i in range(11):
        a=tau*(i/20-.25)
        profile.append((.037*sin(a),.007+.019*cos(a),.012*cos(a)))
    p.loft([[(x,y+.007*cos(tau*k/8),w*sin(tau*k/8)) for k in range(8)] for x,y,w in profile],
           lambda j,i:'pith' if i==4 else 'pulp' if j%3 else 'lemon')
    p,q,t=model('Peeled')
    for j in range(9):
        a=tau*j/9
        path=[(.033*cos(a)*sin(tau*k/14),.038+.033*cos(tau*k/14),
               .033*sin(a)*sin(tau*k/14)) for k in range(8)]
        tube(p,path,[.002,.007,.011,.012,.012,.01,.007,.002],'pith' if j%3==1 else 'pulp',7)
    p,q,t=model('Peel')
    for i in range(27):
        def point(j,side,u):
            a=j*.218
            f=j/26
            r=(.025+.015*cos(a*.75))*(1-u*.064)
            return (r*cos(a),.011+side*.008+.042*f+.003*sin(1.47*a),r*sin(a))
        for u in (0,1):
            p.face([point(i,-1,u),point(i,1,u),point(i+1,1,u),point(i+1,-1,u)],
                   'pith' if u else 'rind',(cos(.218*i)*(1-2*u),0,sin(.218*i)*(1-2*u)))
        for side in (-1,1):
            q.face([point(i,side,0),point(i+1,side,0),point(i+1,side,1),point(i,side,1)],
                   'pith',(0,side,0))
    # The last small leaves sit on top of several plated dishes.
    p,q,t=model('Dill')
    for i in range(3):
        a=i*2.13
        def point(l,w,y):
            return (cos(a)*l-sin(a)*w,y,sin(a)*l+cos(a)*w)
        for s in (-1,1):
            path=[(.0001,.001,0),(.007,.004,.006),(.018,.005,.008),(.028,.007,.005),(.034,.008,0)]
            for (u,y,w),(v,h,b) in zip(path,path[1:]):
                p.face([point(u,0,y+.002),point(v,0,h+.002),point(v,s*b,h),point(u,s*w,y)],
                       'herb' if s==1 else 'dill',(0,1,0))
        tube(q,[point(0,0,.003),point(.018,0,.007),point(.031,0,.009)],
             [.00069,.00052,.0002],'pea',4)
    p,q,t=model('Hass')
    lathe(p,[(0,.03,.045),(.009,.038,.056),(.024,.042,.063),(.031,.041,.063),
             (.032,.037,.058),(.034,.034,.055),(.026,.018,.02),(.011,.011,.01)],
          ['spruce','spruce','herbStem','pea','pear','flesh','pear'],20)
    p,q,t=model('Mash')
    p.oval((0,.005,0),(.024,.009,.021),'pea',9,4)
    for i in range(7):
        a=i*2.4
        x,z=.0063*sqrt(i)*cos(a),.0063*sqrt(i)*sin(a)
        p.oval((x,.01,z),(.008,.005,.007),['pear','pea','herb'][i%3],6,3)
    p,q,t=model('Yogurt')
    lathe(p,[(0,.013),(.002,.025),(.01,.032),(.018,.031),(.027,.022),
             (.031,.013),(.035,.008),(.04,.003)],'milk',18)
    path=[(.029*cos(a)*(1-a/16),.011+a*.00181,.029*sin(a)*(1-a/16)) for a in (i*.44 for i in range(34))]
    tube(q,path,[.006*(1-i/37) for i in range(len(path))],'cream',6)


def morsels():
    rng=random.Random(87941)
    p,q,t=model('Prawn')
    path=[]
    for i in range(11):
        a=i*.409+.134
        path.append((.019*cos(a),.011+.003*sin(a),.023*sin(a)))
    rr=[.005,.009,.011,.012,.011,.010,.009,.008,.007,.006,.004]
    tube(p,path,rr,lambda j,i:'shell' if j%3==0 else 'pink' if i<3 else 'salmon',9,(0,1,0))
    for e in (-1,1):
        a,h,b=path[-1]
        tube(q,[(a,h,b),(a+.007,h+.002,b+.004*e),(a+.014,h+.006,b+.009*e)],
             [(.003,.004),(.003,.006),(.001,.002)],'coral',7,(0,1,0))
    p,q,t=model('Penne')
    ring=[]
    for side,r in [(-1,.0051),(-1,.0081),(1,.0081),(1,.0051),(-1,.0051)]:
        ring.append([(.018*side-.51*r*sin(a),.008+r*cos(a),r*sin(a))
                     for a in (tau*i/10 for i in range(10))])
    p.loft(ring,lambda j,i:['butter','pasta' if i%3 else 'lemon','butter','inside'][j],False)
    p,q,t=model('GarlicClove')
    p.oval((0,.008,0),(.013,.008,.009),'garlic',8,5,.18)
    tube(q,[(.006,.009,0),(.012,.014,0),(.016,.019,0)],
         [.006,.004,.0008],'cream',6)
    p,q,t=model('Bean')
    p.oval((0,.005,0),(.009,.0056,.006),'bean',9,4)
    q.oval((.001,.0101,.001),(.004,.001,.0015),'beanLight',7,3)
    p,q,t=model('ButtonCap')
    lathe(p,[(0,.008),(.016,.006),(.015,.016),(.018,.019),(.024,.017),
             (.029,.012),(.032,.004)],['shell','coffee','sear','meat','biscuit','wheat'],10)
    for i in range(4):
        a=i*2.39
        q.oval((.01*cos(a),.029,.01*sin(a)),(.002,.0008,.001),'sear',5,3)
    p,q,t=model('OnionArc')
    for i in range(11):
        def point(k,h,r):
            a=.421*k
            return (cos(a)*r,h,sin(a)*r)
        for j,r in enumerate([.022,.017]):
            p.face([point(i,.002,r),point(i,.008,r),point(i+1,.008,r),point(i+1,.002,r)],
                   'peel' if j==0 else 'lilac',(cos(.421*i)*(1-2*j),0,sin(.421*i)*(1-2*j)))
        for h in (.008,.002):
            q.face([point(i,h,.022),point(i,h,.017),point(i+1,h,.017),point(i+1,h,.022)],
                   'lilac',(0,h-.005,0))
    p,q,t=model('PepperStrip')
    tube(p,[(-.027,.005,.007),(-.018,.006,-.001),(-.004,.006,-.004),
            (.014,.005,-.006),(.029,.006,.001)],
         [(.004,.005),(.005,.008),(.005,.008),(.005,.006),(.004,.003)],
         lambda j,i:'tomato' if i>2 else 'pepper',7,(0,1,0))
    p,q,t=model('RiceGrains')
    for k in range(13):
        a=k*2.4
        z,x=cos(a)*.006*sqrt(k),sin(a)*.006*sqrt(k)
        u=.005*cos(k*7.33)
        v=.005*sin(k*7.33)
        y=.006-.001*(k//3)
        tube(p,[(x-u,y,z-v),(x,y+.001,z),(x+u,y-.0005,z+v)],
             [.0013,.0026,.001],['cream','rice','butter'][k%3],5,(0,1,0))
    for name,c,d,r in [('Chunk','tomato','sauce',.009),('Crumb','garlic','cream',.005),
                       ('Crouton','toast','wheat',.011),('Cheddar','egg','butter',.008),
                       ('Flake','yolk','pulp',.0028),('Bubble','butter','cream',.004)]:
        p,q,t=model(name)
        lathe(p,[(.0002,r*.93,r*.75),(r*.21,r,r*.83),(r*1.32,r*.92,r*.83),
                 (r*1.55,.81*r,.76*r)],[c,c,d],8,rounded=.43)
        if name=='Crouton':
            for i in range(6):
                x,z=r*rng.uniform(-.58,.58),r*rng.uniform(-.57,.57)
                t.oval((x,r*1.56,z),(.001,.0006,.0009),'toast',5,3)


def mains():
    rng=random.Random(9307)
    for name,c,d in [('Chicken','meat','roast'),('Snapper','fish','wheat')]:
        p,q,t=model(name)
        rings=[(-.071,.012,.007),(-.068,.021,.012),(-.045,.029,.019),(.014,.032,.022),
               (.062,.024,.015),(.073,.019,.009),(.076,.009,.006)]
        p.loft([[(a+.006*sin(30*z),b,z) for a,_,b in section(0,0,.019,x,y,14,power=.72)]
                for z,x,y in reversed(rings)],
               lambda j,i:'skin' if i<4 and name=='Snapper' else (c if i%4 else d))
        for j in range(4):
            z=(j-1.5)*.029
            h=.0418-.0024*abs(j-1.8)
            tube(q,[(-.017,h-.006,z-.005),(-.012,h-.001,z-.003),(.007,h,z+.002),
                    (.015,h-.001,z+.005),(.022,h-.006,z+.008)],.002,'sear' if name=='Chicken' else 'biscuit',5)
        for i in range(11):
            x,z=rng.uniform(-.013,.013),rng.uniform(-.055,.045)
            h=.042-.0071*abs(z)/.055
            t.oval((x,h,z),(.0016,.0008,.0023),'herbStem' if i%4 else 'char',5,3)
    p,q,t=model('Toast')
    lathe(p,[(.0004,.087,.055),(.003,.091,.059),(.016,.094,.06),(.022,.091,.059),
             (.0224,.084,.053)],['crust','toast','crust','wheat'],24,rounded=.48)
    for i in range(64):
        x,z=rng.uniform(-.072,.072),rng.uniform(-.048,.048)
        r=rng.uniform(.0014,.0036)
        t.oval((x,.0227,z),(r,.0005,r*.7),'biscuit' if i%3 else 'crust',5,3)
    for k in range(-2,3):
        x=k*.029
        q.face([(x+z*.175+s*.003,.0235,z)
                for s,z in ((-1,-.045),(1,-.043),(1,.044),(-1,.046))],'toast',(0,1,0))
    p,q,t=model('Sunny')
    rings=[]
    for y,w in [(.001,.88),(.003,1),(.008,.97),(.011,.72),(.014,.46),(.015,.28)]:
        ring=[]
        for i in range(26):
            a=i*tau/26
            r=w*(1+.083*sin(5*a)+.091*cos(3*a)+.036*sin(9*a))
            ring.append((-.009+.065*r*sin(a),y,-.051*r*cos(a)))
        rings.append(ring)
    p.loft(rings,lambda j,i:'garlic' if j==0 else 'milk' if j>=2 else 'cream')
    lathe(q,[(.011,.022),(.015,.027),(.022,.025),(.028,.021),(.033,.014),(.035,.006)],
          ['yolkEdge','yolk','yolk','yolk','lemon'],18,x=.003,z=-.003)
    for i in range(11):
        a=tau*i/11
        t.oval((.038*sin(a),.011,-.034*cos(a)),(.0016,.001,.0012),
               'herbStem' if i%3 else 'char',6,3)
    for name,c,d in [('Wrap','wheat','crust'),('Omelette','egg','lemon')]:
        p,q,t=model(name)
        # Straight seam on z=0 lets the other half hinge to meet it.
        p.loft([[(r*cos(i*tau/64),y,r*sin(i*tau/64)) for i in range(33)]
                for y,r in ((0,.11),(.002,.114),(.008,.113),(.009,.11))],
               lambda j,i:d if j==0 else c)
        for i in range(36):
            a=tau*rng.random()*.5
            r=sqrt(rng.random())*.099
            s=rng.uniform(.0012,.004)
            t.oval((r*cos(a),.0095,r*sin(a)),(s,.0008,s*.78),d if i%5 else 'biscuit',6,3)
        if name=='Wrap':
            for i in range(-2,3):
                x=i*.029
                b=sqrt(.101**2-x*x)
                q.face([(x-.003,.0105,.011),(x+.004,.0105,.011),
                        (x+.013,.0105,b),(x+.006,.0105,b)],'roast',(0,1,0))
    p,q,t=model('TacoShell')
    # Thin curved corn shell with a pair of slightly flared lips.
    path=[(-.036,.064),(-.029,.028),(-.023,.009),(-.014,.003),
          (0,.001),(.015,.003),(.024,.009),(.03,.031),(.036,.059)]
    for (x,y),(u,v) in zip(path,path[1:]):
        p.face([(x,y,-.062),(x,y,.062),(u,v,.062),(u,v,-.062)],'wheat',(0,1,0))
    for k in range(2):
        tube(q,[(x,y,(-1+2*k)*.062) for x,y in path],.002,'toast',5)
    for sign in (-1,1):
        tube(q,[(sign*.037,.06,z) for z in (-.062,.062)],.002,'crust',6)


def simmer():
    # Surface profile is deliberately inset. The render can move vertices
    # around a stirring spoon without exposing a seam at the rim.
    for name,base,colour,r in [('Beaten',.02,'egg',.092),('Puree',.022,'pea',.077),
                              ('Porridge',.019,'rice',.115),('Crema',.022,'milk',.097),
                              ('PanSauce',.019,'broth',.119),('Soup',.016,'broth',.095),
                              ('Pickle',.02,'brine',.086),('Tomato',.019,'sauce',.114)]:
        p,q,t=model(name)
        h=.044 if r>.1 else .075
        profile=[(0,.5*r),(.005,.58*r),(h-base-.007,.96*r),(h-base-.003,r),
                 (h-base,r*.93),(h-base+.0008,r*.69),(h-base+.001,r*.36)]
        lathe(p,profile,colour,24)
        if name not in ('Crema','Puree','Porridge'):
            for i in range(2):
                path=[]
                for j in range(15):
                    a=3.14159*i+.144*j
                    radius=r*(.65+.18*sin(a*3.11))
                    path.append((radius*cos(a),h-base+.0013,radius*sin(a)))
                tube(t,path,[.00048+.0019*sin(k*tau/28) for k in range(15)],
                     'foam' if i==0 else 'butter',5,(0,1,0))
    p,q,t=model('Ramekin')
    lathe(p,[(0,.06),(.003,.065),(.028,.075),(.045,.076),
             (.046,.078),(.049,.077),(.048,.072),(.041,.071),(.01,.06)],
          ['glaze','teal','teal','brass','glaze','porcelain','glaze','porcelain'],24)
    p,q,t=model('Curl')
    path=[(0,.002,-.001),(.014,.021,.004),(.024,.032,.006),(.028,.049,.012),
          (.022,.064,.02),(.008,.082,.012),(-.001,.101,.005),(.009,.124,-.002)]
    tube(p,path,[.0004,.0022,.0036,.0047,.004,.0034,.002,.0003],'cream',6)
    p,q,t=model('Steam')
    # Subtle bands along the steam surface get an opacity falloff in game.
    for i in range(14):
        def point(k,side):
            return (.016*cos(.423*k)+(.002+.0007*k)*side,.011*k,.009*sin(.31*k))
        p.face([point(i,-1),point(i,1),point(i+1,1),point(i+1,-1)],'foam',(0,0,1))


def cookware():
    MODELS.clear()
    for generate in (utensils,vessels,fruit,morsels,mains,simmer):
        generate()
    return [m.finish() for m in MODELS]
