"""Palm Lanes, an original five-lane bowling hall. Game coordinates in metres.

The player looks along negative Z. Objects with positive Z face the entrance.
Build the reusable parts first, then assemble the lane, cast and machinery.
"""
from math import cos, sin, pi, sqrt, atan2
import json
import os
from pathlib import Path
import subprocess
import sys
import bpy
from mathutils import Vector, geometry

sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import clear, xyz, game, linear, TAU, section, export
from terminal_detail import Fixture, slab, plate, rect, print_on, disc, tube
from hardcourt import Paint, arc, band, bounds, linear_keys
from contact import bake

Y=.149
FOUL=9.3
PINS=-8.988
PITCH=2.56
COLORS=dict(
    stucco='#e6bd97',cream='#fae8b9',ceramic='#f8d9a3',gold='#d19d5d',ochre='#bd7853',
    violet='#422e51',fig='#603852',red='#ac4649',rose='#d8585b',peach='#f29068',
    dark='#1c223c',ink='#101c2f',black='#121424',rubber='#222234',pit='#101522',
    terrazzo='#80445a',acoustic='#423554',berry='#9b4365',clay='#ce6260',
    brass='#d7a369',walnut='#753f37',oak='#a85a3c',maple='#d69054',cap='#4c2f3b',
    sheet='#4f5269',steel='#818898',aluminium='#a0a9b5',chrome='#c9d5cc',bolt='#5e6773',
    petrol='#175761',lagoon='#1b7779',aqua='#45bcb1',mint='#9ce0c6',shell='#ffc98b',
    pink='#ff7f82',sherbet='#ffae76',lemon='#ffeabb',ice='#9efff1',tube='#ffe1bd',
    lead='#4b3552',glass='#426e84',shade='#285063',dusk='#544572',indigo='#58437d',
    ocean='#203955',purple='#844572',pinksky='#c85777',salmon='#ef766e',orange='#f68d5f',
    bright='#ffc773',land='#2c2a51',foam='#f48d76',wave='#595388',plum='#724575',
    leaf='#253a51',blade='#233044',ember='#fd6a4f',woodline='#633f3b',
    leather='#9c4348',velvet='#c4564d',piping='#ffb879',palm='#5c905e',jade='#367161',
    paper='#f1e5cc',straw='#f68365',soda='#9b5333',label='#ffbc6e')
GLOW={'pink','sherbet','lemon','tube','ice','ember'}
METAL={'chrome','steel','aluminium','brass','gold','bolt','sheet'}
BOARDS=['#d2995a','#dda867','#f0bd76','#c98a51','#e5ad67','#eaae72',
        '#ca915b','#da9c5a','#efbb7e','#d59e60','#df9f64','#ebb16e']
COLORS.update({'board'+str(i):c for i,c in enumerate(BOARDS)})


def kit(name):
    return Fixture(name,**COLORS)


def varnish(m):
    for ob in m.objects:
        for mat in ob.data.materials:
            slot=mat.name.split(' / ')[-1]
            shader=mat.node_tree.nodes.get('Principled BSDF')
            if slot in GLOW:
                shader.inputs['Emission Color'].default_value=mat.diffuse_color
                shader.inputs['Emission Strength'].default_value=3.4 if slot!='tube' else 4.8
            if slot in METAL:
                shader.inputs['Metallic'].default_value=.67
                shader.inputs['Roughness'].default_value=.246
            if slot.startswith('board') or slot in ('lagoon','velvet','leather','shell','cream','glass'):
                shader.inputs['Coat Weight'].default_value=.59
                shader.inputs['Coat Roughness'].default_value=.18
                shader.inputs['Roughness'].default_value=.302


def enclosure():
    m=kit('Mariner')
    p,q,t=m.layers
    # The carpet stops at the timber apron. Both edges share a datum.
    p.box((0,-.092,-1.625),(14.02,.246,22.55),'rubber')
    p.box((0,-.109,12.407),(14.02,.441,6.214),'terrazzo')
    p.box((0,2.46,-12.68),(14.012,5.414,.295),'petrol')
    for side in (-1,1):
        x=side*6.926
        p.box((x,2.47,1.16),(.24,5.398,27.4),'acoustic')
        p.box((x+side*.134,2.73,1.16),(.032,4.726,27.383),'stucco')
        for i in range(8):
            q.box((x+side*.156,2.72,-12.343+3.86*i),(.192,4.931,.239),'cream')
        p.box((x+side*.117,.417,1.16),(.116,.693,27.392),'petrol')
    slab(p,0,5.106,1.04,14.538,.343,28.84,'dark',.364,3)
    slab(q,0,5.273,1.052,14.626,.099,28.88,'aqua',.415,4)
    slab(q,0,5.383,1.04,14.47,.124,28.746,'cream',.364,3)
    # Walled-in end of the house and two service openings.
    for s in (-1,1):
        plate(q,s*3.98,2.331,-12.512,2.63,3.02,.096,'dark',.097)
        for j in range(6):
            q.box((s*3.98,2.043+j*.216,-12.446),(2.375,.078,.073),'lagoon')
        for k in range(2):
            slab(q,4.143*s,5.732,2.411+6.47*k,2.067,.598,2.744,'steel',.11,2)
            slab(t,4.143*s,6.038,2.411+6.47*k,1.91,.08,2.47,'sheet',.166,2)
            for j in range(9):
                q.box((4.143*s,5.522+.049*j,3.789+6.47*k),(1.779,.025,.084),'sheet')
    m.meta=dict(entry=13.36,solids=[[0,.0,-12.68,14.012,5.2,.295],
        *[[s*6.926,0,1.16,.24,5.25,27.4] for s in (-1,1)]])
    return m.finish()

