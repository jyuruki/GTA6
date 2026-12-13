"""Procedural leaf sprays, packed cutouts and orthographic tree silhouettes.

All geometry and masks come from the same path and blade functions in metres.
Tile coordinates go from the petiole at (0.5, 0) to the leaf tip at (0.5, 1).
"""
import base64
import struct
import zlib
import hashlib
import math
import random
import bpy
import numpy as np
from studio import game, ROOT, linear

SIDE = 512
LAYERS = ['needle','branch','cypress','frond','fan','fern','grass','reed',
          'spray','button','lace','oats','vine','bloom','coast','inland']
SKYLINE=['fir','slash','oak','swamp','sabal','palm','mangrove']
X,Y=np.meshgrid((np.arange(SIDE)+.5)/SIDE,(np.arange(SIDE)+.5)/SIDE)
PIXELS=np.zeros((SIDE*4,SIDE*4),np.uint8)


def tile(kind):
    i=LAYERS.index(kind)
    u,v=i%4*SIDE,i//4*SIDE
    return PIXELS[v:v+SIDE,u:u+SIDE]


def twig(kind):
    """Midribs carry narrow shadow and highlight bands on opposite sides.
    Cut them on the same grid as their lamina so they never detach at a tip.
    """
    d=tile(kind)
    rand=random.Random(9+LAYERS.index(kind))
    between=rand.uniform

    def blade(x,y,u,v,w,value,curve=0,shape='lance',vein=False):
        margin=w+abs(curve)
        left=max(0,int((min(x,u)-margin)*SIDE))
        right=min(SIDE,int((max(x,u)+margin)*SIDE)+1)
        bot=max(0,int((min(y,v)-margin)*SIDE))
        top=min(SIDE,int((max(y,v)+margin)*SIDE)+1)
        if bot>=top or left>=right:
            return
        sq=np.s_[bot:top,left:right]
        dx,dy=u-x,v-y
        length=max(.0001,math.hypot(dx,dy))
        sx,sy=X[sq]-x,Y[sq]-y
        h=(sx*dx+sy*dy)/(length*length)
        out=(sx*dy-sy*dx)/length-curve*h*(1-h)*4
        if shape=='stem':
            reach=w*(1-.65*h)
        elif shape=='sword':
            reach=w*np.minimum(1-.43*h,5.7*(1-h))
        elif shape=='flag':
            reach=w*np.minimum(.29+1.19*h,4*(1-h))
        elif shape=='oval':
            reach=w*np.sqrt(np.clip(4*h*(1-h),0,1))
        else:
            reach=w*np.clip(4*h*(1-h),0,1)*(.76+.41*h)
        mask=(h>=0)&(h<=1)&(abs(out)<=reach)
        if vein:
            spread=(out>=0).astype(np.int8)-(h<.16)
            spread+=abs(out)<np.minimum(.00173,.21*reach)
            spread-=(abs(out)>.83*reach)&(h<.89)
            lo=1 if value<=7 else 8
            tone=np.clip(value+spread,lo,7 if lo==1 else 15)
            d[sq][mask]=tone[mask]
        else:
            d[sq][mask]=value

    if kind in ('needle','cypress','fern'):
        # Needle bundles crowd the ends of pine shoots. Fern and cypress
        # have alternating pairs of pinnae all the way along their stalks.
        fern=kind=='fern'
        pine=kind=='needle'
        count=18 if fern else 14
        for k in range(count):
            f=k/count
            for sign in (-1,1):
                y=(.064 if fern else .036)+f*.818+between(-.008,.008)+.011*sign
                spread=math.sin((.171+.812*f)*math.pi)**.82
                length=between(.348,.438)*spread
                tip=.5+sign*length
                end=y+between(.113,.204)*(1-.43*f)
                tone=rand.randrange(2,6)
                if fern:
                    end-=.043
                    blade(.5,y,tip,end,.0147*(1-f*.39),tone,-.012*sign,'lance',True)
                else:
                    blade(.5,y,tip,end,.009 if pine else .0063,9 if pine else 4,shape='stem')
                n=int((19 if pine else 24)*spread)+4
                for i in range(n):
                    g=.043+.925*i/n+between(-.018,.018)
                    x=.5+g*(tip-.5)
                    z=y+(end-y)*g+(.012*4*g*(1-g) if fern else 0)
                    for side in (-1,1):
                        a=between(.061,.136)*math.sin((g+.053)*2.93)**.59
                        size=a*(1-.406*f)
                        if fern:
                            dx=between(.011,.032)
                            dy=between(.012,.023)*side
                            wide=.0063
                        elif pine:
                            dx=size*between(.31,.92)
                            dy=size*between(.47,1.17)*side+.015
                            wide=between(.0033,.0058)
                        else:
                            dx=between(.008,.038)
                            dy=size*between(.31,.83)*side+.008
                            wide=.0064
                        ink=rand.choice((tone,tone,min(7,tone+1),max(2,tone-1)))
                        blade(x,z,x+sign*dx,z+dy,wide*(1-f*.43),ink,between(-.006,.006),'sword')
                if fern:
                    blade(.5,y,tip,end,.0033,6,-.012*sign,'stem')
        blade(.5,.005,.5,.987,.013 if fern else .017,4 if fern else 9,shape='stem',vein=True)
        for sign in (-1,1):
            blade(.5,.866,.5+sign*.044,.978,.013,5,vein=True)
    if kind=='spray':
        # Slash pine fascicles. A young candle rises through the cluster.
        for j in range(12):
            f=j/12
            s=1 if j%2 else -1
            y=.021+.718*f
            r=between(.099,.227)*(1-f*.63)
            u=.5+s*r
            v=y+between(.07,.119)
            blade(.5,y,u,v,.0134,10,shape='stem',vein=True)
            for k in range(39):
                a=between(-.91,1.6)
                radius=between(.108,.238)
                h=between(.108,.229)
                x=u+s*math.sin(a)*radius
                z=v+math.cos(a)*h
                tone=rand.randrange(2,7)
                bend=s*between(.0,.039)
                for delta in (-1,1):
                    blade(u,v,x+.011*delta,z+.003*delta,.0035,tone,bend+.002*delta,'sword')
        blade(.5,.001,.5,.872,.022,10,shape='stem',vein=True)
        for i in range(36):
            a=between(-1.08,1.08)
            blade(.5,.769,.5+.189*math.sin(a),.79+.181*math.cos(a),.0039,
                  rand.randrange(4,8),.026*math.sin(a),'sword')
    if kind=='button':
        # Paired, leathery mangrove leaves with a lighter central vein.
        for j in range(8):
            side=1 if j%2 else -1
            f=j/8
            first=.047+f*.682
            dx=between(.104,.224)*(1-.307*f)
            x,y=.5+dx*side,first+.129
            blade(.5,first,x,y,.0102,10,shape='stem',vein=True)
            for i in range(6):
                a=side*between(.284,1.604)
                if i==3:
                    a+=1.87*side
                end=(x+math.sin(a)*.081,y+math.cos(a)*.071)
                blade(x,y,*end,.0049,4,shape='stem')
                for s in (-1,1):
                    angle=a+.813*s
                    r=between(.079,.127)
                    u=end[0]+math.sin(angle)*r
                    v=end[1]+math.cos(angle)*r
                    t=rand.randrange(2,7)
                    blade(*end,u,v,.0325,t,.007*s,'oval',True)
                    blade(*end,u,v,.0023,7,.007*s,'stem')
        blade(.5,.0,.5,.838,.0154,9,shape='stem',vein=True)
        for i in range(9):
            a=i*2.4
            blade(.5,.828,.5+.132*math.sin(a),.85+.129*math.cos(a),.035,
                  rand.randrange(3,7),.008*math.sin(a),'oval',True)
    if kind=='lace':
        # Spanish moss. Knit each pendant directly to a short length of
        # branch, then fork the curls into finer, lighter silver strands.
        blade(.5,.0,.493,.192,.024,10,shape='stem')
        for i in range(16):
            f=i/15
            x=.124+f*.754
            y=.077+between(-.04,.04)
            blade(.5,.04,x,y,.0135,rand.randrange(3,7),between(-.035,.035),'stem')
            for j in range(3):
                strand=between(.36,.94)*(1-.732*abs(f-.5))
                a,b=x,y
                for n in range(9):
                    t=(n+1)/9
                    u=x+between(-.034,.034)+.063*math.sin(t*9+j*2.7+i)*t
                    v=y+t*strand
                    tone=rand.randrange(2,7)
                    blade(a,b,u,v,.0054*(1-.516*t),tone,between(-.037,.037),'stem')
                    for side in (-1,1):
                        blade(a,b,a+side*between(.008,.057),b+between(.038,.129),
                              .0025,min(7,tone+1),between(-.017,.021),'sword')
                    a,b=u,v
    if kind=='oats':
        for i in range(13):
            x=between(.21,.768)
            y=between(.478,.928)
            u=x+between(-.202,.111)
            bend=between(-.083,.057)
            blade(x,.0,u,y,.0053,rand.randrange(2,7),bend,'stem',True)
            for j in range(7):
                t=between(.057,.536)
                z=y*t
                p=x+(u-x)*t+4*bend*t*(1-t)
                blade(p,z,p+between(-.203,.179),z+between(.094,.279),between(.0065,.0146),
                      rand.randrange(1,6),between(-.06,.075),'sword',True)
            for j in range(12):
                t=1-.0142*j
                v=y*t
                p=x+(u-x)*t+4*bend*t*(1-t)
                s=1 if j%2 else -1
                w=between(.007,.012)
                blade(p,v,p+s*(.013+.002*j),v+.031,w,rand.randrange(11,16),.005*s,'oval',True)
    if kind=='vine':
        # Round, deeply-veined coastal leaves, arranged along a runner.
        blade(.5,.008,.507,.881,.018,10,.011,'stem',True)
        for j in range(7):
            y=.024+.116*j
            s=1 if j%2 else -1
            x=.5+s*between(.166,.364)
            v=y+.084
            blade(.5,y,x,v,.012,10,shape='stem',vein=True)
            for i in range(3):
                t=(i+1)/3
                u=.5+t*(x-.5)
                h=y+t*(v-y)
                a=2.4*j+3*i
                r=between(.072,.116)
                dx=r*math.sin(a)
                dy=r*math.cos(a)
                c=rand.randrange(2,6)
                blade(u-.593*dx,h-.593*dy,u+1.357*dx,h+1.357*dy,
                      r*.964,c,shape='oval',vein=True)
                for k in range(-3,4):
                    th=a+math.pi*.249*k
                    blade(u,h,u+.91*r*math.sin(th),h+.91*r*math.cos(th),
                          .0023,min(7,c+2),curve=.008*math.sin(k),shape='stem')
                blade(u-.55*dx,h-.55*dy,u+1.21*dx,h+1.21*dy,.0037,12,shape='stem')
    if kind=='branch':
        blade(.5,.004,.506,.841,.019,9,shape='stem',vein=True)
        for i in range(13):
            a=i*2.4
            x=.5+.313*math.cos(a)*(1-.035*i)
            y=.184+i*.056
            blade(.5,i*.071+.039,x,y,.0113,9,shape='stem')
            # Arrange fans along several forks so no leaf floats away.
            for fork in range(7):
                angle=a+fork*2.39996
                dx,dy=math.cos(angle),math.sin(angle)
                r=between(.071,.171)
                u,v=x+dx*r,y+dy*r*.647
                blade(x,y,u,v,.0057,10,shape='stem')
                shade=rand.randrange(2,6)
                for n in range(6):
                    th=angle+(1 if n%2 else -1)*(1.4-.199*n)
                    t=.19+n*.149
                    p=x+(u-x)*t
                    q=y+(v-y)*t
                    length=between(.051,.096)
                    w=between(.0135,.0227)
                    ink=min(7,shade+int(n>=3))
                    blade(p,q,p+math.cos(th)*length,q+.016+.793*math.sin(th)*length,
                          w,ink,between(-.008,.008),'lance',True)
    if kind=='frond':
        # The tip of each leaflet sweeps away from the petiole, leaving
        # skylight between neighbouring blades even close to the crown.
        for j in range(33):
            f=j/33
            for s in (-1,1):
                reach=.422*between(.871,1.095)*math.sin((f*.874+.101)*math.pi)**.635
                y=.051+f*.856+between(-.003,.003)+s*.005
                h=between(.086,.127)*(1-.23*f)
                curve=s*between(.011,.031)
                tone=rand.randrange(2,7)
                tip=min(.985,y+h)
                width=between(.0091,.0146)*(1-.171*f)
                blade(.5,y,.5+reach*s,tip,width,tone,curve,'sword',True)
                if j%8==2:
                    blade(.5,y,.5+reach*.891*s,tip+.007,.0041,tone,curve*1.64,'sword')
        blade(.5,.001,.5,.991,.0178,4,shape='sword',vein=True)
    if kind=='fan':
        blade(.5,.0,.5,.475,.025,4,shape='stem',vein=True)
        for i in range(-15,16):
            a=i*.099+between(-.006,.006)
            reach=between(.838,1)
            x,y=.5+.479*math.sin(a)*reach,.221+.748*math.cos(a)*reach
            c=between(-.011,.011)
            tone=rand.randrange(2,6)
            blade(.5,.203,x,y,.022,tone,c,'sword',True)
            blade(.5,.207,x+.011*math.cos(a),y-.016*math.sin(a),.0074,tone+1,c+.004,'sword')
    if kind in ('grass','reed','bloom'):
        grass=kind=='grass'
        reed=kind=='reed'
        # Cattail clubs and the golden seed panicles sit above the blades.
        for i in range(54 if grass else 32 if reed else 21):
            h=between(.193,.806)
            x=between(.142,.858)
            u=x+between(-.083,.083)+(.69-h)*between(-.376,.376)
            w=between(.0062,.0141) if grass else between(.009,.019)
            bend=between(-.051,.054)
            blade(x,.003,u,h,w,rand.randrange(2,6),bend,'sword',True)
        for i in range(7 if grass else 5 if reed else 15):
            h=between(.697,.941) if reed or grass else between(.386,.911)
            x=.144+.714*((i*.618)%1)
            u=x+between(-.061,.062)
            blade(x,.004,u,h,.0061,5,shape='stem')
            if reed:
                blade(u-.006,h-.168,u,h+.012,.0144,8,shape='oval',vein=True)
                blade(u,h-.026,u+.003,h+.047,.0036,12,shape='sword')
                blade(u-.009,h-.13,u-.005,h-.028,.0024,11)
            elif grass:
                for j in range(8):
                    f=j/8
                    s=1 if j%2 else -1
                    v=h-.148+f*.14
                    blade(u,v,u+.03*s*(1-f*.58),v+.051,.007,rand.randrange(12,16),shape='oval')
            else:
                for j in range(5):
                    s=1 if j%2 else -1
                    t=.169+.147*j
                    q=x+(u-x)*t
                    blade(q,h*t,q+s*.087,h*t+.069,.021,rand.randrange(2,6),s*.013,vein=True)
                height=between(.47,.95)
                radius=between(.039,.068)
                for j in range(12):
                    a=j*math.tau/12+.61*i
                    blade(u,h,u+math.cos(a)*radius,h+math.sin(a)*radius*height,
                          radius*.184,rand.randrange(12,16),shape='flag',vein=True)
                r=radius*.264
                blade(u-r,h,u+r,h,r*height,9,shape='oval')
                for j in range(11):
                    a=j*2.39996
                    p=u+.684*r*math.cos(a)
                    q=h+.665*r*math.sin(a)*height
                    blade(p-.0019,q,p+.0019,q,.0023,12,shape='oval')
    d[:3,:]=d[-3:,:]=0
    d[:,:3]=d[:,-3:]=0


