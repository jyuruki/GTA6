"""Bayline Wheel Works. Build two LODs of each original pattern in Blender.

A right-hand unit in tire radii, with the spindle pointing down +X.
Y is up. The front of the vehicle looks along -Z. The library and the
animated inspection stand share their source meshes and material slots.
"""
from math import sin, cos, pi, radians, sqrt
from pathlib import Path
import os
import base64
from mathutils.bvhtree import BVHTree
import sys
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import clear, Model, export, TAU, xyz, material

TREAD, TURNING, CALIPER = 23, 24, 212
PALETTE = {
    'casing':'#15191f','bead':'#101319','shoulder':'#1a1d22',
    'compound':'#171b20','channel':'#11141b','sipe':'#101115',
    'satin':'#4d555f','recess':'#262d38','barrel':'#383e48',
    'alloy':'#aab5bd','cut':'#d7dcde','edge':'#838d99','undercut':'#373d48',
    'face':'#868e98','nickel':'#c8cbd1','hat':'#474e57','slot':'#2e3037',
    'piston':'#a22f20','caliper':'#df4a30','mark':'#ffe4c5','seal':'#271d24',
    'cap':'#19202c','badge':'#e9b762','ink':'#393a45',
}
PATTERNS = ('Five','Petal','Turbine','Split')


def radial(x,r,t):
    return x,r*cos(t),r*sin(t)


def sweep(part,count,course):
    """Machine a profile. The last item is the finish of the next band."""
    for j,((x,r,m),(u,s,_)) in enumerate(zip(course,course[1:])):
        if m is None:continue
        for i in range(count):
            a,b=i*TAU/count,(i+1)*TAU/count
            col=m(i) if callable(m) else m
            part.face([radial(x,r,a),radial(x,r,b),radial(u,s,b),radial(u,s,a)],col)


def tread_blocks(part,side):
    """Connect the bead and the main channel with cut, swept shoulder blocks.

    Model a tapered cut with a floor and two walls. The upper and lower
    edges of every block share all vertices with the adjacent section.
    """
    rows=[(.119,.999),(.245,.999),(.302,.989),(.354 if side>0 else .36,.944)]
    groove=[(.157,.999,.179),(.245,.999,.331),(.302,.989,.583),
            (.334 if side>0 else .338,.963,.76)]
    def face(points,slot):
        part.face(points if side>0 else points[::-1],slot)
    for i in range(48):
        a,b=TAU*i/48,TAU*(i+1)/48
        def edge(row):
            j,(x,r,m)=row
            arc=a+(b-a)*m
            width=.007 if j in (0,3) else .0103
            def notch(d):
                u=width*(1-.36*d)
                return [radial(side*x,r-.021*d,arc-u),radial(side*x,r-.021*d,arc+u)]
            return radial(side*rows[j][0],rows[j][1],a), *notch(0), *notch(1),radial(side*rows[j][0],rows[j][1],b)
        bands=list(map(edge,enumerate(groove)))
        for j,(p,q) in enumerate(zip(bands,bands[1:])):
            tone='compound' if j<2 else 'shoulder'
            face([p[0],p[1],q[1],q[0]],tone)
            face([p[1],p[3],q[3],q[1]],'sipe')
            face([p[3],p[4],q[4],q[3]],'channel')
            face([p[4],p[2],q[2],q[4]],'sipe')
            face([p[2],p[5],q[5],q[2]],tone)
        p,q=bands[0],bands[-1]
        face([p[0],p[5],p[2],p[1]],'compound')
        face([p[1],p[2],p[4],p[3]],'sipe')
        face([q[0],q[1],q[2],q[5]],'shoulder')
        face([q[3],q[4],q[2],q[1]],'sipe')