# Continuous hand-bent tubes on porcelain standoffs. Coordinates are in cap
# heights. The two words share the same lettering on the street and pin deck.
LETTERS={
    'P':(.69,[[(.062,0),(.062,.99),(.427,.99),(.54,.96),(.64,.869),(.671,.774),
               (.665,.651),(.603,.553),(.487,.493),(.14,.493)]]),
    'A':(.81,[[(.049,0),(.368,.975),(.442,.975),(.76,0)],[(.237,.309),(.576,.309)]]),
    'L':(.66,[[(.061,1),(.061,.117),(.084,.036),(.141,.012),(.628,.012)]]),
    'M':(.99,[[(.059,0),(.059,.99),(.137,.99),(.483,.257),(.526,.257),
                (.871,.99),(.945,.99),(.945,0)]]),
    'N':(.805,[[(.053,0),(.053,.995),(.113,.995),(.691,.011),(.745,.011),(.745,1)]]),
    'E':(.69,[[(.651,.989),(.104,.989),(.048,.948),(.048,.051),(.104,.011),(.651,.011)],
               [(.119,.511),(.539,.511)]]),
    'S':(.718,[[(.665,.828),(.586,.938),(.472,.988),(.281,.99),(.144,.949),(.061,.848),
                (.057,.734),(.128,.627),(.26,.554),(.495,.466),(.622,.381),(.668,.279),
                (.652,.147),(.569,.054),(.406,.005),(.251,.015),(.124,.079),(.04,.192)]]),
    ' ':(.385,[])}


def script(part,text,x,y,z,h,color,line,hardware=None):
    delta=.133
    span=sum(LETTERS[k][0]+delta for k in text)-delta
    left=x-.5*span*h
    for k in text:
        width,paths=LETTERS[k]
        for path in paths:
            pts=[(left+(u+.176*(v-.5))*h,y+(v-.5)*h,z) for u,v in path]
            tube(part,pts,line,color,6,(0,0,1))
            if hardware:
                for a,b,c in [pts[0],pts[-1]]:
                    tube(hardware,[(a,b,c-.073),(a,b,c+.009)],line*1.14,'brass',6,(0,1,0))
        left+=h*(width+delta)
    return span*h


def front():
    from hardcourt import typeface
    m=kit('Starlight')
    p,q,t=m.layers
    # Doors are permanently open. The entrance clears a 5.76 m span.
    p.box((0,4.296,14.742),(5.91,1.254,.32),'petrol')
    for s in (-1,1):
        x=4.907*s
        plate(p,x,2.39,14.769,4.052,4.88,.349,'lagoon',.126,2)
        plate(p,x,2.02,14.983,3.678,2.814,.131,'shade',.093,2)
        plate(q,x,2.009,15.061,3.407,2.637,.065,'glass',.086,2)
        for k in range(7):
            u=x+.521*(k-3)
            p.box((u,2.026,15.128),(.06,2.768,.071),'brass')
            if k<6:
                t.box((u+.272,2.03,15.109),(.024,2.491,.019),'mint')
        for height in (.741,1.12,2.911,3.308):
            q.box((x,height,15.135),(3.429,.047,.052),'aluminium')
        plate(p,x,.357,14.989,4.009,.586,.489,'petrol',.044,2)
        plate(q,x,.644,15.202,4.041,.094,.243,'cream',.033,2)
        for i in range(2):
            u=s*(2.822+i*3.977)
            slab(p,u,1.875,14.936,.214,3.802,.523,'cream',.092,2)
            slab(q,u,1.947,15.197,.126,3.072,.037,'pink',.013)
            slab(t,u,1.969,15.235,.042,3.159,.024,'lemon',.011)
    # A pair of wrapped fins flank the canopy. The sign is legible at
    # street level even when the detailed neon standoffs are culled.
    slab(p,0,4.982,15.297,14.752,.311,3.057,'cream',.744,5)
    slab(p,0,5.148,15.306,14.845,.121,3.24,'lagoon',.859,6)
    slab(q,0,5.211,15.275,14.735,.068,3.261,'ice',.922,6)
    slab(p,0,3.668,15.265,14.548,.317,2.879,'petrol',.794,5)
    slab(p,0,3.495,15.303,14.407,.063,2.901,'sherbet',.789,6)
    plate(p,0,4.312,16.497,11.527,1.729,.34,'dark',.57,6)
    plate(q,0,4.303,16.698,11.246,1.549,.119,'gold',.64,6)
    plate(p,0,4.298,16.751,11.128,1.435,.094,'petrol',.631,6)
    plate(p,0,4.314,16.818,10.944,1.226,.088,'dark',.574,6)
    script(p,'PALM LANES',0,4.314,16.927,1.026,'lemon',.052,t)
    for side in (-1,1):
        for j in range(3):
            plate(p,side*(5.279+.211*j),4.285+(2-j)*.101,16.165-j*.057,
                  .193,2.363-.377*j,.331,'rose',.069,2)
            plate(q,side*(5.279+.211*j),4.283+(2-j)*.101,16.348-j*.057,
                  .068,1.971-.307*j,.043,'pink',.032,2)
            q.box((side*(3.04-.126*j),3.475,15.271-j*.397),(4.51,.054,.102),'tube')
        for i in range(4):
            q.box((side*6.412,3.986+i*.239,16.231),(.991,.108,.091),'ice')
    typeface(q,'TEN PIN   •   LEAGUES   •   OPEN BOWL',0,3.628,16.733,.116,'lemon',4.91)
    m.meta=dict(solids=[[s*4.907,0,14.892,4.239,4.77,.683] for s in (-1,1)])
    return m.finish()

