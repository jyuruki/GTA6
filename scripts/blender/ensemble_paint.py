"""Bind-space paint shared by the principals, islanders and swim instructors."""
from pathlib import Path
from math import pi, atan2
import os
import sys
import hashlib
import tempfile
import subprocess
import bpy
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import ROOT,game
from resident_faces import NECK_FIT
from portrait_paint import surface,SKIN,STRANDS,CLOTH,smooth,limit

SIZE=1024
STEP=170


def cell(i):
    return (i%6,i//6) if i<24 else (i%2,4+(i-24)//2)


def baked_skin(name,i,profile,narrow):
    import complexion as paint
    # Work in physical measurements. Fit the same cheek, nose and eye
    # structure as the corresponding head sculpt before downsampling.
    width,height,bridge,eyes,tilt,mouth=(profile[k] for k in (1,2,5,7,8,10))
    beard=name in ('Gil','Emil','Sol','Rafe','Cal','CaptainWard','Omar')
    years=name in ('Birdie','CaptainWard','Nell','Benji','Pearl','Noor','Victor')
    tan=name in ('Tess','Omar','Noor','CaptainWard','Cal','Denny','Gil','Pearl')
    rng=np.random.default_rng(i*173+43)
    paint.seed=np.random.default_rng(6937+i*184)
    shade=paint.skin(not beard)
    u,v=paint.u,paint.v
    x=.248*(u-.5)/width
    y=(.272*v-.011)/height
    z=np.abs(x)
    h=.121 if narrow else .119
    around=paint.spot(y-h,.027)*paint.spot(z-.033,.026)
    dx=x-np.sign(x)*eyes*around
    dy=y-(z-.033)*tilt*around
    dx*=1+(1/mouth-1)*paint.spot(y-.051,.018)
    # Local bilinear resampling. Small scallops in the face keep their
    # registration without bringing edges from another actor's swatch.
    size=len(u)
    U=np.clip((.5+dx/.23)*size-.5,0,size-1.0001)
    V=np.clip((1-(dy+.008)/.258)*size-.5,0,size-1.0001)
    a,b=U.astype(int),V.astype(int)
    su,sv=(U-a)[:,:,None],(V-b)[:,:,None]
    result=((1-su)*shade[b,a]+su*shade[b,a+1])*(1-sv)+((1-su)*shade[b+1,a]+su*shade[b+1,a+1])*sv
    def add(mask,r,g=None,b=None):
        result[:]+=mask[:,:,None]*np.array((r,g if g is not None else r,b if b is not None else r))
    def pool(cx,cy,w,h):
        return paint.spot((z-cx)/w)*paint.spot((y-cy)/h)
    # Sun, fatigue, expression lines, folds and a different freckle map
    # per portrait. No scale changes when switching uniforms or seats.
    colour=rng.uniform(.39,1.04)
    add(pool(.047,.093,.028,.017)*colour,.047,-.044,-.024)
    add(pool(.031,.107,.023,.007),-.054,-.087,-.062)
    add(pool(.004,.09,.007,.021)*(bridge/.022),.052,.017,.006)
    add(pool(.027,.16,.071,.021)*colour,.045,.022,-.007)
    add(pool(.056,.042,.019,.022),-.031,-.052,-.041)
    line=.021+(.084-y)*.38+.004*np.sin(49*y)
    smile=paint.spot(z-line,.0016)*paint.spot(y-.061,.019)
    add(smile,-.092 if years else -.038)
    if years:
        for j in range(3):
            arch=h-.013+j*.0027+(z-.054)*(.31*j-.22)+.0011*np.sin(z*731+4*i)
            add(paint.spot(y-arch,.00093)*paint.spot(z-.065,.011),-.115)
        for j in range(2):
            arch=.161+j*.008+.003*np.sin(x*63+1.7*i)
            add(paint.spot(y-arch,.00094)*paint.spot(z,.046),-.071)
        add(pool(.044,.067,.009,.016),-.067,-.063,-.029)
    if tan:
        add(pool(.051,.101,.042,.031),.081,-.031,-.042)
        add(pool(.014,.094,.02,.02),.017,-.048,-.028)
    for j in range(54 if years or tan else 19):
        xx=rng.uniform(-.079,.079)
        yy=rng.normal(.089 if j%5 else .121,.011 if j%5 else .034)
        radius=rng.uniform(.00048,.00139)
        cx=round((xx*width/.248+.5)*size)
        cy=round((1-(yy*height+.011)/.272)*size)
        if not(8<=cx<size-8 and 8<=cy<size-8):continue
        rect=np.s_[cy-8:cy+9,cx-8:cx+9]
        dist=np.hypot(x[rect]-xx,y[rect]-yy)
        result[rect]-=paint.spot(dist,radius)[:,:,None]*rng.uniform(.052,.205)*[.88,1,.87]
    add(paint.noise(110)*.019+paint.noise(12)*.019,1,.937,.903)
    fading=paint.edge(z,.120,.094)*paint.edge(y,-.008,.003)*paint.edge(y,.249,.231)
    return 1+(result-1)*fading[:,:,None]


def bake():
    import complexion as C
    from company import people
    from shore_team import faces
    from resident_faces import PROFILES,NAMES
    profiles={**people,**faces,**dict(zip(NAMES,PROFILES))}
    assert set(profiles)==set(NECK_FIT)
    smaller=set(list(people)[:9]+NAMES[:4]+['Tess','Noor'])
    data=np.ones((SIZE,SIZE,4),'f')
    data[:,:,:3]=128/255
    def put(col,row,dye):
        u,v=2+col*STEP,2+row*STEP
        data[v:v+len(dye),u:u+len(dye),:3]=np.clip(dye*128/255,0,1)
    C.N=STEP*2
    C.a=(np.arange(C.N)+.5)/C.N
    C.u,C.v=np.meshgrid(C.a,1-C.a)
    for i,name in enumerate(NECK_FIT):
        tone=baked_skin(name,i,profiles[name],name in smaller)
        put(*cell(i),tone.reshape(STEP,2,STEP,2,3).mean(axis=(1,3)))
    put(2,4,C.fibres())
    put(4,4,C.cloth())
    tex=bpy.data.images.new('Bayline • company paint',width=SIZE,height=SIZE,alpha=False)
    tex.colorspace_settings.name='Non-Color'
    tex.pixels.foreach_set(data[::-1].ravel())
    tex.update()
    with tempfile.TemporaryDirectory() as temp:
        folder=Path(temp)
        tex.filepath_raw=str(folder/'ensemble.png')
        tex.file_format='PNG'
        tex.save()
        subprocess.run(['ffmpeg','-loglevel','error','-nostdin','-i',tex.filepath_raw,
                        '-c:v','libwebp','-quality','94','-compression_level','6',
                        '-pix_fmt','yuv420p',str(folder/'ensemble.webp')],check=True)
        payload=(folder/'ensemble.webp').read_bytes()
    tag=hashlib.sha256(payload).hexdigest()[:12]
    out=Path(os.environ.get('COMPLEXION_OUT',ROOT/'art'))/('ensemble-'+tag+'.webp')
    out.write_bytes(payload)
    print('Wrote',out,len(payload),'bytes')


COILS={'Coils','Puff','Twists','Braids','Fade'}
UNIFORM=CLOTH|{'apron','cuff','sleeve','knee','sock','inset','pocket','web'}
IMAGE='Bayline • ensemble swatches'


def map_body(obj,panel,offset):
    mesh=obj.data
    mesh.uv_layers.new(name='Portrait • fitted')
    mesh.attributes.new('Tint',type='FLOAT',domain='CORNER')
    uv=mesh.uv_layers.active.data
    tint=mesh.attributes['Tint'].data
    a,b=cell(panel-3)
    def crop(t):
        return max(.035,min(.965,t))
    for face in mesh.polygons:
        key=mesh.materials[face.material_index].name.split(' / ',1)[1]
        if key not in SKIN|STRANDS|UNIFORM:continue
        for i in face.loop_indices:
            x,y,z=game(mesh.vertices[mesh.loops[i].vertex_index].co)
            y-=offset
            h=y-1.518
            if key in SKIN:
                u=2+STEP*(a+crop(.5+x/.248))
                v=2+STEP*(b+crop(1-(h+.011)/.272))
                mask=(1-smooth((z+.075)/.09))*smooth((h+.009)/.021)
            elif key in STRANDS:
                u=342+340*limit(.038+.924*atan2(abs(x)+.00001,-z-.024)/pi)
                v=682+340*limit(1-(h-.061*z)/.419)
                mask=.986
            else:
                u=682+340*limit(.5+(x+.387*z)/1.04)
                v=682+340*limit(1-(y+.049+.14*z)/1.93)
                mask=1-smooth((h-.015)/.009)
            uv[i].uv=(u/SIZE,1-v/SIZE)
            tint[i].value=mask


def paint(model,look):
    image=bpy.data.images.get(IMAGE)
    if image is None:
        path,=(ROOT/'art').glob('ensemble-*.webp')
        image=bpy.data.images.load(str(path))
        image.name=IMAGE
        image.colorspace_settings.name='Non-Color'
        assert tuple(image.size)==(SIZE,SIZE)
        image.pack()
        image.filepath='//'+path.name
    materials=set()
    for obj in model.objects:
        map_body(obj,model.meta['panel'],look['build'][0])
        materials.update(obj.data.materials)
    for mat in sorted(materials,key=lambda m:m.name):
        key=mat.name.split(' / ',1)[1]
        if mat.get('Portrait paint'):continue
        mat['Portrait paint']=model.meta['panel']
        straight=look['cut'] not in COILS and key not in ('stubble','beard')
        surface(mat,'panel' if key in UNIFORM else key,image,straight)


if __name__=='__main__':
    bake()
