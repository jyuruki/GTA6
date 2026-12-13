"""Coastal parks league. All painted areas are part of one planar surface.

Run with Blender 4.3. The assembly after export is the editable shoot stage.
Game coordinates are Y-up, audience facing +Z, in metres.
"""
from math import asin, cos, sin, pi, sqrt
import os
from pathlib import Path
import sys
import bpy
from mathutils import Vector, geometry

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import TAU, clear, xyz, game, export, section
from terminal_detail import Fixture, rect, slab, plate, print_on, tube, disc
from contact import bake

PAINT=dict(
    boundary='#28546a',perimeter='#337888',three='#438e9a',inside='#51a2a3',
    box='#cf704d',apron='#2c6474',sun='#ffb95a',lemon='#f5cd79',
    foam='#fff1d8',chalk='#fff2ce',surf='#81cabb',deep='#1e4257',
    edge='#1b3345',ocean='#286178',wake='#4497a2',tide='#2f797b',
    orange='#f36a36',peach='#ed8852',umber='#a04b3b',oxide='#9c5340',
    cream='#f7e2b3',shale='#506977',steel='#7f98a2',metal='#a4b3b2',
    stem='#2b4050',trim='#cbd6cb',glass='#547e8e',shine='#68939e',
    tube='#f5dc99',halo='#ffca75',emerald='#72f1cb',dusk='#b75d4c',
    score='#ff9955',digit='#aaf1cf',led='#f2dfb0',lens='#496b71',
    coal='#192536',rubber='#242935',dark='#18394b',slot='#132735',
    sea='#22707a',wave='#4a97a1',sky='#519aa1',day='#f2ad65',
    coral='#db6e56',sand='#e6ae66',bay='#437e94',teal='#237982',
    shell='#ffedcf',leather='#dc7232',pebble='#cc6126',seam='#432e26',
    line='#fff1cf',cotton='#e2dccb',rope='#ebe8d7',knot='#d1cec0',
    leaf='#669351',shadowleaf='#365f4e',frond='#6d9952',fresh='#99af57',
    wood='#935f44',bark='#b17d53',kink='#72503f',mulch='#6d4a38')


def kit(key):
    return Fixture(key,**PAINT)


class Paint:
    """Split the boundaries once, then retain exactly one colour per face."""
    def __init__(self):
        self.coords=[]
        self.polygons=[]
        self.slots=[]
        self.lookup={}

    def patch(self,coords,slot):
        poly=[]
        for x,z in coords:
            key=round(x,4),round(z,4)
            if key not in self.lookup:
                self.lookup[key]=len(self.coords)
                self.coords.append(Vector(key))
            poly.append(self.lookup[key])
        poly=list(dict.fromkeys(poly))
        if len(poly)<3:return
        # A crossing inside one outline can make CDT assign the whole
        # field to that material. Intersections between patches are fine.
        if len(poly)>=4:
            edges=list(zip(poly,poly[1:]+poly[:1]))
            for i,(a,b) in enumerate(edges):
                for c,d in edges[i+2:]:
                    if a==d:continue
                    assert not geometry.intersect_line_line_2d(
                        self.coords[a],self.coords[b],self.coords[c],self.coords[d]),slot
        area=sum(self.coords[a].x*self.coords[b].y-self.coords[a].y*self.coords[b].x
                 for a,b in zip(poly,poly[1:]+poly[:1]))
        self.polygons.append(poly if area>0 else poly[::-1])
        self.slots.append(slot)

    def bar(self,x,z,w,d,slot='chalk'):
        self.patch(rect(x,z,w,d),slot)

    def draw(self,part,point,normal):
        vertices,_,faces,_,_,orig=geometry.delaunay_2d_cdt(
            self.coords,[],self.polygons,1,.00051)
        measure=0
        for face,source in zip(faces,orig):
            if not source:continue
            a,b,c=(vertices[i] for i in face)
            measure+=abs((b-a).cross(c-a))*.5
            part.face([point(*v) for v in (a,b,c)],self.slots[max(source)],normal)
        return measure


def arc(x,z,r,a=-pi/2,b=pi/2,n=50):
    return [(x+r*sin(a+(b-a)*j/n),z-r*cos(a+(b-a)*j/n)) for j in range(n+1)]


def band(x,z,r,width,a=-pi/2,b=pi/2,n=40):
    return arc(x,z,r+width/2,a,b,n)+arc(x,z,r-width/2,a,b,n)[::-1]


def palm_sun(brush,x,z,r):
    # Six slices of the setting sun disappear into the sea.
    brush.patch(arc(x,z,r,-pi,pi,48),'deep')
    for i,slot in enumerate(('sun','sun','lemon','lemon','wake','surf','foam')):
        z0=r*(-.88+i*.235)
        z1=z0+r*(.198-.006*i)
        lo,hi=asin(z0/r),asin(z1/r)
        path=[(r*cos(lo+(hi-lo)*j/6),r*sin(lo+(hi-lo)*j/6)) for j in range(7)]
        brush.patch([(x+u,z+v) for u,v in path]+[(x-u,z+v) for u,v in path[::-1]],slot)
    brush.patch([(x+u*r,z+v*r) for u,v in [
        (-.965,-.214),(-.608,-.31),(-.155,-.07),(.229,-.32),(.935,-.241),(.258,-.082),
        (-.119,.236),(-.501,-.061)]],'deep')


def surface():
    m=kit('Breakwater')
    p,q,t=m.layers
    floor=.042
    mat=Paint()
    mat.bar(0,0,19,32,'boundary')
    mat.bar(0,0,18.64,31.59,'apron')
    mat.bar(0,0,16.58,29.12,'perimeter')
    mat.bar(0,0,15,28,'three')
    outer=asin(6.64/6.75)
    for side in (-1,1):
        def patch(path,slot):
            mat.patch([(side*x,side*z) for x,z in path],slot)
        def bar(x,z,w,d,slot='chalk'):
            mat.bar(side*x,side*z,w,d,slot)
        field=arc(0,13.56,6.75,-outer,outer,66)
        patch(field+[(6.64,14),(-6.64,14)],'inside')
        patch(band(0,13.56,6.75,.088,-outer,outer,66),'chalk')
        for edge in (-1,1):
            x=6.64*edge
            bar(x,(field[0][1]+14)/2,.088,14-field[0][1]+.021)
            for i in range(4):
                bar(edge*2.601,8.61+i*.94,.226,.074)
            bar(edge*2.45,10.9,.086,6.2)
            for i in range(4):
                u=7.82+i*.191
                patch([(edge*u,14.85),(edge*(u+.114),14.85),(edge*(u+.406),15.494),
                       (edge*(u+.292),15.494)],'sun' if i==0 else 'surf')
        bar(0,10.9,4.814,6.2,'box')
        patch(arc(0,7.8,1.8,n=28),'perimeter')
        patch(band(0,7.8,1.8,.08,n=28),'chalk')
        for i in range(7):
            a=pi*.5+pi*(i+.158)/7
            patch(band(0,7.8,1.8,.07,a,a+.285,4),'cream')
        patch(band(0,13.56,1.25,.084,n=24),'chalk')
        bar(0,14,15.095,.095)
        bar(0,7.8,4.99,.082)
        bar(7.5,0,.095,28)
        bar(1.25,13.78,.084,.448)
        bar(-1.25,13.78,.084,.448)
        bar(0,15.691,11.912,.055,'sun')
        for i in range(4):
            patch([(8.103,2.36+i*.329),(8.103,2.55+i*.329),
                   (9.139,2.91+i*.329),(9.139,2.72+i*.329)],'surf' if i else 'sun')
        bar(8.59,9.34,.048,9.75,'perimeter')
        for z in (5,9,12.4):
            bar(7.771,z,.244,.071,'foam')
    mat.bar(0,0,15.061,.098)
    mat.patch(arc(0,0,1.872,-pi,pi,56),'chalk')
    mat.patch(arc(0,0,1.78,-pi,pi,56),'perimeter')
    palm_sun(mat,0,0,1.542)
    area=mat.draw(p,lambda u,v:(u,floor,v),(0,1,0))
    assert abs(area-608)<.004,area
    sides=rect(0,0,19,32)
    for (x,z),(a,b) in zip(sides,sides[1:]+sides[:1]):
        p.face([(x,floor,z),(a,floor,b),(a,-.158,b),(x,-.158,z)],'shale',(x+a,0,z+b))
    m.meta=dict(deck=floor,area=round(area,5),width=19,length=32)
    return m.finish()

