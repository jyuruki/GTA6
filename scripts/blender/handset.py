"""Pocket handset with a rubber edge, metal band and inlaid shopping list."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import clear, export
from bayside import kit, plate, rect, tube, print_on, surface, bake
from terminal_detail import disc


def phone(simple=False):
    m=kit('HandsetLo' if simple else 'Handset')
    p,q,t=m.layers
    m.palette.update(case='#242d37',frame='#768797',oled='#092333',mark='#f8ab45',
                     enamel='#43b6a4',cyan='#6ec4d0',lens='#19263c',list='#f1f4e8')
    m.meta=dict(grip=[-.0404,-.07087,-.028],angle=-.372,size=[.074,.153,.011])
    if simple:
        plate(p,0,0,0,.074,.153,.011,'case',.011)
        print_on(p,0,0,.0057,.068,.145,'oled',.009)
        return m.finish()
    rings=[]
    for z,w,h,r in [(-.0055,.069,.148,.009),(-.0044,.073,.152,.0105),
                    (-.003,.074,.153,.011),(.003,.074,.153,.011),
                    (.0048,.073,.152,.0105),(.0055,.07,.149,.009)]:
        rings.append([(x,y,z) for x,y in rect(0,0,w,h,r,4)])
    p.loft(rings[::-1],lambda j,i:('ink','case','frame','ink','case')[j])
    print_on(p,0,0,.00575,.068,.146,'oled',.009,3)
    # The lens barrels stand clear of their common bevelled mounting plate.
    plate(q,.012,.052,-.006,.037,.037,.003,'case',.01,3)
    for x,y in ((.02,.06),(.004,.044),(.02,.044)):
        for z,h,r,c in ((-.009,-.007,.00735,'frame'),(-.0094,-.0088,.00627,'ink'),
                        (-.00972,-.009,.00485,'lens'),(-.00981,-.0096,.00267,'oled')):
            tube(t,[(x,y,z),(x,y,h)],r,c,12,(0,1,0))
        tube(t,[(x+.001,y+.002,-.0101),(x+.001,y+.002,-.0096)],.00127,'cyan',6,(0,1,0))
    tube(q,[(.004,.06,-.008),(.004,.06,-.007)],.003,'lamp',9,(0,1,0))
    for side,y,h in ((1,.014,.025),(-1,.033,.011),(-1,.016,.011)):
        plate(q,side*.0371,y,0,.0014,h,.0033,'case',.00043)
    # The edge and glass stay at least 0.2 mm apart after quantisation.
    print_on(q,0,-.003,.006,.061,.111,'list',.005,2)
    print_on(q,-.005,.06,.006,.036,.004,'cyan',.0014,1)
    disc(q,-.0265,.06,.006,.0031,'mark',10)
    print_on(q,0,-.067,.006,.021,.0013,'mint',.0006)
    for i in range(6):
        y=.041-i*.0177
        disc(t,-.021,y,.0063,.0045,'enamel' if i<2 else 'metal',9)
        if i<2:
            for a,b in [((-.023,y),(-.021,y-.0017)),((-.021,y-.0017),(-.018,y+.0019))]:
                tube(t,[(*a,.00655),(*b,.00655)],.00064,'white',4,(0,0,1))
        w=[.032,.025,.036,.021,.028,.031][i]
        print_on(t,-.012+w/2,y+.002,.0063,w,.0033,'ink',.0007)
        print_on(t,-.012+w*.28,y-.0027,.0063,w*.56,.0021,'frame',.0007)
    return m.finish()


if __name__=='__main__':
    clear()
    phones=[phone(),phone(True)]
    for item in phones:
        surface(item)
        bake(item)
    export(phones,'studio-handset.js',50000)
