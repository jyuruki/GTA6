"""The seventeenth kitchen. An empty place at the end of a long table."""
from lot import *
from performers import guest,mae
from waterfront import backdrop,skyline,palm
from random import Random

def veranda():
    rng=Random(953)
    backdrop(28,-.4,34)
    skyline(12,-21,26,1.94,-2.58)
    for k,x in enumerate([-15,-8,-4,-2.5,1.928,4.139,7.254,10.547]):
        palm('Royal palm avenue',(x,6+rng.random()*2,-.583),.52+rng.random()*.417,rng.random()*28-14,k)
    box('Supper club',(0,-3,-.143),(19,13,.261),'#5b3533',.028)
    for k in range(30):
        box('Plank',(0,k*.423-9,-.022),(17,.416,.038),rng.choice(['#995040','#ab6046','#804338']),.004)
    for x in [-7,-4.46,-2.119,2.119,4.46,7]:
        for y in [3.1,-6.879]:
            box('Verandah column',(x,y,1.967),(.154,.154,4),'#3b5954',.02)
            for z in [.224,3.726]:
                box('Capital',(x,y,z),(.248,.248,.452),'#235257',.033)
                box('Trim',(x,y,z+.244),(.277,.277,.071),'#e59050',.019)
    for y in [3.107,-6.93]:
        for k in range(-33,34):box('Baluster',(k*.218,y,.486),(.064,.066,.922),'#204c4d',.017)
        box('Rail',(0,y,.935),(14.75,.116,.127),'#ca7c4d',.041)
        box('Kickplate',(0,y,.123),(14.75,.097,.212),'#693c39',.024)
        box('Fascia',(0,y,3.847),(14.75,.216,.425),'#305050',.041)
    for x in [-5.3,5.3]:
        box('Masonry',(x,-2.899,1.883),(.215,9.4,3.815),'#b65d48',.056)
        for y in [-6,-4.25,-2.5,-.75,.99]:
            box('Painted frame',(x*.977,y,1.728),(.085,1.346,1.924),'#2b5250',.023)
            for j in [-1,1]:
                box('Lit pane',(x*.966,y+.277*j,1.723),(.071,.478,1.637),material('#d8834a',glow=.32),.018)
                for z in [1.335,1.896,2.397]:
                    box('Crossbar',(x*.954,y+.277*j,z),(.086,.506,.052),'#2b5250',.006)
    # Frosted lamps on two sagging wires. Keep overhead fixtures above the
    # heads of all guests in every shot, including the low view from the chair.
    light=material('#ffcb7a',glow=3.73)
    string='#1a373a'
    for j,(z,y) in enumerate([(2.857,2.776),(3.27,.487),(3.062,-2.428),(3.201,-5.322)]):
        def p(k):
            x=k*.492+.078
            return (x,y,z+.729*(x/4.96)**2-.695)
        line('Light cable',[p(k) for k in range(-10,11)],.0089,string)
        for i in range(-9,10):
            x,y1,h=p(i)
            cyl('Socket',(x,y1,h-.045),.029,.105,string,.005,n=10)
            ball('Party light',(x,y1,h-.147),(.056,.056,.064),light,n=12)
    lamp('Sun through the screen',(-3.68,3.417,4.48),(0,-2.37,.88),618,2.83,'#ffab57')
    lamp('Open kitchen',(-3.08,-2.742,3.29),(0,.147,1.184),148,3.17,'#ffe0b4')
    lamp('Blue hour',(2.328,.971,2.883),(0,-1.26,.884),101,2.3,'#c4cafa')
    lamp('Broad lamp',(1.212,-5.631,3.392),(0,-3.247,1.058),142,2.71,'#ffbb76')
    lamp('Catchlight',(.41,-1.077,1.957),(0,.422,1.454),6.1,.852,'#ffd9bb')

