"""Continuous knee and elbow loops and two-bone tailoring for the Bayline cast."""
from math import sin, cos
from mathutils import Vector
from studio import game, blend, TAU

INFLUENCE = 'Tailoring influence'


def ease(value):
    t = min(1, max(0, value))
    return t*t*(3-2*t)


def bend(position, width):
    # Spread the compression over a longer arc on the inside of a crease.
    u = min(1, max(-1, position/width))
    return .5+.5*u*(1.44-.44*u*u)


def weight_layer(obj, fn):
    """Positive weights reach the next bone, negative ones the parent."""
    mesh = obj.data
    layer = mesh.attributes.get(INFLUENCE) or mesh.attributes.new(INFLUENCE, type='FLOAT', domain='POINT')
    for v in mesh.vertices:
        w = round(fn(*game(v.co))*128)
        if w:
            layer.data[v.index].value = min(127, max(-127, w))/128
    return obj


def denim_weights(obj, upper):
    def field(x, y, z):
        knee = bend(.490-y, .133+.060*ease((z+.035)/.090))
        if upper:
            if y > .70:
                return -.942*ease((y-.70)/.228)
            return knee
        return knee-1
    return weight_layer(obj, field)


def shoulder_weights(obj, shoulder):
    def field(x, y, z):
        outer = abs(x)-abs(shoulder[0])
        return -.88*ease((y-1.308-outer*.68)/.153)
    return weight_layer(obj, field)


def sleeve_rings(shoulder, elbow, wrist, fit, rows, upper, count):
    """Align the fabric tangent on each side of the shared elbow loop."""
    high = (Vector(elbow)-Vector(shoulder)).normalized()
    low = (Vector(wrist)-Vector(elbow)).normalized()
    bisect = (high+low).normalized()
    rings = []
    for t, w, d in rows:
        if upper:
            p = Vector(blend(shoulder, elbow, t))
            axis = high.lerp(bisect, ease((t-.71)/.29)).normalized()
        else:
            p = Vector(blend(elbow, wrist, t))
            axis = low.lerp(bisect, ease(1-t/.27)).normalized()
        side = Vector((1, 0, 0))
        side = (side-axis*side.dot(axis)).normalized()
        front = side.cross(axis)
        ring = []
        for i in range(count):
            a = TAU*i/count
            ring.append(p+side*(w*fit*sin(a))-front*(d*fit*cos(a)))
        rings.append(ring)
    return rings


def sleeve_weights(obj, shoulder, elbow, wrist, upper):
    center = Vector(elbow)
    above = (center-Vector(shoulder)).normalized()
    below = (Vector(wrist)-center).normalized()
    axis = (above+below).normalized()

    def field(x, y, z):
        distance = (Vector((x, y, z))-center).dot(axis)
        fold = bend(distance, .098+.031*ease((.044-z)/.074))
        return fold if upper else fold-1
    return weight_layer(obj, field)


def next_joint(joint):
    if joint == 33:
        return 32
    if joint in (16, 17):
        return joint+23
    if joint in (41, 42):
        return joint+2
    return joint+4


def attach(part, rig, bones):
    """Use Blender's preserve-volume modifier on the same weighted vertices."""
    joint = part['joint']
    name, parent = bones[joint][:2]
    main = part.vertex_groups.new(name=name)
    main.add(list(range(len(part.data.vertices))), 1, 'REPLACE')
    field = part.data.attributes.get(INFLUENCE)
    if field:
        groups = {}
        for v in part.data.vertices:
            w = field.data[v.index].value
            if not w:
                continue
            other = parent if w < 0 else next_joint(joint)
            if other not in groups:
                groups[other] = part.vertex_groups.new(name=bones[other][0])
            main.add([v.index], 1-abs(w), 'REPLACE')
            groups[other].add([v.index], abs(w), 'REPLACE')
    mod = part.modifiers.new('Game skeleton', 'ARMATURE')
    mod.object = rig
    mod.use_deform_preserve_volume = bool(field)
    part.parent = rig
    part.location = (0, 0, 0)


# Small independent pieces let the same pattern fit fitted and regular cuts.
def edge(a,b,p):
    return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])


def clip(points,a,b,sign):
    # Clip the fabric against the print, retaining its exact 3D surface.
    last=points[-1]
    u=sign*edge(a,b,last)
    result=[]
    for p in points:
        v=sign*edge(a,b,p)
        if (v<0)!=(u<0):
            ratio=u/(u-v)
            result.append(tuple(x+(y-x)*ratio for x,y in zip(last,p)))
        if v>=0:
            result.append(p)
        u,last=v,p
    return result


def print_blocks(rings):
    # The browser splits the quads across the first and third vertices.
    panels=[]
    for lo,hi in zip(rings,rings[1:]):
        for i in range(len(lo)):
            j=(i+1)%len(lo)
            for tri in ([lo[i],hi[i],hi[j]],[lo[i],hi[j],lo[j]]):
                if abs(edge(*tri))<1e-9:
                    continue
                x,y,z=zip(*tri)
                panels.append((min(x),min(y),max(x),max(y),edge(*tri)>0,tri))

    def print_patch(obj,pts,col,lift=.007,back=False):
        x,y=zip(*pts)
        xmin,ymin,xmax,ymax=min(x),min(y),max(x),max(y)
        borders=list(zip(pts,pts[1:]+pts[:1]))
        area=sum(a[0]*b[1]-a[1]*b[0] for a,b in borders)
        sign=1 if area>0 else -1
        for x0,y0,x1,y1,rear,tri in panels:
            if back!=rear or x0>=xmax or y0>=ymax or x1<=xmin or y1<=ymin:
                continue
            poly=tri
            for a,b in borders:
                poly=clip(poly,a,b,sign)
                if len(poly)<3:
                    break
            if len(poly)>=3:
                obj.face([(x,y,z+(lift if back else -lift)) for x,y,z in poly],col)
    return print_patch