def bracket(p,a,b,sides,width,depth,slot,up=(0,1,0)):
    tube(p,[a,b],(width,depth),slot,sides,up)


def rebound():
    """Rim origin is directly below the net, with the glass 400 mm behind."""
    m=kit('HighWater')
    p,q,t=m.layers
    # Bolted shoe, wraparound pad, tower and load-bearing angle brackets.
    slab(p,0,.114,-1.34,.558,.153,.603,'stem',.061)
    slab(q,0,.207,-1.34,.421,.041,.471,'metal',.034)
    p.box((0,1.814,-1.34),(.188,3.252,.218),'stem')
    slab(p,0,1.036,-1.34,.345,1.697,.367,'dark',.071,2)
    for h,c in [(.287,'teal'),(1.756,'orange'),(1.812,'cream')]:
        slab(q,0,h,-1.34,.353,.043,.374,c,.071,2)
    for side in (-1,1):
        for end in (-1,1):
            t.oval((side*.237,.204,-1.34+end*.249),(.02,.021,.02),'metal',6,3)
        for y in (1.081,1.15,1.219):
            q.face([(0,y,-1.15),(side*.102,y+.066,-1.15),
                    (side*.102,y+.102,-1.15),(0,y+.036,-1.15)],'surf',(0,0,1))
        p.pipe([(side*.048,2.371,-1.34),(side*.591,3.281,-.488)],.048,'steel',6)
        p.pipe([(side*.071,3.218,-1.34),(side*.668,3.53,-.51)],.052,'stem',6)
        q.pipe([(side*.067,2.93,-1.34),(side*.604,3.05,-.515)],.031,'metal',6)
        q.box((side*.604,3.422,-.512),(.089,1.06,.099),'shale')
    for y in (2.361,2.894,3.237):
        q.box((0,y,-1.34),(.228,.079,.256),'shale')
        tube(t,[(-.137,y,-1.339),(.137,y,-1.339)],.028,'metal',6,(0,1,0))
    tube(p,[(0,3.104,-1.34),(0,3.592,-.615),(0,3.592,-.48)],.091,'stem',8)
    # Forward-facing glazing, white paint and angled reflections are a
    # single sheet. There are no offset line decals at grazing angles.
    glass=Paint()
    glass.bar(0,3.414,1.878,1.121,'glass')
    glass.patch([(-.939,3.931),(-.939,3.732),(.186,3.975),(-.712,3.975)],'shine')
    glass.patch([(.37,2.854),(.939,2.854),(.939,3.483)],'bay')
    for x in (-.282,.282):glass.bar(x,3.264,.043,.441,'line')
    for y in (3.065,3.464):glass.bar(0,y,.603,.043,'line')
    for x in (-.878,.878):glass.bar(x,3.415,.034,1.015,'trim')
    for y in (2.923,3.907):glass.bar(0,y,1.794,.034,'trim')
    glass.draw(p,lambda u,v:(u,v,-.4),(0,0,1))
    # The back panel has its own darker finish.
    print_on(p,0,3.414,-.467,1.878,1.121,'shale')
    for x in (-.947,.947):p.box((x,3.413,-.438),(.059,1.172,.104),'stem')
    p.box((0,3.991,-.438),(1.935,.058,.109),'stem')
    plate(p,0,2.843,-.434,1.988,.129,.175,'dark',.033,2)
    for x in (-.874,.874):plate(q,x,2.844,-.329,.145,.071,.039,'orange',.021)
    for x in (-.768,.768):
        for y in (3.762,3.06):
            tube(t,[(x,y,-.404),(x,y,-.383)],.028,'metal',8)
            disc(t,x,y,-.38,.012,'shale',6)
    # Breakaway spring box, triangular cheeks and orange steel rim.
    plate(p,0,3.015,-.38,.206,.208,.039,'umber',.022)
    p.box((0,3.015,-.289),(.158,.079,.148),'orange')
    for x in (-.073,.073):
        q.face([(x,3.028,-.212),(x,3.028,-.368),(x,2.925,-.368)],'orange',(x,0,0))
        for y in (3.079,2.948):disc(t,x,y,-.357,.012,'metal',6)
    tube(q,[(-.093,3.016,-.309),(.093,3.016,-.309)],.021,'metal',8,(0,1,0))
    def point(i,r=.235,y=3.05,n=36):
        return (r*sin(i*TAU/n),y,r*cos(i*TAU/n))
    p.pipe([point(i) for i in range(37)],.015,'orange',7,False,(0,1,0))
    for i in range(12):
        tube(t,[point(3*i,.235,3.047),point(3*i,.232,3.018)],.008,'umber',5)
    m.meta=dict(radius=.235,height=3.05,back=-.4,post=-1.34)
    return m.finish()


def mesh_net():
    """Twelve suspension points, tied diagonals and a reinforced mouth."""
    m=kit('Cotton12')
    p,q,t=m.layers
    radii=[.232,.212,.178,.145,.126,.128,.139]
    heights=[-.024,-.071,-.146,-.223,-.307,-.391,-.447]
    def knot(i,k,width=0,depth=0):
        a=TAU*i/12
        r=radii[k]+depth
        return (r*sin(a)+width*cos(a),heights[k],r*cos(a)-width*sin(a))
    for i in range(12):
        for s in (-1,1):
            for k in range(6):
                j=i+s*.5*k
                a=.0054 if k<2 else .0043
                p.face([knot(j,k,-a),knot(j,k,a),knot(j+s*.5,k+1,a),
                        knot(j+s*.5,k+1,-a)],'rope' if s==1 else 'cotton')
                q.face([knot(j,k,0,-.003),knot(j,k,0,.003),
                        knot(j+s*.5,k+1,0,.003),knot(j+s*.5,k+1,0,-.003)],'knot')
        for k in (0,2,4,6):
            t.oval(knot(i,k),(.0069,.0082,.0066),'cotton',4,2)
    for k in (0,6):
        q.pipe([knot(i*.5,k) for i in range(25)],.0039,'rope',4,False,(0,1,0))
    m.meta=dict(radius=radii,hang=heights)
    return m.finish()