def table():
    rng=Random(17)
    wood=material('#7d3c28',.019,.55)
    brass=material('#dfb963',.613,.28)
    cream='#f3dbbc'
    tablecloth='#d0a875'
    pine='#38786b'
    cobalt='#376374'
    red='#bc4b3f'
    cupcolor=material('#864537',.146,.348)
    for y in [-5.716,-3.07,-.452]:
        for x in [-.511,.511]:
            box('Table legs',(x,y,.359),(.121,.121,.724),wood,.018)
    box('Tabletop',(0,-3.119,.747),(1.383,6.213,.085),wood,.031)
    box('Linen',(0,-3.116,.798),(1.394,6.212,.024),tablecloth,.009)
    for s in [-1,1]:
        box('Linen drop',(s*.69,-3.111,.735),(.026,6.208,.115),cream,.011)
        for w,x in [(.007,.113),(.019,.136),(.006,.153)]:
            box('Loom stripe',(s*x,-3.245,.812),(w,5.872,.002),red,.001)
    def setting(x,y,i,occupied=True):
        angle=P if i==16 else -P*.5 if i%2 else P*.5
        loc=empty('Seat %02d'%(i+1),pos=(x,y,.811),rot=(0,0,angle))
        for j,(r,h,c) in enumerate([(.164,.008,pine),(.157,.012,cream),(.154,.015,red),(.145,.017,cream)]):
            cyl('Hand-painted charger',(0,0,h),r,.005,c,.0019,parent=loc,n=36)
        prop('bowl',(.034,-.092,.079),(0,0,.083*sin(i*24)),1.059,parent=loc)
        box('Cloth napkin',(.198,.019,.006),(.086,.236,.01),pine if i%3 else red,.002,parent=loc)
        rod('Spoon',(.197,.078,.021),(.197,-.066,.018),.006,brass,loc)
        ball('Spoon',(.197,.073,.023),(.017,.026,.005),brass,parent=loc,n=16)
        cup=empty('Lemonade',loc,(-.159 if i!=16 else .243,.152 if i!=16 else .13,.012))
        cyl('Cup',(0,0,.061),.034,.122,cupcolor,.004,parent=cup,n=18,taper=1.2)
        cyl('Pressed orange',(0,0,.123),.038,.002,'#e89646',parent=cup,n=18)
        ring('Rim',(0,0,.124),.041,.0039,cream,parent=cup)
        if i!=16:
            for j in range(2):
                box('Crouton',(.048*cos(i*3+j),.046*sin(i+j),.118),(.017,.026,.006),'#cd8146',.002,(0,0,j*.59),loc)
        return loc
    for i in range(8):
        y=-.593-i*.693
        for j,s in enumerate([-1,1]):
            setting(s*.396,y,i*2+j)
            prop('chair',(s*.934,y,.003),(0,0,s*P*.5),.954)
    seat=setting(0,-.257,16)
    prop('chair',(0,.541,.002),(0,0,P),1.045)
    # The spare key, lid and ledger occupy the last place throughout.
    prop('tin',(.451,-.155,.861),(0,0,-P-.31),.998)
    prop('key',(.316,-.143,.782),(P/2,0,P-.779),.839)
    # Fresh fruit, votives and water jugs break up the regular place settings.
    for j in range(6):
        y=-.881-j*.897
        if j in [1,3,5]:
            cyl('Earthenware',(0,y,.895),.084,.159,cobalt,.009,taper=.73)
            cyl('Neck',(0,y,.995),.046,.105,cobalt,.009)
            ring('Handle',(.081,y,.944),.071,.013,cobalt,(P/2,0,0))
            ring('Rim',(0,y,1.048),.043,.007,cream)
        else:
            cyl('Votive',(0,y,.869),.053,.115,red,.012)
            cyl('Wax',(0,y,.926),.051,.005,'#e6b951')
            flame=ball('Flame',(0,y,.953),(.012,.012,.031),material('#ffe68e',glow=6.4),n=10)
            for k in range(28,58):
                move(flame,k,scale=(1,1,.86+.314*rng.random()))
            lamp('Candle',(0,y,.96),(1,0,0),.51,.041,'#ff812c',typ='POINT')
        for a,x in enumerate([.146,-.116]):
            ball('Citrus',(x,y+.104,.854),(.044,.044,.045),['#e98231','#81a43f'][(a+j)%2],n=12)

def ensemble():
    players=['Paloma • guest','Andre • guest','Lin • athlete','Gil • keeper','Yvette • gateAgent','Emil • performer',
             'Sora • owner','Victor • paramedic']
    seats=[(1,1),(-1,1),(1,2),(-1,3),(1,4),(-1,5),(-1,6),(1,6)]
    rng=Random(842)
    for j,(s,k) in enumerate(seats):
        a=guest(players[j],(s*.943,-.593-k*.693,-.011),s*90)
        a.sit(28,0,.252)
        phase=rng.uniform(0,tau)
        for n in range(16):
            t=27+n*2.12
            x=phase+t*1.07
            a.waist(t,-8.3-4.3*cos(x),2.5*sin(phase+t*1.813),4*cos(x*.54))
            a.head(t,-1+11*sin(x),6*cos(x*.75),18*sin(phase+t*.81))
            for side,sign in [('L',-1),('R',1)]:
                eat=max(0,sin(x+sign))**5 if sign==1 else 0
                a.arm_at(t,side,(23+4.5*cos(x),-sign*5,sign*11),(63+eat*36,sign*8,sign*16))
        for n in range(6):a.blink(29.37+phase+n*4.252)