def tyre(model,fine):
    obj=model.part('01  •  Casing and rolled shoulders',TREAD)
    if fine:
        sweep(obj,48,[
            (-.332,.721,'casing'),(-.381,.864,'casing'),(-.360,.944,None),
            (-.119,.999,'channel'),
            (-.111,.981,'channel'),(-.092,.981,'channel'),(-.084,1,'compound'),
            (.084,1,'channel'),(.092,.981,'channel'),(.111,.981,'channel'),
            (.119,.999,None),
            (.354,.944,'casing'),(.371,.878,'casing'),(.368,.825,'bead'),
            (.355,.799,'shoulder'),(.341,.748,'bead'),(.322,.719,'bead'),
            (-.332,.721,None)])
        for side in [-1,1]:
            tread_blocks(obj,side)
    else:
        sweep(obj,28,[(-.319,.726,'casing'),(-.366,.886,'casing'),(-.255,1,'compound'),
                      (.247,1,'shoulder'),(.352,.94,'casing'),(.37,.85,'bead'),(.331,.729,None)])
    obj.build()


def barrel(model,fine):
    obj=model.part('02  •  Inner barrel and diamond cut lip',TURNING)
    if fine:
        sweep(obj,48,[
            (-.358,.743,'barrel'),(-.313,.723,'barrel'),(.304,.723,'edge'),
            (.324,.748,'cut'),(.348,.758,'alloy'),(.369,.743,'edge'),(.372,.72,'cut'),
            (.361,.707,'recess'),(.339,.699,'edge'),(.329,.659,'barrel'),
            (-.30,.658,'recess'),(-.355,.686,'edge'),(-.358,.743,None)])
    else:
        sweep(obj,28,[(.325,.758,'cut'),(.37,.72,'alloy'),(.33,.657,'barrel'),
                      (-.31,.655,'recess'),(-.344,.752,None)])
    # Dark recessed hub carrier closes the view through the wheel well.
    obj.face([radial(-.299,.663,TAU*i/(40 if fine else 24)) for i in range(40 if fine else 24)],
             'recess',(1,0,0))
    obj.build()


def disc(model,fine):
    obj=model.part('03  •  Vented rotor and centre hat',TREAD)
    if fine:
        sweep(obj,40,[(-.028,.244,'hat'),(-.028,.578,'barrel'),(-.002,.591,'barrel'),
                      (.058,.591,'nickel'),(.066,.565,None),(.066,.312,'edge'),
                      (.079,.283,'hat'),(.103,.261,'hat'),(.103,.172,None)])
        # Recesses interrupt the turned ring. The faces around each
        # opening share their outer and inner rims with the adjacent bands.
        for i in range(40):
            a=i*TAU/40;b=(i+1)*TAU/40
            ring=[radial(.066,r,t) for r,t in [(.312,a),(.565,a),(.565,b),(.312,b)]]
            if i%2:
                obj.face(ring,'face',(1,0,0))
                continue
            def slot(x):
                return [radial(x,r,a+t) for r,t in [(.353,.027),(.523,.085),(.528,.113),(.358,.061)]]
            edge=slot(.066)
            deep=slot(.051)
            for k in range(4):
                j=(k+1)%4
                obj.face([ring[k],ring[j],edge[j],edge[k]],'face',(1,0,0))
                obj.face([edge[k],edge[j],deep[j],deep[k]],'slot')
            obj.face(deep,'slot',(1,0,0))
    else:
        sweep(obj,24,[(-.021,.572,'barrel'),(.06,.584,'face'),(.064,.247,'hat'),(.10,.163,None)])
    obj.build()