def leaf_panel(model, slot):
    if slot in LAYERS:
        return slot, [(0,0),(1,0),(1,1),(0,1)]
    patch=model.meta.get('panels',{}).get(slot)
    if patch:
        key,l,b,r,t=patch
        return key, [(l,b),(r,b),(r,t),(l,t)]
    return None, []


def stamp(model):
    # Bake the same high detail boughs into a standing distance mesh. Store
    # bark separately from leaf brightness so the game can tint each grove.
    field=np.zeros((SIDE,SIDE),np.uint8)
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
                pts.append((.5+x/w,y/model.meta['top'],z))
            key,uv=leaf_panel(model,slot)
            tint=tile(key) if key else None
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
                    field[sq][mask]=10 if 'bark' in slot or slot in ('root','stem','scar') else 5
                else:
                    def tex(i):
                        return np.clip(((uv[0][i]*t+uv[j][i]*u+uv[j+1][i]*v)*SIDE).astype(int),0,SIDE-1)
                    color=tint[tex(1),tex(0)]
                    mask&=color!=0
                    tone=np.clip(color.astype(float)*.70+1.92*Y[sq]+z*.26,1,7).astype(np.uint8)
                    field[sq][mask]=np.where(color<8,tone,color)[mask]
                depth[sq][mask]=z[mask]
    field[:5,:]=field[-5:,:]=0
    field[:,:5]=field[:,-5:]=0
    # Fold four distant crowns into the space of a single nearby branch.
    layer,l,b,r,t=skyline(model)
    crop=tile(layer)[int(b*SIDE):int(t*SIDE),int(l*SIDE):int(r*SIDE)]
    crop[:]=shrink(field,2)