def typeface(p,text,x,y,z,h,slot,width=None,slant=0):
    """Set and tessellate small venue lettering using Blender's built-in font."""
    font=bpy.data.curves.new('Sign • '+text,'FONT')
    font.body=text
    font.size=1
    font.resolution_u=2
    font.space_character=1.18
    obj=bpy.data.objects.new('Letters',font)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    proxy=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh=proxy.to_mesh()
    try:
        mesh.calc_loop_triangles()
        coords=[tuple(v.co) for v in mesh.vertices]
        lo,hi=min(t[0] for t in coords),max(t[0] for t in coords)
        bottom,top=min(t[1] for t in coords),max(t[1] for t in coords)
        sx=width/(hi-lo) if width else h/(top-bottom)
        points=[]
        for u,v,w in coords:
            lift=h*((v-bottom)/(top-bottom)-.5)
            points.append((x+(u-(lo+hi)/2)*sx+lift*slant,y+lift,z))
        for tri in mesh.loop_triangles:
            p.face([points[i] for i in tri.vertices],slot,(0,0,1))
    finally:
        proxy.to_mesh_clear()
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.curves.remove(font)


def counter():
    m=kit('Tally')
    p,q,t=m.layers
    # Concealed posts live on the back edge of the rebound wall.
    for s in (-1,1):
        p.box((s*1.439,-1.262,-.275),(.152,2.31,.211),'stem')
        q.box((s*1.439,-1.971,-.281),(.264,.611,.287),'metal')
        q.pipe([(s*1.41,-1.531,-.302),(s*1.992,-.41,-.306)],.064,'steel',6)
    plate(p,0,0,-.124,4.661,1.793,.286,'stem',.127,2)
    plate(p,0,0,.024,4.561,1.717,.064,'cream',.119,2)
    plate(p,0,0,.056,4.451,1.615,.054,'dark',.086,2)
    plate(p,0,.925,.036,4.684,.091,.517,'edge',.029)
    plate(q,0,.964,.043,4.696,.051,.531,'shale',.022)
    plate(q,0,-.903,.044,4.596,.057,.38,'shale',.022)
    for i,(x,title,c) in enumerate([(-1.474,'HOME','surf'),(0,'SHOT','sun'),(1.474,'AWAY','peach')]):
        print_on(p,x,-.101,.092,1.361 if x else 1.284,.985,'slot',.049)
        typeface(q,title,x,.564,.113,.21,'shell',1.009 if x else .8,.025)
        print_on(p,x,-.706,.1,1.361 if x else 1.129,.072,c,.017)
        for k in range(18):
            print_on(t,x+(.069*(k-8.5)),-.533,.097,.035,.016,'lens')
    for s in (-1,1):
        q.box((s*.729,0,.099),(.018,1.426,.024),'shale')
        for j in range(8):
            disc(t,s*2.254,(j-3.5)*.195,.068,.011,'shale',6)
        for j in range(12):
            t.box((s*2.334,(j-5.5)*.091,-.129),(.016,.043,.122),'rubber')
    m.meta=dict(x=[-1.474,0,1.474],y=-.088,z=.115,width=.429,height=.748,spacing=.558)
    return m.finish()


def lamp():
    m=kit('Beacon')
    p,q,t=m.layers
    slab(p,0,.212,0,.407,.429,.407,'shale',.053)
    p.pipe([(0,.41,0),(0,6.444,0)],[.099,.066],'stem',8)
    for h in (.397,2.23,5.911,6.337):
        tube(q,[(0,h-.044,0),(0,h+.044,0)],.111,'metal',8)
    q.box((0,1.467,.103),(.147,.322,.056),'stem')
    print_on(t,0,1.473,.136,.112,.197,'metal',.018)
    print_on(t,0,1.491,.139,.074,.049,'umber')
    q.pipe([(.033,5.968,-.016),(.295,6.204,-.106),(.615,6.327,-.058)],.023,'shale',6)
    p.box((0,6.369,0),(1.676,.119,.129),'stem')
    q.box((0,6.323,-.013),(1.702,.033,.146),'metal')
    # Aim each individual louvre at the key.
    for i in (-1,0,1):
        x=.551*i
        a=.591
        def light(u,v,w):
            return (x+u,6.762+v*cos(a)-w*sin(a),v*sin(a)+w*cos(a))
        def ring(r,v,w):
            return [light(u,h,w) for u,h in rect(0,0,r,v,.042)]
        p.loft([ring(.467,.625,.107),ring(.515,.67,.061),ring(.404,.516,-.191)],'stem')
        p.face(ring(.417,.568,.111),'tube',(0,-1,1))
        q.face(ring(.388,.535,.116),'lamp',(0,-1,1))
        for j in (-1,0,1):
            for k in (-1,0,1):
                circle=[light(u+.12*k,v+.163*j,.12) for u,v in rect(0,0,.094,.126,.014)]
                t.face(circle,'halo',(0,-1,1))
        for j in (-1,1):
            tube(q,[(x+j*.222,6.4,0),light(j*.23,.012,-.122)],.023,'steel',5)
        for k in range(5):
            v=(k-2)*.112
            t.face([light(-.185,v,-.193),light(.185,v,-.193),light(.185,v,-.223),
                    light(-.185,v,-.223)],'metal')
    m.meta=dict(lens=[0,6.708,.166])
    return m.finish()

