"""A miniature film lot. Dimensions are metres in native Blender axes."""
import bpy,bmesh,os,sys
from pathlib import Path
from mathutils import Vector,Matrix,Euler
from math import pi,cos,sin,sqrt,radians,atan2,exp,tau
from functools import lru_cache

ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'scripts/blender'))
from studio import linear
from supper import key,ticket,bowl,tin,chair,projector,colors,model

FPS=12
SC=None
SET=None
BASE=None
TIMES=[]
T=Vector
P=pi
R=radians
f=lambda t:round(t*FPS)+1
floor=lambda a,b,t:a+(b-a)*t
def xy(pos):
    return T([float(v) for v in pos])
def factory():
    global SC
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SC=bpy.context.scene
    SC.name='Supper Service  •  First print'
    SC.render.engine='CYCLES'
    SC.cycles.samples=10
    SC.cycles.use_denoising=True
    try:
        SC.cycles.denoiser='OPENIMAGEDENOISE'
    except TypeError:
        # Some distributions ship a CPU-only Cycles build without OIDN.
        SC.cycles.use_denoising=False
    SC.cycles.use_adaptive_sampling=False
    SC.cycles.max_bounces=3
    SC.cycles.diffuse_bounces=2
    SC.cycles.glossy_bounces=2
    SC.cycles.transmission_bounces=2
    SC.cycles.sample_clamp_indirect=2
    SC.cycles.blur_glossy=1
    SC.cycles.caustics_reflective=False
    SC.cycles.caustics_refractive=False
    SC.cycles.use_animated_seed=False
    SC.render.use_persistent_data=True
    SC.render.fps=FPS
    SC.frame_end=62*FPS
    SC.render.resolution_x=1280
    SC.render.resolution_y=720
    SC.render.resolution_percentage=100
    SC.render.image_settings.file_format='PNG'
    SC.render.image_settings.color_mode='RGB'
    SC.render.image_settings.compression=20
    SC.view_settings.view_transform='AgX'
    SC.view_settings.look='AgX - Medium High Contrast'
    SC.world=bpy.data.worlds.new('Dusk')
    SC.world.use_nodes=True
    bg=SC.world.node_tree.nodes['Background']
    bg.inputs[0].default_value=linear('#c4d5ed')
    bg.inputs[1].default_value=.38

def lot(name):
    global SET,BASE
    SET=bpy.data.collections.new(name)
    SC.collection.children.link(SET)
    BASE=empty(name+'   •   Set position',par=False,pos=((len(SC.collection.children)-1)*220,0,0))
    return BASE

def place(name,data=None,pos=(0,0,0),rot=(0,0,0),par=None):
    o=bpy.data.objects.new(name,data)
    SET.objects.link(o)
    if par is not False:o.parent=par if par is not None else BASE
    o.location=pos
    o.rotation_euler=rot
    return o
def empty(name,par=None,pos=(0,0,0),rot=(0,0,0)):
    a=place(name,None,pos,rot,par)
    a.empty_display_type='PLAIN_AXES'
    a.empty_display_size=.13
    return a

@lru_cache(None)
def material(name,metal=0,shine=.58,glow=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=linear(name)
    m.use_nodes=True
    bs=m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value=m.diffuse_color
    bs.inputs['Roughness'].default_value=shine
    bs.inputs['Metallic'].default_value=metal
    if glow:
        bs.inputs['Emission Color'].default_value=m.diffuse_color
        bs.inputs['Emission Strength'].default_value=glow
    return m

def make(name,bm,mat,loc,rot,parent,bevel=0,smooth=False):
    me=bpy.data.meshes.new(name)
    if bevel:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=3,profile=.5,affect='EDGES')
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material(mat) if isinstance(mat,str) else mat)
    o=place(name,me,loc,rot,parent)
    if smooth:
        for po in me.polygons:po.use_smooth=True
    if bevel:
        for po in me.polygons:po.use_smooth=True
        mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
        mod.keep_sharp=True
    return o
def box(name,loc,dims,mat,rad=0,rot=(0,0,0),parent=None):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=T(dims),verts=bm.verts[:])
    return make(name,bm,mat,loc,rot,parent,min(rad,min(dims)*.49))
def ball(name,loc,dims,mat,rot=(0,0,0),parent=None,n=20):
    bm=bmesh.new()
    bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=max(6,n//2),radius=1)
    bmesh.ops.scale(bm,vec=T(dims),verts=bm.verts[:])
    return make(name,bm,mat,loc,rot,parent,0,True)
def cyl(name,loc,r,h,mat,rad=0,rot=(0,0,0),parent=None,n=32,taper=1):
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r*taper,depth=h)
    return make(name,bm,mat,loc,rot,parent,min(rad,h*.45,r*.19))
def rod(name,a,b,r,mat,parent=None,taper=1,n=12):
    a,b=xy(a),xy(b)
    return cyl(name,(a+b)/2,r,(a-b).length,mat,0,(b-a).to_track_quat('Z','Y').to_euler(),parent,n,taper)
def line(name,pts,r,mat,parent=None,loop=False,res=3):
    cu=bpy.data.curves.new(name,'CURVE')
    cu.dimensions='3D'
    cu.bevel_depth=r
    cu.bevel_resolution=res
    cu.use_fill_caps=True
    cu.resolution_u=4
    path=cu.splines.new('BEZIER')
    path.bezier_points.add(len(pts)-1)
    for p,v in zip(path.bezier_points,pts):
        p.co=v
        p.handle_left_type=p.handle_right_type='AUTO'
    path.use_cyclic_u=loop
    cu.materials.append(material(mat) if isinstance(mat,str) else mat)
    return place(name,cu,par=parent)
