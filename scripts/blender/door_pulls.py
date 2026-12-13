"""Door pulls built in vehicle space. Publish the exact two grip centres."""
from math import cos, sin, pi


def door_pulls(model, doors, side, edge, end, belt, width):
    # The upper door panel between its midpoint and the latch is a ruled
    # surface. Sample that panel rather than the nominal cabin width.
    def skin(y, z):
        def height(row):
            for a, b in zip(row, row[1:]):
                if b[1] >= y:
                    return a[0] + (b[0]-a[0])*(y-a[1])/(b[1]-a[1])
            return row[-1][0]
        a, b = height(edge(0)), height(edge(end))
        return a+(b-a)*z/end

    bright = model.key in ('Duval', 'Arrow', 'Lark', 'Grove', 'Mesa')
    def pull(inside):
        sign = -1 if inside else 1
        y = belt - (.121 if inside else .112)
        z = -.224 if inside else .162
        x = width-.216 if inside else skin(y, z)
        rise = .047 if inside else .041
        trim = 'metal' if inside else 'chrome' if bright else 'alloy'

        def pt(d, h, u):
            # The handle sits in a shallow oval gasket with two cast feet.
            base = x if inside else skin(y+h, z+u)
            return (side*(base+sign*d), y+h, z+u)

        rim = [(.028*sin(k*pi/6), .060*(1 if k < 3 or k > 9 else -1 if 3 < k < 9 else 0)+.055*cos(k*pi/6)) for k in range(12)]
        dark = [pt(.004, h, u) for h, u in rim]
        foot = [pt(-.006, 1.16*h, 1.06*u) for h, u in rim]
        for i in range(len(rim)):
            normal = (side*sign*.21, rim[i][0], rim[i][1])
            doors.face([foot[i-1], foot[i], dark[i], dark[i-1]], 'graphite', normal)
            doors.face([dark[i-1], dark[i], pt(.004, 0, 0)], 'seal', (side*sign, 0, 0))

        # Broad flat crest, shadow line and chamfered return. The ends
        # bend into the two mounts, leaving room for curled fingertips.
        profile = [(.009, -.007), (.009, .005), (.005, .012),
                   (-.006, .011), (-.010, .003), (-.009, -.009), (.004, -.011)]
        rows = []
        for u, d, taper in [(-.103, .001, .87), (-.094, rise*.73, 1),
                            (-.077, rise, 1), (.072, rise, 1),
                            (.093, rise*.79, 1), (.104, .001, .88)]:
            rows.append([pt(d+q*taper, h*taper, u) for q, h in profile])
        for a, b in zip(rows, rows[1:]):
            for i in range(len(profile)):
                q, h = profile[i]
                doors.face([a[i-1], a[i], b[i], b[i-1]], trim if i in (1, 2, 3) else 'graphite',
                           (side*sign*q, h, 0))
        doors.face(rows[0], 'graphite', (0, 0, -1))
        doors.face(rows[-1], 'graphite', (0, 0, 1))
        return [round(x+sign*rise, 4), round(y, 4), z]

    model.meta['pulls'] = [pull(False), pull(True)]