def seawall():
    m=kit('EveningTide')
    p,q,t=m.layers
    # Cast concrete sea wall with one mosaic face, finished on both sides.
    p.box((0,1.57,-.016),(16.62,3.16,.247),'deep')
    p.box((0,3.142,0),(16.899,.146,.391),'shale')
    q.box((0,3.22,0),(16.926,.058,.42),'cream')
    q.box((0,3.089,.204),(16.94,.042,.019),'orange')
    for s in (-1,1):
        p.box((s*8.259,1.541,.036),(.208,3.063,.277),'stem')
        plate(q,s*8.26,1.49,.188,.099,2.91,.079,'steel',.029)
        for j in range(7):
            disc(t,s*8.255,.184+j*.443,.237,.019,'metal',6)
    brush=Paint()
    brush.bar(0,1.555,16.35,3.05,'deep')
    # A sunset over the harbour. All the silhouettes are clipped against
    # the same mural plane, including the notches across the sun.
    for y,h,key in [(2.754,.652,'ocean'),(2.32,.216,'bay'),(2.082,.26,'wake')]:
        brush.bar(0,y,16.35,h,key)
    sx,sy=-4.663,1.852
    brush.patch(arc(sx,sy,1.104,-pi,pi,50),'lemon')
    for i in range(6):
        brush.bar(sx,1.381+.186*i,2.306,.031+.006*(5-i),'ocean')
    skyline=[(.31,1.46),(.37,1.792),(.275,2.159),(.23,2.155),(.173,1.818),
             (.295,1.723),(.4,1.390),(.48,1.523),(.173,1.915),(.217,2.034),
             (.337,1.927),(.144,1.455),(.312,1.464),(.251,1.86),(.261,1.54)]
    for side in (-1,1):
        x=-8.168 if side<0 else -3.437
        for j,(w,h) in enumerate(skyline if side>0 else skyline[:8]):
            if side>0:h-=.196
            brush.bar(x+w/2,(1.146+h)*.5,w,h-1.146,'dark' if j%3 else 'deep')
            if j in (1,5,9):
                brush.bar(x+w/2,h+.061,w*.57,.122,'dark')
                brush.bar(x+w/2,h+.212,.023,.212,'dark')
            x+=w
    for i,key in enumerate(('tide','dark','teal','surf','deep','ocean','teal')):
        def wave(u):
            return 1.607+.163*sin(u*(.916+i*.061)-i*.44)+.111*sin(1.712*u+i*.49)-i*.193
        brush.patch([(-8.175,.03)]+[(x,max(.042,wave(x))) for x in
                    [-8.175+j*16.35/46 for j in range(47)]]+[(8.175,.03)],key)
    for j in range(3):
        x=-3.203+j*.716
        y=2.429+.166*sin(j*2)
        brush.patch([(x-.244,y+.079),(x-.094,y+.067),(x,y+.018),
                     (x+.116,y+.101),(x+.271,y+.092),(x+.105,y+.039),
                     (x,y-.047),(x-.142,y+.025)],'shell')
    # A skimming pelican in cut paper shapes.
    def bird(points,slot):
        brush.patch([(4.432+u,1.831+v) for u,v in points],slot)
    bird([(-.23,.04),(-2.014,.91),(-.716,.638),(.61,.119),(.515,-.215)],'sky')
    bird([(-1.74,-.074),(-.322,-.031),(.434,.102),(1.114,.307),(1.432,.749),
          (1.752,.821),(1.946,.703),(1.982,.528),(1.969,.316),(1.506,-.176),
          (.89,-.343),(.693,-.516),(-.303,-.369),(-1.481,-.142)],'edge')
    bird([(1.611,.59),(2.03,.558),(3.173,.161),(2.921,.117),(1.733,.282)],'sun')
    bird([(1.865,.302),(2.942,.123),(2.447,-.087),(1.61,.072)],'peach')
    bird([(-.116,.038),(1.241,.4),(1.509,.74),(1.808,.799),(1.975,.649),
          (1.788,.588),(1.469,.249),(.989,.012),(.157,-.087)],'shell')
    bird([(-1.739,-.074),(-.383,-.212),(.375,-.121),(.736,.16),(.17,.047),
          (-.86,.811),(-2.719,1.091),(-1.385,.526),(-2.479,.826),
          (-1.231,.246),(-2.011,.364),(-.711,.018)],'line')
    bird([(-2.719,1.091),(-1.177,.697),(-.277,.207),(-1.322,.536)],'day')
    bird([(-.415,-.103),(.528,.099),(-.126,.056),(-.829,.303)],'bay')
    brush.patch(arc(6.182,2.504,.04,-pi,pi,9),'slot')
    area=brush.draw(p,lambda u,v:(u,v,.137),(0,0,1))
    assert abs(area-16.35*3.05)<.006,area
    # Back trim, movement joints and stencil visible from the street.
    for k in range(-3,4):
        q.box((k*2.31,1.54,-.153),(.084,3.067,.098),'stem')
    for h,col in [(2.41,'sun'),(2.27,'wake'),(2.145,'surf')]:
        p.box((0,h,-.148),(16.431,.065,.019),col)
    for h in (.309,.388):q.box((0,h,-.154),(16.516,.035,.019),'bay')
    for x in (-6.931,-2.301,2.301,6.931):
        plate(q,x,2.904,.181,.397,.111,.117,'edge',.051)
        print_on(t,x,2.904,.245,.326,.066,'lamp',.024)
    return m.finish()

def terraces():
    m=kit('Promenade')
    p,q,t=m.layers
    # Galvanised stringers, low decks, a folded safety rail and three
    # removable seat planks. Coordinates of the seat tops travel in meta.
    for x in (-2.482,-.842,.842,2.482):
        p.box((x,.077,0),(.118,.09,2.172),'stem')
        p.pipe([(x,.264,.98),(x,1.157,-.832)],.067,'steel',6)
        for j in range(3):
            h=.402+j*.391
            z=.704-.672*j
            q.box((x,h,-.014+z),(.085,.077,.489),'shale')
            p.box((x,h*.5,z),(.083,h,.087),'shale')
            for s in (-1,1):
                tube(t,[(x+s*.061,h,z),(x+s*.061,h,z+.036)],.017,'metal',6)
    p.box((0,.059,1.043),(5.461,.072,.477),'shale')
    p.box((0,.052,1.284),(5.455,.037,.015),'sun')
    seats=[]
    for j in range(3):
        h=.472+j*.391
        z=.704-.672*j
        seats.append([h,z])
        for s in (-1,1):
            slab(p,0,h-.037,z+s*.095,5.442,.074,.18,'peach' if j!=1 else 'sun',.026)
        p.box((0,h-.037,z+.187),(5.439,.029,.017),'cream')
        for x in (-2.47,-.84,.84,2.47):
            for k in (-1,1):
                t.oval((x,h,z+k*.115),(.019,.006,.019),'metal',6,2)
        if j:
            p.box((0,h-.451,z+.33),(5.44,.096,.366),'shale')
            for k in range(4):
                q.box((0,h-.392,z+.181+k*.099),(5.433,.023,.061),'metal')
    for side in (-1,1):
        x=2.674*side
        tube(q,[(x,.134,-.994),(x,1.935,-.994),(x,1.948,-.838),(x,1.024,.913),
                (x,.214,.913)],.035,'metal',7)
        tube(p,[(x,.013,-1.029),(x,3.491,-1.029)],.049,'stem',7)
        tube(q,[(x,2.444,-1.029),(x,3.229,.453)],.036,'steel',6)
        for j in range(4):
            tube(t,[(x,.423+.202*j,.37-.363*j),(x,1.291+.186*j,.37-.363*j)],
                 .013,'metal',5)
        tube(p,[(x,3.533,-1.158),(x,3.156,1.146)],.042,'stem',6)
    for j in range(4):
        p.box((0,1.731+j*.216,-1.023),(5.337,.057,.059),'shale')
    # Scalloped fabric shade with an alternating canvas and ivory valance.
    def sail(k,f):
        return (-2.827+k*.514,3.546-.364*f-.124*sin(pi*f),-1.185+2.397*f)
    for k in range(11):
        color='sea' if k%2==0 else 'wave'
        for i in range(5):
            f=i/5
            p.face([sail(k,f),sail(k+1,f),sail(k+1,f+.2),sail(k,f+.2)],color,(0,1,0))
        x,y,z=sail(k,1)
        p.face([(x,y,z),(x+.514,y,z),(x+.514,y-.089,z+.021),
                (x+.463,y-.145,z+.036),(x+.055,y-.145,z+.036),(x,y-.089,z+.021)],
               'cream' if k%2 else 'sea',(0,0,1))
        q.face([(x+.057,y-.114,z+.041),(x+.457,y-.114,z+.041),
                (x+.483,y-.09,z+.035),(x+.032,y-.09,z+.035)],'sun',(0,0,1))
    m.meta=dict(rows=seats)
    return m.finish()


