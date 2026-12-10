# Leonida geography and venue references

Research checked on **10 December 2026**. The official sources below were fetched
successfully and the map preview and Georgia Aquarium floor plan were visually
inspected. These are reference sources; their images are not bundled in the game.

## Official map

Rockstar now provides an official Leonida map, so the geography does not need to be
based on pre-release fan speculation:

- [Rockstar downloads — Leonida Map & Cover Art Poster](https://www.rockstargames.com/VI/downloads)
- [Official map preview](https://www.rockstargames.com/VI/_next/static/media/Leonida_Map_Poster.08ir77j-.26ny.jpg)
- [Official printable map ZIP](https://media-rockstargames-com.akamaized.net/VI/downloads/artwork_wallpapers/Leonida_Map_Poster_Printable.zip)
- [Rockstar places and regional descriptions](https://www.rockstargames.com/VI/only-in-leonida)

The downloaded archive contains `Leonida_Map_Poster_Printable.jpg`, a
**5775 × 7900 pixel CMYK image**. Its printed scale is **2 inches = 1 mile**;
at 300 dpi that is 600 pixels per mile, or about 2.68224 metres per source pixel.
The archive SHA-256 was
`6871bed752b2ee2b8c7be024f31c641a0bd22c3c70c737a6763a6d7117d9134b`.

The game's existing `state-geography.js` already digitizes this poster. Its survey
space is a **621 × 850** reduced overview; contours are encoded in quarter pixels
and road centerlines in eightieth pixels. `state-world.js` converts this survey to
metres. Replacing that registered coastline with an invented outline would make
the geography less accurate.

The map confirms the following broad arrangement:

| Region | Confirmed plan-view character |
| --- | --- |
| Vice City / Vice Beach | Southeastern mainland city and eastern barrier beach, separated by bays and connected by causeways |
| Port Gellhorn | Western coastal settlement, with Draper Island to its northwest |
| Ambrosia | Inland town west of Lake Leonida, with Allied Crystal south of its center |
| Mount Kalaga | Northern interior park and ridges, between Grayson and Millport |
| Grassrivers | Southern mainland wetlands, west of Hamlet and north of Watson Bay |
| Leonida Keys | Southern island chain, Key Lento in the east and Southwind / Mile Zero in the west |

The poster spells **Belville**. The legacy `bellville` and `bellvillecenter` IDs
can remain stable while the displayed name uses the official spelling.

The official **Vice City Oceanarium** label is on **Catalan Key**, south of Port
Vice City, near Courtland Park and west of Gloriana Key. This is the useful
geographic reference for the aquarium. Its interior layout, floor count and tank
dimensions cannot be established from the poster. No zoo location or layout was
verified from these official materials.

Additional chart destinations now expose Catalan Key, Gloriana Key, Courtland
Park, Peacock Bay, Southside, Bluegrass, Moreau, Richard Barebone State Park and
Emerald Springs through the existing routing system. These mark approximate
district access points on the surveyed road network, not newly verified buildings
or exact entrance coordinates.

## Real aquarium planning

- [Georgia Aquarium visitor map](https://www.georgiaaquarium.org/aquarium-map/)
- [Current official map image](https://www.georgiaaquarium.org/wp-content/uploads/2025/10/aquarium-map-9.jpg)
- [Behind the Seas tour and support facilities](https://www.georgiaaquarium.org/experience/behind-the-seas-tour/)

The inspected floor plan has a central visitor hall with distinct gallery loops:
freshwater / River Scout, Tropical Diver, Cold Water Quest, Ocean Voyager and a
separate shark gallery. A tunnel and a large viewing area offer different views
of the ocean habitat. Theater wings are separated from ordinary viewing loops.
The plan also shows an upstairs café, ramps and elevators, restrooms, first aid,
guest services, a group entrance, and a gift-shop exit.

The official behind-the-scenes tour explicitly identifies a filtration room,
veterinary suite, animal holding spaces, meal preparation and coral propagation.
These functions explain why a credible game aquarium needs volume and access
behind its tanks instead of tanks touching every exterior wall.

Design interpretation for this game: public entrance / orientation hall, a
continuous clearly signposted visitor circuit, separate environmental galleries,
a deep ocean habitat with a dry public tunnel, a connected service corridor,
quarantine / treatment rooms, life-support equipment, food preparation and a
loading access. Visitors should never need to cross a tank, keeper yard or
service room to reach the next gallery. Species that need different salinity,
temperature or predator separation belong in separate habitats.

## Real zoo planning

- [Zoo Miami official interactive map](https://www.zoomiami.org/zoo-map)

The accessible map page identifies habitat-specific animals including Asian and
African elephants, Sumatran tiger, Malayan tapir, giant river otter, jaguar,
giraffe, zebra, black rhino, gorilla and giant tortoise. It also links visitor
amenities, education and conservation programs. The map's separately hosted
background image returned HTTP 403 during this review; it was not used to claim
exact path dimensions or detailed back-of-house circulation.

Design interpretation for this game: a shaded public loop with habitat branches,
clear return paths, restrooms and food near gathering areas, viewing setbacks,
species-appropriate water / shelter / climbing features, and a distinct keeper
service route. Habitats should group by geography and environment, with predator
and prey containment separated. Veterinary, quarantine, feed storage and loading
functions need their own service edge. A large campus should have shortcuts and
orientation signs rather than requiring every visitor to walk a dead-end maze.

## Fidelity limits

This remains a reconstruction, **not a verified 1:1 recreation of GTA VI**.

- The inherited northern expansion (`state-north-county.js`) adds original land,
  lakes, Redland Exchange, Cypress Square, roads and story locations beyond the
  official poster. It is not Rockstar geography. It also changes the world's
  total area and north boundary. Removing it requires relocating its connected
  roads, fishing access and story sites; it has not been silently described as
  official content.
- Map roads are generalized centerlines, not surveyed lane-by-lane street data.
  Named destinations snap to drivable approaches. The printed poster does not
  supply sufficiently detailed entrance coordinates for exact placement.
- Terrain elevation, building footprints, interiors, zoo and aquarium floor
  plans, original streets, activities and mission locations are game design.
  A map label verifies a place name and approximate position, not the accuracy
  of its modeled building.
- No real-world zoo or aquarium layout is presented as a GTA VI floor plan.
  Their visitor-flow and support-space principles inform the fictional venues.
