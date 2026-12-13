"""Bayline arboretum. Seven original canopy forms and six understory groups."""
import math
import os
import sys
import random
from pathlib import Path

import bpy
from mathutils import Vector as V
sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, clear, export, xyz, game
from boughs import LAYERS, skyline, twig, stamp, packed, preview, leaf_panel
import rind

sin,cos,TAU=math.sin,math.cos,math.tau
UP=V((0,1,0))
COLORS=dict(bark='#76583e',root='#634f40',barkLight='#a48764',scar='#98764a',
            needle='#40714c',branch='#668944',cypress='#748d4e',frond='#60903c',
            fan='#77933a',fern='#4e8e47',reed='#959c49',grass='#859842',bloom='#598039',
            stem='#987658',scarGold='#926438',fruit='#65703a',fruitGold='#a98735',
            dryFan='#817442',straw='#978154',midrib='#948143',
            spear='#7fa33c',spearFan='#7f9939',spray='#61854e',button='#508345',
            lace='#97a783',oats='#95a652',vine='#63853d')
TREES={
    'fir':(6.2,'#45724e'),'slash':(8.8,'#587c48'),'oak':(12.6,'#618342'),
    'mangrove':(13.2,'#568442'),'swamp':(8.3,'#718948'),
    'sabal':(10.1,'#62863d'),'palm':(10.8,'#6f943f')
}


def out(a):
    return V((cos(a),0,sin(a)))


def limb(p,path,width,key='bark',sides=5):
    if sides>=4:
        rind.record(p,path,sides)
    p.pipe(path,width,key,sides,caps=False)


def card(p,a,b,width,across,leaf,taper=1):
    # Projection masks and Blender share a lower-left to upper-left winding.
    path=(b-a).normalized()
    axis=V(across)
    axis-=path*axis.dot(path)
    if axis.length<.001:
        axis=path.orthogonal()
    across=axis.normalized()*width*.5
    p.face([a-across,a+across,b+across*taper,b-across*taper],leaf)


def tuft(p,point,end,spread,angle,key,full):
    # Cross the first two sprays at their petiole. Vary the third's angle
    # and reach so the three tips do not read as a single intersection.
    axis=out(angle+TAU/4)
    lift=.251+.194*cos(angle*11)
    card(p,point,end,spread,axis+UP*lift,key)
    card(p,point,end+axis*(.157*spread),spread*.833,UP+axis*.21,key)
    if full:
        turn=.273*sin(angle*7.3)
        card(p,point,end+UP*.191-axis*(.144*spread),spread*.797,
             axis-UP*.76+out(angle)*turn,key)


def pendant(p,start,step,length):
    """Pale Spanish moss hanging from the live oaks and swamp cypresses."""
    axis=out(step)
    side=out(step+.25*TAU)
    def path(t):
        return -UP*(t*length)+axis*(.183*t-.149*t*t)+side*(.067*sin(t*4.7))
    bow(p,'lace',start,path,side,.696+.207*sin(3.5*step),3,twist=.216)


def band(p,slot,row,count,col,cols,tint=None):
    """One UV sub-rectangle on a curved leaf, shared across the clump."""
    name=f'{tint or slot}.{row}-{count}.{col}-{cols}'
    meta=p.model.meta.setdefault('panels',{})
    if name not in meta:
        meta[name]=[slot,col/cols,row/count,(col+1)/cols,(row+1)/count]
        p.model.palette[name]=p.model.palette[tint or slot]
    return name


def bow(p,slot,origin,path,across,width,segments=4,fold=.0,twist=.0,tint=None):
    # Build the petiole and the blade along the same centreline. A
    # folded blade has two webs with a continuous ridge down the middle.
    cols=2 if fold else 1
    last=None
    for j in range(segments+1):
        t=j/segments
        hinge=path(t)
        side=(across+UP*twist*(t-.28)).normalized()
        current=[]
        for k in range(cols+1):
            x=k/cols-.5
            edge=origin+hinge+side*(width*x)
            if cols==2:
                edge-=UP*abs(2*x)*fold*(.28+.72*sin(math.pi*t))
            current.append(edge)
        if last:
            for k in range(cols):
                key=band(p,slot,j-1,segments,k,cols,tint)
                p.face([last[k],last[k+1],current[k+1],current[k]],key)
        last=current