def bench_kit():
    m=kit('HalfTime')
    p,q,t=m.layers
    # Cooler, set of sports bottles, rolled towels and a zip-front holdall.
    slab(p,0,.272,0,.631,.522,.41,'orange',.059,2)
    slab(p,0,.551,0,.668,.104,.463,'shell',.064,2)
    q.box((0,.477,.217),(.141,.114,.046),'stem')
    for s in (-1,1):
        q.box((s*.324,.339,0),(.039,.128,.232),'dark')
        q.pipe([(s*.336,.331,-.097),(s*.381,.376,-.097),(s*.381,.376,.099),
                (s*.336,.331,.099)],.013,'metal',6)
    for x,z,y,c in [(-.129,.035,.604,'sea'),(.057,.051,.604,'sun'),(.413,.124,.042,'sea')]:
        q.loft([section(x,y+h,z,r,r,10) for h,r in
                [(0,.044),(.017,.056),(.18,.052),(.199,.042),(.228,.046)]],c)
        q.pipe([(x,y+.227,z),(x,y+.256,z)],.044,'stem',9)
        t.pipe([(x,y+.252,z),(x,y+.281,z)],.019,'trim',7)
        t.pipe([(x,y+.088,z),(x,y+.112,z)],.056,'cream',10,False)
    for i in range(3):
        slab(q,-.551,.087+.081*i,.01,.357,.082,.271,'surf' if i==1 else 'line',.057)
    p.loft([section(.829,y,0,r,v,12,power=.43) for y,r,v in
            [(.042,.272,.159),(.109,.315,.182),(.276,.266,.15),(.334,.21,.074)]],'deep')
    for s in (-1,1):
        q.pipe([(.646,.173,s*.164),(.73,.405,s*.119),(.917,.405,s*.119),(.968,.177,s*.154)],
               .021,'peach',6)
    print_on(t,.827,.151,.189,.109,.059,'sun',.011)
    return m.finish()

def palmetto():
    m=kit('Foxtail')
    p,q,t=m.layers
    def ring(y,r,n=14):
        return section(0,y,0,r,r,n)
    p.loft([ring(y,r) for y,r in [(.006,.741),(.124,.81),(.582,.803),(.63,.773)]],'shale')
    p.loft([ring(y,r) for y,r in [(.519,.837),(.653,.84),(.667,.64)]],'cream',False)
    p.face(ring(.65,.659),'mulch',(0,1,0))
    q.loft([ring(.201,.816),ring(.258,.816)],'sea',False)
    def stem(k):
        return (.546*k+.317*sin(k*4),.62+6.419*k,.153*k*k-.299*sin(2.1*k))
    p.pipe([stem(i/11) for i in range(12)],
           [.251,.19,.164,.155,.17,.165,.147,.133,.127,.121,.127,.2],'wood',8)
    for i in range(24):
        k=.089+i*.038
        a,b=stem(k),stem(k+.013)
        r=.192-.071*k+.019*sin(k*5)
        q.pipe([a,b],[r+.004,r-.005],'bark' if i%3 else 'kink',8,False)
    x,y,z=stem(1)
    for i in range(15):
        a=i*2.39996
        along,across=(cos(a),sin(a)),(-sin(a),cos(a))
        r=2.692+.68*sin(i*8.521)-i*.023
        drop=(i-7)*.258
        rise=1.211+.331*cos(i*2.834)
        def tip(v,u,h):
            x1=x+along[0]*v*r+across[0]*u
            z1=z+along[1]*v*r+across[1]*u
            return (x1,y+v*drop+rise*sin(v*pi*.916)+h,z1)
        def blade(v):
            return .045+(.216+.041*cos(4*i))*sin(v*pi)
        tint=('frond','leaf','fresh','shadowleaf')[i%4]
        for k in range(6):
            u=k/6;v=(k+1)/6
            for side in (-1,1):
                p.face([tip(u,0,0),tip(v,0,0),tip(v,side*blade(v),-.114),
                        tip(u,side*blade(u),-.114)],tint if side<0 else 'leaf',(0,1,0))
        for k in range(9):
            u=.086+k*.093
            for side in (-1,1):
                a1=side*blade(u)*.76
                b1=side*(blade(u)+.202+.096*sin(u*pi))
                q.face([tip(u,a1,-.073),tip(u+.069,a1,-.075),
                        tip(u+.143,b1,-.308),tip(u+.095,b1*.93,-.257)],
                       tint if k%3 else 'frond',(0,1,0))
        if i%2==1:
            t.pipe([tip(j/5,0,.011) for j in range(6)],
                   [.031,.026,.022,.018,.012,.004],'fresh',4,False)
    for i in range(26):
        a=i*2.39996
        def point(r,h,side):
            return (r*cos(a)-side*sin(a),h,r*sin(a)+side*cos(a))
        pct=(i%5)*.071
        q.face([point(.245,.62,0),point(.53,1.104+pct,.118),point(.941,1.176-pct,0),
                point(.53,1.099+pct,-.118)],('fresh','shadowleaf','leaf')[i%3],(0,1,0))
    for i in range(7):
        a=i*2.39996
        t.oval((x+.19*cos(a),y-.119-.153*(i%2),z+.19*sin(a)),(.103,.153,.11),'kink',6,4)
    return m.finish()


def route_sign():
    m=kit('GateSix')
    p,q,t=m.layers
    slab(p,0,.185,0,.496,.376,.471,'shale',.046)
    tube(p,[(0,.324,0),(0,3.147,0)],.089,'stem',8)
    for h in (.432,1.936,3.188):tube(q,[(0,h-.034,0),(0,h+.033,0)],.112,'metal',8)
    plate(p,0,2.697,0,3.18,1.233,.164,'stem',.132,3)
    plate(p,0,2.697,.089,3.065,1.124,.055,'cream',.113,3)
    print_on(p,0,2.697,.123,2.979,1.039,'deep',.101,3)
    print_on(p,.406,2.458,.139,1.969,.077,'orange',.027)
    typeface(p,'COURTS',.392,2.743,.145,.342,'chalk',1.949,.053)
    disc(p,-1.036,2.702,.137,.322,'peach',19)
    for i in range(3):
        print_on(q,-1.036,2.699-i*.106,.143,.661-i*.076,.034,'dark')
    for s in (-1,1):
        q.pipe([(s*.694,3.323,0),(s*.694,3.449,.278)],.027,'metal',5)
        q.box((s*.694,3.428,.297),(.516,.089,.128),'shale')
        t.box((s*.694,3.377,.299),(.469,.026,.121),'lamp')
    return m.finish()


