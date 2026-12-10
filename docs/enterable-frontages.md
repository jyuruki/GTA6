# Walk-in street shops

Street-facing procedural infill now has furnished ground floors that can be
entered directly from the pavement. The doorway is 2.1 metres wide and the room
is 3.3 metres high. Shelves, counters and tables leave a continuous central aisle;
the shop's sign determines whether its furniture is retail, café or gallery
style. Both the detailed and distant facade leave the doorway open.

`frontage-interior.js` defines the shell and furniture once for drawing and
collision. Five wall pieces replace each solid ground-floor footprint. Furniture
has matching collision shapes. Upper floors keep their exterior mass, while
interior floors provide a flat walking surface and paved footstep sounds.

Rooms and decorations use the existing scenery tiles and detail levels. A tile
lookup supplies floor heights and room membership; walking does not scan all
buildings. Distant tiles do not draw their furnishings.

At the time of validation the statewide build contained **2,763 enterable street
shops**, alongside **1,192 closed rear infill buildings**. These are counts of the
procedural frontage system, not of every building in the game. Existing towers,
industrial rear buildings and other independently modeled buildings do not gain
upper-floor interiors. These shop rooms support physical exploration and shelter;
they do not all have individual shopkeepers or purchase interactions.

Validation:

- `node --test tests/frontage-interiors.mjs tests/city-frontages.mjs` passes.
- Door and central-aisle traversal, side/back walls, furniture collision, flat
  floors and paved surfaces are checked at four road bearings.
- Geometry checks verify that upper storeys begin above the room, in both detail
  levels, and that empty distant tiles generate no room meshes.
- Headless Chromium WebGL captures were inspected from the pavement and inside a
  shop. The doorway and furnishings rendered without browser errors.
