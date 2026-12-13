"""Model the four park uplifts and their footpaths in Blender, in metres.

The surveyed roads, trail grades and island boundaries are fixed. Each
buttress below is an editable run of (east, south, relief, half width)
controls relative to the peak. The route constrains Blender's triangulation
so there is exactly one continuous surface all the way across each trail.
"""
from base64 import b64encode
import json
import os
from pathlib import Path
from math import cos, sin, pi, hypot, sqrt, floor
import random
import subprocess
import sys

import bpy
from mathutils import Vector, geometry, kdtree, noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import clear, xyz, ROOT, material

# Narrow fins cut the long northeastern face of Kalaga. The southwest spur
# follows the lower contour beyond the first two hairpins.
SPURS = {
 'kalaga': [
    [(-458,328,5,74),(-356,271,128,103),(-279,132,97,108),(-213,67,133,158),(-99,32,12,106)],
    [(-470,102,0,90),(-371,62,110,96),(-285,-16,161,118),(-156,-43,55,93)],
    [(-339,-214,0,97),(-238,-164,139,72),(-139,-195,57,93),(-52,-104,65,87)],
    [(-105,-375,4,115),(5,-279,81,63),(16,-238,185,81),(88,-118,52,109),(77,-38,2,60)],
    [(38,-36,0,58),(205,-103,123,102),(280,-185,164,100),(454,-173,107,75),(536,-239,21,58)],
    [(205,-112,115,92),(321,-87,154,58),(437,28,96,97),(549,87,9,85)],
    [(235,35,7,99),(354,131,126,76),(407,113,105,87),(496,133,0,79)],
    [(-72,112,0,98),(-207,214,89,86),(-152,315,50,86),(-220,430,3,59)]],
 'sawtooth': [
    [(-127,-154,8,67),(-57,-249,101,79),(42,-316,180,93),(22,-418,54,73),(146,-471,0,67)],
    [(56,-29,2,55),(118,-135,97,95),(128,-218,176,80),(184,-314,65,49),(306,-365,14,83)],
    [(94,-44,14,109),(219,-96,159,91),(261,-142,112,76),(393,-184,28,63)],
    [(141,-6,0,53),(252,32,103,66),(330,-13,106,78),(424,53,0,76)],
    [(-119,96,0,85),(-201,201,97,66),(-182,305,146,83),(-244,361,6,47)],
    [(-63,122,2,77),(6,214,48,66),(73,244,153,87),(156,225,106,85),(238,201,38,84)]],
 'red-bluff': [
    [(92,99,0,43),(179,174,122,71),(230,211,77,102),(352,175,3,96)],
    [(-70,93,1,55),(-112,178,95,100),(-175,191,75,81),(-300,282,18,61)],
    [(-108,71,2,29),(-190,110,104,82),(-256,90,145,73),(-369,119,94,84),(-420,213,18,45)],
    [(-70,-47,0,31),(-196,-44,115,92),(-282,-112,154,78),(-373,-141,75,101),(-451,-82,3,58)],
    [(-10,-72,0,43),(-22,-156,107,80),(-82,-210,82,75),(-65,-262,0,67)]],
 'cedar': [
    [(-48,26,8,38),(-155,21,87,114),(-209,111,120,101),(-274,105,23,63)],
    [(-82,80,15,64),(-114,162,96,76),(-140,219,106,85),(-137,310,43,66),(-81,384,4,43)],
    [(-46,-56,0,48),(-117,-122,120,67),(-195,-143,115,78),(-207,-247,9,89)],
    [(5,-34,0,43),(67,-163,86,98),(41,-237,103,102),(137,-273,23,86)],
    [(103,-71,4,69),(169,-143,132,81),(204,-197,67,78),(254,-210,9,58)]]}
PALETTE = dict(grove='#435943', moss='#66704f', talus='#8f826c', shale='#6e6963',
               chalk='#b5a791', sandstone='#a77251', gravel='#af936c', shoulder='#926f4e')


def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)


def ridge(x,z,lobes):
    top=0.
    for chain in lobes:
        for (a,b,h,r),(c,d,k,w) in zip(chain,chain[1:]):
            u,v=c-a,d-b
            f=min(1,max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)))
            radius=r+f*(w-r)
            d2=((x-a-u*f)**2+(z-b-v*f)**2)/radius**2
            if d2<1:
                top=max(top,(h+(k-h)*f)*(1-sqrt(d2))**1.15)
    return top