def side_bay():
    """A ribbed oak lower wall and sound-absorbing panels above it."""
    m=kit('KeyWest')
    p,q,t=m.layers
    w=3.843
    plate(p,0,1.041,0,w,1.87,.146,'walnut')
    for i in range(18):
        q.box(((i-8.5)*.209,.933,.094),(.164,1.383,.049),'oak')
    plate(p,0,.217,.111,w-.006,.133,.155,'cap')
    plate(p,0,1.784,.137,w,.185,.212,'petrol')
    p.box((0,1.771,.261),(w,.073,.049),'ice')
    q.box((0,1.945,.138),(w,.047,.117),'brass')
    plate(p,0,3.349,.007,w,2.605,.166,'violet')
    for i in range(3):
        x=(i-1)*1.201
        plate(p,x,3.313,.097,1.122,2.379,.092,'lead',.462,4)
        plate(q,x,3.343,.142,.999,2.237,.066,'fig',.438,5)
        plate(q,x,3.358,.182,.844,2.14,.032,'acoustic',.41,5)
        if i!=1:
            for j in (-1,0,1):
                u=x+j*.189
                height=1.412-.313*abs(j)
                print_on(t,u,3.353,.214,.041,height,'ochre',.018)
                disc(t,u,3.364+height*.5,.217,.047,'gold',9)
                disc(t,u,3.342-height*.5,.217,.047,'brass',9)
        else:
            plate(p,0,3.322,.251,.347,1.526,.166,'gold',.161,4)
            tube(q,[(0,2.942,.327),(0,2.983,.478),(0,3.536,.478)],.033,'brass')
            p.oval((0,3.531,.471),(.189,.193,.186),'lemon',9,5)
            p.oval((0,3.081,.471),(.131,.128,.132),'pink',8,4)
            tube(t,[(0,3.289,.473),(0,3.367,.473)],.071,'gold',8)
    for s in (-1,1):
        slab(p,s*1.84,3.387,.162,.091,2.883,.149,'brass',.039)
    p.box((0,4.763,.083),(w,.213,.246),'petrol')
    p.box((0,4.788,.217),(w,.062,.059),'pink')
    return m.finish()


def island():
    """Suspended baffles follow each lane from the approach to the pin deck."""
    m=kit('TideLight')
    p,q,t=m.layers
    p.box((0,4.892,.065),(1.052,.114,23.718),'lead')
    for s in (-1,1):
        q.box((s*.49,4.818,.064),(.065,.099,23.665),'gold')
        p.box((s*.787,4.854,.064),(.206,.182,23.682),'petrol')
        p.box((s*.797,4.756,.066),(.062,.031,23.485),'ice')
    for i in range(7):
        z=-9.584+3.184*i
        slab(p,0,4.779,z,.715,.124,2.841,'sheet',.227,3)
        slab(p,0,4.702,z,.616,.049,2.736,'tube',.294,3)
        for k in (-1,1):
            t.box((.222*k,4.681,z),(.017,.031,2.381),'shell')
        if i!=6:
            for j in range(3):
                q.box((0,4.81,z+1.475+j*.115),(.952,.147,.068),'oak')
    m.meta=dict(centres=[round(-9.584+3.184*i,4) for i in range(7)],height=4.6775)
    return m.finish()


def foyer():
    from hardcourt import typeface
    m=kit('Lantern')
    p,q,t=m.layers
    for i in range(4):
        x=(i-1.5)*3.22
        for j in range(3):
            w=1.176+j*.47
            path=rect(x,13.471,w,.783+w*.49,.38+j*.09,5)
            p.pipe([(u,4.758-.069*j,v) for u,v in path+[path[0]]],
                   .067,'lemon' if j==0 else 'pink' if j==1 else 'aqua',7,False,(0,1,0))
        for side in (-1,1):
            q.box((x+.436*side,4.754,13.467),(.054,.401,.101),'gold')
    # Approach inlay, waiting line and short gold bars parallel to the door.
    for s in (-1,1):
        x=4.907*s
        plate(p,x,2.148,14.548,3.555,2.157,.136,'dark',.143,3)
        plate(q,x,2.138,14.457,3.287,1.802,.073,'walnut',.123,2)
        for j in range(6):
            q.box((x,.722+.27*j,14.389),(3.384,.138,.132),'oak')
        plate(q,x,2.925,14.405,3.29,.234,.083,'tube',.107,3)
        plate(q,4.914*s,2.41,14.283,2.954,.757,.121,'petrol',.118,2)
        plaque='HOUSE SHOES' if s<0 else 'LEAGUE NIGHT'
        # The signs on the inner face of the entrance face down the lanes.
        start=len(t.verts)
        typeface(t,plaque,4.914*s,2.449,14.209,.164,'ice',2.449)
        for j in range(start,len(t.verts)):
            x,y,z=game(t.verts[j])
            t.verts[j]=xyz((9.828*s-x,y,28.418-z))
    return m.finish()


def maple():
    m=kit('SugarMaple')
    p,q,t=m.layers
    # Regulation 39-board lane. The face and inlay geometry is used for
    # both the Cycles material and a prefiltered runtime colour texture.
    w=1.067
    start=-10.24
    end=13.94
    width=w/39
    art=Paint()
    for i in range(39):
        x=(i-19)*width
        z=start
        j=0
        while z<end-.0001:
            length=2.918+1.615*(.5+.5*sin(81.412*i+75.82*j))
            if not j:length=.548+3.11*(.5+.5*cos(7.9131*i))
            if end-z-length<.569:length=end-z
            val=(7*i+5*j+int(3*sin(99.34*i)+3.01))%len(BOARDS)
            art.bar(x,z+length*.5,width,length,'board'+str(val))
            z+=length
            j+=1
    art.bar(0,FOUL,w,.056,'woodline')
    for sign in (-1,1):
        art.bar(sign*.524,.5*(start+end),.017,end-start,'oak')
    for i in range(-3,4):
        x=4.89*width*i
        z=FOUL-4.57+abs(i)*.3048
        art.patch([(x-.023,z+.084),(x,z-.073),(x+.023,z+.084),(x,z+.036)],'cap')
        for d in (-3.633,-.123,1.521):
            art.patch(arc(x,FOUL-d,.0231 if not i else .0158,-pi,pi,10),'woodline')
    for i in (-1,1):
        art.bar(i*.371,FOUL-10.864,.025,.766,'woodline')
        art.bar(i*.258,FOUL-13.148,.025,.766,'woodline')
    for row in range(4):
        z=PINS-row*.3048*sqrt(.75)
        for j in range(row+1):
            x=(j-.5*row)*.3048
            art.patch(arc(x,z,.034,-pi,pi,12),'woodline')
    area=art.draw(q,lambda x,z:(x,Y,z),(0,1,0))
    assert abs(area-(end-start)*w)<.006,area
    # Vertical laminate below the seam. The visible surface has only
    # one set of polygons, including the foul stripe and arrows.
    p.box((0,Y-.09,(start+end)*.5),(w,.127,end-start),'oak')
    for s in (-1,1):
        p.box((s*(w/2-.007),Y-.021,(start+end)*.5),(.014,.04,end-start),'woodline')
    m.meta=dict(width=w,start=start,end=end,foul=FOUL,head=-PINS,top=Y)
    return m.finish()

