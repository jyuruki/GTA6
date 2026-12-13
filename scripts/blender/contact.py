"""Short-range accessibility bake for the cast. Stored on Blender points."""
from math import sqrt,cos,sin
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# A deterministic, cosine-weighted hemisphere, reused for each vertex.
# Sample in the bind pose. Exclude alternate garments and the animated lids.
def directions(n):
    for i in range(n):
        r=sqrt((i+.5)/n)
        yield (r*cos(i*2.399963),r*sin(i*2.399963),sqrt(1-r*r))


def bake(model):
    if model.key.endswith(('Lo','Md')):
        return
    base=[o for o in model.objects if o['joint'] not in (37,38,47,48,49) and o['variants']=='all']
    rays=list(directions(28))
    trees={}
    def tree(key):
        if key not in trees:
            coords=[]
            faces=[]
            for ob in base+[o for o in model.objects if key!='all' and o['variants']==key]:
                offset=len(coords)
                coords.extend(v.co.copy() for v in ob.data.vertices)
                faces.extend([offset+i for i in f.vertices] for f in ob.data.polygons)
            trees[key]=BVHTree.FromPolygons(coords,faces)
        return trees[key]
    for obj in model.objects:
        if obj['joint'] in (37,38,47,48,49):
            continue
        mesh=obj.data
        ao=mesh.attributes.new('Ambient visibility',type='FLOAT',domain='POINT')
        bvh=tree(obj['variants'])
        radius=.032 if obj['joint']==32 else .083
        samples=[1.0]*len(mesh.vertices)
        neighbors=[set() for v in mesh.vertices]
        for e in mesh.edges:
            i,j=e.vertices
            neighbors[i].add(j)
            neighbors[j].add(i)
        for i,v in enumerate(mesh.vertices):
            n=v.normal
            if n.length_squared<.1:
                continue
            x=n.orthogonal().normalized()
            y=n.cross(x)
            origin=v.co+n*.00073
            obscured=0.
            for a,b,c in rays:
                dist=bvh.ray_cast(origin,x*a+y*b+n*c,radius)[3]
                if dist is not None:
                    obscured+=max(0.,1-(dist/radius)**.7)
            samples[i]=max(.60,1-.60*obscured/len(rays))
        for i,value in enumerate(samples):
            near=neighbors[i]
            if near:
                value=.73*value+.27*sum(samples[k] for k in near)/len(near)
            ao.data[i].value=value
