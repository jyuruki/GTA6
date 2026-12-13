"""Cut the beard and sideburns directly into the facial surface."""
from math import asin,pi


# Angle from the vertical centre of the face to both edges of the beard,
# sampled at the chin, the jaw, the corners of the mouth and the temples.
LINES=[(.0,-.28,1.361),(.014,-.19,1.493),(.021,-.113,1.523),
       (.026,.25,1.545),(.032,.396,1.55),(.045,.45,1.535),
       (.054,.483,1.514),(.064,.575,1.486),(.076,.794,1.458),
       (.091,1.032,1.434),(.106,1.19,1.403),(.12,1.248,1.377),
       (.128,1.302,1.36),(.134,1.331,1.33)]


def limits(y):
    for (a,x,z),(b,u,w) in zip(LINES,LINES[1:]):
        if a<=y<=b:
            t=(y-a)/(b-a)
            return x+(u-x)*t,z+(w-z)*t
    return 1.36,1.31


def partition(vertices,channel,threshold):
    # Interpolate all the data at each cut so both sides of an edge
    # use identical coordinates. No second surface over the skin.
    a,b=[],[]
    prev=vertices[-1]
    for point in vertices:
        u,v=prev[channel]-threshold,point[channel]-threshold
        if (u<0)!=(v<0):
            t=u/(u-v)
            hit=tuple(x+t*(y-x) for x,y in zip(prev,point))
            a.append(hit)
            b.append(hit)
        (a if v<0 else b).append(point)
        prev=point
    return a,b


def cut_beard(p,rows,rings,edge,low,neck=False):
    angles=[asin(v) for v in edge]
    n=len(rings[0])
    back=n-2*(len(edge)-1)
    angles.extend(pi*(.5+i/back) for i in range(1,back))
    angles.extend(angles[len(edge)-1:0:-1])
    assert len(angles)==n
    strip=[]
    for row,ring in zip(rows,rings):
        inner,outer=limits(row[0])
        if neck and row[0]<.052:
            outer+=min(1,(.052-row[0])/.026)*(pi/2-outer)
        strip.append([(*point,a-inner,outer-a) for a,point in zip(angles,ring)])

    def face(vs,slot):
        if len(vs)>=3:
            p.face([v[:3] for v in vs],slot)
    for row,(bottom,top) in enumerate(zip(strip,strip[1:])):
        for i in range(n):
            if neck and row<7 and len(edge)-1<=i<n-len(edge)+1:continue
            k=(i+1)%n
            pieces=[bottom[i],top[i],top[k],bottom[k]]
            if all(v[3]<0 for v in pieces) or all(v[4]<0 for v in pieces):
                face(pieces,'skin')
                continue
            outside,inside=partition(pieces,3,0)
            face(outside,'skin')
            if not inside:
                continue
            outside,inside=partition(inside,4,0)
            face(outside,'skin')
            if not low and inside:
                margin,inside=partition(inside,3,.043)
                face(margin,'stubble')
            face(inside,'beard')
    if not neck:p.face(rings[0],'skin')
    p.face(rings[-1][::-1],'skin')