def gutter():
    m=kit('ReturnTrack')
    p,q,t=m.layers
    r=.114
    for s in (-1,1):
        # A ball in the channel rides 59 mm below the boards.
        cross=[]
        for j in range(11):
            angle=(j/10-.5)*2.471
            cross.append((s*(.641+r*sin(angle)),Y-.059+r*(1-cos(angle))))
        for i,((a,b),(c,d)) in enumerate(zip(cross,cross[1:])):
            p.face([(a,b,-10.179),(c,d,-10.179),(c,d,9.295),(a,b,9.295)],
                   'sheet' if 1<i<8 else 'bolt',(0,1,0))
        x=.784*s
        p.box((x,.115,-.441),(.081,.219,19.472),'petrol')
        q.box((x,.215,-.446),(.084,.045,19.447),'chrome')
        q.box((x,.234,-.446),(.037,.033,19.472),'aqua')
        p.box((x,.34,-8.91),(.087,.545,2.571),'sheet')
        p.box((x,.584,-8.911),(.102,.054,2.602),'dark')
        q.box((x,.607,-8.912),(.081,.032,2.617),'ice')
        q.box((s*.643,.108,9.287),(.204,.084,.044),'rubber')
        for k in range(6):
            t.box((x,.24,7.604-k*3.136),(.094,.035,.046),'steel')
    p.box((0,.072,14.053),(1.072,.147,.227),'walnut')
    q.box((0,.141,14.062),(1.049,.024,.034),'gold')
    return m.finish()


def saddle():
    m=kit('DoubleRail')
    p,q,t=m.layers
    p.box((0,.096,-.477),(.873,.158,19.573),'cap')
    p.box((0,.16,-.488),(.791,.046,19.623),'petrol')
    q.box((0,.181,-.471),(.593,.023,19.571),'lagoon')
    for side in (-1,1):
        p.box((.367*side,.179,-.477),(.037,.026,19.564),'brass')
        for k in range(7):
            q.box((.323*side,.192,7.893-k*2.829),(.024,.019,2.633),'ice')
    p.box((0,.458,-9.369),(.865,.616,1.905),'dark')
    for k in range(6):
        q.box((0,.265+k*.063,-8.392),(.752,.028,.081),'bolt')
    q.box((0,.695,-8.414),(.818,.049,.125),'pink')
    return m.finish()


def pit():
    m=kit('PinDeck')
    p,q,t=m.layers
    # Back curtain hung loosely in front of the pit, two kickbacks and
    # the curtain bumper. The sweep runs ahead of the damped curtain.
    p.box((0,.34,-10.827),(2.545,.918,.242),'pit')
    for s in (-1,1):
        p.box((s*.849,1.021,-9.245),(.139,1.562,2.475),'dark')
        p.box((s*.816,.792,-9.133),(.099,.355,2.233),'petrol')
        p.box((s*.811,1.128,-9.196),(.109,.281,2.313),'black')
        q.box((s*.771,.832,-9.111),(.028,.118,2.133),'steel')
        q.box((s*.833,1.056,-7.985),(.089,1.13,.052),'gold')
        q.box((s*.847,.841,-7.957),(.042,.656,.037),'ice')
    p.box((0,.226,-10.483),(1.817,.198,.298),'rubber')
    for j in range(13):
        x=(j-6)*.117
        plate(q,x,.658,-10.479+.033*cos(j*.84),.115,.822,.054,'black' if j%2 else 'rubber',.029)
    p.box((0,1.947,-9.216),(2.546,1.571,2.717),'dark')
    p.box((0,1.204,-9.291),(1.544,.163,2.541),'black')
    q.box((0,1.077,-8.669),(1.415,.075,.189),'tube')
    return m.finish()


def mask():
    m=kit('Moonstone')
    p,q,t=m.layers
    plate(p,0,1.638,.005,2.539,1.383,.229,'petrol',.186,4)
    plate(p,0,1.604,.14,2.44,1.181,.104,'lagoon',.271,4)
    plate(q,0,1.637,.213,2.403,1.066,.079,'aqua',.273,4)
    plate(p,0,1.648,.269,2.336,.989,.091,'petrol',.265,4)
    plate(p,0,1.659,.337,1.688,.832,.089,'dark',.26,4)
    for s in (-1,1):
        for j in range(4):
            h=1.426+j*.149
            w=.244+.077*(1-abs(j-1.5))
            plate(q,s*.995,h,.349,w,.072,.05,'shell',.032,2)
        plate(q,s*.521,1.659,.379,.43,.707,.061,'ink',.139,3)
    for h,c in [(.973,'pink'),(2.304,'ice')]:
        p.box((0,h,.139),(2.522,.053,.12),c)
    # The centre head has ten working indicators for the remaining pins.
    points=[]
    for row in range(4):
        for j in range(row+1):
            x=(j-row*.5)*.086+.521
            y=1.501+row*.097
            disc(q,x,y,.425,.035,'sheet',10)
            disc(t,x,y,.427,.028,'black',10)
            points.append([round(x,4),round(y,4),.434])
    m.meta=dict(lights=points)
    return m.finish()


def face_number(i):
    from hardcourt import typeface
    m=kit('Lane'+str(i))
    p,q,t=m.layers
    typeface(p,str(i),0,1.667,.39,.496,'lemon',.183 if i==1 else .328)
    typeface(q,'PALM',-.522,1.741,.429,.097,'ice',.361)
    typeface(q,'LANES',-.522,1.585,.431,.072,'sherbet',.321)
    return m.finish()


