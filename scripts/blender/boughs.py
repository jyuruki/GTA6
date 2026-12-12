"""Procedural leaf sprays, packed cutouts and orthographic tree silhouettes.

All geometry and masks come from the same path and blade functions in metres.
Tile coordinates go from the petiole at (0.5, 0) to the leaf tip at (0.5, 1).
"""
import base64
import math
import random
import bpy
import numpy as np
from studio import game, ROOT

SIDE = 128
LAYERS = ['needle','branch','cypress','frond','fan','fern','grass','reed',
          'fir','slash','oak','mangrove','swamp','sabal','palm','bloom']
X,Y=np.meshgrid((np.arange(SIDE)+.5)/SIDE,(np.arange(SIDE)+.5)/SIDE)
PIXELS=np.zeros((SIDE*4,SIDE*4),np.uint8)


def tile(kind):
    i=LAYERS.index(kind)
    u,v=i%4*SIDE,i//4*SIDE
    return PIXELS[v:v+SIDE,u:u+SIDE]


def twig(kind):
    d=tile(kind)
    rand=random.Random(9+LAYERS.index(kind))
    between=rand.uniform

    def blade(x,y,u,v,w,value,curve=0,tip=True):
        left=max(0,int((min(x,u)-w-abs(curve))*SIDE))
        right=min(SIDE,int((max(x,u)+w+abs(curve))*SIDE)+1)
        bot=max(0,int((min(y,v)-w-abs(curve))*SIDE))
        top=min(SIDE,int((max(y,v)+w+abs(curve))*SIDE)+1)
        if bot>=top or left>=right:
            return
        sq=np.s_[bot:top,left:right]
        dx,dy=u-x,v-y
        denom=max(.00001,dx*dx+dy*dy)
        h=((X[sq]-x)*dx+(Y[sq]-y)*dy)/denom
        out=((X[sq]-x)*dy-(Y[sq]-y)*dx)/math.sqrt(denom)-curve*h*(1-h)*4
        reach=w*(np.sqrt(np.clip(4*h*(1-h),0,1)) if tip else (1-.63*h))
        d[sq][(h>=0)&(h<=1)&(abs(out)<=reach)]=value
    if kind in ('needle','cypress','fern'):
        taper=kind=='fern'
        count=18 if taper else 13
        blade(.5,.016,.5,.978,.023,3,tip=False)
        for k in range(count):
            f=k/count
            for sign in (-1,1):
                y=.06+f*.80+between(-.017,.017)
                length=between(.31,.46)*(1-f**1.53)
                if kind=='needle':
                    length*=.89
                tip=.5+sign*length
                end=y+(.089 if taper else .195)*(1-.33*f)
                blade(.5,y,tip,end,.015 if not taper else .022,rand.randrange(2,6),curve=-sign*.014,tip=taper)
                for i in range(10 if not taper else 4):
                    g=between(.06,.91)
                    x=.5+g*(tip-.5)
                    z=y+(end-y)*g
                    lean=between(.023,.081)*(1-f*.6)
                    h=between(.03,.099)*(1-f*.5)
                    if not taper and kind!='cypress':
                        h*=1.28
                    blade(x,z,x+lean*sign,z+h,.019 if not taper else .013,rand.randrange(3,8))
                    blade(x,z,x+lean*sign,z-h*.54,.016,rand.randrange(1,6))
    if kind=='branch':
        blade(.5,.004,.506,.841,.024,9,tip=False)
        for i in range(9):
            a=i*2.4
            x=.5+.32*math.cos(a)*(1-.048*i)
            y=.27+i*.073
            blade(.5,i*.071+.07,x,y,.015,9,tip=False)
            for n in range(21):
                th=n*2.39996+a
                dx,dy=math.cos(th),math.sin(th)
                r=between(.027,.123)
                u=x+dx*r
                v=y+dy*r*.68
                blade(u,v,u+.086*dx,v+.061*dy+.012,.033,rand.randrange(2,8))
    if kind=='frond':
        blade(.5,.002,.5,.991,.017,3,tip=False)
        for j in range(33):
            f=j/33
            for s in (-1,1):
                reach=.422*between(.83,1.08)*math.sin((f*.88+.10)*math.pi)**.57
                y=.044+f*.88+between(-.021,.021)
                blade(.5,y,.5+reach*s,min(.987,y+.126*(1-.26*f)),
                      between(.012,.034),rand.randrange(2,8),curve=s*.019,tip=False)
    if kind=='fan':
        blade(.5,.0,.5,.37,.029,4,tip=False)
        for i in range(-15,16):
            a=i*.102
            reach=between(.91,1)
            blade(.5,.21,.5+.48*math.sin(a)*reach,.22+.746*math.cos(a)*reach,
                  .026,rand.randrange(2,8),tip=i%3==0)
    if kind in ('grass','reed','bloom'):
        for i in range(39 if kind=='grass' else 22):
            h=between(.27,.967)
            x=between(.138,.863)
            u=x+between(-.167,.167)
            blade(x,.003,u,h,between(.009,.028),rand.randrange(1,7),curve=between(-.052,.058),tip=False)
            if kind=='reed' and i%4==0:
                blade(u,h-.11,u,h+.025,.017,9)
            if kind=='grass' and i%9==0:
                blade(u,h-.14,u+.047,h+.016,.011,13)
            if kind=='bloom' and i%2:
                for j in range(5):
                    a=j*math.tau/5
                    blade(u,h,u+math.cos(a)*.047,h+math.sin(a)*.047,.022,14)
                blade(u-.016,h,u+.016,h,.021,11)
    d[:2,:]=0
    d[-2:,:]=0
    d[:,:2]=0
    d[:,-2:]=0


