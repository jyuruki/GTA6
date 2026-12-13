"""Wrap weathered palm, hardwood and pine bark around the Blender lofts."""
import bpy
import numpy as np
from boughs import png


def tile(size=512):
    """Three independent seamless relief maps in one material texture."""
    u,v=np.meshgrid((np.arange(size)+.5)/size,(np.arange(size)+.5)/size)
    rand=np.random.default_rng(1228)

    def smooth(a):
        return a*a*(3-2*a)

    def noise(w,h,x=u,y=v):
        grid=rand.uniform(-1,1,(h,w))
        s,t=x*w,y*h
        i,j=np.floor(s).astype(int),np.floor(t).astype(int)
        a,b=smooth(s-i),smooth(t-j)
        return ((grid[j%h,i%w]*(1-a)+grid[j%h,(i+1)%w]*a)*(1-b)+
                (grid[(j+1)%h,i%w]*(1-a)+grid[(j+1)%h,(i+1)%w]*a)*b)

    def bell(a,w):
        return np.exp(-(a/w)**2)

    def ridge(x,y,nx,ny):
        # Distances to the nearest two cells of a staggered cork layer.
        xx,yy=x*nx,y*ny
        ix,iy=np.floor(xx).astype(int),np.floor(yy).astype(int)
        first=np.full_like(xx,100.)
        second=first.copy()
        jitter=rand.uniform(.085,.915,(2,ny,nx))
        for i in (-1,0,1):
            for j in (-1,0,1):
                a,b=ix+i,iy+j
                dx,dy=jitter[:,b%ny,a%nx]
                d=(a+dx-xx)**2+(b+dy-yy)**2
                second=np.minimum(second,np.maximum(first,d))
                first=np.minimum(first,d)
        return np.sqrt(second)-np.sqrt(first)

    # Broken horizontal abscission scars with a pale, raised upper lip.
    # Fibres pull away vertically where the scar has split.
    fine=noise(371,369)
    knots=noise(21,14)
    curl=noise(8,5)
    streak=noise(131,10,u+.012*curl,v)
    tissue=.067*noise(46,24)+.089*noise(11,9)+.045*fine+.054*streak
    bark=v+.022*noise(3,4)+.014*noise(1,16)+.0036*noise(17,8)+.0014*streak
    edge=(bark*13+.5)%1-.5
    bend=.24+.83*smooth(np.clip(.53+1.19*noise(6,13),0,1))
    scar=(.52+tissue+.036*noise(106,153)
          -(.279*bell(edge,.073)+.092*bell(edge,.217))*bend
          +.209*bell(edge-.108,.065)*bend+.056*edge)
    rip=(u*48+noise(5,4)+.071*noise(77,28)+.5)%1-.5
    scar-=.234*bell(rip,.057)*np.clip(.53+knots-abs(edge)*1.3,0,1)

    # Long fibrous flutes in the cypress. Narrower second growth at
    # a different scale stops them reading as a series of parallel cuts.
    x=u+.017*curl+.009*knots+.003*noise(33,33)+.0017*fine
    y=v+.022*noise(17,7)+.007*noise(43,37)
    p=ridge(x,y,21,4)
    q=ridge(x,y,47,9)
    flutes=.53+.081*noise(13,4,x,y)+.081*noise(39,8,x,y)+.06*noise(96,18,x,y)+.054*fine
    flutes-=.249*bell(p,.097)+.142*bell(q,.081)
    flutes+=.097*bell(p-.146,.066)+.051*noise(151,97)

    # Mature pine bark flakes in shorter polygonal plates, with dark
    # cracks which catch a band of light on one edge.
    x=u+.018*noise(10,4)+.006*noise(20,12)+.0037*noise(52,63)+.0011*fine
    y=v+.052*noise(7,8)+.013*knots+.005*noise(59,51)+.003*fine
    plate=ridge(x,y,13,6)
    split=ridge(x,y,26,14)
    cork=.552+.68*tissue+.073*noise(61,26,x,y)+.072*noise(170,134)
    cork-=.324*bell(plate,.113)+.144*bell(split,.076)
    cork+=.079*bell(plate-.147,.061)+.066*bell(split-.098,.031)
    return np.rint(np.clip(np.stack([scar,flutes,cork],2),0,1)*255).astype(np.uint8)


def record(part,path,n):
    """Store complete rings, including the last corner at the texture seam.

    The runtime reconstructs all UVs from one start index, ring width and
    a longitudinal distance in millimetres for each turn in the branch.
    """
    distance=[0]
    length=0
    for a,b in zip(path,path[1:]):
        length+=(b-a).length
        distance.append(round(length*1000))
    lofts=part.model.meta.setdefault('bark',{}).setdefault(str(part.joint),[])
    lofts.append([len(part.faces),n,*distance])


def uv(section,j,k):
    start,sides,*distance=section
    shift=(start*73%311)/311
    offset=(start*179%241)/241
    left=j/sides+shift
    right=(j+1)/sides+shift
    low=distance[k]/2000+offset
    top=distance[k+1]/2000+offset
    return ((left,low),(left,top),(right,top),(right,low))


def texture(mat,image,channel):
    nodes=mat.node_tree.nodes
    if nodes.get('Bark relief'):
        return
    links=mat.node_tree.links
    def node(kind,x,y):
        result=nodes.new('ShaderNode'+kind)
        result.location=(x,y)
        return result
    tex=node('TexImage',-940,175)
    tex.name='Bark relief'
    tex.image=image
    pick=node('SeparateColor',-655,175)
    links.new(tex.outputs['Color'],pick.inputs['Color'])
    value=pick.outputs[channel]
    level=node('Math',-451,289)
    level.operation='MULTIPLY_ADD'
    links.new(value,level.inputs[0])
    level.inputs[1].default_value=1.82
    level.inputs[2].default_value=.133
    tint=node('MixRGB',-210,278)
    tint.blend_type='MULTIPLY'
    tint.inputs[0].default_value=1
    tint.inputs[1].default_value=mat.diffuse_color
    links.new(level.outputs[0],tint.inputs[2])
    bump=node('Bump',-211,35)
    bump.inputs['Strength'].default_value=.28
    bump.inputs['Distance'].default_value=.034
    links.new(value,bump.inputs['Height'])
    surface=nodes['Principled BSDF']
    links.new(tint.outputs[0],surface.inputs['Base Color'])
    links.new(bump.outputs[0],surface.inputs['Normal'])
    surface.inputs['Roughness'].default_value=.86


def paint(models):
    data=tile()
    file=png('bark',data)
    h,w=data.shape[:2]
    image=bpy.data.images.new('Bark • scars, furrows and plates',w,h,alpha=False)
    image.colorspace_settings.name='Non-Color'
    pixels=np.ones((h,w,4),np.float32)
    pixels[:,:,:3]=data/255
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    for model in models:
        channel=0 if model.key in ('palm','sabal') else 2 if model.key in ('fir','slash') else 1
        for ob in model.objects:
            mesh=ob.data
            layer=mesh.uv_layers.active
            for section in model.meta.get('bark',{}).get(str(ob['joint']),[]):
                start,n,*distance=section
                for k in range(len(distance)-1):
                    for j in range(n):
                        poly=mesh.polygons[start+k*n+j]
                        assert len(poly.loop_indices)==4
                        for loop,coord in zip(poly.loop_indices,uv(section,j,k)):
                            layer.data[loop].uv=coord
                        poly.use_smooth=True
                        texture(mesh.materials[poly.material_index],image,channel)
    return file