def coastal(p,rng,sabal,full):
    h=7.61
    slant=out(.22)*(.58 if sabal else .975)

    def trunk(y):
        return UP*y+slant*(max(y,0)/h)**1.9

    # A single continuous surface. Set old leaf scars into the stem
    # profile instead of floating a second stack of bark cylinders.
    ys=([-.76,-.08,.12,.34,.82,1.45,2.62,3.9,5.52,6.91,7.24,7.52,7.72,7.87]
        if full else [-.76,.29,2.47,5.32,7.82])
    count=10 if full else 5
    rings=[]
    for y in ys:
        r=.214-.007*y+.126*math.exp(-max(0,y)*2.3)+.09*math.exp(-((y-7.53)*3)**2)
        if sabal:
            r*=1.15
        ring=[]
        for i in range(count):
            angle=TAU*i/count
            radius=r*(1+.044*cos(3*angle+.39*y)+.035*cos(5*angle+.17*y))
            ring.append(trunk(y+.036*cos(angle*2+.75*y))+out(angle-math.pi*.5)*radius)
        rings.append(ring)
    rind.record(p,[trunk(y) for y in ys],count)
    p.loft(rings,'stem',False)
    if full:
        for i in range(13 if sabal else 7):
            a=2.4*i
            y=6.46+i*.074 if sabal else 7.14+i*.081
            r=out(a)
            stem=trunk(y)
            x=stem+r*.17
            tip=stem+r*(.42+.126*cos(i*3))+UP*(.28+.093*sin(i))
            side=out(a+TAU*.25)
            p.face([x-side*.131,x+side*.131,tip+side*.044,tip-side*.053],'scar')
            p.face([x-side*.131,tip-side*.053,tip-UP*.094,x-UP*.072],'root')
        if not sabal:
            for j in range(7):
                a=j*2.4
                pos=trunk(7.53)+out(a)*(.295+.047*cos(6*a))-UP*(.277+.16*sin(a*7))
                p.oval(tuple(pos),(.096,.157,.096),'fruit' if j%3 else 'fruitGold',5,3,.25*sin(a))
    # The older fronds droop below the crown. Younger leaves rise in
    # a tight spiral and frame the spear at the top.
    total=25
    for j in range(total):
        f=(j+.5)/total
        a=j*2.39996+rng.uniform(-.092,.092)
        r,side=out(a),out(a+TAU*.25)
        origin=trunk(h-.28+.55*f)+r*.077
        length=(2.81 if sabal else 3.84)*(.89+.15*sin(f*math.pi)-.59*f**2)*rng.uniform(.89,1.13)
        height=(-1.78+4.26*f if sabal else -2.34+4.67*f)+rng.uniform(-.18,.17)
        lift=(.53 if sabal else 1.28)*(.68+.39*cos((f-.39)*3.9))
        lean=.134*sin(a+.62)+.12*cos(a*2.6)

        def path(t):
            s=t*(2-t) if not sabal else t*(1.24-.24*t)
            return r*length*s+UP*t*(height+4*lift*(1-t))+side*(lean*t*t)

        # Pick matching fronds from the same spiral in the middle
        # distance. Both versions share the attachment and the terminal tip.
        if not full and j%5 in (1,3):
            continue
        if full:
            limb(p,[origin,origin+path(.092),origin+path(.22)],
                 [.066,.042,.027],'scar' if j<5 else 'midrib',3)
        slot='fan' if sabal else 'frond'
        tint=('dryFan' if sabal else 'straw') if f<.128 else ('spearFan' if sabal else 'spear') if f>.758 else slot
        width=(1.94 if sabal else 1.57)*(.919+.113*cos(a*13))*(1 if full else 1.21)
        bow(p,slot,origin,path,side,width,4 if sabal and full else 6 if full else 3,
            .105 if sabal else .248,.74*sin(a*1.63),tint)