def director():
    m=mae((0,.217,.006),180)
    m.sit(28,0,0,0,0)
    for t,x,y,r in [(28,-2,0,-11),(30,-4,5,11),(34,-10,0,-8),(36,-4,-1,15),(39,-7,0,12),
                    (41,-4,2,0),(44,-2,0,-3),(45.75,1,1,0),(46.87,-4,-5,1),(47.66,-3,-1,0),
                    (49,-5,4,4),(49.8,-14,0,2),(50.42,-24,-2,-2),(51.017,-13,-1,-1),(51.86,-4,2,0),
                    (52.76,-5,1,-2),(54.67,-8,-3,0),(56.09,-12,-1,-5),(57,-7,1,-4)]:
        m.waist(t,x,y,r)
    for t,x,y,z in [(28,-8,1,31),(30.63,-13,-6,11),(32.93,-14,3,-27),(35,-5,1,-11),
                    (39,-11,5,18),(42,0,1,-6),(44.72,-8,3,11),(45.76,-13,1,19),(46.43,-9,-2,-3),
                    (47.61,-7,4,-1),(48.87,-5,-3,-1),(49.72,4,-4,-13),(50.42,12,0,-3),(51.3,-1,-2,-4),
                    (52.3,-1,4,1),(53.17,3,-2,0),(54.01,2,4,-1),(55.47,-14,1,-4),(56.49,5,-2,1),(57,4,-1,2)]:
        m.head(t,x,y,z)
    for t in [28.5,31.123,35.38,39.16,43.41,46.27,49.38,50.99,54.718,56.091]:
        m.blink(t)
    # Shift the centre of mass over the heels, bend both knees, then settle
    # against the curved back. The last two keys soften contact with the seat.
    for t,y,d,angle,fold in [(49.622,0,0,0,0),(50.026,-.043,.039,-4,.298),
                             (50.583,-.209,.171,-7,.718),(51.042,-.312,.253,0,.911),
                             (51.228,-.313,.245,0,.89),(51.582,-.317,.25,0,.89)]:
        m.sit(t,y,d,angle,fold)
    for t,up,swivel,bend in [(28,9,1,29),(30.93,12,3,48),(33,38,3,33),(34.94,34,3,56),
        (38.65,6,4,37),(42,11,5,71),(45.81,7,9,13),(47.38,19,15,55),(48.98,10,17,27),
        (50,1,14,17),(51.26,19,6,67),(52.29,25,0,63),(53.78,26,9,59),(55.92,14,3,68),(57,23,1,71)]:
        m.arm_at(t,'L',(up,swivel,-4),(bend,-4,-11))
    # The right hand signs off across the lens before the last bowl is lifted.
    for t,upper,elbow in [(28,(12,-9,8),(47,-4,9)),(30.19,(14,-21,-6),(58,5,13)),
        (34.58,(31,-8,5),(44,4,18)),(37.1,(27,-4,7),(32,3,14)),(40.39,(9,-9,4),(49,7,13)),
        (45.34,(5,-6,0),(31,1,8)),(46.39,(9,-11,5),(55,4,13)),(46.938,(24,-28,-15),(96,-23,-13)),
        (47.464,(37,-39,-18),(123,-19,-13)),(47.82,(35,-32,-18),(128,14,4)),
        (48.188,(40,-33,-18),(127,-21,-8)),(48.592,(38,-28,-18),(119,15,6)),
        (49.229,(8,-25,-4),(77,0,8)),(50.05,(0,-18,8),(14,9,9)),(51.22,(17,-4,7),(66,5,11)),
        (52.448,(27,-3,6),(64,8,15)),(54.427,(22,-7,6),(63,6,18)),(55.583,(29,-4,4),(75,3,17)),
        (57,(25,-6,2),(77,6,17))]:
        m.arm_at(t,'R',upper,elbow)
    return m

def club():
    lot('04   •   The Thursday kitchen')
    veranda()
    table()
    ensemble()
    director()
    camera('Thursday plates',28,[(28,(-3.055,-5.315,6.873),(0,-3.568,.807)),
        (31.55,(-1.139,-4.917,4.723),(0,-2.996,.859)),(34,(.148,-4.688,3.741),(.035,-2.591,.942))],37,4.8)
    camera('An extra bowl',34,[(34,(-.045,-5.173,1.435),(-.041,-2.253,1.136),(.114,-3.341,.856)),
        (37.5,(.013,-3.953,1.287),(.025,-2.24,1.039),(-.069,-2.116,.846)),
        (40.04,(.072,-2.763,1.309),(0,-.285,1.215),(0,.071,1.518))],45,3.4)
    camera('The little key',40,[(40,(.221,-.654,1.571),(.316,-.196,.837),(.278,-.252,.837)),
        (42.595,(.286,-.51,1.43),(.276,-.202,.826),(.256,-.167,.828)),
        (45.021,(.348,-.653,1.307),(.309,-.196,.861),(.425,-.23,.891))],56,7.6)
    camera('From the other side',45,[(45,(-.347,-2.561,1.32),(0,.132,1.385),(0,.051,1.55)),
        (47.94,(-.153,-1.951,1.376),(-.119,.103,1.468),(0,.078,1.565)),
        (49.73,(-.093,-2.176,1.315),(-.003,.154,1.427),(0,.107,1.497)),
        (51.194,(.094,-2.113,1.156),(0,.222,1.157),(0,.353,1.307)),
        (52.88,(.127,-1.947,1.184),(0,.368,1.173),(0,.294,1.328)),
        (55,(.174,-1.606,1.199),(.007,.417,1.275),(0,.294,1.336)),
        (57,(.024,-1.278,1.271),(-.006,.373,1.319),(0,.265,1.32))],58,3.96)
