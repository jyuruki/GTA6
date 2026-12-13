"""The Ambrosia window. A single architectural light in brass and opaline glass."""
from math import pi, sin, cos, atan2, hypot
from mathutils import Vector
from studio import Model

WIDTH=2.472
HEIGHT=1.968
BORDER=.096
X=WIDTH*.5-BORDER
BASE=HEIGHT*.485
MID=-.128
Y=HEIGHT-BORDER-BASE

colors={
    'bronze':'#805037','frame':'#263844','lead':'#23373a','brass':'#d79947','foil':'#ffdd8c',
    'salt':'#e1f7eb','honey':'#ffb83c','sand':'#ffd886','cream':'#fff5c9',
    'apricot':'#ff8f45','mango':'#f87938','rose':'#ec5c62','coral':'#ff8780',
    'wine':'#ab465b','cove':'#243e5e','reef':'#165275','ocean':'#167392',
    'jade':'#218d9e','celadon':'#36b8bc','spa':'#72d5cc','ice':'#acf0dd',
    'crate':'#9d6341','end':'#c79462','grain':'#d1aa7c','pad':'#172631',
    'enamel':'#784338','wrap':'#f1d9b6','stamp':'#c1372b'
}
lights=('salt','honey','sand','cream','apricot','mango','rose','coral','wine',
        'cove','reef','ocean','jade','celadon','spa','ice')


def unit(v):
    return v/max(1.e-10,v.length)