def tree(key,index):
    w,tint=TREES[key]
    pos=[(-22.51,0,2.95),(-15.7,0,-3.87),(-6.97,0,.45),
         (20.8,0,1.78),(13.43,0,-3.42),(.05,0,-4.25),(5.94,0,1.87)][index]
    palette={**COLORS,key:tint}
    if key=='mangrove':
        palette['button']='#51823f'
    elif key=='slash':
        palette['spray']='#61854e'
    m=Model(key,pos,palette)
    m.meta={'height':10,'width':w,'tint':tint}
    for lod in range(2):
        p=m.part('Fine canopy' if lod==0 else 'Grove canopy',lod)
        rng=random.Random(209+index)
        full=lod==0
        if key in ['fir','slash']:
            slash=key=='slash'
            drift=V((.303,0,.106)) if slash else V((.12,0,-.135))
            def trunk(y):
                return drift*(y/10)**2+UP*y
            hs=[-.67,.47,2.6,5.96,8.11,9.54] if full else [-.67,5.99,9.49]
            limb(p,[trunk(y) for y in hs],[.353,.238,.211,.145,.089,.032] if full else [.27,.164,.05],
                 'bark',7 if full else 4)
            if full:
                for j in range(5):
                    r=out(TAU*j/5)
                    limb(p,[trunk(.83),r*.25+UP*.19,r*.617-UP*.075],[.115,.164,.052],'root',4)
                for j in range(13):
                    y=1.41+j*.38
                    r=out(2.4*j)
                    q=trunk(y)
                    limb(p,[q,q+r*rng.uniform(.14,.47)+UP*.135],[.064,.019],'barkLight',3)
            # Use one set of branch stations at both distances.
            ink='spray' if slash else 'needle'
            for j in range(39):
                if not full and j%5 not in (0,3):
                    continue
                t=j/39
                rng=random.Random(19731+j+index*43)
                a=j*2.399+rng.uniform(-.206,.206)
                r=out(a)
                y=(5.18+3.89*t if slash else 2.62+6.35*t)+rng.uniform(-.104,.104)
                length=(3.44*(1-t**2)**.66 if slash else 2.73*(1-t*.845))*rng.uniform(.72,1.12)
                rise=(.69+.23*t if slash else -.43+1.25*t)+.21*cos(j*.49)
                base=trunk(y)
                tip=base+r*length+UP*rise
                mid=base.lerp(tip,.472)+UP*(-.252 if slash else -.128+.137*t)
                if full:
                    limb(p,[base,mid,tip],[.086*(1-t*.49),.039,.01],'bark',4)
                    for s in (-1,1):
                        end=mid+(tip-mid)*.847+out(a+s*1.22)*length*.363+UP*(.398+.133*sin(j))
                        tuft(p,mid,end,.692+.324*length,a+s*.82,ink,False)
                start=trunk(y) if not full else base.lerp(mid,.32)
                tuft(p,start,tip+UP*(.438+.099*cos(a)),(.786+length*.456)*(1 if full else 1.63),a,ink,full)
        elif key in ('oak','mangrove','swamp'):
            wet=key=='mangrove'
            cyp=key=='swamp'
            count=21 if cyp else 17
            spread=2.94 if cyp else 5.12 if wet else 4.79
            drift=out(.7)*(.184 if cyp else .72)
            def trunk(y):
                return UP*y+drift*(y*.145)**1.12 if y>0 else UP*y
            top=8.93 if cyp else 7.58
            steps=[-.71,.04,.88,2.71,5.1,top] if full else [-.71,2.78,top]
            radii=[.62,.473,.321,.246,.157,.077] if full else [.482,.282,.108]
            limb(p,[trunk(y) for y in steps],radii,'root',8 if full else 4)
            if full:
                for i in range(12 if wet or cyp else 6):
                    r=out(i*2.4)
                    if wet:
                        root=trunk(rng.uniform(2.3,4.65))
                        foot=r*rng.uniform(1.2,3.3)-UP*.325
                        limb(p,[root,root.lerp(foot,.54)+UP*.94,foot],[.15,.094,.042],'bark',5)
                    elif cyp:
                        y=rng.uniform(1.56,3.62)
                        limb(p,[trunk(y),r*.39+UP*.644,r*.686-UP*.104],[.126,.19,.151],'barkLight',4)
                    else:
                        limb(p,[trunk(1.04),r*.35+UP*.274,r*.921-UP*.143],[.163,.203,.08],'root',5)
            leaf='cypress' if cyp else 'button' if wet else 'branch'
            for j in range(count):
                if not full and j%3==1:
                    continue
                rng=random.Random(1431+j+index*53)
                t=j/count
                step=j*2.399+index
                r=out(step)
                length=spread*(1-t**1.48)**.78*rng.uniform(.64,1.11)
                h=3.18+t*5.2 if cyp else (1.62 if wet else 2.74)+t*3.82
                apex=trunk(h)
                tip=trunk(h*.94)+r*length+UP*(1.23 if cyp else 2.13+rng.uniform(-.55,.73))
                hinge=apex.lerp(tip,.56)+UP*(.63 if not wet else .28)
                start=apex if not full else hinge
                if full:
                    limb(p,[apex,apex.lerp(hinge,.47)+UP*.27,hinge,tip],[.159,.117,.091,.026],'bark',5)
                    for k in (-1,1):
                        v=step+k*.719
                        end=tip*.52+hinge*.48+out(v+k*.766)*(.57+.147*length)+UP*(.414+.24*sin(j*4.19))
                        limb(p,[hinge,end],[.069,.021],'barkLight',3)
                        tuft(p,hinge,end+UP*.472,1.614 if cyp else 2.341,v,leaf,True)
                        if (cyp and j%3!=1) or (not wet and j%4==0):
                            pendant(p,end,v,rng.uniform(.914,2.258))
                tuft(p,start,tip+UP*.658,(1.842 if cyp else 3.129)*(1 if full else 1.423),step,leaf,full)
                if full:
                    extension=tip+UP*(.943+.288*cos(step*4))+out(step)*.266
                    card(p,tip,extension,1.463 if cyp else 1.979,out(step+1.5),leaf)
        else:
            coastal(p,rng,key=='sabal',full)
        p.build()
    # Preserve the entire crown on the distance proxy, including
    # the tall shoot that extends above the ten-metre reference scale.
    vertices=m.objects[0].data.vertices
    w=m.meta['width']=max(w,round(max(abs(v.co.x) for v in vertices)*2+.15,3))
    limit=m.meta['top']=round(max(v.co.z for v in vertices)+.095,3)
    m.meta.setdefault('panels',{})[key]=skyline(m)
    p=m.part('Horizon crossing',2)
    for a in (0,math.pi*.5):
        card(p,V((0,0,0)),UP*limit,w,out(a),key)
    p.build()
    stamp(m)
    return m



