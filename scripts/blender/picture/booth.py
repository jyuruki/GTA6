"""The front of Birdie's route 17 coach and its punchboard."""
from lot import *
from performers import actor
from waterfront import backdrop,skyline

def booth():
    lot('02   •   Pink transfers')
    teal=material('#19635e',.22,.35)
    green=material('#134547',.29,.31)
    brass=material('#dba94c',.62,.24)
    trim=material('#dee3cf',.45,.32)
    ivory='#f4dfb7'
    black='#233036'
    leather=material('#813a29',0,.5)
    amber=material('#ffcf78',glow=2.4)
    backdrop(8,1,3)
    skyline(5,-5,6,.49,1.15)
    box('Deck',(0,1.8,-.02),(2.7,6,.04),black)
    box('Ceiling',(.25,1.84,2.12),(2.67,6,.112),teal,.042)
    box('Front bulkhead',(.18,.584,.59),(2.83,.083,1.193),green,.028)
    box('Cab seal',(.18,.558,1.207),(2.77,.133,.09),brass,.016)
    for x in [-1.094,1.371]:
        box('Casing',(x,1.87,.476),(.11,5.44,1.11),teal,.04)
        for h in [1.038,1.883]:
            box('Moulding',(x,1.87,h),(.133,5.4,.097),ivory,.023)
        for i in range(5):
            box('Mullion',(x,-.384+i*1.014,1.439),(.096,.082,.904),green,.022)
        box('Window sky',(x*2,1.87,1.348),(.096,8,2.11),material('#ffb570',glow=1.5))
        for j in range(7):
            box('Moving ochre light',(x*1.8,-.63+j*.857,.894),(.14,.143,1.565),material('#942e2c',glow=.9))
    for x in [-.796,.666]:
        rod('Brass stanchion',(x,.523,.05),(x,.523,2.119),.035,brass)
        for j in range(8):
            y=1.15+j*.438
            box('Seat',(x,y,.856),(.594,.116,.678),leather,.054)
            line('Rail',[(x-.21,y,1.184),(x-.16,y,1.252),(x+.16,y,1.252),(x+.21,y,1.184)],.015,trim)
    box('Fare board',(.031,.82,1.777),(1.534,.096,.39),teal,.02)
    box('Letter board',(.031,.768,1.777),(1.456,.014,.292),black,.006)
    lettering('17   •   BAYSIDE',(.031,.755,1.777),1.155,amber,'Sans-Bold',(P/2,0,0),sp=1.21)
    for x in [-.646,.646]:
        line('Grab loop',[(x,.27,2.089),(x-.091,.27,1.693),(x+.091,.27,1.693)],.021,ivory,loop=True)
    for i in range(3):
        box('Overhead diffuser',(0,.009+i*1.106,2.047),(.649,.164,.041),amber,.02)
    box('Cab seat',(0,.17,.836),(.564,.15,.77),leather,.06)
    box('Seat cushion',(0,-.029,.487),(.562,.491,.139),leather,.048)
    for x in [-.16,-.07,.019,.109,.199]:
        block=box('Stitched leather',(x,.089,.882),(.079,.052,.46),leather,.018)
    rod('Wheel • post',(.21,-.716,.176),(.21,-.419,.883),.045,trim)
    ring('Steering wheel',(.21,-.443,.876),.244,.017,black,(R(-22),0,0))
    for a in [0,P,1.5*P]:
        rod('Spoke',(.21,-.443,.876),(.21+.235*cos(a),-.443+.221*sin(a),.876-.089*sin(a)),.011,trim)
    cyl('Horn',(.21,-.443,.89),.061,.051,brass,.011,(R(-22),0,0))
    box('Fare machine',(-.535,-.431,.425),(.283,.264,.846),teal,.043)
    box('Hopper',(-.535,-.431,.864),(.309,.296,.084),brass,.02)
    box('Slotted plate',(-.535,-.431,.921),(.239,.21,.046),green,.013)
    box('Drop',(-.535,-.431,.946),(.153,.025,.021),black,.008)
    for x in [-.607,-.464]:
        cyl('Machine screws',(x,-.568,.733),.018,.02,trim,.003,(P/2,0,0))
    lettering('EXACT FARE',(-.535,-.571,.62),.219,ivory,'Sans-Bold',(P/2,0,0))
    for j in range(4):
        box('Vent',(-.535,-.565,.53-.039*j),(.196,.02,.011),black,.004)

    driver=actor('Birdie',(0,0,0))
    driver.sit(5,-.009,.244)
    driver.arm_at(5,'L',(42,4,-8),(37,3,10))
    for t,lift,bend,turn,sway in [(5,30,49,8,-8),(6.15,53,52,3,0),(7.3,49,58,4,-4),(8.54,56,54,3,1),
                                 (9.37,44,51,5,-3),(10.37,31,57,4,-6),(12.46,31,59,5,-4),(14,22,41,6,-6)]:
        driver.arm_at(t,'R',(lift,-turn,sway),(bend,1,-3))
    for t,rx,ry,rz in [(5,-16,-7,-26),(6,-11,-4,-14),(7,-9,1,-7),(8.22,-1,0,-3),(9.1,3,0,-5),
                       (10.4,-5,3,-9),(10.96,2,1,-8),(11.8,-1,-3,-6),(12.4,3,1,16),(13.45,-5,0,29),(14,-1,0,22)]:
        driver.head(t,rx,ry,rz)
    for t in [5.61,8.31,11.66,12.68]:
        driver.blink(t)
    for t,x,y,z in [(5,-5,1,-3),(6.58,-9,-2,-4),(9.26,-7,-1,-5),(10.63,-2,0,-1),(13.99,-3,0,3)]:
        driver.waist(t,x,y,z)
    transfer=prop('ticket',(0,0,0),scale=1.18)
    driver.attach(transfer,'Forearm.R',(.013,-.014,-.073),(-104,-7,-2))
    transfer.location+=transfer.rotation_euler.to_matrix() @ T((-.083,-.022,.014))*1.18
    rim=lamp('Rim',(-.535,.375,1.892),(0,0,.94),28,.417,'#fd9949')
    lamp('Afternoon sun',(-.87,-1.4,2.112),(0,0,1.235),54,1.2,'#ffe0ba')
    lamp('Glance',(.769,-.521,1.598),(0,0,1.344),14,.583,'#b3d4e2')
    lamp('Aisle',(0,2.66,1.948),(0,2,.056),30,1.2,'#ffc288')
    camera('The last seat',5,[(5,(-.214,-1.357,1.047),(-.233,-.445,.877)),
                              (6.24,(-.184,-1.193,1.113),(-.175,-.531,1.019)),
                              (8.693,(-.172,-1.135,1.144),(-.185,-.515,1.071))],54,7.1)
    camera('All aboard',8.667,[(8.667,(-.336,-1.91,1.362),(-.063,-.019,1.219),(0,-.153,1.326)),
                             (11.29,(-.218,-1.597,1.35),(-.045,-.049,1.261),(0,-.147,1.324)),
                             (14,(-.008,-1.503,1.394),(.018,-.025,1.279),(0,-.15,1.319))],52,3.5)