def skyline(model):
    k=SKYLINE.index(model.key)
    x,y=(k%2)*.5,((k//2)%2)*.5
    return ['inland' if k<4 else 'coast',x,y,x+.5,y+.5]


def png(name, pixels, palette=None):
    """A lossless, untagged texture. Store mask values as data, without a profile."""
    def chunk(kind,data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
    h,w=pixels.shape[:2]
    raw=b''.join(b'\0'+row.tobytes() for row in pixels)
    header=struct.pack('>IIBBBBB',w,h,8,3 if palette else 2,0,0,0)
    data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',header)
    if palette:
        data+=chunk(b'PLTE',palette)+chunk(b'tRNS',b'\0')
    data+=chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
    file=f'{name}-{hashlib.sha256(data).hexdigest()[:12]}.png'
    path=ROOT/'art'/file
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(data)
    print(file,len(data),'bytes')
    return file


def canopy():
    # Red carries leaf value. Green separates the secondary pigment
    # (bark, seeds, blossoms) whose brightness lives in blue.
    palette=bytearray([0,0,0])
    for k in range(1,16):
        palette.extend((round(((k-1)%7+1)*255/7),255 if k>=8 else 0,36*max(0,k-8)))
    return png('canopy',PIXELS,palette)


def shrink(source,n):
    """Use area coverage and mean ink for the offline fallback.
    Single-point subsampling drops whole twigs from the distant tree.
    """
    a=source.reshape(source.shape[0]//n,n,source.shape[1]//n,n)
    def avg(sub):
        return sub.sum(axis=(1,3))
    total=avg(a>0)
    stem=avg(a>7)
    wood=avg(np.where(a>7,a,0))
    green=avg(np.where(a<=7,a,0))
    code=np.where(2*stem>total,wood/np.maximum(1,stem),green/np.maximum(1,total-stem))
    return np.where(total>=n*n*.43,np.rint(code),0).astype(np.uint8)


def packed(rind):
    # Two indexed foliage samples per byte. Small runs are literal, with
    # longer transparent gaps or solid centers repeated up to 128 times.
    codes=shrink(PIXELS,4).ravel()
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
    src+="export const barkFile='"+rind+"';\n"
    src+="export const crownFile='"+canopy()+"';\n"
    src+='export const masks='+str(LAYERS)+';\n'
    src+="export const samples='"+base64.b64encode(data).decode()+"';\n"
    (ROOT/'studio-foliage.js').write_text(src)
    print('Leaf atlas:',len(src),'bytes')


def leaf_paint(mat,img,key):
    nodes=mat.node_tree.nodes
    if nodes.get('Leaf mask'):
        return
    links=mat.node_tree.links
    def node(kind,x,y):
        result=nodes.new('ShaderNode'+kind)
        result.location=(x,y)
        return result
    tex=node('TexImage',-1083,155)
    tex.name='Leaf mask'
    tex.image=img
    split=node('SeparateColor',-785,282)
    links.new(tex.outputs['Color'],split.inputs['Color'])
    tint=node('MixRGB',-519,384)
    tint.blend_type='MULTIPLY'
    tint.inputs[0].default_value=1
    tint.inputs[1].default_value=mat.diffuse_color
    links.new(split.outputs[0],tint.inputs[2])
    ink=node('MixRGB',-519,114)
    ink.inputs[1].default_value=linear('#b04619' if key=='bloom' else '#80532a' if key=='oats' else '#49331d')
    ink.inputs[2].default_value=linear('#ffdf8a' if key=='bloom' else '#e5c671' if key=='oats' else '#ba8755')
    links.new(split.outputs[2],ink.inputs[0])
    pigment=node('MixRGB',-249,350)
    links.new(split.outputs[1],pigment.inputs[0])
    links.new(tint.outputs[0],pigment.inputs[1])
    links.new(ink.outputs[0],pigment.inputs[2])
    bsdf=nodes['Principled BSDF']
    links.new(pigment.outputs[0],bsdf.inputs['Base Color'])
    links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
    bsdf.inputs['Roughness'].default_value=.78


def preview(models):
    # Retain UVs and packed material masks in the editable desktop file.
    img=bpy.data.images.new('Canopy • cutout atlas',4*SIDE,4*SIDE,alpha=True)
    px=np.zeros((4*SIDE,4*SIDE,4),dtype=np.float32)
    img.colorspace_settings.name='Non-Color'
    px[:,:,0]=np.where(PIXELS<8,.312+.097*PIXELS,0.)
    px[:,:,1]=PIXELS>=8
    px[:,:,2]=np.maximum(0.,(PIXELS.astype(float)-8)/7)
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
                key,uv=leaf_panel(m,slot)
                if not key:
                    continue
                index=LAYERS.index(key)
                col,row=index%4,index//4
                for loop,(u,v) in zip(poly.loop_indices,uv):
                    layer.data[loop].uv=((col+u)/4,(row+v)/4)
                leaf_paint(mat,img,key)
