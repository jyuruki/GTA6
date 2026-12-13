"""Deterministic tileable fracture material for the Blender park collection.

A stratified rock field and two sizes of erosion cells share the same fault
coordinates. Red stores diffuse variation. Green and blue store the two
signed slopes of the surface. Pack all three in a mip-safe non-color image.
"""
import hashlib
import numpy as np
import bpy
from studio import ROOT


def weathering(side=512):
    rng=np.random.default_rng(1729)
    y,x=np.mgrid[:side,:side]/side

    def field(a,b,u=x,v=y):
        mesh=rng.uniform(-1,1,(b,a))
        i=np.floor(u*a).astype(np.int32)
        j=np.floor(v*b).astype(np.int32)
        s,t=u*a-i,v*b-j
        s,t=s*s*(3-2*s),t*t*(3-2*t)
        lo=mesh[j%b,i%a]*(1-s)+mesh[j%b,(i+1)%a]*s
        hi=mesh[(j+1)%b,i%a]*(1-s)+mesh[(j+1)%b,(i+1)%a]*s
        return lo*(1-t)+hi*t

    def cells(a,b,u,v):
        # First and second cellular distances define a bevel measured in
        # pixels. Wrap the seeds, keeping their local distances continuous.
        seeds=rng.uniform(.09,.91,(b,a,2))
        i=np.floor(u*a).astype(np.int32)
        j=np.floor(v*b).astype(np.int32)
        first=second=np.ones_like(u)*10
        slab=slope=lump=np.zeros_like(u)
        for k in (-1,0,1):
            for l in (-1,0,1):
                hub=seeds[(j+k)%b,(i+l)%a]
                du=i+l+hub[:,:,0]-a*u
                dv=j+k+hub[:,:,1]-b*v
                d=(np.abs(du)**2.75+np.abs(dv)**2.75)**(1/2.75)
                hit=d<first
                slope=np.where(hit,(hub[:,:,0]-.5)*du+(hub[:,:,1]-.5)*dv,slope)
                slab=np.where(hit,hub[:,:,0]-.5,slab)
                lump=np.where(hit,hub[:,:,1]-.5,lump)
                first,second=np.minimum(first,d),np.where(hit,first,np.minimum(second,d))
        e=second-first
        return e,slope,slab,lump

    # Three spatial octaves deflect long bedding planes. Small chips vary
    # much faster along the grain than the weathered edges of a large flake.
    u=x+.034*field(4,4)+.013*field(10,13)+.005*field(32,34)
    v=y+.023*field(4,3)+.007*field(16,17)+.0029*field(46,37)
    warp=field(66,73)+field(140,156)*.54
    u+=warp*.0022
    v+=field(83,93)*.0019
    seam,tip,base,iron=cells(4,7,u,v)
    chip,ridge,flake,ochre=cells(10,16,u+.021*field(3,5),v)
    grain=field(17,27,u,v)+.46*field(43,68,u,v)+.24*field(110,187,u,v)
    grit=field(88,162,u,v)+.47*field(178,251,u,v)+.21*rng.normal(size=x.shape)
    split=np.exp(-np.maximum(0,seam+.012*grain)*24)
    lip=np.exp(-np.maximum(0,chip+.022*grit)*15)
    # Thin beds interrupt the wider slabs and wear away unevenly.
    bands=np.cos(2*np.pi*(v*15.+.47*field(4,6)+.071*grain))
    trace=np.minimum(1,np.maximum(0,(bands-.63)*2.9))*np.clip(.52+grain*.48,0,1)
    erosion=field(7,6)
    h=base*6+tip*9+flake*2.2+ridge*4+grain*1.55+grit*.68+warp*.87
    h-=split*6+lip*2.6+trace*1.67
    shade=np.zeros_like(h)
    for step in [1,2,4,8,16,28]:
        for axis in (0,1):
            for k in (step,-step):
                shade+=np.clip((np.roll(h,k,axis)-h)/step,0,1)
    light=.607+iron*.11+ochre*.053+grain*.083+grit*.054+warp*.023+erosion*.068
    light+=.026*bands+base*.085+flake*.048
    light-=.021*shade+split*.135+lip*.112+trace*.087
    a,b=[(np.roll(h,1,axis)-np.roll(h,-1,axis))*.5 for axis in (1,0)]
    unit=.5/np.sqrt(a*a+b*b+1.28**2)
    return np.clip(np.dstack([light,.5+a*unit,.5+b*unit,np.ones_like(h)]),0,1).astype(np.float32)


def bake_strata():
    data=weathering()
    n=len(data)
    code=hashlib.sha256(np.rint(255*data).astype(np.uint8).tobytes()).hexdigest()[:12]
    texture=bpy.data.images.new('Stratified stone • diffuse and relief',n,n,alpha=False)
    texture.colorspace_settings.name='Non-Color'
    texture.pixels.foreach_set(np.ascontiguousarray(data[::-1]).ravel())
    texture.update()
    target=ROOT/'art'/('strata-'+code+'.png')
    texture.file_format='PNG'
    texture.filepath_raw=str(target)
    texture.save()
    texture.pack()
    texture.use_fake_user=True
    print('Rock finish:',target.name,flush=True)
    return texture,target.name
