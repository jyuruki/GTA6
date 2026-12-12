"""Shared Blender modelling and export tools. Input coordinates are Y-up metres.

Run the collection builders with Blender 4.3. The editable meshes and their
materials are the source of the game data. No Blender dependency at runtime.
"""
import base64
import json
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
TAU = math.tau
sin, cos = math.sin, math.cos


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def xyz(p):
    """Game to Blender, preserving handedness."""
    return (p[0], -p[2], p[1])


def game(p):
    return (p[0], p[2], -p[1])


def linear(color):
    def gamma(c):
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return [gamma(int(color[i:i+2],16)/255) for i in (1,3,5)]+[1]


def material(name, color):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.diffuse_color = linear(color)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = m.diffuse_color
    bsdf.inputs["Roughness"].default_value = .56
    if "metal" in name or "gold" in name:
        bsdf.inputs["Metallic"].default_value = .65
        bsdf.inputs["Roughness"].default_value = .28
    if name.endswith(" / windscreen"):
        # A single, thin pane. Avoid magnification through an open surface.
        bsdf.inputs["Roughness"].default_value = .117
        bsdf.inputs["Transmission Weight"].default_value = .91
        bsdf.inputs["IOR"].default_value = 1.025
        bsdf.inputs["Base Color"].default_value = (.69,.81,.88,1)
        m.diffuse_color[3] = .32
    if "skin" in name:
        bsdf.inputs["Subsurface Weight"].default_value = .07
        bsdf.inputs["Subsurface Scale"].default_value = .012
    return m


def section(x,y,z,w,d,n=12,back=None,power=1):
    """Variable roundness, independent front and back depth."""
    powerof = lambda t: math.copysign(abs(t)**power,t)
    points = []
    for i in range(n):
        t = TAU*i/n
        points.append((x+powerof(sin(t))*w,y,z-powerof(cos(t))*(d if cos(t)>0 or back is None else back)))
    return points


def blend(p,q,f):
    return tuple(Vector(p).lerp(Vector(q),f))


class Part:
    """One independently posed object. Keep original quads in the .blend."""
    def __init__(self, model, name, joint, variants='all'):
        self.model, self.name, self.joint = model,name,joint
        self.variants = variants
        self.verts, self.faces, self.colors, self.indices = [],[],[],{}

    def face(self, poly, color, towards=None):
        pts = [Vector(p) for p in poly]
        if towards and (pts[1]-pts[0]).cross(pts[2]-pts[0]).dot(Vector(towards)) < 0:
            pts.reverse()
        ids = []
        for p in pts:
            key = tuple(round(v,6) for v in p)
            if key not in self.indices:
                self.indices[key] = len(self.verts)
                self.verts.append(xyz(p))
            ids.append(self.indices[key])
        ids = tuple(dict.fromkeys(ids))
        if len(ids) < 3:
            return
        self.faces.append(ids)
        self.colors.append(color)

    def loft(self, rings, color, caps=True):
        n = len(rings[0])
        for k,(a,b) in enumerate(zip(rings,rings[1:])):
            assert len(a) == len(b) == n
            for i in range(n):
                j = (i+1)%n
                self.face([a[i],b[i],b[j],a[j]],color(k,i) if callable(color) else color)
        if caps:
            self.face(rings[0],color(0,0) if callable(color) else color)
            self.face(rings[-1][::-1],color(len(rings)-2,0) if callable(color) else color)

    def oval(self, center,radii,color,n=10,m=6,tilt=0):
        x,y,z = center
        a,b,c = radii
        rings=[]
        for j in range(m+1):
            e = (j/m-.5)*math.pi
            w,h = cos(e),sin(e)
            ring = section(0,h*b,z,a*w,c*w,n)
            rings.append([(x+u*cos(tilt)-v*sin(tilt),y+v*cos(tilt)+u*sin(tilt),q) for u,v,q in ring])
        self.loft(rings,color,False)

    def pipe(self,path,radii,color,n=6,caps=True,axis=(1,0,0)):
        points = list(map(Vector,path))
        rings = []
        u = Vector(axis)
        for i,p in enumerate(points):
            direction = (points[min(len(path)-1,i+1)]-points[max(i-1,0)]).normalized()
            if abs(u.dot(direction)) > .985:
                u = Vector((0,1,0) if abs(direction.y)<.8 else (0,0,1))
            u = (u-direction*u.dot(direction)).normalized()
            v = u.cross(direction)
            r = radii[i] if isinstance(radii,list) else radii
            w,d = r if isinstance(r,tuple) else (r,r)
            rings.append([p+u*(w*sin(TAU*j/n))-v*(d*cos(TAU*j/n)) for j in range(n)])
        self.loft(rings,color,caps)

    def box(self,center,dims,color):
        x,y,z = center
        w,h,d = [a/2 for a in dims]
        def ring(b):
            return [(x-w,b,z-d),(x+w,b,z-d),(x+w,b,z+d),(x-w,b,z+d)]
        self.loft([ring(y-h),ring(y+h)],color)

    def build(self, subdivide=0):
        if not self.verts:
            return
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts,[],self.faces)
        names=list(dict.fromkeys(self.colors))
        for key in names:
            color=self.model.palette.get(key,key)
            mesh.materials.append(material(self.model.key+' / '+key,color))
        for p,k in zip(mesh.polygons,self.colors):
            p.material_index=names.index(k)
            p.use_smooth=True
        mesh.validate(verbose=False)
        mesh.update()
        obj=bpy.data.objects.new(self.name,mesh)
        self.model.collection.objects.link(obj)
        obj.location=xyz(self.model.offset)
        obj['joint']=self.joint
        obj['variants']=self.variants
        obj['library']=self.model.key
        if subdivide:
            mod=obj.modifiers.new('Smooth silhouette','SUBSURF')
            mod.levels=subdivide
            mod.render_levels=subdivide
        self.model.objects.append(obj)
        return obj


