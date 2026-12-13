"""Recessed intake pockets between the moving door and the rear return."""


def sculpt_intake(key, side, section, cuts, body, trim):
    # Replace two rows of quads, keeping every point on the surrounding
    # four sides. Never layer a coloured decal over an unbroken flank.
    first, last = cuts[0], cuts[-1]
    surround = section(first)[1:4] + [section(z)[3] for z in cuts[1:]]
    surround += [section(last)[2]] + [section(z)[1] for z in reversed(cuts[1:])]
    assert len(surround) == 12
    normal = (side, 0, 0)

    def point(z, u, raise_by=0):
        a, b, c = section(z)[1:4]
        y = a[1] + u * (c[1]-a[1])
        p, q = (a, b) if y < b[1] else (b, c)
        x = p[0] + (q[0]-p[0]) * (y-p[1]) / (q[1]-p[1])
        return (side * (x+raise_by), y, z)

    # Heights are local to the haunch. The convertible, two grand
    # tourers and wedge bodies each need different lip and vane geometry.
    if key in ('Fronda', 'Vento'):
        upper = [.52, .76, .84, .887, .89]
        lower = [.195, .143, .186, .289, .603]
        lean, slats = .036, (1 if key == 'Fronda' else 2)
    elif key in ('Arrow', 'Duval', 'Lark'):
        upper = [.59, .636, .66, .69, .687]
        lower = [.332, .346, .372, .41, .468]
        lean, slats = .012, (1 if key == 'Duval' else 2)
    else:
        upper = [.427, .604, .745, .827, .838]
        lower = [.183, .198, .262, .354, .531]
        lean, slats = .024, (1 if key == 'Fiore' else 2)

    arc = [.452, cuts[1], cuts[2], cuts[3], .818]
    mid = lambda j: (upper[j]+lower[j])/2
    profile = [(arc[0], lower[0]), (.426, mid(0))]
    profile += list(zip(arc, upper))
    profile += [(.842, mid(-1))] + list(zip(arc, lower))[:0:-1]
    assert len(profile) == len(surround)
    def ring(scale, lip):
        return [point(.641+(z-.641)*scale, .51+(u-.51)*scale,
                      lip+lean*(z-.426)/.416) for z, u in profile]

    def band(part, before, after, color):
        for i in range(len(before)):
            part.face((before[i-1], before[i], after[i], after[i-1]), color, normal)

    outer = [(side*x, y, z) for x, y, z in surround]
    top, bevel, throat = ring(1, .005), ring(.921, .013), ring(.821, -.059)
    band(body, outer, top, 'paint')
    band(body, top, bevel, 'paint')
    band(trim, bevel, throat, 'carbon')
    center = point(.641, .51, -.071)
    for i in range(len(throat)):
        trim.face((throat[i-1], throat[i], center), 'inlet', normal)
    finish = 'chrome' if key in ('Duval', 'Lark', 'Fronda') else 'metal'
    for i in range(slats):
        def rib(dy, offset):
            points = []
            for j, z in enumerate(arc):
                u = lower[j] + (upper[j]-lower[j]) * (i+1)/(slats+1)
                # Sink each end into the walls behind the return.
                along = z + (-.045 if j == 0 else .045 if j == len(arc)-1 else 0)
                depth = offset+lean*(z-.426)/.416
                points.append(point(along, u+dy, depth-(.046 if along != z else 0)))
            return points
        a, b, c = rib(-.023, -.011), rib(.006, .002), rib(.017, -.023)
        for j in range(4):
            trim.face((a[j], b[j], b[j+1], a[j+1]), finish, normal)
            trim.face((b[j], c[j], c[j+1], b[j+1]), 'graphite', (0, 1, 0))