def gym():
    m=kit('Circuit')
    p,q,t=m.layers
    slab(p,0,.004,0,4,.054,5,'shale',.139)
    for s in (-1,1):
        x=1.2*s
        slab(q,x,.093,-2,.397,.123,.424,'metal',.063)
        tube(p,[(x,.121,-2),(x,2.304,-2),(x-s*.151,2.47,-2)],.072,'deep',8)
        for h in (.206,1.616,2.203):
            tube(q,[(x,h-.046,-2),(x,h+.044,-2)],.082,'peach',8)
        q.pipe([(x,.23,-1.95),(x,.436,-1.583),(x,.13,-1.233)],.042,'steel',6)
        for z in (-2.021,-.25,1.475):
            q.box((1.726*s,.035,z),(.053,.008,1.303),'sun')
    tube(p,[(-1.111,2.47,-2),(1.111,2.47,-2)],.049,'metal',9,(0,1,0))
    for x in (-.528,.528):
        q.pipe([(x-.268,2.47,-2),(x+.268,2.47,-2)],.061,'rubber',9,False,(0,1,0))
        for k in range(13):
            a=x-.24+k*.041
            t.pipe([(a,2.47,-2),(a+.014,2.47,-2)],.064,'shale',9,False,(0,1,0))
    return m.finish()

def game_ball(far=False):
    """Eight leather panels and four recessed channels on a closed sphere."""
    m=kit('ParkBall' if far else 'Basketball')
    p=m.layers[0]
    n,k,h=(4,3,6) if far else (9,5,9)
    radius=.119
    seam=.029 if far else .024
    for sector in range(4):
        rows=[]
        for i in range(n+3):
            base=sector*pi/2
            u=max(0,min(1,(i-1)/n))
            b=.627+.217*cos(2*(base+pi*.5*u))
            def sweep(a,d,steps):
                return [a+(d-a)*l/steps for l in range(steps)]
            angles=(sweep(-pi*.5,-b-seam,k)+[-b-seam,-b]+
                    sweep(-b+seam,b-seam,h)+[b-seam,b]+
                    sweep(b+seam,pi*.5,k)+[pi*.5])
            row=[]
            for j,lat in enumerate(angles):
                margin=min(.16,seam/max(.01,cos(lat)))
                a=base+(0 if i==0 else pi*.5 if i==n+2 else margin+u*(pi*.5-2*margin))
                groove=i in (0,n+2) or j in (0,k+1,k+h+3,len(angles)-1)
                r=radius-(.00164 if groove else 0)
                row.append((r*cos(a)*cos(lat),r*sin(a)*cos(lat),r*sin(lat)))
            rows.append(row)
        for i,(a,b) in enumerate(zip(rows,rows[1:])):
            for j in range(len(a)-1):
                track=i in (0,n+1) or j in (k,k+1,k+h+2,k+h+3)
                col='seam' if track else 'leather' if bool(sector%2)==(k<j<k+h+2) else 'pebble'
                # The first and last latitudes collapse to one pole.
                p.face([a[j],b[j],b[j+1],a[j+1]],col)
    m.meta=dict(radius=radius)
    m.finish()
    for triangle in m.objects[0].data.polygons:triangle.use_smooth=True
    return m

def arrangement():
    """One original plan shared by the review scene and all three parks."""
    items=[['Breakwater',0,0,0,0],['Circuit',-11.4,0,-3,0],
           ['GateSix',-8.7,0,12,0],['Tally',0,5.178,-16.546,0]]
    for side in (-1,1):
        a=0 if side<0 else pi
        items.extend([['HighWater',0,0,side*13.56,a],
                      ['Cotton12',0,3.05,side*13.56,a],
                      ['EveningTide',0,0,side*16.82,a]])
        for x in (-1,1):
            items.append(['Beacon',x*8.73,0,side*16,a-side*x*.488])
            items.append(['Foxtail',x*6.664,0,side*17.89,a+x*1.074])
        items.extend([['Promenade',side*10.711,0,-8.817,side*pi/2],
                      ['HalfTime',side*8.716,0,-5.382,side*pi/2],
                      ['Foxtail',side*10.426,0,-13.732,a-.734],
                      ['Foxtail',side*10.88,0,9.448,a+1.233]])
    return items


def bounds(model):
    points=[game(p.co) for ob in model.objects for p in ob.data.vertices]
    center=[(min(a)+max(a))*.5 for a in zip(*points)]
    radius=max((Vector(v)-Vector(center)).length for v in points)
    model.meta['bounds']=[round(n,4) for n in (*center,radius+.006)]


def linear_keys(ob):
    for curve in ob.animation_data.action.fcurves:
        for key in curve.keyframe_points:key.interpolation='LINEAR'


def pose_net(objects,show):
    # Shape keys reproduce the same interpolation as court-net.js. Each
    # row owns two axes of sway, a vertical pull and a radial expansion.
    assert show['hang']==[-.024,-.071,-.146,-.223,-.307,-.391,-.447]
    for ob in objects:
        base=ob.shape_key_add(name='Knotted cotton',from_mix=False)
        levels=show['hang']
        for i in range(1,7):
            def weight(y):
                if y>=levels[i]:
                    return min(1,max(0,(levels[i-1]-y)/(levels[i-1]-levels[i])))
                return 1 if i==6 else min(1,max(0,(y-levels[i+1])/(levels[i]-levels[i+1])))
            for column,label in enumerate(('Side','Pull','Swing','Radius')):
                shape=ob.shape_key_add(name=f'Row {i} / {label}',from_mix=False)
                shape.slider_min=-1
                for source,target in zip(base.data,shape.data):
                    x,y,z=game(source.co)
                    delta=((1,0,0),(0,1,0),(0,0,1),(x,0,z))[column]
                    target.co=source.co+weight(y)*Vector(xyz(delta))
                last=0
                for k,frame in enumerate(show['frames'],1):
                    values=frame['net']
                    value=values[i][column]-int(column==3) if values else 0
                    if not (value or last):continue
                    if not last and k>1:
                        shape.value=0
                        shape.keyframe_insert('value',frame=k-1)
                    shape.value=value
                    shape.keyframe_insert('value',frame=k)
                    last=value
        linear_keys(ob.data.shape_keys)


def dress_players(show):
    from tailor import dressed
    from residents import collection,library,styled
    kit=collection('Visitor wardrobe')
    models=library(kit)
    for player in show['cast']:
        if 'lead' in player['person']:
            model=dressed(player,(0,0,0),show.get('title','Last possession'))
        else:
            name=player['look']['face']
            model=styled(models,player,3.5,collection('Stand • '+name),continuous='Supporters')
        actor=next(ob for ob in model.collection.objects if ob.type=='ARMATURE')
        for i,(x,y,z,yaw) in enumerate(player['positions'],1):
            actor.location=xyz((x,y,z));actor.rotation_euler[2]=-yaw
            actor.keyframe_insert('location',frame=i)
            actor.keyframe_insert('rotation_euler',frame=i,index=2)
        linear_keys(actor)
    for ob in list(kit.all_objects):bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.collections.remove(kit)
    bpy.data.orphans_purge(do_recursive=True)


def light_counter(show,panel):
    # Each lamp is individually editable in Blender. The game batches the
    # illuminated segments and only rebuilds them when a number changes.
    m=kit('Tally display')
    for record in show['display']:
        p=m.part('Digit %d • lamp %02d'%(record['digit']+1,record['bit']))
        p.face(record['pts'],record['color'],(0,0,1))
        ob=p.build()
        ob.location=panel.location
        node=ob.data.materials[0].node_tree.nodes['Principled BSDF']
        node.inputs['Emission Color'].default_value=ob.data.materials[0].diffuse_color
        node.inputs['Emission Strength'].default_value=1.259
        old=None
        for i,frame in enumerate(show['frames'],1):
            visible=bool(frame['lights'][record['digit']]&record['bit'])
            if visible!=old:
                ob.hide_render=ob.hide_viewport=not visible
                ob.keyframe_insert('hide_render',frame=i)
                ob.keyframe_insert('hide_viewport',frame=i)
                old=visible