def rake():
    m=kit('Sweep')
    p,q,t=m.layers
    plate(p,0,.098,0,1.479,.192,.117,'lagoon',.047,3)
    p.box((0,.023,.06),(1.444,.041,.046),'rubber')
    p.box((0,.176,.052),(1.419,.031,.047),'shell')
    for s in (-1,1):
        p.box((.672*s,.169,-.031),(.084,.274,.107),'bolt')
        q.box((.657*s,.141,.059),(.053,.144,.022),'chrome')
        for k in range(3):
            x=(.452+.064*k)*s
            q.face([(x-.023,.059,.074),(x+.013,.059,.074),(x+.03,.15,.074),(x-.009,.15,.074)],'lemon',(0,0,1))
    from hardcourt import typeface
    typeface(q,'PALM LANES',0,.099,.073,.077,'cream',.698,.159)
    return m.finish()


def table():
    m=kit('Spotter')
    p,q,t=m.layers
    # Split neck cups pick up only the pins which survived. The closing
    # motion is shared by the two jaws, outside the wooden pin profile.
    p.box((0,.184,-.372),(1.416,.129,1.134),'sheet')
    p.box((0,.216,-.351),(1.372,.087,1.152),'bolt')
    for side in (-1,1):
        p.box((.647*side,.346,-.378),(.108,.561,.681),'black')
        q.box((.668*side,.317,-.026),(.054,.506,.035),'steel')
    for row in range(4):
        z=-row*.3048*sqrt(.75)
        for j in range(row+1):
            x=(j-.5*row)*.3048
            p.loft([section(x,h,z,r,r,7) for h,r in [(.087,.056),(.155,.106)]],'bolt')
            for side in (-1,1):
                q.box((x+.054*side,.051,z),(.043,.099,.079),'steel')
                t.box((x+.031*side,.023,z),(.014,.046,.062),'rubber')
    return m.finish()

class Mural(Paint):
    def draw(self,part,point,normal):
        # The fronds meet at several coincident tips. CDT can then
        # propagate one source island across a shared edge. Classify
        # each output triangle against the original silhouettes.
        vertices,_,faces,*_=geometry.delaunay_2d_cdt(self.coords,[],self.polygons,1,.000025)
        patches=[]
        for ids,slot in zip(self.polygons,self.slots):
            pts=[self.coords[i] for i in ids]
            xs,ys=zip(*pts)
            boundary=[]
            for (a,b),(c,d) in zip(pts,pts[1:]+pts[:1]):
                if b!=d:boundary.append((a,b,d,(c-a)/(d-b)))
            patches.append((min(xs),max(xs),min(ys),max(ys),boundary,slot))
        patches.reverse()
        def inside(x,y):
            for l,r,b,t,edges,ink in patches:
                if x<l or x>r or y<b or y>t:continue
                if sum((h>y)!=(k>y) and x<u+(y-h)*s for u,h,k,s in edges)%2:
                    return ink
            raise ValueError((x,y))
        area=0
        for face in faces:
            a,b,c=(vertices[i] for i in face)
            color=inside(*((a+b+c)/3))
            area+=abs((b-a).cross(c-a))*.5
            part.face([point(*v) for v in (a,b,c)],color,normal)
        return area


def silhouette(art,x,y,height,lean,mirror=1):
    def at(a,b):
        return x+height*mirror*(lean*b+a),y+height*b
    art.patch([at(-.043,0),at(.047,0),at(.009,.711),at(.013,1),
               at(-.017,1),at(-.033,.731)],'blade')
    for j,(angle,radius) in enumerate([(-2.29,.384),(-2.81,.377),(2.96,.406),(2.39,.337),
             (1.61,.278),(.873,.306),(.347,.343),(-.147,.425),(-.735,.381)]):
        a,b=cos(angle),sin(angle)
        for k in range(6):
            def v(f,edge):
                w=(.022+.025*sin(pi*f))*(1-f*f*f)
                return at(a*f*radius-b*w*edge,1+b*radius*f-.123*f*f+a*w*edge)
            l=k/6
            r=(k+1)/6
            art.patch([v(l,0),v(l,-.671),v(r,-.814),v(r,.025)],'leaf')
            art.patch([v(l,0),v(l,1.1),v(r,.39),v(r,0)],'blade')


