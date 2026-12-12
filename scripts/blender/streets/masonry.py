"""Street components, in metres. All entrances face local +Z.

A collection contains its fixed silhouette (shell), its street level (lobby)
and, where appropriate, one linked upper floor (tier). Only the first link
is encoded. Floor spacing and lot dimensions are fitted at placement time.
"""
from math import cos, sin, pi
from studio import Model, xyz

BASE=3.3
PITCH=3.2
PALETTE=dict(
    paint='#efc29c',render='#dfa485',shadow='#9d674e',trim='#faefd3',band='#70b5a5',
    accent='#426c66',iron='#303c41',cap='#55a6a2',rail='#a4b8b7',brass='#d7a658',
    glass='#47727d',mirror='#4d8291',shop='#3f6871',glaze='#4b807d',porch='#648584',
    tile='#b96243',zinc='#708d91',dusk='#fdd491',neon='#a5f2df',stone='#ae8e6d',
    shade='#4e5150',linen='#d9caad',concrete='#918c7d',grate='#5a6968',rust='#a65939',
    wood='#955b38',lightwood='#d19d69',darkwood='#5e3e2b',brick='#ab6146',
    slate='#525e5a',rose='#dd7f6e',green='#3c694a',boxwood='#68984d',leaf='#a5ae46',
    clay='#b46549',coal='#26353a',blind='#947862',pearl='#e1d8be',siding='#d6c899',
    parquet='#875938',sand='#c29f78',paper='#ecdfba',blue='#478198',red='#c04539')


class Kit(Model):
    def __init__(self,name,location,levels=0,height=None,start=None,**tints):
        super().__init__(name,location,dict(PALETTE,**tints))
        start=BASE if start is None else start
        self.h=height if height is not None else start+levels*PITCH
        self.meta=dict(height=round(self.h,4),start=start,levels=levels)
        self.layers={}

    def layer(self,lod,part='shell'):
        tag=(part,lod)
        if tag not in self.layers:
            label=('Street finish','Architectural relief','Silhouette')[lod]
            self.layers[tag]=self.part(f'{self.key} • {part} • {label}',lod,part)
        return self.layers[tag]

    def build(self):
        for p in self.layers.values():
            obj=p.build()
            if not obj:
                continue
            for face in obj.data.polygons:
                face.use_smooth=False

    def show_links(self):
        for obj in list(self.objects):
            if obj['variants']!='tier':
                continue
            for i in range(1,self.meta['levels']):
                link=obj.copy()
                link.name=f'{self.key} • Storey {i+2}'
                self.collection.objects.link(link)
                link.location.z+=PITCH*i


def ring(x,z,w,d,bevel=0):
    """Clockwise viewed from below. First edge is the rear elevation."""
    a,b=x-w*.5,x+w*.5
    c,f=z-d*.5,z+d*.5
    if not bevel:
        return [(a,c),(b,c),(b,f),(a,f)]
    r=min(bevel,w*.49,d*.49)
    return [(a+r,c),(b-r,c),(b,c+r),(b,f-r),(b-r,f),(a+r,f),(a,f-r),(a,c+r)]


def slab(p,outline,low,high,c,top=None,bottom=None):
    a=[(x,low,z) for x,z in outline]
    b=[(x,high,z) for x,z in outline]
    if high>low:
        p.loft([a,b],(lambda j,i:c[i]) if isinstance(c,list) else c,False)
    if top:
        p.face(b[::-1],top)
    if bottom:
        p.face(a,bottom)


def box(p,x,y,z,w,h,d,c,cut=0):
    if cut:
        slab(p,ring(x,z,w,d,cut),y-h/2,y+h/2,c,c,c)
    else:
        p.box((x,y,z),(w,h,d),c)


def panel(p,x,y,z,w,h,c,side=0):
    """Place a wall panel on the front, right, back or left elevation."""
    sign=1 if side<2 else -1
    def point(u,v):
        return (x+sign*u,y+v,z) if side%2==0 else (x,y+v,z-sign*u)
    p.face([point(-w/2,-h/2),point(w/2,-h/2),point(w/2,h/2),point(-w/2,h/2)],c)


def tube(p,path,r,c,n=6):
    p.pipe(path,r,c,n)