def cypress_roots():
    """Groups of woody pneumatophores around the bald cypress stands."""
    m=Model('kneeBed',(15.53,0,6.7),dict(knee='#756048',base='#494633',moss='#606844',grain='#80664d',
                                          cap='#907459',side='#70583f'))
    m.meta={'height':2,'width':3.6,'tint':'#76573d'}
    for lod in range(2):
        p=m.part('Weathered knees' if not lod else 'Knee clump',lod)
        rng=random.Random(371)
        for i in range(5 if not lod else 4):
            a=i*2.389
            h=.692+.243*(i%3)+.071*cos(a)
            centre=out(a)*(.366+.224*i)
            radius=(.228+.041*sin(a*4))*(.92 if lod else 1)
            rings=[]
            levels=[-.284,.045,.154,.243,.512,.758,.914,.966,1] if not lod else [-.28,.58,.972]
            angles=9 if not lod else 4
            for f in levels:
                c=centre+UP*(f*h)+out(a+.74)*(.24*f*f-.116*f)
                ring=[]
                for j in range(angles):
                    t=j/angles*TAU
                    dx=cos(t)*(1+.18*cos(t*3+a))
                    dz=sin(t)*(.703+.121*sin(t*2+a))
                    r=radius*(1-.674*f+.14*sin(2*math.pi*f+a))
                    if f>0:
                        r*=min(1.,.241+10*(1-f))
                    ring.append(c+V((dx*r,(.005+.028*(1-f))*sin(i+t*2+.54*f),dz*r)))
                rings.append(ring)
            def shade(k,j):
                if lod:
                    return 'side' if k==0 else 'knee'
                if k==0:
                    return 'base'
                if k==1 and j%4!=2 or k==2 and (i+j)%4==3:
                    return 'moss'
                if k>=7:
                    return 'cap'
                return rng.choice(('grain','side','knee','knee'))
            # The foot runs below the ground. Leave its underside open.
            rind.record(p,[UP*f*h for f in levels],angles)
            p.loft(rings,shade,False)
            cap=rings[-1][::-1]
            for j in range(1,angles-1):
                p.face([cap[0],cap[j],cap[j+1]],'cap')
        p.build()
    return m


