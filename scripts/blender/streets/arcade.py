"""Walk-in ground floor shops and cast metal lettering.

The side walls have a fixed thickness of 24 cm. The two front panels
flank the centreline and never cross the 2.1 m entrance. The space between
window posts is open, so a customer can see the stock from the street.
"""
from math import sin, cos, pi
import bpy
from masonry import Kit, box, ring, slab, panel, tube, window, basin

WALL=.24
PORTAL=1.05
FLOOR=.105
H=3.30
TRADES={
    'market':'PANADERIA MERCADO BOTANICA CAFETERIA DULCERIA FLORISTA',
    'office':'RECORDS GALLERY COFFEE TAILOR BOOKS OPTICAL',
    'deco':'SURF GELATO JUICE FLORAL SANDWICH VINYL',
    'port':'MARINE CANVAS LUNCH WELDING HARDWARE UPHOLSTERY'
}
COLORS={
    'market':('#dca16d','#ad5445'),'office':('#d4c6aa','#406c74'),
    'deco':('#e6a593','#52aa9c'),'port':('#85a39e','#bc6041')
}
TITLES='PALM SURF LUNA CORAL SOL'.split()


def address(style,off):
    paint,band=COLORS[style]
    m=Kit('Arcade-'+style,off,height=5.18,start=0,paint=paint,band=band,
          oak='#906144',inside='#ded1b8',terrazzo='#d8c9ad',pressed='#e9e0c8',
          linen='#f4daac',kraft='#bd956b',spice='#9e492e',tilework='#618784')
    m.meta['fitting']='portal'
    p=m.layer(2)
    q=m.layer(1)
    a=m.layer(0)
    # Separate inner and outer surfaces. The signs and upper storeys
    # stand on a full-depth lintel above the walkable ceiling.
    slab(p,ring(0,0,14,12),H,5.18,'paint',None,'pressed')
    slab(p,ring(0,0,14,12),-1.26,FLOOR,'concrete','terrazzo')
    panel(p,0,1.7025,-6,14,3.195,'paint',2)
    panel(p,0,1.72,-6+WALL,13.52,3.28,'inside')
    box(p,0,3.02,6-WALL*.5,PORTAL*2+.064,.616,WALL-.012,'trim')
    for s in (-1,1):
        x=7*s
        side=1 if s>0 else 3
        panel(p,x,1.7025,0,12,3.195,'render',side)
        panel(p,(7-WALL)*s,1.72,0,11.49,3.25,'inside',4-side)
        panel(q,x+s*.076,1.447,-3.86,1.18,2.67,'accent',side)
        panel(a,x+s*.124,1.861,-3.86,.856,1.17,'porch',side)
        panel(q,x+s*.088,2.15,1.58,5.89,1.37,'porch',side)
        box(q,x+s*.132,1.43,1.58,.41,.133,6.09,'trim')
        box(q,x+s*.144,2.893,1.58,.43,.126,6.14,'band')
        for t in (-.79,.79):
            box(a,x+s*.176,2.18,1.58+t,.149,1.46,.088,'iron')
        # Keep the aperture clear and the centre of the display transparent.
        u=(7+PORTAL)*.5*s
        slab(p,ring(u+s*.019,6-WALL*.5,7-PORTAL+.038,WALL),FLOOR,.579,'paint','paint')
        box(p,u+s*.019,3.022,6-WALL*.5,7-PORTAL+.038,.574,WALL,'paint')
        box(p,s*6.723,1.661,5.877,.556,2.17,.278,'trim')
        box(p,s*1.174,1.66,5.881,.214,2.253,.272,'band')
        box(q,s*1.163,1.421,6.061,.178,2.681,.18,'accent')
        panel(a,s*1.162,1.43,6.171,.059,2.49,'brass')
        box(q,u,.625,5.92,5.54,.138,.619,'trim')
        box(a,u,2.38,5.914,5.37,.072,.161,'brass')
        box(q,u,2.693,5.929,5.34,.113,.32,'iron')
        for j in (-1,1):
            box(q,u+j*.908,1.698,5.94,.094,2.036,.196,'iron')
            box(a,u+j*.908,1.709,6.067,.038,1.983,.08,'brass')
        # Back rail, dado moulding, projecting shelf and return.
        box(q,s*6.699,.477,0,.109,.728,11.45,'oak')
        box(q,s*6.65,.878,0,.152,.126,11.46,'lightwood')
        box(a,s*6.706,2.89,0,.134,.233,11.44,'band')
        for z in (-3.69,0,3.69):
            panel(a,s*6.662,2.12,z,1.91,1.24,'wood',4-side)
            panel(a,s*6.602,2.12,z,1.72,1.071,'paper',4-side)
            panel(a,s*6.547,2.03,z,1.49,.773,'band',4-side)
            x=s*6.501
            a.face([(x,2.239+.246*sin(i*pi/6),z+.26+.24*cos(i*pi/6)) for i in range(12)],'dusk')
            a.face([(s*6.454,1.66,z-.721),(s*6.454,2.208,z-.351),(s*6.454,1.706,z+.24)],'accent')
            a.face([(s*6.413,1.66,z-.268),(s*6.413,2.024,z+.416),(s*6.413,1.66,z+.716)],'clay')
        # A pair of cable-suspended opaline fixtures, clear of standing height.
        for z in (-2.97,2.01):
            at=3.32*s
            for j in (-1,1):
                tube(a,[(at+j*.64,2.947,z),(at+j*.64,3.306,z)],.021,'iron',4)
            box(q,at,2.928,z,1.74,.136,.612,'wood',.057)
            box(q,at,2.835,z,1.646,.081,.535,'dusk',.045)
        # Large, layered geometric screen print over the back counter.
        panel(q,3.01*s,1.929,-5.696,3.79,1.872,'darkwood')
        panel(q,3.01*s,1.929,-5.65,3.54,1.649,'linen')
        panel(a,3.01*s,1.932,-5.614,3.28,1.411,'band')
        center=3.01*s
        if s<0:
            # A chalk document over the till, with a two-colour price board.
            panel(a,center,1.929,-5.562,3.164,1.341,'coal')
            for i in range(5):
                y=2.399-i*.232
                w=.919+.309*cos(i*2.1)
                panel(a,center-1.407+w*.5,y,-5.521,w,.061,'pearl')
                panel(a,center+.984,y,-5.521,.409,.059,'brass')
                for k in range(3):
                    panel(a,center+.186+k*.143,y,-5.519,.043,.033,'rail')
        elif style=='market':
            for i,c in enumerate(('clay','leaf','lightwood','paper')):
                cx=center+(i-1.5)*.677
                cy=1.77+.157*cos(i*2.3)
                a.face([(cx+.413*cos(pi*k/8),cy+.398*sin(pi*k/8),-5.563+i*.026)
                        for k in range(16)],c,(0,0,1))
                a.face([(cx,cy+.38,-5.425),(cx+.15,cy+.697,-5.425),
                        (cx+.49,cy+.673,-5.425),(cx+.29,cy+.476,-5.425)],'green')
        else:
            a.face([(center-.73+.48*cos(pi*k/8),2.063+.48*sin(pi*k/8),-5.568)
                    for k in range(16)],'dusk',(0,0,1))
            for i,color in enumerate(('accent','clay','lightwood')):
                z=-5.521+i*.041
                x0=center-1.631
                a.face([(x0,1.231,z),(x0+3.26,1.231,z),(x0+3.26,1.88-.16*i,z),
                        (center+.54-i*.68,2.24-.3*i,z),(x0,1.71-.144*i,z)],color,(0,0,1))
            if style in ('deco','port'):
                a.face([(center-.471,1.673,-5.355),(center+.385,1.673,-5.355),
                        (center+.458,2.481,-5.355)],'paper')
                a.face([(center+.54,1.67,-5.35),(center+1.14,1.67,-5.35),
                        (center+.52,2.36,-5.35)],'dusk')
                a.face([(center-.281,1.391,-5.349),(center+1.14,1.391,-5.349),
                        (center+1.397,1.583,-5.349),(center-.63,1.583,-5.349)],'coal')
        if style=='deco':
            for j in range(3):
                box(q,s*(6.36+j*.25),4.27,6.111,.146,1.38-j*.245,.321,'trim')
        if style=='port':
            for j in range(4):
                box(a,s*6.694,.52+j*.55,6.076,.372,.247,.14,'band')
    # Set a large mechanical wall clock between the two posters.
    tube(q,[(0,2.333,-5.671),(0,2.333,-5.51)],.494,'iron',16)
    tube(q,[(0,2.333,-5.514),(0,2.333,-5.461)],.43,'linen',16)
    for k in range(12):
        panel(a,.365*cos(k*pi/6),2.333+.365*sin(k*pi/6),-5.433,.041,.048,'coal')
    tube(a,[(.167,2.483,-5.396),(0,2.333,-5.396),(-.28,2.39,-5.396)],.028,'iron',5)
    box(q,0,.406,-5.706,13.33,.607,.13,'oak')
    box(a,0,.761,-5.67,13.39,.087,.188,'lightwood')
    box(q,0,2.916,6.087,2.47,.187,.271,'band')
    panel(a,0,2.875,6.242,1.161,.073,'dusk')
    box(q,0,.123,5.129,2.06,.057,1.38,'accent')
    box(p,0,5.052,0,14.343,.211,12.429,'trim',.202)
    for j in (-1,1):
        panel(q,3.261*j,2.262,-6.073,4.531,1.297,'porch',2)
        box(q,3.261*j,1.54,-6.125,4.66,.14,.332,'trim')
    box(q,0,3.523,-6.121,13.76,.141,.399,'band')
    if style in ('market','deco'):
        fabric(q,a,style=='deco')
    else:
        box(p,0,3.31,6.742,13.98,.24,1.93 if style=='office' else 1.577,'band',.22)
        box(q,0,3.467,6.721,14.01,.086,1.89 if style=='office' else 1.54,'trim',.24)
        box(q,0,3.148,6.967,13.1,.107,.145,'dusk')
        for s in (-1,1):
            for x in (3.076,6.39):
                tube(a,[(x*s,4.458,6.081),(x*s,3.49,7.48)],.05,'iron',6)
    return m


