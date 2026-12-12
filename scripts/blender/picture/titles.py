"""Raised-print opening and closing cards, shot on a moving copy stand."""
from lot import *
from random import Random

def titles():
    lot('01   •   Seventeen moons')
    ink='#202c39'
    card='#e4877c'
    cream='#ffeac0'
    white='#fff0d2'
    red='#7b2c2e'
    gold=material('#eaba64',.6,.27)
    foil=material('#f2c476',.42,.31)
    dark=material('#245450',.13,.46)
    paper=material(card,.04,.62)
    box('Lacquered counter',(0,0,-.065),(2.2,1.6,.105),dark,.005)
    for j in range(8):
        y=(j-4)*.117
        box('Seam',(0,y,-.011),(2.1,.002,.002),ink)
    for i in range(7):
        p=empty('Paid stubs',pos=(-.017,.012,-.009+i*.001),rot=(0,0,R(7-i*1.55)))
        box('Rough-cut stack',(0,0,0),(.81,.358,.0008),'#da846e' if i%2 else '#ffd9a6',.00028,parent=p)
    ticket=empty('Transfer • punchcard')
    box('Pink pulp',(0,0,0),(.81,.352,.004),paper,.001,parent=ticket)
    for x in [-.393,.393]:
        for j in range(15):
            cyl('Punched scallop',(x,(j-7)*.022,.0022),.005,.0003,red,parent=ticket,n=16)
    for h in [-1,1]:
        for d,w,paint in [(.153,.003,ink),(.146,.0014,red)]:
            box('Border',(0,h*d,.0021),(.75,w,.00033),paint,parent=ticket)
        box('Border',(.375*h,0,.0021),(.002,.306,.00033),ink,parent=ticket)
    for i in range(17):
        x=(i-8)*.041
        for y in [.111]:
            cyl('Moon • punched',(x,y,.0025),.011,.00054,ink,parent=ticket)
            cyl('Moon • waxing',(x+.004,y+.0024,.0029),.0093,.00055,card,parent=ticket)
    def words(text,x,y,z,width,tint,face='Serif-BoldItalic',space=1):
        return lettering(text,(x,y,z),width,tint,face,parent=ticket,sp=space)
    for y,paint in [(.007,red),(.012,cream),(.016,ink)]:
        words('Supper Service',0,y,.0038+y*.2,.632,paint)
    words('A  P I C T U R E    B Y    M A E   &   A L M A',0,-.109,.005,.479,ink,'Sans-Bold',1.05)
    for x in [-.3,.3]:
        box('Printer rule',(x,-.107,.0027),(.065,.002,.0005),red,parent=ticket)
        for i in [-1,1]:
            cyl('Terminal',(x+.032*i,-.107,.0027),.0036,.0005,red,parent=ticket,n=10)
    for x,y,a in [(-.491,.24,25),(.48,-.221,12),(-.51,-.28,80)]:
        spool=empty('Spool',pos=(x,y,.059),rot=(0,0,R(a)))
        cyl('Film stock',(0,0,0),.123,.069,ink,.003,parent=spool,n=64)
        for h in [-1,1]:
            cyl('Brass flange',(0,0,h*.04),.133,.005,gold,.001,parent=spool,n=64)
        cyl('Knurled spindle',(0,0,.047),.026,.013,ink,.001,parent=spool)
        for i in range(6):
            a=tau*i/6
            cyl('Reel window',(.079*cos(a),.079*sin(a),.043),.032,.001,ink,parent=spool)
    light=lamp('Soft port light',(-.35,-.26,.89),(0,0,0),11.8,.58,'#fff1d4')
    lamp('Window bounce',(.38,.39,.43),(0,0,0),4,.37,'#ffc290')
    move(ticket,0,(-.006,0,.003),(0,0,R(-4)))
    move(ticket,4.99,(0,0,.003),(0,0,R(1.3)))
    camera('Transfer no. 17',0,[(0,(.012,-.212,1.39),(0,0,.004)),(2.6,(.006,-.16,1.28),(0,0,.004)),(5,(0,-.101,1.21),(0,0,.004))],49,4)
    lot('07   •   The last place')
    box('Board',(0,0,-.056),(2.6,1.35,.089),material('#133e41',.1,.58),.02)
    for i in range(2):
        for s in [-1,1]:
            box('Inlay',(0,s*(.195+i*.007),-.011),(.861+i*.014,.002,.001),foil)
            box('Inlay',(s*(.43+i*.007),0,-.011),(.002,.39+i*.014,.001),foil)
    for s in [-1,1]:
        for y in [-1,1]:
            cyl('Stud',(s*.399,y*.162,-.009),.008,.005,gold)
        box('Rule',(s*.294,-.009,-.009),(.124,.002,.002),foil)
    lettering('Fin',(0,.034,.0),.274,white,deep=.0023)
    lettering('T H U R S D A Y   •   T H E   B A Y S I D E   P R I N T',(0,-.116,-.005),.5,foil,'Sans-Bold',deep=.0007)
    spare=prop('key',(-.257,.045,-.049),(P/2,0,P+.2),.87)
    move(spare,57,(-.463,.014,-.046),(P/2,0,P+.98))
    move(spare,57.64,(-.246,.061,-.05),(P/2,0,P+.29))
    move(spare,58.08,(-.246,.061,-.05),(P/2,0,P+.16))
    lamp('Last light',(-.13,-.02,.968),(0,0,0),16,.69,'#ffdfb1')
    camera('Fin',57,[(57,(0,-.072,1.28),(0,0,0)),(62,(0,-.097,1.33),(0,0,0))],47,5.6)