def sunrise(model,low,bezel=False):
    part=model.part('Frame • bronze and walnut')
    # The window faces -Z in the game. Work in the glazier's elevation,
    # with the sun above the water and positive U to the viewer's right.
    def v(u,y,d):
        return (-u,y,-d)
    def rail(x,y,w,h,d,th,color):
        part.box(v(x,y,d),(w,h,th),color)
    rail(0,HEIGHT/2,WIDTH-.013,HEIGHT-.013,-.006,.032,'lead')
    def frame(edge,d,thick,hue):
        w,h=WIDTH/2-edge,HEIGHT/2-edge
        for s in (-1,1):
            rail(0,HEIGHT/2+s*(h-thick/2),2*w,thick,d,2*d+.034,hue)
            rail(s*(w-thick/2),HEIGHT/2,thick,2*(h-thick),d,2*d+.034,hue)
    frame(0,.019,.031,'frame')
    frame(.031,.026,.009,'brass')
    frame(.04,.013,.035,'bronze')
    frame(.075,.018,.021,'brass')
    if not low:
        def stud(x,h,hue):
            # Retain the workshop film's recessed fasteners in its source.
            # For road and exterior shots six sides meet at a raised crown.
            if not bezel:
                part.oval(v(x,h,.03),(.007,.007,.006),hue,6,3)
                return
            ring=[v(x+.008*cos(i*pi/3),h+.008*sin(i*pi/3),.0425) for i in range(6)]
            for i,point in enumerate(ring):
                part.face([ring[i-1],point,v(x,h,.05)],hue,(0,0,-1))
        for s in (-1,1):
            for i in range(17):
                x=(WIDTH/2-.057)*s
                h=.147+i*(HEIGHT-.294)/16
                stud(x,h,'foil' if not i%4 else 'brass')
            for i in range(21):
                x=(WIDTH-.288)*(i/20-.5)
                stud(x,HEIGHT/2+s*(HEIGHT/2-.057),'foil' if not i%5 else 'brass')
    part.build()
    glass=model.part('Opalescent light • colours of dawn')
    count=0

    def tile(points,hue,weight=1):
        nonlocal count
        points=[Vector(p) for p in points]
        # Offset edges from their shared cutting line. Cames are the
        # exposed metal between the pieces, never an overlaid decal.
        signed=sum(a.x*b.y-b.x*a.y for a,b in zip(points,points[1:]+points[:1]))
        if signed<0:points.reverse()
        inside=[]
        for a,b,c in zip(points[-1:]+points[:-1],points,points[1:]+points[:1]):
            bisect=unit(b-a)+unit(c-b)
            normal=unit(Vector((-bisect.y,bisect.x)))
            w=min(.946,max(.4,normal.dot(unit(Vector((a.y-b.y,b.x-a.x))))))
            q=b+normal*(.00536 if low else .00364)*weight/w
            inside.append(q)
        top=.020+(.00066*(count%4) if not low else 0)
        face=[v(q.x,q.y,top) for q in inside]
        glass.face(face,hue)
        if not low:
            bottom=[v(q.x,q.y,.009) for q in inside]
            for j,b in enumerate(face):
                glass.face([face[j-1],bottom[j-1],bottom[j],b],hue)
        count+=1

    # A semicircular sun, two halos and a fan of rays clipped to the
    # four edges. The two corner angles are themselves radial seams.
    def polar(a,r):
        return (MID+cos(a)*r,BASE+sin(a)*r)
    def edge(a):
        return min(Y/max(1.e-6,sin(a)), ((X-MID) if cos(a)>0 else X+MID)/max(1.e-6,abs(cos(a))))
    stops=[0,atan2(Y,X-MID),atan2(Y,-X-MID),pi]
    angles=[0.]
    for a,b,n in zip(stops,stops[1:],(4,10,4)):
        for i in range(1,n+1):angles.append(a+(b-a)*i/n)
    # The long irregular rays echo oxidised glass from a shopfront.
    amber=('rose','mango','coral','apricot','honey','apricot','sand','honey','apricot')
    tint=('reef','ocean','celadon','jade','spa','jade','ice','spa','jade')
    for j,(a,b) in enumerate(zip(angles,angles[1:])):
        i=min(j,17-j)
        def band(w1,w2,slot,wt=1):
            r,s=w1 if type(w1)==tuple else (w1,w1)
            u,v=w2 if type(w2)==tuple else (w2,w2)
            tile([polar(a,r),polar(a,u),polar(b,v),polar(b,s)],slot,wt)
        if not low:
            band(.346,.388,'cream' if j%3 else 'sand',.69)
            band(.388,.475,'honey' if j%2 else 'apricot',.92)
        else:band(.346,.475,'sand' if j%2 else 'apricot')
        c,d=edge(a),edge(b)
        e=.475+(.36 if j%2 else .58)*(c-.475)
        f=.475+(.36 if j%2 else .58)*(d-.475)
        band(.475,(e,f),amber[i])
        band((e,f),(c,d),tint[i])
    disk=[polar(a,.346) for a in angles]
    tile(disk,'cream')
    # Superimpose no polygons. Waves and reflections share the same
    # cut lines, including the points along the crest of each wave.
    rows=6 if low else 9
    cols=14 if low else 24
    grid=[]
    for j in range(rows+1):
        row=[]
        t=j/rows
        for i in range(cols+1):
            s=i/cols*2-1
            x=s*X+MID*(1-abs(s))+.041*sin(i*1.37+j*2.029)*sin(pi*i/cols)
            y=BORDER+(BASE-BORDER)*t
            y+=sin(t*pi)*(.038*sin(x*6.8+j*.913)+.012*sin(5*j-10*x))
            row.append((x,y))
        grid.append(row)
    blue=('cove','reef','ocean','jade','celadon','spa','ice')
    for j,(lower,upper) in enumerate(zip(grid,grid[1:])):
        i=0
        while i<cols:
            n=1+((2*i+3*j+7)%4) if not low else 2
            n=min(cols-i,n)
            if abs(i-cols*.5)<=2:n=1
            if i<cols*.5-1:i_end=min(int(cols*.5)-1,i+n)
            else:i_end=i+n
            x=(lower[i][0]+lower[i_end][0])*.5
            k=int(3.8*j/rows+1.16*(1+sin(6.4*x+j*13.79)))
            hue=blue[min(6,max(0,k))]
            if abs(x-MID)<.137+.068*cos(j*2.86):
                hue=('apricot','sand','honey','cream','apricot')[j%5]
            elif j==rows-1 and abs(x-MID)<.4:hue='coral'
            if not low and i_end-i>=3 and (i+j)%3==1:hue='ice' if j>3 else 'celadon'
            tile(lower[i:i_end+1]+upper[i:i_end+1][::-1],hue,.94)
            i=i_end
    ob=glass.build()
    ob.name='Opalescent light • '+str(count)+' hand-cut panes'
    for poly in ob.data.polygons:poly.use_smooth=False
    model.meta={'width':WIDTH,'height':HEIGHT,'pieces':count}
    return model