def panorama():
    m=kit('Mirage')
    p,q,t=m.layers
    # The mural is a single triangulated layer. Even the palm leaves,
    # bridge piers and narrow glints have a matching edge underneath.
    p.box((0,3.561,-.074),(13.543,2.738,.17),'dark')
    art=Mural()
    height=2.413
    bottom=2.356
    width=13.385
    x0=-width/2
    art.bar(0,bottom+height/2,width,height,'indigo')
    for top,color in [(4.511,'dusk'),(4.217,'plum'),(3.97,'purple'),(3.774,'pinksky'),
                      (3.573,'salmon'),(3.361,'orange'),(3.166,'bright')]:
        art.bar(0,(bottom+top)/2,width,top-bottom,color)
    sx,sy,r=-4.417,3.445,1.021
    art.patch(arc(sx,sy,r,-pi,pi,74),'lemon')
    for j in range(7):
        y=3.032+j*.162
        art.bar(sx,y,2.069,.062-.008*j,['orange','salmon','salmon','pinksky','pinksky','purple','purple'][j])
    for j in range(3):
        ridge=[(x0,bottom)]
        for i in range(51):
            x=x0+i*width/50
            h=.392+.292*cos(.936*x+.44*j)+.142*sin(4.31*x-.5*j)
            ridge.append((x,2.866+.153*(2-j)+h*(.41+.59*min(1,abs(x-sx)*.524))))
        art.patch(ridge+[(width/2,bottom)],['berry','plum','land'][j])
    # A low causeway and its reflection across the bay.
    for i in range(12):
        x=-6.43+.396*i
        art.bar(x,2.929,.046,.417,'leaf')
    art.bar(-4.264,3.127,4.786,.067,'leaf')
    art.bar(-4.264,3.168,4.786,.014,'bright')
    for j in range(4):
        y=3.031-.179*j
        art.bar(0,.5*(bottom+y),width,y-bottom,['wave','purple','ocean','land'][j])
    for j in range(17):
        y=2.973-.031*j
        art.bar(sx+.223*sin(j*5.271),y,.329+.934*(.5+.5*cos(j*3.471)),.016 if j%3 else .026,
                'gold' if j%2 else 'foam')
    for x,y,k in [(-3.528,4.153,.96),(-3.252,4.038,.71),(-3.104,4.361,.87),(-5.854,3.91,.643)]:
        art.patch([(x+u*k,y+v*k) for u,v in
                  [(-.174,.037),(-.069,.051),(0,.019),(.052,.081),(.169,.114),(.072,.051),
                   (.012,-.037),(-.074,.013)]],'blade')
    silhouette(art,5.71,bottom+.013,1.77,-.372)
    silhouette(art,5.432,bottom+.007,1.237,-.314,-1)
    silhouette(art,3.865,bottom+.014,1.337,.279)
    silhouette(art,-6.481,bottom+.01,1.083,-.48,-1)
    art.patch([(2.968,bottom),(4.138,2.621),(5.466,2.826),(6.69,2.911),(6.69,bottom)],'blade')
    area=art.draw(q,lambda x,y:(x,y,.031),(0,0,1))
    assert abs(area-width*height)<.006,(area,width*height)
    for y in [2.334,4.798]:
        p.box((0,y,.057),(13.44,.06,.091),'brass')
    plate(p,0,3.56,.084,6.744,1.253,.078,'gold',.614,6)
    plate(p,0,3.56,.147,6.663,1.172,.079,'dark',.573,6)
    plate(q,0,3.56,.192,6.519,1.028,.033,'petrol',.5,6)
    script(p,'PALM LANES',0,3.566,.286,.682,'lemon',.036,t)
    for s in (-1,1):
        for i in (-1,0,1):
            plate(q,s*(3.39-.051*abs(i)),3.566+i*.118,.237,.254-.052*abs(i),.034,.041,'pink',.016,2)
    assert {'orange','lemon','salmon','indigo','leaf','blade','wave','foam'}<=set(q.colors)
    m.meta=dict(panel=[x0,bottom,width,height,.031])
    return m.finish()

def lift():
    m=kit('Backspin')
    p,q,t=m.layers
    p.loft([section(0,y,z,w,d,16,power=.52) for y,z,w,d in
            [(0,-.088,.286,.431),(.062,-.088,.312,.477),(.113,-.088,.315,.477),
             (.379,-.061,.324,.449),(.583,-.061,.322,.449),
             (.728,-.074,.318,.423),(.811,-.096,.284,.37),
             (.838,-.088,.226,.294)]],
           lambda j,k:['rubber','brass','petrol','lagoon','lagoon','aqua','lagoon'][j])
    plate(p,0,.51,.405,.447,.427,.087,'brass',.176,5)
    plate(p,0,.509,.452,.403,.384,.043,'black',.155,4)
    plate(q,0,.502,.474,.333,.329,.032,'pit',.153,4)
    plate(p,0,.173,1.113,.421,.256,1.519,'petrol',.051,3)
    plate(q,0,.27,1.108,.464,.115,1.56,'gold',.045,3)
    for s in (-1,1):
        # A 216 mm ball sits on both round steel rails.
        tube(p,[(s*.071,.393,.438),(s*.071,.364,.724),(s*.071,.326,1.751),
                (s*.071,.291,1.819)],.019,'chrome',9)
        tube(q,[(s*.181,.335,.414),(s*.181,.351,1.641),(s*.181,.348,1.885)],.012,'ice',6)
        slab(p,s*.144,.062,1.664,.081,.124,.293,'cap',.025)
        for j in range(4):
            t.box((s*.321,.224+j*.052,-.238),(.017,.021,.302),'dark')
    plate(p,0,.362,1.878,.473,.237,.091,'rubber',.088,3)
    plate(q,0,.344,1.894,.425,.138,.093,'rose',.048,3)
    plate(q,0,.341,1.95,.306,.029,.016,'sherbet',.012,2)
    for i in range(3):
        disc(t,(i-1)*.076,.687,.465,.017,'lemon' if not i else 'lagoon',10)
    slab(q,0,.845,-.089,.32,.023,.27,'dark',.058,3)
    for j in range(6):slab(t,0,.862,-.18+j*.035,.217,.012,.013,'chrome')
    m.meta=dict(solids=[[0,0,.68,.653,1.02,2.54]],track=[[.438,.393],[.724,.364],[1.751,.326]],
                offset=.071,radius=.019)
    return m.finish()

def booth():
    m=kit('CoralClub')
    p,q,t=m.layers
    slab(p,0,.18,.053,2.123,.199,.544,'petrol',.09,2)
    for side in (-1,1):
        slab(p,.725*side,.083,.027,.191,.158,.512,'rubber',.042)
        slab(p,.725*side,.124,.027,.204,.047,.522,'brass',.042)
        slab(p,1.079*side,.473,.038,.119,.418,.68,'leather',.059,3)
        slab(q,1.079*side,.681,.035,.126,.049,.659,'piping',.06,3)
    seats=[]
    for j in (-1,0,1):
        x=.683*j
        p.loft([section(x,y,z,w,d,12,power=.49) for y,z,w,d in
                [(.232,.01,.32,.292),(.331,-.027,.338,.314),(.395,-.032,.338,.325),
                 (.413,-.031,.341,.33),(.429,-.031,.339,.328),(.469,-.034,.323,.307),
                 (.478,-.034,.257,.242)]],
                lambda j,k:['leather','velvet','leather','piping','velvet','velvet'][j])
        p.loft([section(x,y,z,w,d,12,power=.46) for y,z,w,d in
                [(.411,.223,.326,.096),(.491,.247,.331,.11),(.921,.332,.336,.103),
                 (.978,.339,.326,.082),(1.002,.341,.315,.066)]],
                lambda j,k:['leather','velvet','leather','piping'][j])
        for i in range(5):
            u=x+(i-2)*.121
            tube(q,[(u,.512,.137),(u,.896,.211),(u,.929,.231)],.0076,'leather',5)
            tube(t,[(u,.738,.191),(u,.736,.148)],.016,'brass',7,(0,1,0))
        seats.append([round(x,4),.477,-.052])
    m.meta=dict(seats=seats,solids=[[0,0,.061,2.271,1.123,.829]])
    return m.finish()


