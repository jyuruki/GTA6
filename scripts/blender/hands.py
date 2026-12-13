"""Wrist, thumb and two finger controls on each hand of the fitted cast."""
from math import cos, sin
from studio import TAU, section
from fabric import bend, ease, weight_layer, sleeve_rings, sleeve_weights


def wrist_bones(bones, j, side, wrist):
    x, y, z = wrist
    s = 2*j-1

    def point(a, b, c):
        return x+s*a, y-b, z+c

    knuckle = point(.004, .075, -.008)
    hinge = point(.004, .109, -.008)
    bones[39+j] = ('Hand'+side, 16+j, wrist, knuckle)
    bones[41+j] = ('Fingers'+side, 39+j, knuckle, hinge)
    bones[43+j] = ('Fingertips'+side, 41+j, hinge, point(-.016, .15, -.009))
    bones[45+j] = ('Thumb'+side, 39+j, point(-.006, .027, -.019), point(-.025, .087, -.058))


def forearm(part, shoulder, elbow, wrist, fit, rows):
    """Use the same loop on both sides of the wrist crease."""
    x, y, z = wrist
    n = 10
    loop = section(x, y, z, .025*fit, .030*fit, n)
    rings = sleeve_rings(shoulder, elbow, wrist, fit, rows[:-1]+[(.942, .027, .031)], False, n)
    rings.append([loop[(n//2-i) % n] for i in range(n)])
    part.loft(rings, 'skin', False)
    obj = part.build()
    sleeve_weights(obj, shoulder, elbow, wrist, False)
    weight_layer(obj, lambda a,h,d: bend(y-h, .052))
    return loop


def hand(model, wrist, s, fit, loop):
    j = int(s > 0)
    x, y, z = wrist
    palm = model.part('Palm • wrist crease', 39+j)
    rows = [(.083, .001, -.008, .017, .033), (.07, .004, -.007, .021, .042),
            (.058, .005, -.006, .022, .041), (.038, .005, -.005, .023, .038),
            (.021, .002, -.003, .024, .033), (.009, .001, -.001, .024, .031)]
    rings = [section(x+s*a, y-t, z+b, w*fit, d*fit, 10) for t,a,b,w,d in rows]
    palm.loft(rings+[loop], 'skin', False)
    palm.face(rings[0], 'skin')
    # The pads of the thumb and heel make an asymmetric arch inside the palm.
    palm.oval((x-s*.010, y-.044, z-.018), (.013*fit, .026, .018*fit), 'skin', 8, 4)
    weight_layer(palm.build(), lambda a,h,d: bend(y-h, .046)-1)
    thumb = model.part('Thumb • opposition', 45+j)
    thumb.pipe([(x+s*a, y-b, z+c) for a,b,c in [
        (-.006,.027,-.019),(-.009,.043,-.036),(-.013,.054,-.045),
        (-.020,.071,-.054),(-.026,.084,-.058),(-.028,.088,-.059)]],
        [.014,.013,.0125,.011,.009,.005], 'skin', 8)
    weight_layer(thumb.build(), lambda a,h,d: ease((y-h-.023)/.033)-1)

    proximal = model.part('Hand • knuckles', 41+j, 'open')
    tip = model.part('Hand • fingertips', 43+j, 'open')
    closed = model.part('Hand • flexed', 39+j, 'closed')
    for k, length in enumerate([.079,.084,.075,.058]):
        b = z+(-.036+k*.019)*fit
        radius = [.010,.0102,.0095,.0084][k]*fit
        end = length+.069

        def ring(h, a, r):
            spread = (k-1.5)*.0026*max(0, h-.075)/length
            return [(x+s*a+r*radius*sin(TAU*i/8), y-h, b+spread+r*radius*cos(TAU*i/8)) for i in range(8)]

        rows = [(.065,.004,.94),(.077,.004,1.06),(.091,.006,.98),(.104,.005,.92),(.109,.004,.98)]
        rings = [ring(*row) for row in rows]
        proximal.loft(rings, 'skin', False)
        proximal.face(rings[0], 'skin')
        rings = [rings[-1]]+[ring(.109+f*(end-.109), a, r) for f,a,r in [
            (.26,.002,.90),(.66,-.004,.83),(.86,-.010,.79),(.976,-.013,.56),(1,-.014,.30)]]
        tip.loft(rings, 'skin', False)
        tip.face(rings[-1][::-1], 'skin')
        # A narrow nail plate follows the two curved end segments.
        for lo, hi in zip(rings[2:4], rings[3:5]):
            for i in ((1, 2) if s > 0 else (5, 6)):
                tip.face([(a+s*.00065,h,d) for a,h,d in (lo[i],hi[i],hi[i+1],lo[i+1])],
                         'blush', (s,0,0))
        path = [(0,.003),(.30,0),(.47,-.008),(.53,-.028),(.36,-.042),(.186,-.043)]
        closed.pipe([(x+a*s, y-.069-f*length, b+(k-1.5)*f*.0028) for f,a in path],
                    [radius*r for r in (1.04,1,.94,.89,.73,.48)], 'skin', 6)
    weight_layer(proximal.build(), lambda a,h,d: bend(y-h-.075,.016)-1 if y-h < .092 else bend(y-h-.109,.017))
    weight_layer(tip.build(), lambda a,h,d: bend(y-h-.109,.017)-1)
    closed.build()
