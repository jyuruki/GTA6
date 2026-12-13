"""Form a single continuous opening around each tyre, in vehicle axes."""
from math import cos, pi, sqrt


class WheelOpenings:
    def __init__(self, hubs, wheel, width, tall):
        self.hubs = hubs
        self.wheel = wheel
        self.width = width
        self.tall = tall
        self.cy = wheel + .022
        self.sill = .26 if tall else .207
        # Include the swept depth of the shoulder when the front axle turns.
        self.inside = wheel * 1.084
        self.outside = self.inside + (.052 if tall else .041)
        self.leg = .018
        self.crown = width - .076 + .375 * wheel + .008

    def span(self, hub, direction):
        # Leave a little more metal behind the front tyre for the
        # leading edge of the door to swing past the return.
        if direction > 0 and hub == self.hubs[0] and not self.tall:
            return self.outside + .032
        return self.outside

    def local(self, z, hub):
        return (z - hub) / self.span(hub, z - hub)

    def stations(self, seams):
        # Put the body, lip and liner on the same angular cuts. If a door
        # or deck seam lands near a cut, move the cut to that seam.
        stations = set(seams)
        for hub in self.hubs:
            for side in (-1, 1):
                span = self.span(hub, side)
                stations.add(hub + side * span)
                stations.add(hub + side * (span + self.leg))
                for d in (.12, .25):
                    z = hub + side * (span + d)
                    if all(abs(q - z) > .063 for q in stations):
                        stations.add(z)
            for i in range(1, 18):
                u = cos(pi * i / 18)
                z = hub + self.span(hub, u) * u
                if all(abs(q - z) > .004 for q in stations):
                    stations.add(z)
        return sorted(stations)

    def height(self, z):
        distance = min(abs(self.local(z, c)) for c in self.hubs) * self.outside
        if distance > self.outside + 1e-6:
            return self.sill
        return self.cy + sqrt(max(0, self.outside**2 - distance**2))

    def opening(self, z):
        return any(abs(z - c) < self.span(c, z - c) + self.leg - 1e-6 for c in self.hubs)

    def flank(self, width, low, high, z):
        # Ease the shoulder away from the belt and into the rolled return.
        # The moving door shares this outer edge in its closed position.
        arch = min(abs(z - c) for c in self.hubs)
        weight = max(0, min(1, 1 - (arch - self.outside + .078) / .411))
        weight = weight * weight * (3 - 2 * weight)
        rise = max(0, (low - self.cy) / self.outside)
        reach = self.width + (.022 if self.tall else .015) + rise * .021
        bottom = width * .954 + weight * (reach - width * .954)
        shoulder = width + weight * (reach + .006 - width)
        return [(bottom, low, z),
                (bottom * .57 + shoulder * .43 + .002, low * .64 + high * .36, z),
                (shoulder - .004, low * .18 + high * .82, z),
                (shoulder, high, z)]

    def finish(self, panel, skirt, side, zs, edge):
        for hub in self.hubs:
            # Walk up one straight return, over the opening and down the
            # other side. Use the exact sill vertices, including roundoff.
            cuts = [z for z in zs if abs(z - hub) <= self.span(hub, z - hub) + self.leg + 1e-6]
            rows = []
            for z in cuts:
                x, y, _ = edge(z)[0]
                dx = max(-1, min(1, self.local(z, hub)))
                dy = max(0, (y - self.cy) / self.outside)
                def contour(u, radius):
                    return (side * u, y + dy * (radius - self.outside),
                            z + dx * (radius - self.span(hub, dx)))
                rows.append([(side * x, y, z),
                             contour(self.crown - .004, self.inside + .014),
                             contour(self.crown, self.inside + .006),
                             contour(self.crown - .007, self.inside),
                             contour(self.width - .54, self.inside)])
            slot = 'graphite' if self.tall else 'paint'
            centre = (side * (self.width - .54), self.cy, hub)
            for a, b in zip(rows, rows[1:]):
                # Adjacent strips share both positions and indices. The
                # face behind the tyre stays dark when viewed at full lock.
                for k in range(3):
                    panel.face([a[k], b[k], b[k+1], a[k+1]], slot, (side, 0, 0))
                middle = .5 * (a[-1][2] + b[-1][2])
                skirt.face([a[3], b[3], b[4], a[4]], 'inlet', (0, -.8, hub - middle))
                skirt.face([a[4], b[4], centre], 'black', (side, 0, 0))
            skirt.face([rows[-1][-1], rows[0][-1], centre], 'black', (side, 0, 0))
            for a in (rows[0], rows[-1]):
                skirt.face([a[0], a[1], a[2], a[3]], 'carbon', (0, -1, 0))
                skirt.face([a[0], a[3], a[4]], 'carbon', (0, -1, 0))

    def trim_card(self, door, side, hinge, end, belt):
        # Follow the front opening up to the hinge. A flat rectangular
        # interior panel would cut right across the tyre on tall bodies.
        low, top = self.sill + .113, belt - .069
        radius = self.span(self.hubs[0], 1) + .009
        rings = []
        for t in (0, .27, .50, .70, .83, .93, 1):
            y = low + t * (top - low)
            reach = sqrt(max(0, radius**2 - max(0, y-self.cy)**2))
            start = max(self.hubs[0] + reach, hinge + .006)
            a, b = sorted([side * (self.width - d) for d in (.216, .164)])
            rings.append([(a, y, start), (b, y, start), (b, y, end), (a, y, end)])
        door.loft(rings, lambda j, _: 'graphite' if j == 5 else 'interior')

    def dash(self, panel, belt, front):
        # The bottom of the dash rises over the toe boxes. The edge at
        # the windshield, instrument mounts and centre display stay put.
        x = self.width * .78
        bottom, top = belt - .2395, belt - .0025
        rings = []
        for t in (0, .25, .50, .72, .87, 1):
            y = bottom + t * (top - bottom)
            reach = sqrt(max(0, (self.wheel*1.119)**2 - (y-self.cy)**2))
            start = max(front - .045, self.hubs[0] + reach)
            rings.append([(-x, y, start), (x, y, start),
                          (x, y, front+.345), (-x, y, front+.345)])
        panel.loft(rings, 'interior')