def stand():
    m=kit('Counter')
    p,q,t=m.layers
    slab(p,0,.038,0,1.087,.071,.579,'rubber',.23,4)
    slab(q,0,.081,0,1.014,.041,.557,'brass',.234,4)
    slab(p,0,.452,.061,.729,.724,.435,'petrol',.114,3)
    plate(p,0,.443,.258,.582,.496,.081,'lagoon',.092,3)
    for j in range(4):
        plate(t,0,.327+j*.061,.304,.363,.024,.02,'dark',.009,2)
    slab(p,0,.811,-.006,1.316,.086,.695,'gold',.138,3)
    slab(p,0,.861,-.013,1.36,.058,.704,'cream',.151,3)
    slab(q,.18,.894,.063,.754,.022,.339,'dark',.047,2)
    for j in range(4):
        for k in range(7):
            slab(t,-.091+k*.083,.91,-.039+j*.059,.067,.023,.048,
                'rose' if j==3 and k in (0,6) else 'aqua' if j==2 else 'shell',.015)
    plate(p,.154,1.133,-.238,.869,.483,.111,'ink',.055,3)
    print_on(q,.154,1.143,-.175,.806,.42,'shade',.033)
    for i in range(11):
        t.box((-.191+.07*i,1.142,-.162),(.006,.295,.013),'mint')
        t.box((-.183+.07*i,1.031,-.154),(.014,.051,.011),'sherbet')
    q.box((.154,1.296,-.161),(.741,.019,.016),'ice')
    # Striped tumbler and paper lid, kept off the keyboard.
    q.loft([section(-.42,y,.076,r,r,12) for y,r in [(.889,.05),(.961,.056),(.982,.058),
        (1.024,.061),(1.074,.064),(1.089,.069),(1.093,.065)]],
        lambda j,k:['soda','label','rose','paper','cream','paper'][j])
    tube(t,[(-.42,1.089,.077),(-.404,1.182,.081),(-.37,1.214,.102)],.005,'straw')
    m.meta=dict(solids=[[0,0,0,1.354,1.533,.709]])
    return m.finish()


def screen():
    from hardcourt import typeface
    m=kit('HighScore')
    p,q,t=m.layers
    for j in (-1,1):
        tube(p,[(.671*j,.331,0),(.671*j,1.527,0)],.045,'steel',8)
        tube(q,[(.671*j,.463,0),(.671*j,.546,0)],.057,'brass',8)
        slab(q,.671*j,1.499,0,.34,.082,.273,'dark',.053,2)
    plate(p,0,0,0,2.918,1.22,.194,'dark',.176,5)
    plate(q,0,0,.093,2.866,1.158,.08,'brass',.168,4)
    plate(p,0,0,.132,2.804,1.091,.087,'ink',.13,4)
    plate(q,0,0,.169,2.702,.987,.048,'black',.09,3)
    plate(q,-.618,.044,.193,.012,.743,.027,'steel')
    plate(q,.612,.044,.193,.012,.743,.027,'steel')
    typeface(q,'FRAME',-.971,.329,.216,.111,'ice',.56)
    typeface(q,'SCORE',0,.329,.216,.112,'shell',.681)
    typeface(q,'PINS',.965,.329,.216,.112,'pink',.442)
    for i in range(10):
        u=(i-4.5)*.245
        plate(t,u,-.428,.207,.207,.039,.028,'sheet',.017)
    m.meta=dict(digit=[-.1,.227,.325],x=[-1.073,-.849,-.342,0,.342,.863,1.087])
    return m.finish()


def planter():
    m=kit('Croton')
    p,q,t=m.layers
    p.loft([section(0,y,0,w,w,12,power=.62) for y,w in
            [(0,.239),(.081,.254),(.143,.269),(.57,.338),(.604,.343),(.637,.337)]],
           lambda j,k:['cap','brass','petrol','gold','lagoon'][j])
    q.loft([section(0,h,0,.307,.307,12,power=.53) for h in (.61,.647)],'walnut')
    for k in range(13):
        a=k*2.39996
        c,s=cos(a),sin(a)
        height=.589+.667*(.5+.5*sin(39.97*k))
        length=.598-.216*height
        def point(f,w=0,dip=0):
            r=.096+length*f**1.7
            return (c*r-s*w,.624+height*(1-cos(pi*.694*f))*.61+sin(f*3.319)*.209-dip,s*r+c*w)
        stem=q if k%3 else p
        for j in range(5):
            u,v=j/5,(j+1)/5
            for side in (-1,1):
                def flank(l):
                    return point(l,side*(.008+.112*sin(pi*l)),.037*sin(pi*l))
                stem.face([point(u),point(v),flank(v),flank(u)],'palm' if side<0 else 'jade',(0,1,0))
        tube(t,[point(j/5) for j in range(6)],.0048,'gold',5)
    m.meta=dict(solids=[[0,0,0,.644,1.101,.644]])
    return m.finish()

def house():
    parts=[]
    def use(key,x=0,y=0,z=0,angle=0,**extra):
        parts.append(dict(model=key,x=round(x,5),y=round(y,5),z=round(z,5),a=round(angle,8),**extra))
    for name in ('Mariner','Starlight','Lantern'):use(name)
    use('Mirage',z=-7.693)
    for i in range(-2,3):
        x=PITCH*i
        for name in ('SugarMaple','ReturnTrack','TideLight','PinDeck'):use(name,x,row=i)
        for name in ('Moonstone','Lane'+str(3+i)):use(name,x,z=-7.954,row=i)
        use('Sweep',x,.801,-7.98,row=i,move='sweep')
        use('Spotter',x,.813,PINS,row=i,move='table')
        if i<2:use('DoubleRail',x+PITCH/2)
    for s in (-1,1):
        for i in range(7):use('KeyWest',6.765*s,0,-10.61+3.843*i,s*pi/2)
        use('Backspin',s*1.707,.1115,10.477,row=s)
        use('CoralClub',s*4.747,.1115,13.198,-.21*s,row=s)
        use('Counter',s*3.852,.1115,11.699,-.21*s,row=s)
        use('HighScore',s*3.304,3.47,5.17,.146*s,row=s)
        use('Croton',s*6.247,.1115,13.774)
    return parts