def noise_at(x,z,w,h,t):
    return noise.noise((x/w,z/h,t), noise_basis='PERLIN_ORIGINAL')


def graph(points):
    # A half-metre sampling of the center line for protecting the portals.
    v=[]
    for a,b in zip(points,points[1:]):
        count=1+int((b[5]-a[5])*2)
        for i in range(count):
            t=i/count
            v.append(tuple(a[k]+(b[k]-a[k])*t for k in range(3)))
    v.append(points[-1][:3])
    kd=kdtree.KDTree(len(v))
    for i,(x,z,y) in enumerate(v):
        kd.insert((x,z,0),i)
    kd.balance()
    def nearby(x,z):
        p,i,distance=kd.find((x,z,0))
        return distance,v[i][2]
    return nearby


def sculpt(data):
    s=data['spacing']
    x0,z0=data['x0'],data['z0']
    cells=set(map(tuple,data['cells']))
    grid={(i,j):h for i,j,h in data['samples']}
    path=data['points'][data['start']:]
    model=data['id']
    rng=random.Random(model)
    vertices=[]
    edges=[]
    fixed={}
    flags=[]
    def add(x,z,y,kind='terrain'):
        vertices.append((x,z,y))
        flags.append(kind)
        return len(vertices)-1
    def pin(i,j):
        if (i,j) not in fixed:
            fixed[i,j]=add(x0+i*s,z0+j*s,grid[i,j],'boundary')
        return fixed[i,j]
    for i,j in sorted(cells):
        for dx,dz,a,b in [(-1,0,(0,0),(0,1)),(0,1,(0,1),(1,1)),(1,0,(1,1),(1,0)),(0,-1,(1,0),(0,0))]:
            if (i+dx,j+dz) not in cells:
                edges.append([pin(i+a[0],j+a[1]),pin(i+b[0],j+b[1])])
    nearest=graph(path)
    def foot(x,z):
        return nearest(x,z)[0]
    coast=kdtree.KDTree(len(fixed))
    for i in fixed.values():
        x,z,y=vertices[i]
        coast.insert((x,z,0),i)
    coast.balance()
    # Approaches can enter, leave and re-enter a stair-stepped survey
    # boundary before the first fully embedded tread. Retain the original
    # land under the whole approach, also at the outside edges. Do not
    # smooth the pins when fairing a nearby cliff.
    lead=data['points'][:data['start']+1]
    approach=graph(lead)
    for a,b in zip(lead,lead[1:]):
        count=max(1,int((b[5]-a[5])/1.2))
        for m in range(count):
            x,z,y,ox,oz=[p+(q-p)*m/count for p,q in zip(a[:5],b[:5])]
            for side in (-1.12,0,1.12):
                px,pz=x+side*ox,z+side*oz
                i,j=floor((px-x0)/s),floor((pz-z0)/s)
                if (i,j) not in cells:
                    continue
                fx,fz=(px-x0)/s-i,(pz-z0)/s-j
                if min(fx,fz,1-fx,1-fz)<.0005:
                    continue
                lo,h,l,hi=[grid[i+k,j+t] for k,t in [(0,0),(1,0),(0,1),(1,1)]]
                base=lo+(h-lo)*fx+(l-lo)*fz if fx+fz<=1 else hi+(l-hi)*(1-fx)+(h-hi)*(1-fz)
                add(px,pz,min(base,y-.13),'approach')
    line=[]
    for i,(x,z,y,ox,oz,run,left,right) in enumerate(path):
        a,b,c=[add(x+q*ox,z+q*oz,y,'path') for q in (left,0,right)]
        line.extend([(a,b),(b,c)])
        if i:
            line.extend([(a-3,a),(b-3,b),(c-3,c),(a-3,b),(b-3,c)])
    edges.extend(line)
    # Define a low weathered rim on both sides, including a narrow lip
    # below the optical deck. Keep loose stone out of the tighter hairpins.
    ex,ez,ey,u,v,*_=path[-1]
    mag=hypot(u,v)
    u,v=u/mag,v/mag
    def deck_distance(x,z):
        a=(x-ex)*u+(z-ez)*v
        b=(x-ex)*v-(z-ez)*u
        return hypot(max(0,abs(a)-3.34),max(0,-b-.4,b-4.59))
    for a in (-3.41,-1.84,0,1.77,3.41):
        for b in (0,2.3,4.67):
            x=ex+u*a+v*b
            z=ez+v*a-u*b
            if foot(x,z)>1.69:
                add(x,z,ey-.28-.22*b-.51*rng.random(),'deck')
    shoulders=[]
    for i,(x,z,y,ox,oz,d,left,right) in enumerate(path):
        if i<2 or i>len(path)-3:
            continue
        # Avoid little pockets between two converging shoulders.
        for c in (left,right):
            t=c*(1+rng.uniform(.22,.87))
            ax,az=x+t*ox,z+t*oz
            if foot(ax,az)<1.66 or deck_distance(ax,az)<1 or hypot(ox,oz)>1.534:
                continue
            if any(hypot(ax-u,az-v)<1.25 for u,v in shoulders[-8:]):
                continue
            shoulders.append((ax,az))
            add(ax,az,y+rng.uniform(-.198,.072),'shelf')
    # Vary the spacing with the silhouette. Small ledges and outcrops get
    # knots at 4–12 m intervals. Low aprons keep the wider survey spacing.
    ca,sa=cos(data['angle']),sin(data['angle'])
    for i,j in sorted(map(tuple,data.get('sites',cells))):
        cx=x0+s*(i+.5)
        cz=z0+s*(j+.5)
        ux=(cx*ca+cz*sa)/data['rx']
        uz=(cz*ca-cx*sa)/data['rz']
        r=hypot(ux,uz)
        n=2 if r<.738 or foot(cx,cz)<28 else 1
        if r>1.32 and (i+j)%2:
            continue
        if (i,j) not in cells:
            # Keep every unaffected summit knot in the same place.
            for _ in range(n*n*2):
                rng.random()
            continue
        a,b,c,d=[grid[i+u,j+v] for u,v in [(0,0),(1,0),(0,1),(1,1)]]
        for m in range(n*n):
            fx=(m%n+rng.uniform(.125,.875))/n
            fz=(m//n+rng.uniform(.125,.875))/n
            x,z=x0+s*(i+fx),z0+s*(j+fz)
            distance,grade=nearest(x,z)
            pad=deck_distance(x,z)
            if distance<3.32 or pad<.86 or approach(x,z)[0]<3.32:
                continue
            border=coast.find((x,z,0))[2]
            base=a+(b-a)*fx+(c-a)*fz if fx+fz<=1 else d+(c-d)*(1-fx)+(b-d)*(1-fz)
            # Fold the local ridges and cut runoff channels across the face.
            wx=x+18*noise_at(x,z,75,98,2.73)
            wz=z+22*noise_at(x,z,136,84,3.7)
            ribs=ridge(wx,wz,SPURS[model])
            flutes=abs(noise_at(wx*.81+wz*.51,wz-.27*x,56,119,7.3))
            facets=noise_at(x,z,71,64,.723)
            crags=noise_at(x,z,25,38,2.147)
            apron=smooth(2,46,border)
            worn=smooth(3.5,29,distance)*apron
            relief=(1-smooth(.56,1.27,r))*.76+min(.76,ribs*.015)
            lip=11*(noise_at(wx,wz,134,83,3.31)+.16)
            y=base+worn*(ribs+data['lift']*.136*(.24-1.43*flutes+.58*facets)*relief+lip)
            y+=smooth(2,21,distance)*apron*min(1,relief)*24*crags
            # Bed joints drop in staggered tiers. Warp the scarps by the
            # strike of each formation so no contour runs round the peak.
            drop=57+14*noise_at(x,z,246,170,3.66)
            bed=(y+.19*wx-.16*wz+28*facets)/drop
            frac=bed-floor(bed)
            joint=smooth(.29,.68,frac)-frac
            y+=worn*min(1,relief)*joint*drop*1.12
            # Cut gullies through the high table. Tributaries thin out
            # away from the crest, where several broader spurs take over.
            stream=abs(noise_at(wx,wz*.77,148,98,1.982))
            head=(1-smooth(.24,.925,r))*smooth(4,47,distance)
            upland=smooth(ey-data['lift']*.76,ey,y)
            incision=.19*(1-smooth(.0,.44,stream))+.14*flutes
            cascade=smooth(.12,.23,noise_at(wx,wz,116,69,4.123))
            fall=data['lift']*(.051+incision+.064*cascade)*head
            y-=fall*upland
            top=ey-31+20*facets+29*crags-12*stream
            y-=smooth(2.8,26,distance)*max(0,y-top)
            y=min(y,ey-.48+1.12*pad)
            # Alternate narrow ledges with much broader forest shelves.
            # A rolling bench reconnects the flatter walk to the talus on
            # both sides. Preserve the root plate above the next hairpin.
            under=noise_at(x,z,122,107,2.25)
            width=7+24*smooth(-.52,.53,under)
            extent=(1-smooth(width*.48,width,distance))*apron
            level=grade+max(-.24*distance,min(.28*distance,(y-grade)*.19))
            level+=.62*crags+1.3*facets
            y+=extent*(level-y)
            y=min(y,ey-.46+1.14*pad)
            add(x,z,max(base*.13,y))

    raw=geometry.delaunay_2d_cdt([Vector((x,-z)) for x,z,y in vertices],edges,[],0,.00016)
    coords,_,triangles,src,_,_=raw
    assert len(coords)==len(vertices) and all(len(v)==1 for v in src),(model,len(coords),len(vertices))
    indices=[q[0] for q in src]
    faces=[]
    area=0
    for face in triangles:
        a,b,c=(indices[i] for i in face)
        x,z,h=vertices[a]
        u,v,k=vertices[b]
        w,t,l=vertices[c]
        if (floor(((x+u+w)/3-x0)/s),floor(((z+v+t)/3-z0)/s)) not in cells:
            continue
        det=(u-x)*(z-t)+(w-x)*(v-z)
        assert det>1e-6,det
        area+=det*.5
        faces.append((a,b,c))
    assert abs(area-len(cells)*s*s)<.01,(model,area,len(cells)*s*s)
    # Identify only the four triangles of each tread. A few switchbacks
    # have small exterior triangles with three vertices on the same edge.
    first=next(i for i,k in enumerate(flags) if k=='path')
    tread=set()
    for a in range(first,first+(len(path)-1)*3,3):
        for u in (a,a+1):
            tread.add((u,u+1,u+4))
            tread.add((u,u+3,u+4))
    assert tread.issubset(set(tuple(sorted(f)) for f in faces))
    # A tall isolated tooth looks like a spike from below. Fair the
    # unpinned formation in two passes with positive weights. X/Z and
    # topology never move and no new maxima can be introduced.
    adjacency=[set() for p in vertices]
    for a,b,c in faces:
        adjacency[a].update((b,c))
        adjacency[b].update((a,c))
        adjacency[c].update((a,b))
    for strength in (.66,.42):
        after=vertices[:]
        for i,(x,z,y) in enumerate(vertices):
            if flags[i]!='terrain':
                continue
            weight=change=0
            low=high=y
            for j in sorted(adjacency[i]):
                u,v,h=vertices[j]
                low=min(low,h)
                high=max(high,h)
                w=1/(2+hypot(x-u,z-v))
                weight+=w
                change+=(h-y)*w
            if not weight:
                continue
            dz=change/weight
            k=max(.26,smooth(2,14,abs(dz)))
            if y==low or y==high:
                k=max(k,.95)
            after[i]=(x,z,y+strength*k*dz)
        vertices=after
    return vertices,flags,faces,tread


def build_mesh(data):
    vertices,flags,faces,tread=sculpt(data)
    coords=[xyz((x,h,z)) for x,z,h in vertices]
    mesh=bpy.data.meshes.new(data['name']+' • contours')
    mesh.from_pydata(coords,[],faces)
    assert not mesh.validate()
    mesh.update()
    obj=bpy.data.objects.new(data['name'],mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location=(data['cx'],-data['cz'],0)
    obj['route']=data['trail']
    obj['first_tread']=data['start']
    obj['triangles']=len(faces)
    for tag in sorted(set(flags)):
        obj.vertex_groups.new(name=tag).add([i for i,k in enumerate(flags) if k==tag],1,'REPLACE')
    palette=list(PALETTE)
    for role,color in PALETTE.items():
        mesh.materials.append(material('Plateau / '+role,color))
    for poly in mesh.polygons:
        ids=tuple(sorted(poly.vertices))
        if ids in tread:
            role='gravel'
        elif poly.normal.z>.84 and all(flags[i] in ('shelf','path') for i in ids) and all(
                (mesh.vertices[a].co-mesh.vertices[b].co).length<6 for a,b in zip(ids,ids[1:]+ids[:1])):
            role='shoulder'
        elif poly.normal.z>.83 and poly.center.z<320:
            role='moss' if poly.center.z>154 else 'grove'
        elif poly.normal.z<.5:
            role='sandstone' if data['id']=='red-bluff' else 'shale'
        elif poly.center.z>480:
            role='chalk'
        else:
            role='talus'
        poly.material_index=palette.index(role)
        poly.use_smooth=role not in ('shoulder','gravel')
    print(obj.name,len(mesh.vertices),'points',len(faces),'faces',flush=True)
    return obj

def exposure(obj):
    # Sky visibility is independent of time of day. Use world-up rays so the
    # underside of a notch stays cool when the directional shadow recedes.
    from contact import directions
    mesh=obj.data
    bvh=BVHTree.FromPolygons([p.co for p in mesh.vertices],
        [p.vertices[:] for p in mesh.polygons],all_triangles=True)
    rays=[Vector(v) for v in directions(44)]
    weights=mesh.attributes.new('Open sky',type='FLOAT',domain='POINT')
    samples=[]
    for point in mesh.vertices:
        eye=point.co+Vector((0,0,.073))
        sum_hits=0
        for v in rays:
            hit=bvh.ray_cast(eye,v,166)[3]
            if hit is not None:
                sum_hits+=1-smooth(1,156,hit)
        samples.append(1-.76*sum_hits/len(rays))
    values=samples[:]
    counts=[1]*len(values)
    for edge in mesh.edges:
        a,b=edge.vertices
        values[a]+=samples[b]
        values[b]+=samples[a]
        counts[a]+=1
        counts[b]+=1
    for i,k in enumerate(samples):
        weights.data[i].value=.68*k+.32*values[i]/counts[i]


def archive(data,obj):
    # The first ring of exact survey knots guarantees the two terrain
    # meshes meet even after editing a summit. Keep the file in local metres.
    mesh=obj.data
    sky=mesh.attributes.get('Open sky')
    roles=[mat.name.split(' / ')[1] for mat in mesh.materials]
    faces=sorted(mesh.polygons,key=lambda f:(floor(f.center.y/32),floor(f.center.x/32),f.index))
    lookup={}
    for face in faces:
        for i in face.vertices:
            if i not in lookup:
                lookup[i]=len(lookup)
    out=bytearray()
    def unsigned(n):
        while n>127:
            out.append(128|(n&127))
            n>>=7
        out.append(n)
    def delta(n):
        unsigned(n*2 if n>=0 else -1-n*2)
    unsigned(len(lookup))
    pin=obj.vertex_groups['boundary'].index
    walk=obj.vertex_groups['path'].index
    x=y=z=0
    # Center and outer path vertices have a different amount of loose grit.
    first=min(v.index for v in mesh.vertices if any(g.group==walk for g in v.groups))
    for i in lookup:
        v=mesh.vertices[i]
        a,b,c=(round(q*4096) for q in (v.co.x,v.co.z,-v.co.y))
        delta(a-x)
        delta(b-y)
        delta(c-z)
        x,y,z=a,b,c
        flag=0
        for g in v.groups:
            if g.group==pin:
                flag=1
            if g.group==walk:
                flag=2 if (i-first)%3==1 else 3
        out.append(flag*64+min(63,max(0,round((sky.data[i].value if sky else 1)*63))))
        n=v.normal
        scale=127/max(.001,abs(n.x)+abs(n.y)+abs(n.z))
        out.extend([128+round(n.x*scale),128-round(n.y*scale)])
    last=0
    unsigned(len(faces))
    for f in faces:
        role=roles[f.material_index]
        a,b,c=(lookup[i] for i in f.vertices)
        extra=1 if role=='gravel' else 2 if role=='shoulder' else 0
        x=a-last
        unsigned((x*2 if x>=0 else -1-2*x)*4+extra)
        delta(b-a)
        delta(c-b)
        last=c
    cells=sorted(i+2048*j for i,j in data['cells'])
    last=0
    for c in cells:
        unsigned(c-last)
        last=c
    return dict(id=data['id'],trail=data['trail'],start=data['start'],cx=data['cx'],cz=data['cz'],
                data=b64encode(out).decode('ascii'))


def finish_materials(texture,filename):
    # The gradient map stays embedded so this file is portable. Blender's
    # box projector uses the local coordinates of each edited formation.
    texture.filepath='//'+filename
    for role in ('chalk','talus','shale','moss','sandstone','grove','gravel','shoulder'):
        mat=bpy.data.materials.get('Plateau / '+role)
        if not mat:
            continue
        nodes=mat.node_tree.nodes
        links=mat.node_tree.links
        bsdf=nodes.get('Principled BSDF')
        bsdf.inputs['Roughness'].default_value=.88
        tex=nodes.new('ShaderNodeTexCoord')
        tex.location=(-1430,180)
        pos=nodes.new('ShaderNodeVectorMath')
        pos.operation='MULTIPLY'
        pos.location=(-1210,180)
        gravel=role in ('gravel','shoulder')
        pos.inputs[1].default_value=(.411,.411,.55) if gravel else (.041,.041,.071)
        links.new(tex.outputs['Object'],pos.inputs[0])
        tile=nodes.new('ShaderNodeTexImage')
        tile.location=(-985,180)
        tile.image=texture
        tile.projection='BOX'
        tile.projection_blend=.37
        links.new(pos.outputs[0],tile.inputs[0])
        split=nodes.new('ShaderNodeSeparateXYZ')
        split.location=(-660,180)
        links.new(tile.outputs['Color'],split.inputs[0])
        tint=nodes.new('ShaderNodeMixRGB')
        tint.location=(-398,183)
        tint.blend_type='MULTIPLY'
        tint.inputs[0].default_value=1
        tint.inputs[1].default_value=tuple(a*1.82 for a in mat.diffuse_color[:3])+(1,)
        links.new(split.outputs[0],tint.inputs[2])
        links.new(tint.outputs[0],bsdf.inputs['Base Color'])
        bump=nodes.new('ShaderNodeBump')
        bump.location=(-385,-100)
        bump.inputs['Strength'].default_value=.76
        bump.inputs['Distance'].default_value=.028 if gravel else .35
        links.new(split.outputs[0],bump.inputs['Height'])
        links.new(bump.outputs[0],bsdf.inputs['Normal'])
    scene=bpy.context.scene
    world=bpy.data.worlds.new('Ridge daylight')
    scene.world=world
    world.use_nodes=True
    bg=world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.615,.779,.967,1)
    bg.inputs[1].default_value=.88
    sun=bpy.data.lights.new('Warm raking light','SUN')
    sun.energy=3.48
    sun.angle=.16
    sun.color=(1,.866,.671)
    lamp=bpy.data.objects.new(sun.name,sun)
    scene.collection.objects.link(lamp)
    lamp.rotation_euler=(.849,-.54,-.52)


def present(objects):
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.render.resolution_x=1600
    scene.render.resolution_y=900
    scene.render.resolution_percentage=100
    # Keep the editable peaks georeferenced and frame the tallest from the
    # deep valley. Set a kilometre-scale clip range in the saved workspace.
    focus=objects[0].location+Vector((0,0,412))
    eye=focus+Vector((985,-1109,525))
    rot=(focus-eye).to_track_quat('-Z','Y')
    camera=bpy.data.cameras.new('Summit camera')
    camera.lens=30
    camera.clip_start=1
    camera.clip_end=12000
    ob=bpy.data.objects.new('Mount Kalaga • south rim',camera)
    scene.collection.objects.link(ob)
    ob.location=eye
    ob.rotation_euler=rot.to_euler()
    scene.camera=ob
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type!='VIEW_3D':
                continue
            space=area.spaces.active
            space.clip_start=.2
            space.clip_end=20000
            space.overlay.show_overlays=False
            space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True
            space.shading.cavity_type='WORLD'
            space.shading.show_shadows=True
            space.shading.light='STUDIO'
            space.region_3d.view_location=focus
            space.region_3d.view_rotation=rot
            space.region_3d.view_distance=1430
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.select_all(action='DESELECT')


def build():
    clear()
    source=os.getenv('SURVEY')
    table=json.loads(Path(source).read_text()) if source else json.loads(subprocess.check_output(
        ['node',str(Path(__file__).with_name('park-survey.mjs'))],cwd=ROOT))
    parts=[]
    objects=[]
    for data in table:
        obj=build_mesh(data)
        objects.append(obj)
        if not os.getenv('QUICK'):
            exposure(obj)
        parts.append(archive(data,obj))
    from strata import bake_strata
    texture,asset=bake_strata()
    finish_materials(texture,asset)
    present(objects)
    target=Path(os.getenv('BLENDER_OUT','/tmp'))/'Bayline-escarpment.blend'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
    (ROOT/'studio-escarpment.js').write_text('// Generated by scripts/blender/escarpment.py\nexport const rockFile='+json.dumps(asset)+';\nexport default '+
        json.dumps(parts,separators=(',',':'))+';\n')


if __name__=='__main__':
    build()