def stamp(model):
    # Bake the same high detail boughs into a standing distance mesh. Store
    # bark separately from leaf brightness so the game can tint each grove.
    field=tile(model.key)
    depth=np.full((SIDE,SIDE),-1.e4)
    w=model.meta['width']
    for ob in model.objects:
        if ob['joint']!=0:
            continue
        m=ob.data
        for p in m.polygons:
            slot=m.materials[p.material_index].name.split(' / ',1)[1]
            pts=[]
            for i in p.vertices:
                x,y,z=game(m.vertices[i].co)
                pts.append((.5+x/w,y/10,z))
            uv=[(0,0),(1,0),(1,1),(0,1)] if slot in LAYERS else [(0,0)]*len(pts)
            tint=tile(slot) if slot in LAYERS else None
            for j in range(1,len(pts)-1):
                ids=[0,j,j+1]
                a,b,c=np.array([pts[i] for i in ids])
                left,bot=np.maximum(0,np.floor(np.minimum(np.minimum(a,b),c)[:2]*SIDE)).astype(int)
                right,top=np.minimum(SIDE,np.ceil(np.maximum(np.maximum(a,b),c)[:2]*SIDE)).astype(int)
                if left>=right or top<=bot:
                    continue
                sq=np.s_[bot:top,left:right]
                bx,by=b[:2]-a[:2]
                cx,cy=c[:2]-a[:2]
                det=bx*cy-cx*by
                if abs(det)<1.e-10:
                    continue
                x,y=X[sq]-a[0],Y[sq]-a[1]
                u=(cy*x-cx*y)/det
                v=(bx*y-by*x)/det
                t=1-u-v
                z=t*a[2]+u*b[2]+v*c[2]
                mask=(u>=0)&(v>=0)&(t>=0)&(z>depth[sq])
                if tint is None:
                    field[sq][mask]=10 if 'bark' in slot or slot=='root' else 5
                else:
                    def tex(i):
                        return np.clip(((uv[0][i]*t+uv[j][i]*u+uv[j+1][i]*v)*SIDE).astype(int),0,SIDE-1)
                    color=tint[tex(1),tex(0)]
                    mask&=color!=0
                    tone=np.clip(color.astype(float)*.70+1.92*Y[sq]+z*.26,1,7).astype(np.uint8)
                    field[sq][mask]=np.where(color<8,tone,color)[mask]
                depth[sq][mask]=z[mask]
    field[:,:2]=field[:,-2:]=0


def packed():
    # Two indexed foliage samples per byte. Small runs are literal, with
    # longer transparent gaps or solid centers repeated up to 128 times.
    codes=PIXELS.ravel()
    values=bytes((codes[::2]*16+codes[1::2]).astype(np.uint8))
    i=0
    data=bytearray()
    while i<len(values):
        start=i
        while i-start<128 and i<len(values) and values[i]==values[start]:
            i+=1
        if i-start>=3:
            data.extend([i-start+127,values[start]])
            continue
        while i-start<128 and i<len(values):
            if i+2<len(values) and values[i]==values[i+1]==values[i+2]:
                break
            i+=1
        data.append(i-start-1)
        data+=values[start:i]
    src='// Generated from Blender bough geometry by scripts/blender/boughs.py.\n'
    src+='export const masks='+str(LAYERS)+';\n'
    src+="export const samples='"+base64.b64encode(data).decode()+"';\n"
    (ROOT/'studio-foliage.js').write_text(src)
    print('Leaf atlas:',len(src),'bytes')


def preview(models):
    # Retain UVs and packed material masks in the editable desktop file.
    img=bpy.data.images.new('Canopy • cutout atlas',4*SIDE,4*SIDE,alpha=True)
    px=np.zeros((4*SIDE,4*SIDE,4),dtype=np.float32)
    px[:,:,:3]=np.where(PIXELS<8,.19+.11*PIXELS,.38+.077*(PIXELS.astype(float)-8))[:,:,None]
    px[:,:,3]=PIXELS!=0
    img.pixels.foreach_set(px.ravel())
    img.pack()
    for m in models:
        for ob in m.objects:
            mesh=ob.data
            layer=mesh.uv_layers.new()
            for poly in mesh.polygons:
                mat=mesh.materials[poly.material_index]
                slot=mat.name.split(' / ',1)[1]
                if slot not in LAYERS:
                    continue
                index=LAYERS.index(slot)
                col,row=index%4,index//4
                for loop,(u,v) in zip(poly.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
                    layer.data[loop].uv=((col+u)/4,(row+v)/4)
                nodes=mat.node_tree.nodes
                if nodes.get('Leaf mask'):
                    continue
                tex=nodes.new('ShaderNodeTexImage')
                tex.image=img
                tex.name='Leaf mask'
                tex.location=(-490,160)
                bsdf=nodes.get('Principled BSDF')
                mix=nodes.new('ShaderNodeMixRGB')
                mix.blend_type='MULTIPLY'
                mix.location=(-150,250)
                mix.inputs[0].default_value=1
                mix.inputs[1].default_value=mat.diffuse_color
                links=mat.node_tree.links
                links.new(tex.outputs['Color'],mix.inputs[2])
                links.new(mix.outputs[0],bsdf.inputs['Base Color'])
                links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
                bsdf.inputs['Roughness'].default_value=.78