def window(p,x,y,z,w,h,*,side=0,material='porch',frame='trim',sill=True,pairs=1):
    """Recessed light behind a profiled surround. No face behind the glass."""
    sign=1 if side<2 else -1
    def local(u,v,t):
        return (x+u*sign,y+v,z+t*sign) if not side%2 else (x+t*sign,y+v,z-u*sign)
    def rect(dx,dy,t):
        return [local(i*(w/2+dx),j*(h/2+dy),t) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    def bar(u,v,t,a,b,d,c):
        box(p,*local(u,v,t),*(d,b,a) if side%2 else (a,b,d),c)
    outer=rect(.125,.125,-.015)
    lip=rect(.125,.125,.185)
    edge=rect(0,0,.18)
    pane=rect(-.045,-.045,.085)
    p.loft([pane,edge,lip,outer],lambda j,i:'shade' if j==0 else frame,False)
    p.face(pane,material)
    for j in range(1,pairs):
        bar((j/pairs-.5)*w,0,.131,.072,h,.078,frame)
    if sill:
        bar(0,-h/2-.12,.148,w+.45,.14,.41,frame)


def hipped(p,x,y,z,w,d,rise,c,eaves='trim',peak=.22):
    a,b=x-w/2,x+w/2
    l,r=z-d/2,z+d/2
    e=(x-w*peak,y+rise,z)
    f=(x+w*peak,y+rise,z)
    slab(p,ring(x,z,w,d),y-.18,y,eaves,None,'shade')
    for s in (-1,1):
        q=l if s<0 else r
        t=a if s<0 else b
        p.face([(a,y,q),(b,y,q),f,e],c,(0,1,s))
        p.face([(t,y,l),(t,y,r),f if s>0 else e],c,(s,1,0))


def gable(p,x,y,z,w,d,rise,c,wall='siding',trim='trim',over=.44):
    f=z+d/2
    b=z-d/2
    h=y+rise
    for s in (-1,1):
        def a(i,v):
            return (x+s*(w/2+over)*i,h-i*(rise+over*rise/(w/2)),v)
        p.face([a(0,b-over),a(1,b-over),a(1,f+over),a(0,f+over)],c,(s,1,0))
        box(p,x+s*(w/2+over),a(1,z)[1]-.09,z,.12,.18,d+over*2,trim)
        v=f if s>0 else b
        p.face([(x-w/2,y,v),(x+w/2,y,v),(x,h,v)],wall,(0,0,s))
        for k in (-1,1):
            front=z+k*(d*.5+over)
            u,t,_=a(1,front)
            p.face([(x,h,front),(u,t,front),(u,t-.16,front),(x,h-.16,front)],trim,(0,0,k))


def basin(p,x,y,z,s=1):
    """Folded ceramic pot with split agave leaves."""
    p.pipe([(x,y,z),(x,y+.61*s,z),(x,y+.66*s,z)],[.21*s,.35*s,.36*s],'clay',8)
    for k in range(15):
        a=k*2.39
        r=s*(.25+.26*(k%4)/3)
        u,v=cos(a)*r,sin(a)*r
        mid=(x+u*.56,y+s*(.84+.25*(k%5)/4),z+v*.56)
        tip=(x+u,y+s*(1.34-.45*(k%4)/3),z+v)
        p.face([(x,y+.61*s,z),(mid[0]+v*.21,mid[1],mid[2]-u*.21),
                tip,(mid[0]-v*.21,mid[1],mid[2]+u*.21)],
               ('boxwood','green','leaf')[k%3])


def plant(p,x,y,z):
    box(p,x,y+.27,z,2.24,.54,.81,'linen',.12)
    for i in range(4):
        dx=x+.51*(i-1.5)
        p.oval((dx,y+.64,z),(.54,.42+.19*(i%2),.46),'green' if i%2 else 'boxwood',6,4)


def vent(p,x,y,z,w=2,d=1.6):
    box(p,x,y+.32,z,w,.64,d,'rail',.09)
    for k in range(3):
        panel(p,x,y+.18+.135*k,z+d*.5+.033,w*.78,.066,'shade')
    p.pipe([(x,y+.644,z),(x,y+.68,z)],min(w,d)*.38,'grate',10)
    for a in (0,pi*.5):
        tube(p,[(x+cos(a)*s*.34*d,y+.71,z+sin(a)*s*.34*d) for s in (-1,1)],.034,'rail',4)