def fabric(q,a,round_top):
    bands=19
    def point(i,j):
        th=j/4*pi*.5
        x=13.57*(i/bands-.5)
        if round_top:
            return (x,3.07+.524*cos(th),6.024+1.59*sin(th))
        return (x,3.598-.522*j/4,6.026+1.57*j/4)
    for i in range(bands):
        color='linen' if i%2 else 'band'
        count=4 if round_top else 1
        for j in range(count):
            t,u=j*(4//count),(j+1)*(4//count)
            q.face([point(i,u),point(i+1,u),point(i+1,t),point(i,t)],color)
        x,y,z=point(i,4)
        u=point(i+1,4)[0]
        q.face([(x,y,z),(x,y-.171,z),((x+u)*.5,y-.252,z),
                (u,y-.171,z),(u,y,z)],color)
    for i in (0,bands):
        a.face([point(i,j) for j in range(5)]+[(point(i,0)[0],3.055,6.017)],'accent')
        x=point(i,4)[0]
        tube(a,[(x,3.079,6.019),(x,3.079,7.518)],.042,'brass',5)
    box(q,0,3.576,6.093,13.92,.117,.21,'accent')
    box(a,0,3.022,6.46,11.86,.09,.179,'dusk')


def enamel(m,text,span,height,y,z,hotel):
    """Tessellate Blender's native Bfont in the editor, no runtime font."""
    font=bpy.data.curves.new('Sign writing','FONT')
    font.body=text
    font.resolution_u=3
    font.space_character=1.25 if hotel else 1.119
    font.align_x='CENTER'
    font.align_y='CENTER'
    obj=bpy.data.objects.new('Lettering proof',font)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    mesh=obj.to_mesh()
    pts=[v.co for v in mesh.vertices]
    x0=min(v.x for v in pts)
    x1=max(v.x for v in pts)
    y0=min(v.y for v in pts)
    y1=max(v.y for v in pts)
    scale_x=span/(x1-x0)
    scale_y=height/(y1-y0)
    txt=m.layer(0)
    for poly in mesh.polygons:
        points=[((pts[k].x-(x0+x1)*.5)*scale_x,y+(pts[k].y-(y0+y1)*.5)*scale_y,z)
                for k in poly.vertices]
        txt.face(points,'dusk' if not hotel else 'neon',(0,0,1))
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(font)


def wordmark(text,off,hotel=False):
    w=5.66 if hotel else 1.26+.679*len(text)
    h=1.28 if hotel else 1.046
    m=Kit(('Hotel-' if hotel else 'Sign-')+text,off,height=h,start=0,
          paint='#3c776e',band='#e5c582',neon='#86ffcd')
    m.meta.update(width=round(w,4),depth=.313,fitting='plaque')
    p=m.layer(2)
    q=m.layer(1)
    a=m.layer(0)
    box(p,0,h*.5,0,w,h,.313,'iron' if hotel else 'accent',.087)
    panel(q,0,h*.5,.206,w-.33,h-.14,'coal' if hotel else 'paint')
    for s in (-1,1):
        box(q,0,h*.5+s*(h*.5-.032),.179,w-.15,.051,.094,'brass')
        box(a,s*(w/2-.226),h*.5,.222,.061,h-.26,.051,'brass')
    if hotel:
        for s in (-1,1):
            for k in range(3):
                length=.91-.245*k
                box(q,s*(w*.5+length*.5-.043),.79-k*.212,-.038,length,.087,.131,'neon')
    enamel(m,text,w-.848,h-.373,h*.5,.257,hotel)
    return m