def brake(model,fine):
    # The brake is bolted to the upright, behind the rim and in front of
    # the vented disc. It follows steering and stays still as the rotor spins.
    obj=model.part('04  •  Fixed four-piston caliper',CALIPER)
    def arc(x0,x1,r0,r1,t0,t1,n,mats):
        for i in range(n):
            a=t0+(t1-t0)*i/n;b=t0+(t1-t0)*(i+1)/n
            for j,((x,r),(w,u)) in enumerate(zip(
                    [(x1,r0),(x0,r0),(x0,r1),(x1,r1)],
                    [(x0,r0),(x0,r1),(x1,r1),(x1,r0)])):
                obj.face([radial(x,r,a),radial(x,r,b),radial(w,u,b),radial(w,u,a)],mats[j])
        for t,d in [(t0,-1),(t1,1)]:
            obj.face([radial(x,r,t) for x,r in [(x1,r0),(x0,r0),(x0,r1),(x1,r1)]],
                     mats[1],(0,-d*sin(t),d*cos(t)))
    mid=pi*.487
    arc(.094,.204,.373,.623,mid-.481,mid+.481,6 if fine else 3,
        ['piston','seal','piston','caliper'])
    if fine:
        arc(.205,.233,.443,.572,mid-.389,mid+.389,6,
            ['piston','piston','caliper','caliper'])
        for d in [-1,1]:
            arc(.205,.228,.401,.602,mid+d*.429-.029,mid+d*.429+.029,1,
                ['piston','seal','piston','piston'])
        for i in range(3):
            t=mid-.17+i*.117
            arc(.2337,.236,.478,.544,t,t+.067,1,['mark']*4)
        # The bridge wraps around the rim of the disc without clipping it.
        arc(-.108,.093,.602,.631,mid-.31,mid+.31,4,['piston','piston','caliper','piston'])
    else:
        for i in range(3):
            t=mid-.17+i*.117
            obj.face([radial(.213,r,a) for r,a in
                      [(.477,t),(.545,t),(.545,t+.067),(.477,t+.067)]],'mark',(1,0,0))
    obj.build()


def blade(obj,angle,rings,fine):
    """A radial spoke with a dark back, polished shoulder and central ridge."""
    last=None
    for radius,bend,half,face in rings:
        a=angle+bend
        deep=max(.254,face-.082)
        if fine:
            coords=[(-1,deep),(-1,face-.028),(-.79,face-.007),(-.18,face),
                    (.82,face-.009),(1,face-.032),(1,deep)]
            slots=['undercut','edge','cut','alloy','edge','satin','recess']
        else:
            coords=[(-1,deep),(-.90,face),(1,face-.012),(1,deep)]
            slots=['satin','alloy','edge']
        points=[radial(x,radius,a+t*half) for t,x in coords]
        if last is not None:
            for i,slot in enumerate(slots):
                j=(i+1)%len(points)
                # The cross section is clockwise in outward and angular
                # coordinates. Keep bevels sharp across the material breaks.
                dx=coords[j][1]-coords[i][1]
                dh=radius*(coords[j][0]-coords[i][0])*half
                obj.face([last[i],last[j],points[j],points[i]],slot,(dh,dx*sin(a),-dx*cos(a)))
        last=points


def design(key,folder,fine):
    name=key if fine else key+'Road'
    model=Model(name,(0,0,0),PALETTE,folder)
    obj=model.part('05  •  '+key+' forged spokes',TURNING)
    n={'Five':5,'Petal':6,'Turbine':11,'Split':7}[key]
    for i in range(n):
        t=TAU*i/n
        if key=='Five':
            # Five stepped, broad blades. Each outside shoulder is milled.
            band=[(.132,.00,.381,.318),(.248,-.007,.333,.354),(.536,-.061,.138,.397),
                  (.632,-.063,.164,.361),(.692,-.060,.225,.348)]
            blade(obj,t,band if fine else band[::2],fine)
        elif key=='Petal':
            # Paired arms leave a tapered lens-shaped opening.
            for k in [-1,1]:
                band=[(.152,k*.192,.157,.323),(.295,k*.194,.109,.358),
                      (.436,k*.268,.097,.394),(.573,k*.255,.071,.386),
                      (.69,k*.153,.117,.342)]
                blade(obj,t,band if fine else band[::2],fine)
        elif key=='Turbine':
            band=[(.151,-.037,.159,.336),(.295,.03,.127,.377),
                  (.499,.14,.105,.394),(.692,.289,.142,.348)]
            blade(obj,t,band if fine else [band[0],band[2],band[3]],fine)
        else:
            # A pair of sharply diverging swept limbs.
            for k in [-1,1]:
                band=[(.139,k*.164,.155,.321),(.299,k*.099,.087,.365),
                      (.434,k*.109,.066,.395),(.689,k*.242,.067,.362)]
                blade(obj,t,band if fine else [band[0],band[2],band[3]],fine)
    obj.build()
    model.meta={'pattern':key,'spokes':n}
    return model