def game_scene(models,show):
    stage=bpy.context.scene
    stage.name='Last possession  •  Ocean Beach'
    stage.render.engine='CYCLES'
    stage.render.fps=show['fps']
    stage.frame_end=len(show['frames'])
    stage.cycles.samples=44
    stage.cycles.max_bounces=5
    stage.cycles.use_denoising=True
    stage.render.resolution_x=1920;stage.render.resolution_y=1080
    stage.render.resolution_percentage=100
    stage.view_settings.view_transform='AgX'
    stage.view_settings.look='AgX - Medium High Contrast'
    table={m.key:m for m in models}
    used=set()
    for key,x,y,z,a in arrangement():
        m=table[key]
        for source in m.objects:
            ob=source
            if key in used:
                ob=source.copy()
                if key=='Cotton12':ob.data=source.data.copy()
                m.collection.objects.link(ob)
            ob.location=xyz((x,y,z));ob.rotation_euler[2]=-a
        used.add(key)
    table['ParkBall'].collection.hide_render=True
    table['ParkBall'].collection.hide_viewport=True
    ball=table['Basketball'].objects[0]
    for k,frame in enumerate(show['frames'],1):
        x,y,z,spin=frame['ball']
        ball.location=xyz((x,y,z));ball.rotation_euler[0]=spin
        ball.keyframe_insert('location',frame=k)
        ball.keyframe_insert('rotation_euler',frame=k,index=0)
    linear_keys(ball)
    pose_net(table['Cotton12'].objects,show)
    light_counter(show,table['Tally'].objects[0])
    dress_players(show)
    surroundings(stage)
    coverage(stage,show)
    soundtrack(stage,show)


def soundtrack(stage,show):
    import json
    import tempfile
    import subprocess
    source=Path(__file__).resolve().parents[1]/'music/pickup.py'
    events=dict(sounds=show['sounds'],duration=len(show['frames'])/show['fps'])
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/'Last Possession.wav'
        subprocess.run([os.getenv('PYTHON','python3'),str(source),str(path)],
                       input=json.dumps(events),check=True,text=True)
        ed=stage.sequence_editor_create()
        take=ed.sequences.new_sound('Last Possession  •  Final mix',str(path),1,1)
        take.sound.pack()
        take.sound.filepath='//'+path.name
        assert take.sound.packed_file.size==1587644
        assert take.frame_final_duration==stage.frame_end
    stage.sync_mode='AUDIO_SYNC'
    stage.render.use_sequencer=False


def build():
    import json
    import subprocess
    clear()
    models=[surface(),seawall(),rebound(),mesh_net(),lamp(),counter(),
            terraces(),bench_kit(),palmetto(),route_sign(),gym(),game_ball(),game_ball(True)]
    for m in models:
        bounds(m)
        if m.key not in ('Breakwater','Cotton12','Basketball','ParkBall'):bake(m)
    models[0].meta['park']=arrangement()
    export(models,'studio-hardcourt.js',4000)
    if os.getenv('DATA_ONLY'):return
    # Playback reads the seat layout from the mesh we just wrote.
    path=Path(__file__).with_name('pickup.mjs')
    show=json.loads(subprocess.check_output(['node',str(path)],text=True))
    assert models[3].meta['radius']==show['width'] and models[3].meta['hang']==show['hang']
    assert {k:v for k,v in models[5].meta.items() if k!='bounds'}==show['counterFace']
    game_scene(models,show)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-hardcourt.blend'),compress=True)