def understory(key,i):
    m=Model(key+'Bed',(-16.48+i*6.48,0,7.5+sin(1.67*i)),COLORS.copy())
    m.meta={'height':2,'width':4,'tint':COLORS[key]}
    for lod in range(2):
        p=m.part('Leaf clump' if lod==0 else 'Ground silhouette',lod)
        rng=random.Random(882+i)
        spreading=key in ('fern','fan')
        count=(9 if spreading else 5) if not lod else (4 if spreading else 2)
        for j in range(count):
            a=j*2.4+rng.uniform(-.14,.14)
            side=out(a+math.pi*.5)
            y={'fern':.84,'reed':2.04,'fan':1.61,'grass':1.31,'bloom':1.13}[key]
            h=y*(.8+.211*cos(a*2.34))
            d=1.58 if spreading else .79
            rise={'fern':.61,'reed':.236,'fan':.344,'grass':.29,'bloom':.213}[key]
            if spreading:
                d*=.923+.27*cos(a*.82)
                if j%3==1:
                    d*=.52
                    h*=1.537
                if key=='fern' and j%3==0:
                    h*=.47
            origin=out(a)*(.043 if spreading else .12)-UP*.154
            def path(t):
                return out(a)*(d*t*(.8+.2*t))+UP*((h+.103)*t+4*t*(1-t)*rise)
            width=(1.24 if key=='fern' else 1.936 if key=='fan' else 1.879)*(1 if lod==0 else 1.14)
            if lod:
                card(p,origin,origin+path(1),width,side,key)
            else:
                fold=.142 if key=='fan' else .13 if key=='fern' else 0
                bow(p,key,origin,path,side,width,3 if spreading else 2,fold,.231*sin(a))
        p.build()
    return m


def bend_weight(key,y,t,bed):
    """Match the signed-byte vertex weights in grove-models.js."""
    h=max(0,y/(2 if bed else 10))
    if key in ('frond','fan'):
        return min(1,t**1.55*(.78 if bed else 1))
    if key in ('coast','inland'):
        return min(1,h**1.65)*.43
    if key=='lace':
        return t**1.57
    return min(1,h**1.18)*t**1.32


