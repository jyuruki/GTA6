"""Delta positions and shared edges for the browser's indexed mesh stream."""
import base64


def unsigned(buf,v):
    while v>=128:
        buf.append(128|(v&127))
        v>>=7
    buf.append(v)


def signed(buf,v):
    unsigned(buf,v*2 if v>=0 else -v*2-1)


def faces(buf,polys):
    """Use exact references to the previous face wherever possible.

    The first two indices of the next quad often share the last edge
    in reverse. A run around a ring then needs just one byte per face
    for the operation and the material. Positions, winding and face
    order stay unchanged. See readEdges in studio-mesh.js.
    """
    last=(0,0,0)
    high=0
    for index,poly in polys:
        n=len(poly)
        a,b,c=poly[:3]
        kind=n-3
        values=poly
        if a==high and b==a+1 and c==b+1 and (n==3 or poly[3]==c+1):
            kind+=2
            values=()
        elif n==3:
            if a==last[2] and b==last[1]:
                kind,values=15,(c,)
            elif a==last[2]:
                kind,values=8,(b,c)
            elif a==last[0] and b==last[2] and c==high:
                kind,values=9,()
            elif a==high and b==last[0] and c==last[2]:
                kind,values=10,()
        elif len(last)==4 and a==last[3] and b==last[2]:
            d=poly[3]
            if c==high and d in (a+1,a+2):
                kind,values=3+d-a,()
            elif c==high and d==c+1:
                kind,values=6,()
            else:
                kind,values=7,(c,d)
        elif a==last[2] and b==high and c==high+1:
            kind,values=11,(poly[3],)
        elif a==last[1] and poly[3]==last[2]:
            if b==high and c==b+1:kind,values=12,()
            elif b==high:kind,values=13,(c,)
            elif c==high:kind,values=14,(b,)
        unsigned(buf,index*16+kind)
        prev=last[-1]
        for v in values:
            signed(buf,v-prev)
            prev=v
        high=max(high,max(poly)+1)
        last=poly


def encode(points,polys):
    """Write the smaller of the plain and edge-indexed representations."""
    buf=bytearray()
    unsigned(buf,len(points))
    prev=[0,0,0]
    for v in points:
        for k in range(3):
            signed(buf,v[k]-prev[k])
        prev=v

    shared=bytearray(buf)
    faces(shared,polys)
    last=0
    for index,poly in polys:
        unsigned(buf,index*2+len(poly)-3)
        for v in poly:
            signed(buf,v-last)
            last=v
    if (len(shared)+2)//3 < (len(buf)+2)//3:
        return '!'+base64.b64encode(shared).decode()
    return base64.b64encode(buf).decode()