def assemble(stage,models):
    table={m.key:m for m in models}
    used=set()
    copies=[]
    for part in house():
        key=part['model']
        item=table[key]
        objects=[]
        for source in item.objects[:]:
            ob=source
            if key in used:
                ob=source.copy()
                item.collection.objects.link(ob)
            ob.location=xyz((part['x'],part['y'],part['z']))
            ob.rotation_euler[2]=-part['a']
            objects.append(ob)
        copies.append((part,objects))
        used.add(key)
    assert used==set(table)
    return copies


def set_lights(stage):
    stage.world=bpy.data.worlds.new('Evening league')
    stage.world.use_nodes=True
    stage.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.304,.431,.534,1)
    stage.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.615
    collection=bpy.data.collections.new('Practical lights')
    stage.collection.children.link(collection)
    def light(name,position,target,color,power,w,h):
        bulb=bpy.data.lights.new(name,'AREA')
        bulb.shape='RECTANGLE'
        bulb.size=w
        bulb.size_y=h
        bulb.energy=power
        bulb.color=linear(color)[:3]
        ob=bpy.data.objects.new(name,bulb)
        collection.objects.link(ob)
        ob.location=xyz(position)
        ob.rotation_euler=(Vector(xyz(target))-ob.location).to_track_quat('-Z','Y').to_euler()
    for i in range(-2,3):
        x=i*PITCH
        light('Fluorescent',(x,4.601,-1.421),(x,.18,-1.421),'#ffe2c4',286,1.416,13.619)
        light('Pin spot',(x,1.01,-8.381),(x,.211,-9.582),'#f9f1ff',18.2,1.02,.097)
        light('Approach',(x,4.5,9.32),(x,0,9.11),'#fff1db',162,1.31,5.673)
    for s in (-1,1):
        light('Side cove',(s*6.043,3.719,.994),(s*3.992,.52,.994),'#6ffff0',318,1.031,15.113)
        light('Key',(s*3.321,3.514,13.922),(s*1.832,1.079,11.723),'#ffb28a',172,2.113,3.104)
        light('Return kicker',(s*2.446,3.884,7.472),(0,1.08,10.33),'#8ddcff',196,2.74,2.26)
    light('Neon wash',(0,3.767,-6.956),(0,3.371,-7.731),'#ffb5a1',98,8.13,1.107)
    light('Sunset',(-2.13,2.413,17.91),(-.834,1.401,10.391),'#ffe4b5',527,4.47,3.811)
    light('Marquee',(3.66,6.1,22.011),(1,3.427,15.285),'#ffd790',1242,7.713,3.579)


def cameras(stage):
    collection=bpy.data.collections.new('Lenses')
    stage.collection.children.link(collection)
    def shot(name,p,q,lens):
        data=bpy.data.cameras.new(name)
        ob=bpy.data.objects.new(name,data)
        collection.objects.link(ob)
        ob.location=xyz(p)
        ob.rotation_euler=(Vector(xyz(q))-ob.location).to_track_quat('-Z','Y').to_euler()
        data.clip_start=.012
        data.lens=lens
        return ob
    stage.camera=shot('Lane three',(.46,1.29,9.276),(.136,1.82,-7.274),23)
    shot('Under the sign',(2.237,1.315,14.083),(-.425,1.925,1.335),18.9)
    shot('League night',(-6.667,1.807,26.446),(0,2.612,14.962),27.7)
    shot('Return',(1.416,.474,-3.267),(.619,1.236,-8.526),21)
    shot('Pin deck',(.925,.562,-6.83),(-.134,.369,-9.25),34)
    shot('Final score',(-5.753,2.772,11.66),(-2.583,3.165,5.196),32)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':continue
        view=area.spaces.active
        view.shading.color_type='MATERIAL'
        view.shading.light='STUDIO'
        view.shading.show_cavity=True
        view.overlay.show_overlays=False
        view.region_3d.view_location=xyz((0,1.064,-.459))
        view.region_3d.view_distance=12.213
        view.region_3d.view_perspective='CAMERA'


def build():
    clear()
    models=[enclosure(),front(),side_bay(),island(),foyer(),maple(),gutter(),saddle(),
            pit(),mask(),rake(),table(),panorama(),lift(),booth(),stand(),screen(),planter()]
    models.extend(face_number(i) for i in range(1,6))
    for m in models:
        bounds(m)
        points=[game(v.co) for ob in m.objects for v in ob.data.vertices]
        m.meta['extents']=[round((max(a)-min(a))*.5+.005,4) for a in zip(*points)]
        varnish(m)
        if m.key not in ('SugarMaple','Mirage'):bake(m)
    models[0].meta['parts']=house()
    export(models,'studio-lanes.js',10000)
    if os.getenv('DATA_ONLY'):return
    stage=bpy.context.scene
    stage.name='Palm Lanes  •  League night'
    stage.render.engine='CYCLES'
    stage.render.fps=30
    stage.cycles.samples=64
    stage.cycles.max_bounces=6
    stage.cycles.use_denoising=True
    stage.render.resolution_x,stage.render.resolution_y=1920,1080
    stage.render.resolution_percentage=100
    stage.view_settings.view_transform='AgX'
    stage.view_settings.look='AgX - Medium High Contrast'
    copies=assemble(stage,models)
    set_lights(stage)
    cameras(stage)
    from league import animate
    animate(stage,copies,COLORS)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-lanes.blend'),compress=True)


if __name__=='__main__':
    build()
