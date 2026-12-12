"""A short, rounded body from the first years of the supper route."""
from lot import *

def coach(origin=(0,0,0),heading=0,drive=True):
    group=empty('No.17   •   Coach',pos=origin,rot=(0,0,R(heading)))
    roll=empty('Sprung body',group)
    ruby=material('#ce4a38',.13,.325)
    teal=material('#267974',.25,.23)
    shade='#1a343a'
    paint='#ffe2a3'
    chrome=material('#d6b785',.68,.28)
    silver=material('#b7b4a4',.54,.24)
    glass=material('#282744',.15,.166)
    light=material('#ffcf84',glow=2.69)
    lamps=material('#ff903e',glow=3.2)
    redlight=material('#fd4f41',glow=2.1)
    black='#10222e'
    tyres=material('#292730',.1,.61)
    skirt=material('#92392e',.09,.52)
    def rect(name,x,y,h,l,w,d,col,bev=.02):
        return box(name,(x,y,h),(l,w,d),col,bev,parent=roll)
    def hub(name,x,y,z,r,long,col,by_y=False):
        return cyl(name,(x,y,z),r,long,col,.008,(P/2,0,0)if by_y else(0,P/2,0),roll)
    rect('Chassis',0,0,.621,7.84,1.86,.53,shade,.09)
    rect('Red coach belly',0,0,1.009,8.256,2.327,1.296,ruby,.235)
    rect('Saloon',0,0,2.046,8.226,2.29,1.426,paint,.166)
    rect('Shadow band',0,0,1.35,8.308,2.343,.189,teal,.089)
    rect('Chrome belt',0,0,1.26,8.307,2.365,.024,chrome,.011)
    rect('Gutter',0,0,2.712,8.319,2.343,.135,chrome,.056)
    rect('Round roof',0,0,2.773,8.297,2.319,.29,teal,.143)
    for k in range(5):
        rect('Cooling ribs',-2.92+k*.221,0,2.925,.149,1.4,.059,teal,.026)
    rect('Roof vent',1.66,0,2.96,1.56,1.296,.185,paint,.083)
    rect('Radiator',4.134,0,.94,.034,1.015,.55,shade,.012)
    for k in range(6):
        rect('Grille blades',4.171,0,.747+k*.072,.053,1.047,.028,silver,.012)
    hub('Wheel and wing',4.216,0,.958,.116,.062,chrome)
    hub('Enamel center',4.249,0,.958,.077,.01,teal)
    for end in [-1,1]:
        for side in [-1,1]:
            y=side*.502
            rect('Windshield surround',4.111*end,y,1.974,.047,.964,.916,teal)
            rect('Windshield',4.136*end,y,1.98,.047,.895,.849,glass)
            rect('Windshield • sun',4.159*end,y,2.279,.012,.833,.12,material('#c6735e',.35,.33))
            rect('Windshield • reflected sky',4.159*end,y,2.153,.013,.833,.06,material('#685369',.35,.29))
            if end==1:
                rod('Wiper',(4.174,y-.13,1.556),(4.174,y+.276,1.761),.017,black,roll)
            if end==1:
                for r,length,x,c in [(.174,.089,4.135,shade),(.155,.064,4.213,chrome),(.129,.027,4.258,light)]:
                    hub('Headlamp',x,.796*side,.935,r,length,c)
                hub('Signal',4.148,.809*side,1.195,.068,.059,lamps)
            else:
                for z in [.949,1.143]:
                    hub('Tail lamp',-4.136,side*.867,z,.077,.071,redlight)
            rect('Marker',3.76*end,.78*side,2.922,.131,.081,.06,lamps)
        rect('Bumper',4.14*end,0,.473,.213,2.386,.19,silver,.065)
        rect('Plate',4.253*end,0,.48,.023,.38,.14,shade,.009)
        rect('Destination board',4.134*end,0,2.56,.076,1.65,.246,shade,.031)
        lettering('17   BAYSIDE',(4.178*end,0,2.559),1.397,light,'Sans-Bold',(P/2,0,end*P/2),roll,1.16)
    for side in [-1,1]:
        def stripe(z,h,c):
            rect('Coachline',0,side*1.167,z,7.975,.024,h,c,.011)
        stripe(.673,.032,chrome)
        stripe(.598,.039,skirt)
        stripe(1.199,.025,paint)
        stripe(2.555,.103,teal)
        for k in range(8):
            x=-3.435+.968*k
            if k==7 and side==-1:
                rect('Door reveal',x,side*1.169,1.496,.946,.04,2.244,shade,.014)
                for d in [-1,1]:
                    rect('Leaf',x+.218*d,side*1.2,1.496,.402,.046,2.144,teal)
                    for z in [.957,1.955]:
                        rect('Safety glass',x+.218*d,side*1.226,z,.309,.023,.833,glass)
                    rect('Strike plate',x+.218*d,side*1.231,1.459,.308,.012,.052,chrome)
                continue
            rect('Window strip',x,1.153*side,1.965,.837,.038,.924,shade,.017)
            rect('Sash',x,1.177*side,1.984,.778,.02,.831,glass,.009)
            rect('Clerestory',x,1.19*side,2.268,.767,.015,.244,material('#ea995f',glow=.684),.006)
            rect('Catch',x,1.201*side,2.123,.773,.019,.024,silver,.006)
            rect('Glass',x,1.19*side,1.841,.748,.012,.526,material('#995965',0,.422,.3),.004)
            # Reflections travel across the riders on the far side of the glass.
            if k not in [2,4]:
                ball('Passenger • jacket',(x-.099,1.202*side,1.653),(.192,.011,.103),shade,parent=roll,n=12)
                ball('Passenger • hair',(x-.102,1.203*side,1.826),(.125,.013,.128),shade,parent=roll,n=16)
                ball('Profile',(x+.005,1.204*side,1.816),(.045,.013,.055),shade,parent=roll,n=12)
            if k in [0,2,6]:
                for u in [-.176,-.112]:
                    rod('Sky reflection',(x+u,side*1.229,1.606),(x+u+.267,side*1.229,2.085),.013,material('#e3ab8a',glow=.35),roll)
        rect('Side bill',-.046,1.185*side,.945,3.617,.051,.424,teal)
        lettering('MOON LINE    •    17',(-.046,side*1.215,.943),3.147,paint,'Sans-Bold',(P/2,0,0 if side==-1 else P),roll,1.17)
        for k in range(4):rect('Engine vents',-3.646,side*1.166,.776+.08*k,.47,.047,.039,shade,.018)
        for x in [-2.686,2.344]:
            hub('Well',x,1.16*side,.51,.609,.053,shade,True)
            pivot=empty('Hub carrier',group,(x,1.136*side,.516))
            radius=.516
            for r,y,width,color in [(.516,.002,.374,tyres),(.426,.188,.042,paint),(.375,.215,.041,tyres),(.316,.233,.036,silver),(.258,.251,.042,ruby),(.152,.279,.035,chrome)]:
                cyl('Road wheel',(0,y*side,0),r,width,color,min(width*.39,.061),(P/2,0,0),pivot,40)
            for k in range(6):
                a=tau*k/6
                cyl('Lug',(.189*cos(a),side*.277,.189*sin(a)),.018,.027,chrome,.005,(P/2,0,0),pivot,8)
            if drive:
                move(pivot,14,rot=(0,0,0))
                move(pivot,28,rot=(0,70/radius,0))
                linear_keys(pivot)
    if drive:
        move(group,14,(-35,0,0));move(group,28,(35,0,0))
        linear_keys(group)
        for i in range(58):
            t=14+i*.25
            move(roll,t,(0,0,.018*sin(t*4.53)+.012*sin(t*7.8)),(R(.3*cos(t*3.2)),R(.42*sin(t*5.8)),0))
    return group