def center(model,fine):
    obj=model.part('06  •  Hub and five lug seats',TURNING)
    n=28 if fine else 14
    sweep(obj,n,[(.024,.162,'hat'),(.293,.184,'satin'),(.346,.196,'edge'),
                 (.361,.164,'alloy'),(.373,.087,'cut'),(.385,.074,None)])
    obj.face([radial(.385,.074,i*TAU/n) for i in range(n)],'cap',(1,0,0))
    if fine:
        for i in range(5):
            t=TAU*(i+.5)/5
            y=.128*cos(t);z=.128*sin(t)
            def bolt(r,x,k):
                return x,y+r*cos(t+k),z+r*sin(t+k)
            for j in range(8):
                a=j*TAU/8;b=(j+1)*TAU/8
                for (x,r,m),(u,s) in [((.360,.036,'edge'),(.374,.033)),
                                      ((.374,.033,'recess'),(.376,.021)),
                                      ((.376,.021,'satin'),(.387,.018))]:
                    obj.face([bolt(r,x,a),bolt(r,x,b),bolt(s,u,b),bolt(s,u,a)],m)
            obj.face([bolt(.018,.387,j*TAU/8) for j in range(8)],'nickel',(1,0,0))
        # The local wheel works uses a brass double chevron.
        for d in [-.025,.015]:
            for s in [-1,1]:
                obj.face([(.388,d+.013,0),(.388,d-.018,s*.043),
                          (.388,d-.002,s*.043),(.388,d+.029,0)],'badge',(1,0,0))
    obj.build()


