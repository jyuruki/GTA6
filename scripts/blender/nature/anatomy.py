"""Modelling tools for the reserve and the oceanarium. Coordinates in metres."""
from math import sin,cos
from mathutils import Vector
from studio import Model,TAU,game
from sculpt import seal,ring_z


class Anatomy:
    def __init__(self,kind,name,gait,level,folder):
        self.kind=kind
        self.name=name
        self.gait=gait
        self.level=level
        self.high=level==2
        self.medium=level>=1
        self.model=Model(kind+['Far','','Focus'][level],(0,0,0),{},folder)
        self.joints=[]
        self.parts=[]
        self.root=self.part('Body',-1)

    def part(self,name,index):
        part=self.model.part(self.name+' • '+name,index)
        self.parts.append(part)
        return part

    def joint(self,name,pivot,channel,parent=None):
        index=len(self.joints)
        self.joints.append([list(pivot),parent.joint if parent else -1,list(channel)])
        return self.part(name,index)

    def build(self):
        for part in self.parts:
            obj=part.build()
            if obj:seal(obj)
        pts=[game(v.co) for obj in self.model.objects for v in obj.data.vertices]
        self.model.meta={'rig':self.joints,'name':self.name,'gait':self.gait,
                         'bounds':[[round(fn(axis),5) for axis in zip(*pts)] for fn in (min,max)]}
        return self.model

    def oval(self,part,p,r,color,tilt=0,small=False):
        n,m=([(3,2),(4,2),(8,5)] if small else [(4,3),(6,4),(14,8)])[self.level]
        part.oval(p,r,color,n,m,tilt)

    def pipe(self,part,points,radii,color,thin=False):
        n=([3,4,6] if thin else [3,5,10])[self.level]
        part.pipe(points,radii,color,n)

    def torso(self,part,shape,color,n=None):
        # Each cross-section specifies longitudinal position, height, half
        # width and half height. The loft shares vertices across markings.
        n=n or [5,8,18][self.level]
        rings=[ring_z(0,y,z,w,h,n) for z,y,w,h in shape]
        if callable(color):
            def shade(j,i):
                return color(j,TAU*(i+.5)/n)
        else:
            shade=color
        part.loft(rings,shade)

    def eye(self,part,p,r,iris='#855126',forward=.52,vertical=False):
        if not self.medium:
            return
        x,y,z=p
        s=1 if x>=0 else -1
        # An iris and pupil project from one shared orbital rim. Separate the
        # caps by a physical distance to avoid depth fighting at a shallow angle.
        up=Vector((0,1,0))
        normal=Vector((s,0,forward)).normalized()
        across=up.cross(normal).normalized()
        if vertical:
            up=Vector((0,.72,-.66)).normalized()
            normal=Vector((s,.77,forward)).normalized()
            across=up.cross(normal).normalized()
            up=normal.cross(across).normalized()
        p=Vector(p)
        layers=[(-.32,1.32,'#392f2b'),(.24,1.18,'#2e2523'),(.62,.91,iris),(.83,.53,'#11181d')]
        if not self.high:
            layers=[(-.76,1.15,iris),(.28,.94,'#161a1d')]
        n=10 if self.high else 6
        def circle(h,size):
            return [p+r*(normal*h+across*(size*cos(TAU*k/n))+up*(size*.9*sin(TAU*k/n))) for k in range(n)]
        part.loft([circle(h,size) for h,size,_ in layers],lambda j,i:layers[j][2],False)
        part.face(circle(*layers[-1][:2]),'#11181d',normal)
        if self.high:
            part.oval(p+r*(normal*.835+up*.38-across*.286),(r*.206,)*3,'#fffae4',6,4)

    def fin(self,part,points,normal,thickness,color,underside=None):
        # Folded convex blade with a thick centre and a fine trailing edge.
        ring=list(map(Vector,points))
        centre=sum(ring,Vector((0,0,0)))/len(ring)
        n=Vector(normal).normalized()
        for i,p in enumerate(ring):
            q=ring[(i+1)%len(ring)]
            part.face([p,q,centre+n*thickness],color if not callable(color) else color(i),n)
            part.face([q,p,centre-n*thickness*.54],underside or (color if not callable(color) else color(i)),-n)


def band(t,bottom,top):
    return bottom if sin(t)>.22 else top