def surroundings(stage):
    from studio import linear
    # Low warm light from the water and a broad blue fill above the park.
    stage.world=bpy.data.worlds.new('Trade winds')
    stage.world.use_nodes=True
    nodes=stage.world.node_tree
    sky=nodes.nodes['Background']
    sky.inputs[1].default_value=1.07
    ramp=nodes.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation='EASE'
    ramp.color_ramp.elements[0].color=linear('#ffe5bc')
    ramp.color_ramp.elements[1].color=linear('#4984b7')
    for pos,col in ((.105,'#ffd4b5'),(.276,'#a6d6e4'),(.557,'#70b6da')):
        ramp.color_ramp.elements.new(pos).color=linear(col)
    vector=nodes.nodes.new('ShaderNodeTexCoord')
    split=nodes.nodes.new('ShaderNodeSeparateXYZ')
    nodes.links.new(vector.outputs['Generated'],split.inputs[0])
    nodes.links.new(split.outputs[2],ramp.inputs[0])
    nodes.links.new(ramp.outputs[0],sky.inputs[0])
    def light(kind,name,loc,aim,watt,color,size):
        d=bpy.data.lights.new(name,kind)
        d.energy=watt;d.color=color
        if kind=='SUN':d.angle=size
        else:d.size=size
        ob=bpy.data.objects.new(name,d)
        stage.collection.objects.link(ob)
        ob.location=xyz(loc)
        ob.rotation_euler=(Vector(xyz(aim))-ob.location).to_track_quat('-Z','Y').to_euler()
    light('SUN','Honey light',(-13,14,-15),(0,0,-6),4.58,(1,.788,.502),.086)
    light('AREA','Soft fill',(4.3,5.48,-8.31),(.31,1.3,-5.72),612,(.74,.856,1),5.7)
    light('AREA','Warm bounce',(-.688,4.8,-2.17),(0,1.3,-6.2),396,(1,.771,.598),4)
    light('AREA','The paint',(-1.22,5.82,-11.3),(0,2.81,-13.64),246,(.988,.853,.709),3.24)

    # Stage-only scenery. The interactive game already has its own streets.
    city=Fixture('Ocean Drive • stage',paver='#d8bda1',grass='#698363',oyster='#efd9b5',
                 stucco='#d1c5b8',lagoon='#3e879a',pane='#3e6274',lip='#dae4d8',oasis='#2c747a',
                 dusk='#d18c79',spice='#cf9e61',sunset='#ffbe85',mist='#91aab6',pool='#628b9c')
    p,q,t=city.layers
    p.box((0,-.17,0),(115,.321,61),'grass')
    p.box((0,-.098,0),(26.74,.189,37.41),'paver')
    p.box((0,-.138,-33),(131,.233,16),'paver')
    p.box((0,-.792,-122),(460,.699,162),'lagoon')
    for i in range(-12,13):
        x=1.762*i
        q.box((x,.044,-21.84),(1.749,.118,3.448),'stucco')
        q.box((x,1.15,-23.418),(1.763,.081,.075),'oyster')
        p.box((x,.576,-23.418),(.054,1.172,.057),'lip')
    for side in (-1,1):
        for j in range(3):
            x=side*(25.3+4.69*abs(1-j))
            z=-13.714+14.171*j
            key=['dusk','oyster','stucco'][(j+int(side))%3]
            floors=[4,6,4][j]
            slab(p,x,1.582,z,13,3.174,12,key,2.11,4)
            for i in range(floors):
                h=3.2+i*2.676
                slab(p,x,h+1.34,z,12.447,2.682,11.457,key,1.803,4)
                slab(p,x,h+1.55,z,12.59,1.401,11.582,'pane',1.833,4)
                slab(q,x,h+.806,z,12.716,.142,11.694,'lip',1.913,4)
                slab(p,x,h+.532,z,13.322,.197,12.311,'oyster',2.115,4)
                slab(q,x,h+2.5,z,12.682,.122,11.667,'oasis',1.883,4)
                for k in range(-3,4):
                    q.box((x-side*6.309,h+1.53,z+1.196*k),(.162,1.516,.086),'lip')
            slab(p,x,h+2.857,z,13.412,.438,12.411,'lip',2.115,4)
            p.box((x+.63,h+3.81,z-1.6),(5.716,1.57,6.111),'stucco')
            for i in range(3):
                q.box((x-side*6.471,1.58,z+3.165*(i-1)),(.187,2.537,2.892),'pane')
        for j in range(12):
            x=side*(11.08+6.48*j)
            z=-52.4+7.922*sin(j*2.362+side)
            h=8.214+19.225*abs(sin(j*8.634+side))
            slot=['pool','mist','stucco','oyster'][(j+int(side))%4]
            p.box((x,h/2+.039,z),(6.392,h,7.192),slot)
            for i in range(int(h/2.363)):
                q.box((x,2.364*i+.616,z),(6.78,.212,7.474),'lip')
            q.box((x,h+.517,z),(3.815,1.125,3.021),'mist')
        for i in range(9):
            x=side*(14.8+.861*sin(i*1.05))
            z=-22+i*5.148
            for src in (o for o in bpy.data.collections['Foxtail'].objects if o.name in
                        ('Foxtail • Structure','Foxtail • Trim')):
                tree=src.copy()
                city.collection.objects.link(tree)
                tree.location=xyz((x,0,z))
                tree.rotation_euler[2]=i*2.4
                tree.scale=(1.09,1.09,1.118+.288*sin(i+side))
    city.finish()
    for material in bpy.data.materials:
        if not material.use_nodes:continue
        node=material.node_tree.nodes.get('Principled BSDF')
        if not node:continue
        props=node.inputs
        slot=material.name.split(' / ')[-1]
        if slot in ('hair','lock','shine','beard','stubble','fade'):
            props['Roughness'].default_value=.535
            props['Sheen Weight'].default_value=.151
            props['Sheen Tint'].default_value=linear('#8a6a67')
        elif slot in ('skin','blush','shade','lip','rose'):
            props['Roughness'].default_value=.481
            props['Subsurface Weight'].default_value=.058
            props['Subsurface Scale'].default_value=.006
        elif slot in ('iris','sclera','pupil','glint'):
            props['Roughness'].default_value=.196
            props['Coat Weight'].default_value=.261
        elif slot in ('pane','glass','shine','pool'):
            props['Roughness'].default_value=.229
            props['Metallic'].default_value=.31
        elif slot in ('glow','lamp','halo'):
            props['Emission Color'].default_value=material.diffuse_color
            props['Emission Strength'].default_value=1.31
        if material.name.startswith('Breakwater / ') or slot in ('leather','pebble'):
            # Fine rubber aggregate in the court and a small raised grain
            # on the leather. Both use object coordinates, so they stay put.
            patch=material.node_tree
            noise=patch.nodes.new('ShaderNodeTexNoise')
            bump=patch.nodes.new('ShaderNodeBump')
            uv=patch.nodes.new('ShaderNodeTexCoord')
            noise.inputs['Scale'].default_value=191 if slot in ('leather','pebble') else 41
            noise.inputs['Detail'].default_value=2
            bump.inputs['Strength'].default_value=.27
            bump.inputs['Distance'].default_value=.00062 if slot in ('leather','pebble') else .0013
            patch.links.new(uv.outputs['Object'],noise.inputs[0])
            patch.links.new(noise.outputs['Fac'],bump.inputs['Height'])
            patch.links.new(bump.outputs[0],props['Normal'])

def coverage(stage,show):
    def shot(name,frame,lens,marks,aperture):
        d=bpy.data.cameras.new(name)
        cam=bpy.data.objects.new(name,d)
        stage.collection.objects.link(cam)
        d.lens=lens
        d.dof.use_dof=True
        d.dof.aperture_fstop=aperture
        d.dof.aperture_blades=7
        for at,pos,target in marks:
            look=Vector(xyz(target))
            cam.location=xyz(pos)
            cam.rotation_euler=(look-cam.location).to_track_quat('-Z','Y').to_euler()
            d.dof.focus_distance=(cam.location-look).length
            d.dof.keyframe_insert('focus_distance',frame=at)
            for path in ('location','rotation_euler'):cam.keyframe_insert(path,frame=at)
        stage.timeline_markers.new(name,frame=frame).camera=cam
        return cam

    stage.camera=shot('01 • Crossover',1,29,[
        (1,(-3.567,.692,-7.946),(.173,.903,-6.237)),
        (28,(-2.96,.917,-7.34),(.983,.888,-6.03)),
        (56,(-3.286,1.09,-6.811),(-.13,.895,-6.128))],4.1)
    shot('02 • Read the closeout',57,35,[
        (57,(-1.992,1.179,-6.547),(-.342,1.195,-5.788)),
        (101,(-1.68,1.281,-6.814),(-.297,1.454,-5.732))],3.5)
    shot('03 • Release',102,24.8,[
        (102,(-4.126,1.581,-7.479),(-.128,1.239,-6.349)),
        (109,(-4.031,1.331,-7.688),(-.144,1.397,-6.334)),
        (118,(-3.902,1.281,-7.816),(-.177,1.486,-6.397)),
        (139,(-3.968,1.956,-7.038),(-.094,2.743,-6.848))],4.8)
    shot('04 • Hang time',140,38,[
        (140,(-3.273,3.927,-4.235),(-.27,3.593,-9.31)),
        (181,(-2.819,3.581,-6.58),(0,4.068,-12.318))],4)
    shot('05 • Nothing but net',182,29,[
        (182,(-2.159,3.761,-12.654),(0,3.596,-13.024)),
        (195,(-1.766,3.338,-12.406),(0,3.077,-13.56)),
        (210,(-1.639,2.083,-12.303),(0,1.891,-13.57))],5.6)
    shot('06 • Eleven to eight',211,26,[
        (211,(-3.991,1.578,-2.589),(0,2.039,-9.814)),
        (270,(-2.717,1.064,-2.359),(-.318,1.996,-9.691))],6.3)
    for name,n in [('Cross',30),('Rise',106),('Release',118),('Three',196),('Bounce',219)]:
        stage.timeline_markers.new(name,frame=n)
    stage.frame_set(118)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':continue
        view=area.spaces.active
        view.shading.color_type='MATERIAL'
        view.shading.light='STUDIO'
        view.shading.show_cavity=True
        view.overlay.show_overlays=False
        view.region_3d.view_location=xyz((0,1.31,-6.263))
        view.region_3d.view_distance=4.251
        view.region_3d.view_rotation=stage.camera.rotation_euler.to_quaternion()
        view.region_3d.view_perspective='CAMERA'


if __name__=='__main__':
    build()