class Model:
    def __init__(self,key,offset,palette,folder=None):
        self.key,self.offset,self.palette=key,offset,palette
        self.collection=bpy.data.collections.new(key)
        (folder or bpy.context.scene.collection).children.link(self.collection)
        self.objects=[]

    def part(self,name,joint=0,variants='all'):
        return Part(self,name,joint,variants)


def unsigned(buf,v):
    while v>=128:
        buf.append(128|(v&127))
        v>>=7
    buf.append(v)


def signed(buf,v):
    unsigned(buf,v*2 if v>=0 else -v*2-1)


def flat_triangle(a,b,c):
    # Quantisation can move three distinct points onto the same line.
    # Use integer cross products so a fine but visible sliver survives.
    x,y,z=b[0]-a[0],b[1]-a[1],b[2]-a[2]
    u,v,w=c[0]-a[0],c[1]-a[1],c[2]-a[2]
    return y*w==z*v and z*u==x*w and x*v==y*u


def pack(obj,deps,precision):
    """Quantise the evaluated mesh, keeping indexed quads and split materials."""
    evaluated=obj.evaluated_get(deps)
    mesh=evaluated.to_mesh()
    try:
        bm=bmesh.new()
        bm.from_mesh(mesh)
        # WebGL fans are unsuitable for concave outlines. Let Blender split them.
        bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4],ngon_method='EAR_CLIP')
        bm.to_mesh(mesh)
        bm.free()
        keys=[m.name.split(' / ',1)[1] for m in mesh.materials]
        buf=bytearray()
        ids={}
        polys=[]
        for p in mesh.polygons:
            coords=[tuple(round(v*precision) for v in game(mesh.vertices[k].co)) for k in p.vertices]
            poly=list(dict.fromkeys(coords))
            # Use the same diagonal as both runtime renderers.
            if len(poly)==4:
                if flat_triangle(poly[0],poly[1],poly[2]):
                    del poly[1]
                elif flat_triangle(poly[0],poly[2],poly[3]):
                    del poly[3]
            if len(poly)<3 or len(poly)==3 and flat_triangle(*poly):
                continue
            idx=[ids.setdefault(pt,len(ids)) for pt in poly]
            polys.append((p.material_index,idx))
        unsigned(buf,len(ids))
        prev=[0,0,0]
        for v in ids:
            for k in range(3):
                signed(buf,v[k]-prev[k])
            prev=v
        last=0
        for index,poly in polys:
            unsigned(buf,index*2+len(poly)-3)
            for v in poly:
                signed(buf,v-last)
                last=v
        part=[obj['joint'],obj['variants'],keys,base64.b64encode(buf).decode()]
        ao=mesh.attributes.get('Ambient visibility')
        if ao:
            # Quantized 4-bit shading costs one byte per two vertices.
            levels=bytearray((len(ids)+1)//2)
            for v in mesh.vertices:
                pt=tuple(round(q*precision) for q in game(v.co))
                i=ids.get(pt)
                if i is None:
                    continue
                q=max(0,min(15,round((1-ao.data[v.index].value)*37.5)))
                shift=(i&1)*4
                levels[i//2]=(levels[i//2] & ~(15<<shift)) | q<<shift
            if any(levels):
                part.append(base64.b64encode(levels).decode())
        influence=mesh.attributes.get('Tailoring influence')
        if influence:
            weights=bytearray(len(ids))
            for v in mesh.vertices:
                pt=tuple(round(q*precision) for q in game(v.co))
                i=ids.get(pt)
                if i is not None:
                    weights[i]=round(influence.data[v.index].value*128)&255
            if any(weights):
                if len(part)==4:
                    part.append(None)
                part.append(base64.b64encode(weights).decode())
        return part,len(ids),len(polys)
    finally:
        evaluated.to_mesh_clear()


def export(models,filename,precision=10000):
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    data={}
    for model in models:
        parts=[]
        vertices=faces=0
        for obj in model.objects:
            if obj.type!='MESH':
                continue
            part,v,f=pack(obj,deps,precision)
            parts.append(part)
            vertices+=v
            faces+=f
        print(f'{model.key}: {vertices} points, {faces} polygons')
        data[model.key]=dict(scale=precision,palette=model.palette,parts=parts)
        if hasattr(model,'meta'):
            data[model.key]['meta']=model.meta
    path=ROOT/filename
    path.write_text('// Generated by Blender. See scripts/blender/README.md.\nexport default '+
                    json.dumps(data,separators=(',',':'))+';\n')
    print(f'Wrote {path.name}: {path.stat().st_size} bytes')