def ring(name,loc,r,width,mat,rot=(0,0,0),parent=None):
    obj=line(name,[(r*cos(i*tau/16),r*sin(i*tau/16),0) for i in range(16)],width,mat,parent,True)
    obj.location=loc
    obj.rotation_euler=rot
    return obj
def poly(name,pts,mat,parent=None):
    me=bpy.data.meshes.new(name)
    me.from_pydata(pts,[],[list(range(len(pts)))])
    me.materials.append(material(mat) if isinstance(mat,str) else mat)
    return place(name,me,par=parent)
def keyframe(o,prop,frame,value):
    setattr(o,prop,value)
    if not o.keyframe_insert(data_path=prop,frame=f(frame)):raise ValueError(prop)
def move(o,t,pos=None,rot=None,scale=None):
    if pos is not None:keyframe(o,'location',t,pos)
    if rot is not None:keyframe(o,'rotation_euler',t,rot)
    if scale is not None:keyframe(o,'scale',t,scale)
    return o
def linear_keys(o):
    for curve in o.animation_data.action.fcurves:
        for k in curve.keyframe_points:k.interpolation='LINEAR'

@lru_cache(None)
def font(name):
    family='Liberation'+name+'.ttf'
    file=Path(os.getenv('FILM_FONT','/usr/share/fonts/truetype/liberation'))/family
    return bpy.data.fonts.load(str(file))

def lettering(text,pos,width,mat,face='Serif-BoldItalic',rot=(0,0,0),parent=None,sp=1,deep=.00025):
    # Convert titles to outlines, so the saved film doesn't need system fonts.
    c=bpy.data.curves.new('Type','FONT')
    c.body=text
    c.font=font(face)
    c.align_x='CENTER'
    c.align_y='CENTER'
    c.space_character=sp
    c.resolution_u=7
    c.extrude=0
    obj=place(text,c,par=parent)
    bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(obj)
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(c)
    w=max(v.co.x for v in me.vertices)-min(v.co.x for v in me.vertices)
    me.transform(Matrix.Scale(width/max(w,.0001),4))
    me.materials.append(material(mat) if isinstance(mat,str) else mat)
    obj=place(text,me,pos,rot,parent)
    if deep:
        mod=obj.modifiers.new('Raised letters','SOLIDIFY')
        mod.thickness=deep
        mod.offset=0
    return obj

def orient(loc,aim):
    return (xy(aim)-xy(loc)).to_track_quat('-Z','Y').to_euler()
def lamp(name,loc,aim,power,size,color,par=None,typ='AREA'):
    data=bpy.data.lights.new(name,typ)
    data.energy=power
    data.color=linear(color)[:3]
    if typ=='AREA':
        data.shape='DISK'
        data.size=size
        data.spread=R(150)
    else:data.shadow_soft_size=size
    return place(name,data,loc,orient(loc,aim),par)
def camera(name,t,path,mm=50,dof=4.0):
    data=bpy.data.cameras.new(name)
    data.lens=mm
    data.clip_start=.005
    data.clip_end=180
    data.dof.use_dof=bool(dof)
    data.dof.aperture_fstop=dof or 4
    data.dof.aperture_blades=8
    cam=place(name,data)
    last=None
    for row in path:
        time,pos,aim=row[:3]
        rot=orient(pos,aim)
        if last:rot.make_compatible(last)
        last=rot
        move(cam,time,pos,rot)
        distance=(xy(pos)-xy(aim if len(row)<4 else row[3])).length
        keyframe(data.dof,'focus_distance',time,distance)
    marker=SC.timeline_markers.new(name,frame=f(t))
    marker.camera=cam
    TIMES.append((f(t),SET,cam))
    if not SC.camera:SC.camera=cam
    return cam

@lru_cache(None)
def propdata(name):
    lib=bpy.data.collections.new('Stock • '+name)
    from studio import Model
    m=Model(name,(0,0,0),colors,lib)
    if name=='projector':projector(m)
    else:
        part=m.part('Traveling kit • '+name)
        dict(key=key,chair=chair,tin=tin,bowl=bowl,ticket=ticket)[name](part)
        part.build()
    for ob in m.objects:
        for poly in ob.data.polygons:poly.use_smooth=False
    return [ob.data for ob in m.objects]
def prop(name,loc,rot=(0,0,0),scale=1,parent=None):
    origin=empty(name,parent,loc,rot)
    origin.scale=(scale,)*3
    for me in propdata(name):
        place(name,me,par=origin)
    return origin
def sampleframes(path,frames):
    path=Path(path)
    path.mkdir(exist_ok=True,parents=True)
    SC.render.threads_mode='FIXED'
    SC.render.threads=int(os.getenv('THREADS',3))
    SC.render.resolution_percentage=int(os.getenv('SIZE',50))
    SC.cycles.use_denoising=not os.getenv('RAW')
    SC.cycles.samples=int(os.getenv('SAMPLES',5))
    for frame in frames:
        target=path/('%04d.png'%frame)
        if os.getenv('RESUME') and target.exists():continue
        _,stage,cam=max((item for item in TIMES if item[0]<=frame),key=lambda item:item[0])
        for c in SC.collection.children:c.hide_render=c!=stage
        SC.frame_set(frame)
        SC.camera=cam
        SC.render.filepath=str(target)
        print('Rendering shot',frame,cam.name,flush=True)
        bpy.ops.render.render(write_still=True)
    for c in SC.collection.children:c.hide_render=False