def breeze(models):
    """Factor the two travelling waves into four editable relative keys.
    The bases, tips and the reference trunk are identical in all three
    views of the collection. No Python drivers run when the file opens.
    """
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_start=1
    scene.frame_end=300
    action=None
    for model in models:
        for ob in model.objects:
            mesh=ob.data
            weights={}
            for face in mesh.polygons:
                slot=mesh.materials[face.material_index].name.split(' / ',1)[1]
                kind,uv=leaf_panel(model,slot)
                if not kind:
                    continue
                for vertex,(_,t) in zip(face.vertices,uv):
                    # The runtime derives weights after rounding vertices
                    # to millimetres. Match its positive half-up rounding.
                    y=round(mesh.vertices[vertex].co.z*1000)/1000
                    k=math.floor(127*bend_weight(kind,y,t,model.meta['height']==2)+.5)/127
                    if vertex in weights:
                        assert weights[vertex]==k
                    weights[vertex]=k
            if not weights:
                continue
            fixed=ob.shape_key_add(name='Still air',from_mix=False)
            for flutter in (False,True):
                for phase in (False,True):
                    label=('Leaf flutter' if flutter else 'Sea breeze')+(' • B' if phase else ' • A')
                    key=ob.shape_key_add(name=label,from_mix=False)
                    key.slider_min=-1.
                    key.slider_max=1.
                    for vertex,amount in weights.items():
                        x,y,z=game(fixed.data[vertex].co)
                        qx,qy,qz=(round(v*1000)/1000 for v in (x,y,z))
                        angle=1.6*qx+.44*qz if flutter else .31*ob.location.x-.44*ob.location.y+.49*qy
                        wave=amount*(math.cos(angle) if phase else math.sin(angle))
                        side=wave*(.28 if flutter else 1)
                        key.data[vertex].co=xyz((x+.071*side,y+(.029*wave if flutter else 0),z+.036*side))
                    # sin(a+b) = sin(a) cos(b) + cos(a) sin(b)
                    if not action:
                        for frame in range(1,scene.frame_end+1):
                            t=(frame-1)/scene.render.fps*1.34*(2.12 if flutter else 1.)
                            key.value=math.sin(t) if phase else math.cos(t)
                            key.keyframe_insert(data_path='value',frame=frame)
            # The four waves vary only in the mesh, so a single set
            # of sample-accurate curves drives every stand of trees.
            if action:
                mesh.shape_keys.animation_data_create().action=action
            else:
                action=mesh.shape_keys.animation_data.action
                action.name='Bayline • Breeze'
    scene.frame_set(1)


def studio():
    """Leave a complete rendered preview camera in the editable collection."""
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.max_bounces=4
    scene.cycles.use_denoising=False
    scene.cycles.transparent_max_bounces=36
    scene.render.resolution_x=2160
    scene.render.resolution_y=770
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Clear morning')
    scene.world.color=(.73,.813,.94)
    scene.view_settings.look="AgX - Medium High Contrast"
    bpy.ops.object.light_add(type='SUN',location=(4,0,20))
    sun=bpy.context.object
    sun.data.energy=5.45
    sun.data.color=(1.,.898,.753)
    sun.data.angle=math.radians(7)
    sun.rotation_euler=(.56,-.5,0)
    bpy.ops.mesh.primitive_plane_add(size=320,location=(0,0,0))
    floor=bpy.context.object
    mat=bpy.data.materials.new('Warm studio stone')
    mat.diffuse_color=(.597,.584,.519,1)
    floor.data.materials.append(mat)
    floor.hide_set(True)
    bpy.ops.object.camera_add(location=(0,-55,22))
    camera=bpy.context.object
    camera.rotation_euler=(V((0,0,4.42))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=54.49
    scene.camera=camera


if __name__=='__main__':
    clear()
    for slot in LAYERS[:-2]:
        twig(slot)
    models=[tree(k,i) for i,k in enumerate(TREES)]
    models.extend(understory(k,i) for i,k in enumerate(['fern','fan','grass','reed','bloom']))
    models.append(cypress_roots())
    export(models,'studio-botany.js',precision=1000)
    preview(models)
    for m in models:
        for ob in m.objects:
            ob.hide_viewport=ob.hide_render=ob['joint']!=0
            for face in ob.data.polygons:
                face.use_smooth=False
    packed(rind.paint(models))
    studio()
    breeze(models)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_location=xyz((0,4.1,0))
            v.region_3d.view_distance=45.2
            v.region_3d.view_rotation=V(xyz((.0,-.326,-1))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-botany.blend'),compress=True)

    if os.getenv('RENDER')=='1':
        bpy.context.scene.render.filepath=str(out/'arboretum.png')
        bpy.ops.render.render(write_still=True)