def relief(model):
    """Cast a moulded sidewall. Bake the same raised lettering in angular
    coordinates so it can be mip-filtered without another layer of faces."""
    text_meshes=[]
    for label,centre,height,spacing in [('BAYLINE',0,.061,1.35),('TOURING',pi,.06,1.32),
                                         ('GT',pi*.5,.055,1.24),('GT',-pi*.5,.055,1.24)]:
        data=bpy.data.curves.new('Type • '+label,'FONT')
        data.body=label
        data.align_x='CENTER';data.align_y='CENTER'
        data.space_character=spacing
        data.extrude=.028
        data.bevel_depth=.014
        data.bevel_resolution=1
        data.resolution_u=4
        tmp=bpy.data.objects.new('Sidewall press',data)
        model.collection.objects.link(tmp)
        bpy.context.view_layer.update()
        mesh=bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp,do_unlink=True)
        bpy.data.curves.remove(data)
        scale=height/(max(p.co.y for p in mesh.vertices)-min(p.co.y for p in mesh.vertices))
        for v in mesh.vertices:
            u,h,z=v.co
            r=.867+h*scale
            x=.371-.056*max(.878-r,0)-.258*max(r-.878,0)
            v.co=xyz(radial(x+z*scale,r,centre-u*scale/.867))
        mesh.update()
        text_meshes.append(mesh)
    pts=[];faces=[]
    for mesh in text_meshes:
        base=len(pts)
        pts.extend(tuple(p.co) for p in mesh.vertices)
        mesh.calc_loop_triangles()
        faces.extend(tuple(base+i for i in f.vertices) for f in mesh.loop_triangles)
        bpy.data.meshes.remove(mesh)
    mesh=bpy.data.meshes.new('Raised letters')
    mesh.from_pydata(pts,[],faces)
    mesh.materials.append(material('Corner / stamp','#2d3136'))
    mesh.update()
    obj=node('07  •  Moulded sidewall lettering',model.collection,data=mesh)
    obj['joint']=TREAD
    tree=BVHTree.FromPolygons(pts,faces,all_triangles=True)
    packed=bytearray(1024*40//4)
    for i in range(1024):
        for j in range(40):
            n=0
            for p,q in [(.24,.25),(.75,.25),(.24,.75),(.75,.75)]:
                a=pi-TAU*(i+p)/1024
                r=.767+(j+q)*.005
                hit=tree.ray_cast(Vector(xyz(radial(.46,r,a))),(-1,0,0),.16)[0]
                n+=hit is not None
            packed[j*256+i//4]|=round(.75*n)<<((i%4)*2)
    model.meta['letters']=base64.b64encode(packed).decode()
    return obj


def spoke_intervals(rim):
    """Where does one period of the repeating blades cover the rotor?
    Save up to two circular intervals for each projected radius. Integrate
    these intervals over the shutter at runtime, including reverse travel."""
    mesh=rim.objects[0].data
    mesh.calc_loop_triangles()
    tree=BVHTree.FromPolygons([p.co for p in mesh.vertices],
                              [t.vertices for t in mesh.loop_triangles],all_triangles=True)
    samples=256
    advance=TAU/rim.meta['spokes']
    phase=.25 if rim.key=='Turbine' else .5
    shift=[(cos(advance*(i/samples-phase)),sin(advance*(i/samples-phase))) for i in range(samples)]
    values=bytearray()
    for k in range(192):
        r=(k+.5)/256
        occupied=[tree.ray_cast((.78,-r*s,r*c),(-1,0,0),1.1)[0] is not None for c,s in shift]
        if all(occupied):
            runs=[(.5,1.)]
        else:
            runs=[]
            for j,present in enumerate(occupied):
                if not present or occupied[j-1]:continue
                n=1
                while occupied[(j+n)%samples]:n+=1
                runs.append((((j+n*.5-.5)/samples)%1,n/samples))
        runs.sort()
        if rim.key in ('Petal','Split') and len(runs)==1:
            mid,width=runs[0]
            runs=[(mid-width*.25,width*.5),(mid+width*.25,width*.5)]
        if len(runs)>2:
            runs=sorted(sorted(runs,key=lambda u:-u[1])[:2])
        for mid,width in (runs+[(.5,0),(.5,0)])[:2]:
            values.extend([round(255*(mid%1)),round(255*width)])
    rim.meta['arcs']=base64.b64encode(values).decode()


def spin_average(shared,rim,row):
    """Sample the metal visible through a whole turn at 192 radii.
    Store spoke light, background light and foreground coverage independently.
    The caliper does not rotate and gets shaded at its own projection."""
    verts=[];polys=[];colors=[]
    for obj in shared.objects+rim.objects:
        if obj['joint']==CALIPER:continue
        mesh=obj.data
        mesh.calc_loop_triangles()
        offset=len(verts)
        verts.extend(tuple(p.co) for p in mesh.vertices)
        for tri in mesh.loop_triangles:
            polys.append(tuple(offset+i for i in tri.vertices))
            col=mesh.materials[tri.material_index].name.split(' / ',1)[1]
            color=bytes.fromhex(PALETTE[col][1:])
            colors.append(sum(color)/3)
    tree=BVHTree.FromPolygons(verts,polys,all_triangles=True)
    samples=256
    values=bytearray()
    for k in range(192):
        front=rear=count=0
        r=(k+.5)/256
        for i in range(samples):
            a=TAU*(i+.5)/samples
            start=xyz(radial(.78,r,a))
            hit,n,f,_=tree.ray_cast(start,(-1,0,0),1.4)
            if hit is None:continue
            light=colors[f]*(.66+.34*abs(n.x))
            if hit.x>.238:
                front+=light
                count+=1
            else:
                rear+=light
        values.extend(round(v/samples) for v in (front,rear,count*255))
    rim.meta['row']=row
    rim.meta['sweep']=base64.b64encode(values).decode()


def build_library(folder):
    models=[]
    for fine in (True,False):
        shared=Model('Corner' if fine else 'CornerRoad',(0,0,0),PALETTE,folder)
        tyre(shared,fine)
        barrel(shared,fine)
        disc(shared,fine)
        brake(shared,fine)
        center(shared,fine)
        shared.meta={'spin':[TREAD,TURNING],'upright':CALIPER,'radius':1}
        models.append(shared)
        for name in PATTERNS:
            models.append(design(name,folder,fine))
    for i,unit in enumerate(models[1:5]):
        spin_average(models[0],unit,i)
        spoke_intervals(unit)
    letters=relief(models[0])
    export(models,'studio-wheels.js')
    models[0].objects.append(letters)
    return {model.key:model for model in models}


# The inspection stand below uses Blender axes. Only the ten library
# meshes above are exported. Linked instances retain their local pivots.
def finish(models):
    metallic={'satin':.91,'recess':.42,'barrel':.79,'edge':.86,'alloy':.84,
              'cut':.96,'face':.75,'nickel':.88,'hat':.72,'caliper':.23,
              'slot':.39,'piston':.28,'badge':.89,'undercut':.85}
    for model in models.values():
        for obj in model.objects:
            mesh=obj.data
            mesh.set_sharp_from_angle(angle=radians(48))
            neighbors={}
            for poly in mesh.polygons:
                for key in poly.edge_keys:
                    neighbors.setdefault(key,set()).add(poly.material_index)
            for edge in mesh.edges:
                if len(neighbors.get(edge.key,()))>1:
                    edge.use_edge_sharp=True
            for m in mesh.materials:
                name=m.name.split(' / ',1)[1]
                p=m.node_tree.nodes.get('Principled BSDF').inputs
                p['Metallic'].default_value=metallic.get(name,0)
                p['Roughness'].default_value={'cut':.17,'face':.38,'caliper':.215,
                    'nickel':.24,'barrel':.34,'cap':.28,'badge':.23}.get(name,
                        .291 if name in metallic else .562)
                if name in ('compound','sipe','shoulder','casing','channel','bead','stamp'):
                    p['Specular IOR Level'].default_value=.29
                    p['Roughness'].default_value=.76 if name=='compound' else .645
                if name in ('alloy','caliper','cap','badge'):
                    p['Coat Weight'].default_value=.37
                    p['Coat Roughness'].default_value=.14


def node(name,folder,coords=(0,0,0),parent=None,data=None):
    ob=bpy.data.objects.new(name,data)
    folder.objects.link(ob)
    ob.parent=parent
    ob.location=coords
    if data is None:
        ob.empty_display_type='PLAIN_AXES';ob.empty_display_size=.25
    return ob


def stand(models,pattern,i,scene):
    collection=bpy.data.collections.new('Stand %02d  •  %s'%(i+1,pattern))
    scene.collection.children.link(collection)
    y=(i-1.5)*2.38
    carrier=node(pattern+'  /  steering',collection,(0,y,1.211))
    spin=node(pattern+'  /  axle',collection,parent=carrier)
    for unit in (models['Corner'],models[pattern]):
        for original in unit.objects:
            clone=original.copy()
            clone.name=pattern+'  /  '+original.name
            collection.objects.link(clone)
            clone.parent=carrier if original['joint']==CALIPER else spin
    for frame,bend in [(1,.24),(35,-.102),(72,-.37),(109,-.102),(145,.24)]:
        carrier.rotation_euler.z=bend
        carrier.keyframe_insert(data_path='rotation_euler',index=2,frame=frame)
    for frame,angle in [(1,0),(145,-TAU)]:
        spin.rotation_euler.x=angle
        spin.keyframe_insert(data_path='rotation_euler',index=0,frame=frame)
    for f in spin.animation_data.action.fcurves:
        for k in f.keyframe_points:k.interpolation='LINEAR'


def decorate(scene):
    room=bpy.data.collections.new('Gallery  /  cast concrete and bronze')
    scene.collection.children.link(room)
    lights=bpy.data.collections.new('Softboxes')
    scene.collection.children.link(lights)

    def coat(name,color,rough,metal=0):
        m=material('Gallery / '+name,color)
        p=m.node_tree.nodes.get('Principled BSDF').inputs
        p['Roughness'].default_value=rough
        p['Metallic'].default_value=metal
        return m

    stone=coat('Terrazzo','#3e464e',.237,.15)
    plaster=coat('Midnight blue','#17212c',.56)
    brass=coat('Polished brass','#d9a96a',.26,.72)
    enamel=coat('Eggshell','#eae1cf',.41)
    riser=coat('Blued steel','#293340',.31,.37)
    charcoal=coat('Grooves','#080e17',.62)

    def box(name,loc,dims,m,radius=.015):
        bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
        o=bpy.context.object
        o.name=name;o.dimensions=dims
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        for c in list(o.users_collection):c.objects.unlink(o)
        room.objects.link(o);o.data.materials.append(m)
        if radius:
            b=o.modifiers.new('Rolled edge','BEVEL');b.width=radius;b.segments=3
        return o

    def label(text,at,size,m):
        data=bpy.data.curves.new(text,'FONT')
        data.size=size;data.body=text;data.align_x='CENTER';data.align_y='CENTER'
        data.extrude=.0025;data.space_character=1.21
        data.materials.append(m)
        obj=node(text,room,at,data=data)
        obj.rotation_euler=(pi/2,0,pi/2)

    box('Polished floor',(0,0,-.081),(35,45,.162),stone)
    box('Wall',(-1.64,0,3),(.16,22,6),plaster)
    box('Recess',(-1.55,0,.15),(.04,22,.30),charcoal)
    for n in range(-4,5):
        box('Control joint',(-1.554,n*2.38,3.36),(.012,.018,6.09),charcoal,.003)
    for i,name in enumerate(PATTERNS):
        y=(i-1.5)*2.38
        box('Plinth • '+name,(0,y,.104),(1.5,2.26,.208),riser,.034)
        box('Brass toe',(0,y,.027),(1.53,2.20,.018),brass,.008)
        label('%02d    %s'%(i+1,name.upper()),(.755,y,.119),.077,enamel)
    box('Studio title',(-1.519,0,2.976),(.095,4.71,.498),plaster,.009)
    label('BAYLINE    /    WHEEL WORKS',(-1.46,0,2.99),.238,enamel)
    for d in [-1,1]:
        box('Inlay',(-1.51,d*3.76,2.976),(.044,2.54,.029),brass,.009)

    def aim(ob,at):
        ob.rotation_euler=(Vector(at)-ob.location).to_track_quat('-Z','Y').to_euler()

    def soft(name,loc,at,energy,w,h,color):
        data=bpy.data.lights.new(name,'AREA')
        data.shape='RECTANGLE';data.size=w;data.size_y=h
        data.energy=energy;data.color=color
        ob=node(name,lights,loc,data=data)
        aim(ob,at)
    soft('Warm rake',(2.29,-6.4,3.42),(0,-.62,1.04),1190,1.5,5.2,(1,.82,.64))
    soft('Window',(2.9,5.1,4.62),(0,1.3,1.05),1260,3.7,3.62,(.69,.82,1))
    soft('Strip',(-.54,0,3.75),(.5,0,1.25),1130,9.9,.55,(.71,.84,1))
    soft('Veil',(5,0,3.36),(0,0,1.2),429,5.14,1.25,(1,.96,.89))
    soft('Kicker',(3.4,4.5,.76),(0,0,1.0),250,1.03,1.46,(1,.67,.40))

    cam=node('Wheel gallery',room,(17.7,0,4.05),data=bpy.data.cameras.new('Gallery • 60 mm'))
    cam.data.lens=60
    aim(cam,(0,0,1.465));scene.camera=cam
    for i,name in enumerate(PATTERNS):
        y=(i-1.5)*2.38
        cam=node(name+'  •  inspection',room,(4.26,y-1.025,1.63),
                 data=bpy.data.cameras.new(name+' • 61 mm'))
        cam.data.lens=61
        aim(cam,(0,y,1.236))


def build():
    clear()
    scene=bpy.context.scene
    folder=bpy.data.collections.new('Source  /  wheels in tire radii')
    scene.collection.children.link(folder)
    models=build_library(folder)
    finish(models)
    for i,name in enumerate(PATTERNS):
        stand(models,name,i,scene)
    folder.hide_render=folder.hide_viewport=True
    decorate(scene)
    scene.world=bpy.data.worlds.new('Soft daylight')
    scene.world.color=(.17,.21,.255)
    scene.frame_start=1;scene.frame_end=144
    scene.render.fps=24
    scene.frame_set(1)
    scene.render.resolution_x=2048;scene.render.resolution_y=720
    scene.render.resolution_percentage=100
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.max_bounces=5
    scene.cycles.use_denoising=True
    scene.view_settings.look='AgX - Medium High Contrast'
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=10
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-wheelshop.blend'),compress=True)


if __name__=='__main__':
    build()
