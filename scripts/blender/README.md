# Bayline art tools

Open [the cast file](../../art/Bayline-cast.blend) in Blender 4.3 or later. The two
original models are named Mara and Ellis. The save format still uses the game's
original slot IDs. The Outliner holds a rig for each model. The knees,
elbows, hips, shoulders, wrists, knuckles, fingertips, thumbs and mouth
have weighted vertex groups. Each iris pivots independently. The lids and
brows move relative to the head. Frame 1 is an idle pose. Scrub frames 12–44
for one cycle of the game's walking motion. Each model's alternate tee, open or
flexed fingers and distance mesh have their own objects or collections.

To regenerate the file and browser assets from this repository, run these commands
from the project root with Blender 4.3 and Node 22 or newer.

```sh
node scripts/blender/motion.mjs > /tmp/bayline-motion.json
BLENDER_OUT="$PWD/art" CAST_MOTION=/tmp/bayline-motion.json blender -b -t 4 --python-exit-code 1 -P scripts/blender/actors.py
npm run release:assets
node --test tests/blender-cast.mjs
```

Set `RENDER=1` to also produce two Cycles studio stills. Without `BLENDER_OUT`
the builder saves the editable source to `/tmp`. Rebuilding replaces the generated
source file, so save hand edits under another name. Blender is only needed when
authoring assets. The browser loads the checked-in ES modules directly.

`studio.py` takes a mesh from Blender's evaluated dependency graph. It triangulates
concave faces and encodes indexed triangles and quads with positions rounded to
0.1 mm. The rig, material and garment variant travel with each part. Blender uses
Z up. The renderer uses Y up and a forward direction along negative Z. The cast
builder exports in bind pose before attaching the preview animation. Both game
renderers then use the same joint transforms and the same clothes.

### Indexed surfaces

The Blender exporter stores shared edges and runs of new points in
`mesh_stream.py`. A leading `!` selects that encoding for a part when
it is smaller. Tiny parts and older packs use the original signed deltas.
The four low bits of each face code select the layout. The rest identify
the material. Both encodings have the same decoded faces, positions and
index order, and share the visibility and skinning data. Check all sixteen
layouts with `node --test tests/mesh-stream.mjs`.

### Repeated byte ranges

By default `studio.export` compares the separate parts with the output
of `mesh_library.py`. It shares ranges only if the source is smaller and
the compressed body saves more than 1,000 bytes and 4%. Pass `share=True`
or `share=False` to select a format explicitly. The motor library always
shares ranges. A run stored once can occur again in a different model. This happens after quantization. A part records its end offset
and keeps the shared-edge flag in bit zero. Each run begins with a
variable-length integer giving twice the length minus two. Set bit zero
for a copy and follow it with the backwards distance. The reader rejects
out-of-range or overlapping copies. It expands into one shared buffer,
stopping at the end of the run containing the requested model.
The ordinary one-part format remains readable. Check both with
`node --test tests/mesh-stream.mjs tests/mesh-library.mjs`.

For a format-only conversion, run `node scripts/compare-mesh-libraries.mjs REV`
where REV is the commit containing the separate parts. It reads the plain
exports as data. It checks the original byte ranges, skin weights, ambient
visibility, material slots and the decoded geometry, including vertex and
polygon order.

### Rosa’s glazing truck

[Bayline Glazier](../../art/Bayline-glazier.blend) contains the glazed Relay cab,
the diagonal stay, a pair of webbing straps and the 193-piece window from
*Sugar Glass*. The same part appears on the Mercado storefront in Ambrosia.
The panel is 2.472 × 1.968 m. Its rack turns it across the bed and tips it
back 4.07 degrees. The frame reaches 3.25 m above the road.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/glazier.py
npm run release:assets
node --test tests/glazier.mjs tests/unified-story.mjs tests/story.mjs
```

The loaded bed adds 4,529 triangles near the player and 913 at distance.
The spare mounting frame stays on the cab after unloading. Cab and wheel
geometry comes from the motor collection. Only the bed, frame and glass
enter the on-demand pack. Set `CARRIER_ONLY=1` to rebuild just the module.

### Portrait paint

Run `blender -b -t 2 --python-exit-code 1 -P scripts/blender/complexion.py`
with FFmpeg and its libwebp encoder available. The script bakes two face
tiles, hair, stubble and cloth into an image with a content hash in its
name. The default output is `art/`. Set `COMPLEXION_OUT` to build elsewhere.
After changing the paint, update the URL in `portrait-texture.js`, rebuild
the import map with `npm run release:assets` and check both leads with
`node --test tests/portrait-texture.mjs` and
`python scripts/coach-stability.py --portraits`.

### Flexible portraits and Sugar Glass

Open [the glazing shop](../../art/Bayline-flex.blend) to edit Mara's
and Ellis's close-up models. The skin runs from the collar to the
underside of the chin. The five intermediate loops have different
weights for each performer. Edit the shape and the beard boundary in
[nape.py](nape.py). Each cut must land on its matching edge in
[beard.py](beard.py). A tee, a jacket and a rash guard have different
numbers of points at the collar. The game connects all of them to a
single sixteen-point loop.

Play frames 1–240 at 24 fps. Follow Mara's hands in the insert at 91,
her expression at 128 and Ellis's reply at 164. The seven cuts and the
packed stereo track share one timeline. The workshop and the hammered
light use [glassworks.py](picture/glassworks.py) and the window design
in [sunburst.py](sunburst.py). Edit the hand cues and looks in
[dialogue-performance.js](../../dialogue-performance.js). The live
episode and the Blender actors read the same motion and voice envelopes.

Use the same dependencies as *Last Light*. To export just the game meshes,
prefix the first command with `PORTRAITS_ONLY=1`. The complete build writes
both the meshes and the editable film. The verifier reopens the saved
rigs, checks the cameras, measures the planted feet and checks each
moving throat for triangle intersections.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --python-exit-code 1 -P scripts/blender/flex.py
blender -b art/Bayline-flex.blend -t 2 --python-exit-code 1 -P scripts/blender/verify_motion.py
npm run release:assets
node --test tests/portrait-neck.mjs tests/portrait-rigs.mjs tests/skin-weights.mjs
python scripts/skin-check.py
python scripts/skin-check.py --swiftshader
python scripts/blender/picture/opening.py /tmp/bayline-glass --film sugar-glass --threads 3
python scripts/blender/picture/opening.py /tmp/bayline-glass --film sugar-glass --encode
```

### Last Light

[The pier scene](../../art/Bayline-portraits.blend) contains both close
portraits, with editable mouth shapes on the jaw, face and hair, five
tracked cameras, moving water and an eleven-second stereo mix. Frame 68
looks over Mara's shoulder. Frame 113 follows Ellis's gaze up to the towers.
Frame 201 follows Mara's answer. Look toward the channel at frame 236.

The build uses the local voice recordings, the original score in
[last_light.py](../music/last_light.py), Liberation fonts, FFmpeg and the
same Python libraries as the opening film. Rebuild the cast if the
shared face, collar or pivot definitions changed. Rebuild the ferry
before the pier. Its library supplies the model that crosses the channel.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --python-exit-code 1 -P scripts/blender/ferry.py
BLENDER_OUT="$PWD/art" blender -b -t 2 --python-exit-code 1 -P scripts/blender/portraits.py
blender -b art/Bayline-portraits.blend --python-exit-code 1 -P scripts/blender/verify_motion.py
npm run release:assets
node --test tests/portrait-rigs.mjs tests/portrait-texture.mjs
python scripts/blender/picture/opening.py /tmp/bayline-pier --film last-light --threads 3
python scripts/blender/picture/opening.py /tmp/bayline-pier --film last-light --encode
```

[The hair builder](hair_studio.py) shares a scalp between the street
and portrait models. The earlier pier and swimming shoots use the
rigid chin. Rebuilding the pier writes their 1,107 original facial samples
to `rigid-mouth.json` for the motion verifier. Only `flex.py` writes
`studio-portraits.js`. Keep the lids and irises in `studio-actors.js`.
[The Blender controls](portrait_paint.py) and
[the game controls](../../expressions.js) apply the same falloff to
both sides of each lip. The preview includes packed paint and audio.
Open a fresh output directory when rerendering an edited source.

### Ocean Beach swimwear

[The swimwear builder](swimwear.py) exports each garment on both bodies at
two resolutions. The elbow has one shared twelve-point ring and the wrist has
one ten-point ring. Keep the sleeve ends open. The lower cap of a closed neck
can show through the collar under refraction. The sole meets the same foot
support probes as the street shoes.

```sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/swimwear.py
npm run release:assets
node --test tests/wardrobe.mjs tests/skin-weights.mjs tests/swimming.mjs
```

### Fitting a custom outfit

[Bayline Tailor](../../art/Bayline-tailor.blend) contains ten dressed rigs.
The two rows show both bodies in the rain shell, dinner jacket, basketball
jersey, guayabera and roll neck. Each has its own trousers or shorts, shoes
and optional glasses. Play frames 12–44 to see the seams flex.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/tailor.py
blender -b art/Bayline-tailor.blend --python-exit-code 1 -P scripts/blender/verify_motion.py
npm run release:assets
node --test tests/wardrobe.mjs tests/skin-weights.mjs
```

Change the shapes in [patterns.py](patterns.py) and the colour combinations
in [clothes.js](../../clothes.js). The builder exports the collection in bind
pose before sampling the game poses in [outfit-poses.mjs](outfit-poses.mjs).
Set `PATTERNS_ONLY=1` for a quick export while adjusting the cut. The
finished build includes two detail levels for fabric and footwear.
The distant rig leaves off the three small spectacle frames.

### Inspecting the fabric

The high-detail rigs and the middle-distance street models carry the
`Tailoring influence` point attribute from [fabric.py](fabric.py). A positive
value reaches toward the next limb segment. A negative value reaches
toward its parent. The shared ring at each knee or elbow carries exactly
half the influence of each bone. During export each weight takes one
signed byte. The game joins the two copies of the ring in its bind pose,
including for the sleeve alternatives.

The full hand on each side uses [four controls](hands.py). The palm blends
with the forearm across the wrist. One hinge curls the four fingers, another
rolls their tips, and the thumb turns separately. The fitted hand model
keeps its length even when the arm is fitted to a prop. The middle distance
replaces the fingers with a simpler palm. The far versions keep the hand
on the forearm. The WebGL vertex program uses 27 matrices for a close-up
and uploads the first 16 for rigid silhouettes and distant crowds.

Blender's armature modifier uses **Preserve Volume**. The same two-bone
dual quaternion blend runs in both game renderers. The WebGL shader
uses the signed short material field for a joint, a surface group and
a seven-bit weight. The palette determines the parent joint. The last row
of each affine matrix stores a relative rotation. The regular transformation matrices stay available for walking,
hand contact, and vehicle seats. Far meshes still use rigid joints.

The facial controls use the same armature. [groom.py](groom.py) fits the
hairline and [beard.py](beard.py) cuts the stubble boundary directly into
the face. [speech.py](speech.py) weights the inside of the mouth from the
head to the jaw. [portrait.py](portrait.py) builds the lids, eyes and
brows. The eye pivots are also stored in the browser models.

The following checks run from the project root. The first reopens the four
saved files, evaluates their armature modifiers and compares both halves
of each bend and every facial control to the posed game vertices. Its tolerance of 0.15 mm
includes rounding of exported coordinates. The last uses Playwright and
Chromium with WebGL 2 transform feedback to inspect the WebGL 1 calculation.

```sh
for model in cast residents company drivers keys tailor
do
    blender -b "art/Bayline-$model.blend" -t 4 --python-exit-code 1 -P scripts/blender/verify_motion.py || exit 1
done
node --test tests/skin-weights.mjs tests/hand-motion.mjs tests/facial-motion.mjs tests/voice-motion.mjs tests/dialogue-performance.mjs
python scripts/skin-check.py
python scripts/skin-check.py --swiftshader
```

### Spare Keys

Open [the four-camera scene](../../art/Bayline-keys.blend) and press Play.
The first 13 seconds are a separate edit of the exchange outside Palm Court.
The Blender file contains the street, two armatures, moving vehicles, a
stereo mix and camera markers at frames 1, 58, 142 and 205. Its lighting
and lenses are for Cycles. The campaign uses the player's live world,
vehicle and clothing, and remains skippable.

[The performance sampler](spare_keys.mjs) reads the same story lines,
recorded takes, timing curves, skeletons, walking motion and eye targets as
the game. The Blender file has one key per frame at 24 fps. The rig check
above evaluates both actors on every frame. In this test the animated
positions are relative to each actor. The browser test uses transform
feedback to check the surface group as well as positions and normals.

Build with Blender 4.3, Node, FFmpeg, Liberation fonts, and a Python
installation with NumPy and SciPy. Set `PYTHON` or `FILM_FONT` to override
the defaults. To render the print use the Blender 4.3 `bpy` Python package
with OpenImageDenoise. The last command encodes the rendered frames,
sound and English captions using FFmpeg.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --python-exit-code 1 -P scripts/blender/spare_keys.py
python scripts/blender/picture/opening.py /tmp/bayline-opening --threads 3
python scripts/blender/picture/opening.py /tmp/bayline-opening --encode
```

The renderer reuses complete frames after an interruption. Use a fresh
directory after a change to the source file. To work on the mix alone,
run `python scripts/music/spare_keys.py /tmp`.

## Road vehicles

[Bayline Motors](../../art/Bayline-motors.blend) holds 19 rental body types,
the Relay cab chassis and a separate row of five service vehicles. The hidden
library stores wheels, aero pieces, dashboard instruments, service lettering
and distance models. The 48 rental combinations, tuning values and fees live
in `motor-catalog.js`. Both renderers use the same mesh for each vehicle.

`motors.py` builds the base shells and doors. `coachwork.py` supplies the open
tops, fairings, inlays, camper roof, spare, service packages and display.
The steering column socket is measured in metres from the driver's rig origin.
The hand solver, steering animation and dashboard camera share this position.
The phone and desktop games use the same mph conversion for the dashboard
and HUD. The two pointers and seven-segment display draw only in the cab.

[Fenders](fenders.py) places the outer panels, folded edges and wheel
liners on shared longitudinal cuts. The front cutout leaves room for the
door to turn away from the tyre. The lower dashboard, toe boards and
inner door trim follow that curve. Rebuild the showroom after changing
the Novanta to update the example car. Reprinting the empty set is only
necessary when the room, lighting or camera changes.

The motor gallery smooths the paint and glazing across adjacent faces.
A material boundary or a fold of 0.97 radians or more keeps the edge
sharp. This affects Blender's display and renders. The game computes
its own normals when loading the body.

The visible wheels in the Blender file are instances of the same modules used
by the game. Road vehicles use the game's original seat and tyre centres.

[The cockpit builder](cockpits.py) fits one of four wheel, dial and console
sets to each of the 20 body types. The driver camera replaces the basic
wheel and dial faces with these modules. The model keeps the recessed toe
board and inboard wheel returns from all close angles. Taking the camera
out of the cab removes the switchgear and fine markings from the draw.

In Blender, select a camera named **Driver** in the Outliner and press
Ctrl + Numpad 0. Each of the four cameras has a 97-frame instrument check.
Scrub to frames 25 and 73 to test both steering limits. The top speed shown
during the calibration is 93 mph at frame 49. The game supplies the real
speed, steering position and fuel level independently of this clip.

[Drivers](../../art/Bayline-drivers.blend) puts Mara in the Fiore and Ellis
in the Duval. The two armatures replay the same four-second turn. Use either
**Quarter** camera to see the driver through the window, **Passenger** to check
the wrists and fingers, and **Pair** to see the two cars from above. The glass
is hidden in solid mode. It is present when rendered with Cycles.

The [hand builder](driver.py) fits separate fingertips and a thumb around
the rim. The wrist shares its weighted ten-point seam with the forearm.
The scene reads the actual steering angle at each frame of the Motors file,
then runs [the same arm solver as the game](../../hand-motion.js) before
baking the two actions. Build the motors first. To regenerate only the hand
data, set `GRIPS_ONLY=1` for the second command.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/motors.py
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/driver.py
blender -b art/Bayline-drivers.blend -t 4 --python-exit-code 1 -P scripts/blender/verify_motion.py
npm run release:assets
node --test tests/motor-catalog.mjs tests/fenders.mjs tests/dashboard.mjs tests/steering-grip.mjs tests/harbor.mjs tests/damage-render.mjs
```

The car rental desk is on the pause menu. Use the arrows to browse each class,
drag the model to rotate it, and choose a paint swatch. Stop near a road to take
delivery. Free Play includes rentals. Campaign hire fees come out of the current
driver's balance.

## Transit

[Bayline Transit](../../art/Bayline-transit.blend) contains both vehicle bodies,
the two seating plans, standing rails, operator controls and street shelter.
Scrub frames 1–71 for the sliding doors and the coach's retractable steps.
The hidden street interiors and distant bodies share the same reference points.

[Elevated stations](../../art/Bayline-stations.blend) opens on the Ocean Beach crossing.
The opposite platform and arches link to their originals. Other headsigns,
the narrow arch, single sleeper and bus stop marker are in hidden collections.
The example track is for the Blender scene. The game sweeps the same cross
section around the rail survey and fits individual sleepers on bends. Rebuild
both files after changing the vehicle models. See the [recording notes](../speech/README.md)
for the separate announcement bank.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/transit.py
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/streets/rail_build.py
npm run release:assets
node --test tests/transit.mjs tests/transit-cabin.mjs
```

Choose **Transit** from the pause menu to find a stop and inspect departures.
Walk to the pad at street level and use **Transit** to buy a through ticket.
Free Play covers the fare. Campaign trips charge $4 for rail and $2 per bus
line, once at the start. The board uses the game clock. A +1 time means the
following day. Wait time before boarding and between connections is skipped.
Use **V** to switch views and **Space** to finish the trip, or use the ride
buttons. Controller players can use the upper face button for the view and
the lower one to finish. Leaving the game mid-trip keeps the ticket.

## Pickup basketball and Palm Lanes

[Bayline Hardcourt](../../art/Bayline-hardcourt.blend) stages the last
possession of a tied game at Ocean Beach. Play frames 1–270 at 30 fps.
The six cameras follow the ball, both players, the net and eight spectators.
The stereo mix is packed into the file. The other two courts reuse the
thirteen models with district colours. Each painted surface has a single
layer of triangles in Blender. The browser turns those faces into a filtered
texture and keeps the trim, seats and fixtures in their own meshes.

`scripts/blender/pickup.mjs` records a seeded game at 120 Hz. It supplies
the body poses, expressions, score changes, ball spin, net motion and
sound cues. Rebuild using Blender 4.3, Node, Python, NumPy and SciPy.
Use `DATA_ONLY=1` for just the equipment and park export.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --python-exit-code 1 -P scripts/blender/hardcourt.py
blender -b -t 2 art/Bayline-hardcourt.blend --python-exit-code 1 -P scripts/blender/verify_motion.py
```

To render the short in Cycles, use a Python environment with Blender's
`bpy` module and an installation of FFmpeg with libx264. The frames
directory can resume a partial render from the same saved scene.

```sh
python scripts/blender/picture/opening.py /tmp/bayline-hoops --film last-possession --threads 3
python scripts/blender/picture/opening.py /tmp/bayline-hoops --film last-possession --encode
```

[Bayline Recreation](../../art/Bayline-recreation.blend) contains the bowling
ball, its simplified version, two pin models, a bench and the ball return.
The ball has a 108 mm radius. Three openings align with the fitted hand
in local coordinates. The gameplay delivery uses a four-step approach,
a sliding plant, a trailing leg and a follow-through. At the foul line,
the physics solver takes over from the grip at the chosen power.
WebGL shares one indexed pin mesh across a rack and rotates each
instance independently.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/recreation.py
npm run release:assets
node --test tests/recreation.mjs tests/sports.mjs tests/court-handling.mjs tests/hardcourt.mjs tests/palm-lanes.mjs
```

[Bayline Lanes](../../art/Bayline-lanes.blend) contains the five-lane Palm Lanes building and
the nine-second **League Night** animation. The eight cuts follow Ellis’s final bonus ball
at Ocean Beach from 170–185 to 190–185. The five armatures, ball, moving table, sweep and
each numbered pin can be selected separately. The stereo mix is packed in the sequence editor.
Scrub to frame 93 for the handoff, 156 for the first impact and 205 for the score.
In shot four, ease the lateral move and tilt but keep forward travel linear. The
camera stays 1.12–1.48 m behind the ball's centre. The motion verifier checks
the entire silhouette and focus distance at the beginning, centre and end
of each shutter interval, including the move past the lane arrows.

The layout in `lanes.py` places the actual collision shapes, return rails, seats and
rain cover for each of the three halls. The game reuses its paint geometry as filtered
textures. Each inlay shares edges with the neighbouring maple boards. The pin lamps
and score digits use the live game bit masks. `league.mjs` samples the same game at
120 steps per second and records every fourth step, including the hand and face bones.
The ball’s procedural swirl follows the bore positions through the roll.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --python-exit-code 1 -P scripts/blender/lanes.py
blender -b -t 2 art/Bayline-lanes.blend --python-exit-code 1 -P scripts/blender/verify_motion.py
npm run release:assets
node --test tests/lane-hall.mjs tests/palm-lanes.mjs tests/sports.mjs
```

Use `DATA_ONLY=1` on the first command for just the game meshes. For a picture export
use Python with Blender's `bpy` module, FFmpeg, and an empty frame directory for a new
revision. A partial render of the same revision resumes from the first missing image.

```sh
python scripts/blender/picture/opening.py /tmp/bayline-lanes --film league-night --threads 3
python scripts/blender/picture/opening.py /tmp/bayline-lanes --film league-night --encode
```

Open **Journal → Home & recreation**, choose a court or bowling alley and
walk to the marker. The menu lists the three districts and your records.
Both games work with the on-screen stick and buttons. Pause to leave a match.
Reloading a save brings basketball back to check ball with the scores intact.
Bowling resumes at the last completed delivery.

* **Pickup** offers one-on-one, two-on-two and five-shot practice. In a match,
  score 11 and lead by two. Move with WASD, sprint with Shift, hold Space to
  shoot and release in the green. Q crosses over. E passes or steps back in
  singles. On defense, E guards, Q reaches for the ball and Space jumps.
  After a turnover or defensive rebound, take the ball beyond the arc.
* **Bowling** offers ten frames solo or against Sam. Aim with A/D, change
  hook with W/S, step with Q/E and reset with R. Hold Space and release for
  power. Aim just beside the head pin to drive the ball into the pocket.
* On a controller, use the left stick to move or aim. The lower face button
  shoots, jumps or bowls. The left and right face buttons map to Q and E.
  The left bumper sprints and the upper face button centers the bowling shot.

## Half a Dozen

Open [the market scene](../../art/Bayline-basket.blend) and play frames
1–264 at 24 fps. Mara catches up with Ellis at the fruit stand. Select
`Trug • Grip` or `Handset • Grip` in Ellis’s hierarchy to inspect either
hand attachment. All six limes are individual objects. Seven lenses follow
the conversation. The audio strip contains the [original score and
voices](../music/half_dozen.py). Set the render engine to Cycles for
[the portrait and fabric materials](textiles.py).

Build the store first if [the source set](../../art/Bayline-mercado.blend)
has changed. The animation sampler reads the store's walking motion,
the active wardrobe, the grocery plan and four recorded takes. It measures
the phone and handle in hand space. The Blender script samples those
transforms relative to the moving body. The film renderer has the same
dependencies as *Spare Keys*.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --python-exit-code 1 -P scripts/blender/half_dozen.py
blender -b art/Bayline-basket.blend -t 2 --python-exit-code 1 -P scripts/blender/verify_motion.py
python scripts/blender/picture/opening.py /tmp/bayline-dozen --film half-a-dozen --threads 3
python scripts/blender/picture/opening.py /tmp/bayline-dozen --film half-a-dozen --encode
```

Reopening the saved scene and checking all 264 frames gave a peak error
of 0.08134 mm in 856,416 deformed positions. The 2,112 world-space points
on the two grips came within 0.00058 mm. The test also checks the frame
edges around both heads, the opening shot of the shoes and a ray to each
lime throughout the 28-frame insert. The lower sole of each character
stayed within 0.71 mm of the floor.

## Markets and the Bayside kitchen

[Bayside • Daybreak](../../art/Bayline-bayside.blend) is the furnished home.
Open the Kitchen, Lounge, B side, Guest room, Veranda or The stamp camera.
The 38 Blender models and six grocery props use the same positions in the
game. The scene outside the balcony is a studio backdrop. The playable home
looks onto the streets at its actual address.

The fan and record use separate clocks. The platter makes one turn in 1.8
seconds of playback. The sources for the three instrumental recordings are
in `scripts/music/bayside.py`. Regenerating them needs Python, NumPy,
SciPy and FFmpeg. Audio is requested on selection and the player's current
selection owns playback even if an older download finishes later.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/bayside.py
python scripts/music/bayside.py
npm run release:assets
node --test tests/bayside.mjs tests/room-openings.mjs
```

The Blender build writes the reusable parts to `studio-bayside.js`. The
assembled room is traced in `bayside_sun.py` to produce `studio-daybreak.js`.
Its four planes store ground contact and three sun angles. They cover the
room bounds with a half-metre guard on each side. Rebuild both when moving
furniture. The GPU draws contiguous ranges of visible items. The software
renderer applies the lighting only after testing opaque surfaces for depth.
The interior front wall must remain inside the street facade. Keeping the two
inner planes apart prevents flicker behind the hifi on a moving camera.

[Bayside • Mise en place](../../art/Bayline-galley.blend) opens on all 12 meals.
Select the Overhead camera to inspect the 55 individual models. The film
table uses the exact transforms returned by [platter](../../galley-food.js).
Use Blender 4.3 and Node on the same path to rebuild the file and export
the packed meshes for both renderers.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --python-exit-code 1 -P scripts/blender/galley.py
npm run release:assets
node --test tests/galley.mjs tests/kitchen.mjs tests/supper-service.mjs
```

The insert camera loads from the stove or from *One Pot*. The controls
remain usable with a static thumbnail if the optional art download fails.
All tool origins are at the working end. The positive Y axis points toward
the grip except for the bent turner, which stores the axis and grip centre
in Blender. The cook and worktop share local metres. X points to the
cook’s right and negative Z points across the counter.

[Palm Grove • Early shift](../../art/Bayline-mercado.blend) contains the shop
floor and seven inspection cameras. Rebuild it after editing the base products
in `market.py`. The 29 fixtures include the shelf stock, deli, basket rails,
bakery, lamps and coast mural. The shop floor has 120 placements. The
`harbor` palette in the export gives Harbor Fresh its own finishes.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --python-exit-code 1 -P scripts/blender/mercado.py
npm run release:assets
node --test tests/mercado.mjs tests/kitchen.mjs tests/room-streaming.mjs
```

The four floor channels store nearby ground occlusion and sunlight through
the windows and door at three times of day. Keep the light-map origin half
a metre outside the surveyed bounds. The sign sheet has space for eight
large signs and 24 small cards. The gutters keep the lettering readable
when the texture shrinks. If you move a shelf, update its solid panels in
`market-floor.js`. The test checks these against the exported timber and
steel and compares the fast visibility calculation to individual rays.

The [hand basket](basket.py) has a rounded rail, recessed floor, separate
folding handles and a 21 mm grip. The [phone](handset.py) has its own
glass, rim, display, lenses and controls. Both models have two detail
levels. To rebuild the game meshes and run the longer contact checks use

```sh
blender -b -t 2 --python-exit-code 1 -P scripts/blender/handset.py
blender -b -t 2 --python-exit-code 1 -P scripts/blender/basket.py
npm run release:assets
MARKET_BENCH=1 node --test tests/shopping.mjs tests/market-visit.mjs
```

[Bayline Market](../../art/Bayline-market.blend) contains all 21 products, 12
finished dishes, the produce crates, basket, till and kitchen equipment. Each
plated dish has a separate serving mesh so the kitchen can place the cooked
food in the skillet. The pantry and previews use the same meshes as the
in-world displays.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/market.py
node scripts/measure-campuses.mjs --write
npm run release:assets
node --test tests/kitchen.mjs tests/civic-campuses.mjs tests/civic-interiors.mjs
```

Open **Journal → Home & recreation → Food & pantry**. Track a recipe, mark
Palm Grove Market or Harbor Fresh Grocery and walk to a counter. Select
**Browse departments** to walk between displays. Each branch keeps a separate
basket and sells local specialties at a discount. The price at checkout
includes rotating specials. Restocking follows a full day of active game time.

Pay at **Checkout 01** to put the ingredients in the shared pantry. In the
Bayside apartment use the kitchen counter to cook a recipe. Confirm each step
with the highlighted button or Space as the marker crosses the green band.
**Assist this step** also advances the recipe. Unfinished dishes can be resumed.
Finished meals stay in the fridge and can be eaten from **Food & pantry**.
The journal and the two markets also show which ingredients are still missing.

### Coast Air

```bash
BLENDER_OUT="$PWD/art" blender -b --python-exit-code 1 -P scripts/blender/aviation.py
BLENDER_OUT="$PWD/art" blender -b --python-exit-code 1 -P scripts/blender/terminal.py
BLENDER_OUT="$PWD/art" blender -b --python-exit-code 1 -P scripts/blender/ramp.py
```

[Bayline-terminal.blend](../../art/Bayline-terminal.blend) is an editable
gate set with an eight-second camera move. The scene starts in the lounge
and finishes on the LC 482 desk. Repeated chairs, armrests and lamps
share mesh data. Each stand, seat or bag has a placement parent. The
standing suitcase has two sliding rails and a separate grip.

[terminal_detail.py](terminal_detail.py) builds the rounded shells and
hardware. Layers 0, 1 and 2 hold the outer form, trim and small fittings.
The actor, street and hotel use the same compressed luggage library.
The full terminal library loads with the six airport halls. The game
sets a keyboard target in [desk-work.js](../../desk-work.js) and drives
both wrists from the height and depth of the key bed. Adjust those
measurements together with the Blender reader if moving its keyboard.

Use `PARTS_ONLY=1` with the second command to rebuild the JavaScript
meshes alone. The scripts use one game metre per Blender metre and
convert a point (x, y, z) to (x, −z, y) for the editor.

[Bayline-ramp.blend](../../art/Bayline-ramp.blend) stages a parked Tern
beside a telescoping boarding bridge. Five cameras cover the tractor,
boarding bridge, cart couplings, tower and passenger drop-off. Play
frames 1–120 to see the revolving aerial and automatic doors. The eight
templates in [studio-ramp.js](../../studio-ramp.js) include the sign
lettering. The runtime uses the same socket and drawbar positions as
the Blender scene to place twelve trailers across four stands.

Walk to the center of the terminal frontage. The glass panels retract
for you or a traveler on the way to check-in or baggage claim. Both
renderers draw the panels in their actual wall pockets. Canvas keeps
camera-independent geometry for the parked equipment. The light,
moving leaves and antenna follow the simulation clock.

Run `node --test tests/apron.mjs` for mesh integrity, cart alignment,
the turning antenna, door and baggage clearances. The Playwright
comparison in `scripts/terminal-stability.py` also covers the curb,
boarding bridges, luggage carts and tower, including the night approach.

[Bayline-aviation.blend](../../art/Bayline-aviation.blend) contains the Tern 30,
a simpler parked aircraft and the covered Mile Zero ticket counter. The lower
detail model is hidden in the Outliner. The cockpit faces local negative Z.
The game rotates each propeller about its hub and retracts the undercarriage
in the same pass as the body.

The same build runs [tern.py](tern.py). Edit the chair, sidewall bay and
bulkhead once. The Blender scene links the pieces into ten rows of three
seats. The game reads their indexed geometry and vertex occlusion from
[studio-cabin.js](../../studio-cabin.js). Layers 0–2 carry progressively
finer details. A seat letter and a row determine the exact position of each
of the twelve travelers and the active lead. Four readers grip boarding
passes. Overhead strips and light through the windows follow the cabin as
it banks. All three interior cameras project the occupied cabin in local
metres to avoid rounding at the far end of the island.

Run `python scripts/flight-stability.py` with Playwright and Chromium
installed. Add `--software` for Canvas, `--swiftshader` for software WebGL
and `--portrait` for the narrow viewport. The test removes the moving
background and replaces light response with albedo in memory. It compares
the same passenger pose at six positions and attitudes, including the two
extremes of bank. Any changed pixel fails the test.

Use **Pause → Flights** to mark the international terminal. Check in, follow
the pass prompts to gate B8 and board at the end of the bridge. The island
return desk is across the road from the tower. Choose a forward, wing or
rear seat on either side. V cycles through five views and Space skips the
flight. Controller Y and A and the on-screen buttons work as well.

The line runs hourly, outbound at 15 minutes past the hour and inbound at
45 minutes past. The game advances to the next departure at boarding. Each
leg takes 24 minutes on the airport clock and about 199 seconds to watch.
The fare is $35 in story mode and included in Free Play. The aircraft is a
passenger service. Other destinations on the departure boards are scenery.

## Highlands and boardwalks

[Bayline Highlands](../../art/Bayline-highlands.blend) contains the park kiosk,
wayfinding posts, lookout bench, survey cairn and public viewer. Each prop has
a base silhouette and a detail layer. Only the former is sent for distant
tiles. The kiosk displays a scaled trace of the current walking route over
the contour print. Markers and the six passport badges share the route colors.
The viewer's positive local Z axis points back toward the eyecups.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/highlands.py
npm run release:assets
node --test tests/hiking.mjs tests/hike-navigation.mjs tests/wilderness-terrain.mjs
```

## Botany

[Bayline Botany](../../art/Bayline-botany.blend) includes seven trees, ten
understory patches, two packed textures, a camera and studio lights. Play
the timeline to see ten seconds of wind at 30 fps. Select a tree, open
**Object Data → Shape Keys** and adjust the two sway and two flutter curves.
The action is shared across the collection. The knees stay fixed. Press F12
to render a frame. Expand a collection in the Outliner to see all three
levels of detail for a tree or both levels for a ground patch.

The front row contains sea oats, sea grape, railroad vine and blanketflower.
The last three use a **Petal tint** color attribute to soften adjacent
shades on fruit, petals and leaves. In **Bayline Strand**, choose the
**Sea oats** attribute to inspect the target dune coverage. The placement
code in [strand.js](../../strand.js) samples this map and avoids the
public approaches.

The 2048 × 2048 leaf atlas includes curved fronds, grass, flowering stems
and 256 × 256 tree profiles cut from near branches. A 512 × 512 texture
wraps each trunk. WebGL uses an embedded 512 × 512 leaf atlas until the
full version loads. It keeps that fallback on hardware with a smaller
maximum texture size or if the image is unavailable.

Run from the repository root. Set `RENDER=1` before the Blender command to
also write a studio render named `arboretum.png` to the output directory.

```bash
BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/botany.py
blender -b -t 3 art/Bayline-botany.blend --python-exit-code 1 -P scripts/blender/check_breeze.py
npm run release:assets
node --test tests/groves.mjs tests/hiking.mjs tests/strand.mjs
```

The software renderer samples reduced versions of the same atlas. WebGL
shares plant geometry between instances when supported and batches the
visible plants into dynamic buffers on other devices. For details of the
camera tests see [Visual overhaul](../../docs/visual-overhaul.md).

## Residents

Open [Bayline Residents](../../art/Bayline-residents.blend) to inspect the
eight rigged examples. Frame 1 shows the resting poses. Frames 12 to 44
contain one stride. Expand **Pattern library** in the Outliner to inspect the
alternate haircuts, glasses, clothes and simplified meshes. The suffixes
`Md` and `Lo` refer to the two distance versions. The eight portraits share
two garment patterns. The builds vary in height, breadth and waist shape,
with the eyes, mouth and hair fitted to each face.

The game starts with `studio-residents-street.js` and
`studio-company-street.js`. When someone enters the middle distance band,
the renderer requests the corresponding `-close.js` sets. Both levels
place the eyes at the same pivots. A short table in the middle model
stores the clearance between the receiver and each haircut at different
head heights. A failed request keeps the middle model on screen. Browser
retries preserve the asset hash in the import map. The two modules
`studio-residents.js` and `studio-company.js` expose the complete sets
for offline inspection. Run `node --test tests/portrait-library.mjs`
to check the fitted contacts and download recovery.

The close models meet the collars along a common sixteen-point loop.
Five further loops carry dual-quaternion weights tuned for each chin.
Where a beard meets the neck the cut runs through the skin itself.
The stubble, skin and beard share positions and interpolate the same
weights. Look at the **Tailoring influence** attribute to inspect the
blend. The positive weight on the shirt matches the negative one on
the lower edge of the head.

The eight residents, seventeen principals and three coaches share
one packed image. The 28 fitted face regions hold skin detail. The two
larger regions carry hair fibres and fabric. In the game, the image
loads for the first nearby character. A change of costume, seating
position or pose maps back to the same head coordinates. The WebGL
colour pass shares the lead portrait texture unit and fades to the
vertex colours between 3.75 and 8.95 m. Canvas retains the vertex
colours and the same weighted geometry. A walker in the shadow pass
can use the distant body with the original shoe contact points.

To change the face paint, edit `ensemble_paint.py`. Run the command
below with Blender 4.3 and FFmpeg. If the digest changes, replace the
old ensemble WebP in `art/` and set `ensembleURL` in
`portrait-texture.js` to the generated filename. Keep the swatch order
in `resident_faces.py` consistent across all three exports. The saved
scenes pack their own copy of the paint.

```bash
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/ensemble_paint.py
```

From the repository root, regenerate the preview motion and Blender source
with the same version of the game. To regenerate missing browser assets
before running `lineup.mjs`, set `KIT_ONLY=1` on the residents Blender
command once. For a studio render, add `RENDER=1` to the final Blender
command and optionally set `PORTRAITS=1` for two groups of close-ups.

```bash
node scripts/blender/lineup.mjs > /tmp/bayline-lineup.json
LINEUP=/tmp/bayline-lineup.json BLENDER_OUT="$PWD/art" blender -b -t 4 --python-exit-code 1 -P scripts/blender/residents.py
npm run release:assets
node --test tests/blender-cast.mjs tests/blender-residents.mjs tests/human-animation.mjs tests/portrait-neck.mjs tests/portrait-texture.mjs
blender -b art/Bayline-residents.blend -t 2 --python-exit-code 1 -P scripts/blender/verify_motion.py
```

The cast and resident builders bake a short-range lighting pass onto each
detailed mesh. Inspect **Ambient visibility** in the mesh attributes.
The exporter stores two values per byte. In WebGL this darkens the vertex
colours once at upload. The software street renderer uses an average for each
face. The fitting room interpolates the light at each corner under a key
light and cooler fill. The runtime still computes directional lighting and
moving shadows independently.

The renderer uses the most detailed residents within about 6 m on foot
and 4.4 m for passengers. Medium detail extends to 32 m and 16 m
respectively. The Canvas renderer switches sooner. A small overlap between
the distance bands keeps a person near a boundary from changing shape on
successive frames. The clothing tests compare samples on the printed
panels with the same triangles the browser uses for the shirt.

## Street encounters

[Bayline Corners](../../art/Bayline-corners.blend) contains the eight activity sets. Inspect Pebble’s 18 bones and play frames 1–48 for a trot. The second, lower detail mesh is hidden in the working file. The two meshes share their joint layout. The motion sampler uses the same [two-segment leg solver](../../terrier-motion.js) as the game. Its stance interval cancels forward travel so the planted paws stay still. Each edition of the windblown prints has its own cut color planes.

Run these commands from the repository root with Blender 4.3 and Node installed. Rebuild the block survey when roads, obstacles or public entrances change.

```bash
BLENDER_OUT="$PWD/art" blender --background --factory-startup --python-exit-code 1 -P scripts/blender/corners.py
node scripts/encounter-spots.mjs
npm run release:assets
node --test tests/corner-encounters.mjs
```

The walking surface index takes the vertices of raised decks, sidewalks and public forecourts when the map loads. Both renderers query the upper surface under each actor and prop. Narrow stripes and expansion joints are excluded. Adjacent slabs meet at a shared edge so their top faces cannot fight for depth. Vehicle suspension still uses the road profile.

## Recurring cast

[Bayline Company](../../art/Bayline-company.blend) contains 17 rigged principals, including Pearl at the Lantern Key cottage. The first two collections are the two rows of performers. The library holds 51 portraits across the three distance settings. The lower detail versions keep the distinctive proportions of each jaw, brow and skull. The close versions include eyelids, lips, ears, age lines and hair fitted to those proportions. The people in the club, hotel and marina use the same casting records as the story cameras.

Run these commands from the game root. Blender invokes Node to sample the poses in `company.mjs`. When rebuilding from a missing portrait export, first run the Blender command with `KIT_ONLY=1`. Add `RENDER=1` to the second run to render both rows.

```bash
BLENDER_OUT="$PWD/art" blender --background --factory-startup --python-exit-code 1 -P scripts/blender/company.py
npm run release:assets
node --test tests/company-cast.mjs
blender -b art/Bayline-company.blend -t 2 --python-exit-code 1 -P scripts/blender/verify_motion.py
```

Mara and Ellis still use the two original, persistent save slots. [crew-names.js](../../crew-names.js) translates the slot keys for menus, speech and the map. Keep the slot keys unchanged to preserve each character’s progress.

## Supper Service

[Bayline Supper](../../art/Bayline-supper.blend) is a prop sheet at game scale. The ticket, brass key, film tin, recorder, dishes and stage pieces have pivots for hands, scenery and the projector. In [Bayline First Print](../../art/Bayline-first-print.blend), press **Space** in the camera view to play the miniature film at 12 frames per second. Camera markers cut between the ticket counter, the bus, the bridge and the dinner table. Select a set in the Outliner to work on its lights and animation. The moving copy stand for the opening and closing titles shares a set.

To rebuild the files, use Blender 4.3 with Cycles and Open Image Denoise. The scene imports meshes from the company and residents files above. The generator reads the Liberation fonts from `/usr/share/fonts/truetype/liberation` or the directory set in `FILM_FONT`. The saved movie has outlined titles and needs no external fonts. Work from the repository root.

```bash
BLENDER_OUT="$PWD/art" blender --background --factory-startup --python-exit-code 1 -P scripts/blender/supper.py
BLENDER_OUT="$PWD/art" blender --background --factory-startup --python-exit-code 1 -P scripts/blender/picture/print.py
```

For the final 1280 × 720 render, the following commands write the 744 numbered PNGs in four batches. Set `THREADS` to the CPU budget for each batch. A build of Blender without a denoiser can use the official `bpy==4.3.0` Python package instead. Run the same script as a Python program with the same environment variables.

```bash
export FILM_OUT=/tmp/bayline-frames SIZE=100 SAMPLES=8 THREADS=3 RESUME=1
for group in titles:1-60,685-744 booth:61-168 bay:169-336 club:337-684
do
  SET="${group%:*}" FRAMES="${group#*:}" blender --background --factory-startup --python-exit-code 1 -P scripts/blender/picture/print.py
done
```

Remove a frame from the output directory to render it again when `RESUME` is set. Preview a few cuts in a different directory with `FRAMES=47,144,216,337,568` and `SIZE=40`.

The [score](../music/supper.py) generates both the dock chorus and junior orchestra mixes. It uses modal synthesis, bowed strings, filtered noise and vocal formants, without recordings of individual singers. The same ticket punch, ensemble parts and street sounds are available in a separate field recorder bank. With NumPy, SciPy and FFmpeg installed, run `python scripts/music/supper.py`.

After rendering all four sets and both mixes, encode the silent print and the ten fallback images with FFmpeg. The optional `--release` file uses a second, higher bitrate encode with two selectable audio tracks and English scene descriptions. The game itself streams the applicable mix alongside the video.

```sh
python scripts/blender/picture/encode.py "$FILM_OUT" --release /tmp/Supper-Service.mp4
npm run release:assets
node --test tests/first-print.mjs tests/field-audio.mjs tests/supper-service.mjs
```

## Pelican Pier ferries

[Bayline Ferry](../../art/Bayline-ferry.blend) holds two resolutions of
the Osprey 14 passenger catamaran. The mean sea surface in game space is
at −0.62 m. The main deck fits a 0.66 m pontoon, with an open staircase
to twelve upper-deck seats. The two gates slide independently and the
mast turns once every 72 frames. Scrub frames 12–48 for the boarding
stroke, then 91–127 for the return. The distant collection replaces
9,380 triangles with 1,124. It is hidden in the Blender review scene.

Daybreak uses the orange livery and Ward’s vessel stays at the captain’s berth. The boarding sequence reads the seat cushions, stair centres, deck heights, gate and antenna pivots directly from the mesh export. Each lead and visitor receives separate support and swing targets at the boarding plate and on the eleven risers.

[Bayline Quays](../../art/Bayline-quays.blend) contains the ticket hall, signed platforms, timber ramp sections, lighting, seating and moving plate. [Lantern Key](../../art/Bayline-lantern.blend) contains the island, cottage, telescope, rotating lens and two tower resolutions. The runtime walkable surface comes from the island triangles. The stair dimensions and the lens axis are exported as metadata. The same island and pier parts feed the daylight, shadow, reflection and software passes.

The [Palm Court comparison](../../docs/palm-court-landing.webp) shows the ferry approach, shallow water, deck and shelter at night. The `BathingSteps` mesh in `Bayline-quays.blend` carries the rise, run, rail offsets and footprint of the two wings. `island-sites.js` measures the distance from the same mitres for walking and uses the sand where a tread is buried. The shelter on the water side of the long walk rests on the new deck.

The four pontoon spans share board edges. Removing their enclosed faces saved 584 polygons across the four source meshes. The 24-row cedar material follows each span's board pitch. The sides of each corner meet diagonally and share a camera-motion filter. The landing check compares identical viewpoints and clocks. On WebGL the control disables the dock motion filter and restores hard shadow comparisons. On Canvas the control switches to point sampling and disables the travel filter.

```bash
node --test tests/landing.mjs tests/island-line.mjs
python scripts/terrain-stability.py --landing
python scripts/terrain-stability.py --landing --webgl --desktop
```

The telescope has 1,868 triangles at a distance and 7,878 up close. The brass rings and paired lenses share one optical axis. Entering the viewer moves the camera onto that axis and removes the stand from view. Each bearing comes from a placed object. Zoom increases the reach and detail of the pier and hotel so a small distant subject stays readable.

The WebGL renderer groups visible pier parts by model and detail level. It updates moving plates and lamps before grouping. Run `python scripts/quay-stability.py` in a desktop session or add `--swiftshader` for software Vulkan. It renders the same 22 views of the harbours, island, ramps and swimming lanes with and without grouping, compares SHA-256 digests of RGBA pixels, checks triangle totals and reports draw counts.

Run the following from the repository root with Blender 4.3.

```bash
for part in ferry quays lantern
do
  BLENDER_OUT="$PWD/art" blender -b -t 2 --python-exit-code 1 -P "scripts/blender/$part.py" || exit 1
done
npm run release:assets
node --test tests/island-line.mjs tests/keeper.mjs tests/ocean-hotel.mjs
```

Use Chromium and Python Playwright for the optional water check. It reads five 26-frame sequences from the WebGL buffer, once with a fixed lens and four times with a moving camera. The animated pass advances the wave clock. To compare software Vulkan with desktop OpenGL, run both commands in a desktop session.

```bash
python scripts/water-stability.py
python scripts/water-stability.py --swiftshader
```

## Harbor craft

[Bayline Harbor](../../art/Bayline-harbor.blend) contains the Gull 18 launch, Skipper floatplane, Pipit helicopter, landing disc and analog gauge. Each craft has a hidden low-detail collection ending in `Lo`. Play frames 1–120 in Blender to check the spindles. At runtime, the boat and aircraft share their bank, pitch, waterline and window transform with the crew. The pilot camera and animated instruments can be seen by cycling the camera from the marina launch or floatplane at Key Lento.

From the project root, run the following commands. Set `RENDER=1` before the Blender command to render the complete lineup to `/tmp/harbor-lineup.png`. Set `DENOISE=1` if Blender includes Open Image Denoise.

```bash
BLENDER_OUT="$PWD/art" blender --background --factory-startup --python-exit-code 1 -P scripts/blender/harbor.py
npm run release:assets
node --test tests/harbor.mjs tests/key-lento-job.mjs tests/fishing.mjs tests/vehicle-boarding.mjs
```

| Model | Close triangles | Distant triangles |
| --- | ---: | ---: |
| Gull 18 | 3,136 | 176 |
| Skipper | 4,742 | 510 |
| Pipit | 2,378 | 286 |

The tables count the exterior and cabin meshes. The occupants, gauges and landing pad are separate. The dial markings and needles are sent to the renderer only within the cockpit’s immediate vicinity. The rim positions in [driving-pose.js](../../driving-pose.js) and [studio-motor.js](../../studio-motor.js) are measured relative to a seated character. The boat wheel and flight controls use a two-link solve to the centre of the grip. Road drivers also align the wrist to the rim and place the elbow using the two measured arm lengths.

## Wild animals

[Bayline Wildlife](../../art/Bayline-wildlife.blend) contains one animated rig per wild species. Play frames 1–49 at 12 fps to inspect the walk, swim or flight cycle. The hidden archive holds the two lighter meshes for each animal and all three levels for the doe. Local +Z in the game points toward the nose. The gallery uses Blender's Z-up coordinates.

Start from the repository root. The first step measures the body parts and samples the game's joint channels. The Blender script shapes the meshes, binds the preview rigs and writes both browser modules. Set `WILDLIFE_DATA` to read measurements from a different file. Set `DATA_ONLY=1` to skip saving the gallery when iterating on shapes.

```sh
node scripts/blender/nature/measure.mjs > /tmp/bayline-wildlife.json
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/nature/collection.py
npm run release:assets
node --test tests/natural-history.mjs tests/wilderness-fauna.mjs
```

The browser loads `studio-field-portraits.js` when a wild animal comes within 38 metres. Until then the two smaller meshes cover the full distance range. At most two close-ups and five detailed animals in total are drawn per WebGL frame. Canvas draws up to one close-up and three detailed animals. Visibility is checked before assigning detail. All tiers use the same live gait phase. Only the near meshes receive separate contact shadows beneath the feet.

## Sundown Wildlife Park and the Vice City Oceanarium

[Bayline Exhibits](../../art/Bayline-exhibits.blend) contains 27 original animal rigs for the six walkable areas. The gallery parent scales each specimen to fit a common viewing grid. Its child mesh coordinates and the exported joint pivots are in metres. Play frames 1–49 at 12 fps to preview the walk, swim, stroke or feeding motion. The flight garden also reuses the monarch and zebra longwing from the field collection.

Run from the project root with Node on Blender’s PATH. Blender calls `nature/aquaria.mjs` to sample `exhibit-motion.js` for the rig actions. Set `DATA_ONLY=1` to export meshes without rebuilding the rig file.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/nature/showcase.py
npm run release:assets
node --test tests/exhibit-rigs.mjs tests/wildlife-campus.mjs tests/wildlife-venues.mjs tests/natural-history.mjs
```

The game streams the regular and distant meshes with the venue and requests close-ups when approaching an exhibit. WebGL reuses indexed geometry between individuals. A model with over 16 rigid groups uses multiple sets of joint matrices so WebGL 1 can draw it with the same shader as the cast. The CPU renderer and the WebGL shadow pass use the same hierarchy. Live rooms keep animated geometry out of the permanent scenery buffers. If a room needs its own moving vertices or changing colours, leave `fixedGeometry` off or separate that geometry into its own actor.

## Town architecture

`art/Bayline-boulevard.blend` is an editable district study. The 15 original prototypes use metres, with the front elevation facing local +Z in game space. Keep entrance height, linked storeys and roof returns separate. The kit uses the local shape of each panel for its UVs. Doors, roof edges, slatted shutters and balcony rails have physical depth. The far shell must remain closed when the secondary relief drops out.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/streets/build.py
npm run release:assets
node --test tests/town-models.mjs
```

The exporter writes a single copy of each repeated storey to `studio-boulevard.js` before creating the display links in Blender. WebGL batches the templates by design and detail level. The WebGL 1 fallback carries up to 16 site transforms in a uniform array. Canvas uses the same fitted shell, including local elevation and floor count. Roads, entrances and parking remain on the survey. New approaches share their vertices with pedestrian support and are checked against nearby shops and other paths.

## Walk-in storefronts

[Bayline Arcade](../../art/Bayline-arcade.blend) stages four shop shells, 24 street signs, five hotel signs, six stocked racks, 11 merchandise displays and eight fittings. The lettering uses Blender's built-in font. The exported geometry includes the outlines, so rendering the signs needs no font download.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/streets/arcade_build.py
npm run release:assets
node --test tests/arcade.mjs tests/frontage-interiors.mjs tests/city-frontages.mjs tests/town-models.mjs
```

The shop floor sits 105 mm above its datum. The base extends 1.26 m below it on the downhill side. The opening is 2.10 m wide and the walls are 240 mm thick. Adjust the window spans between the door jambs and corner posts when changing a lot's dimensions. Keep `portalAxis` in `building-models.js` and the vertex shader in `facade-light.js` in sync. The shell meets the linked upper storeys at 5.18 m.

The same plan drives collision and display placement. Both triangles of each pavement panel and stair tread register with pedestrian support. On hillside streets, the outer edge follows the road shoulder. The renderer can omit exterior buildings in a closed view only while the complete shop is loaded. Looking out of the doorway or a display window retains the street.

## Ocean Beach street furniture

Open [Bayline Avenue](../../art/Bayline-avenue.blend) to inspect the promenade, bus stop, signal arm and road lamps at pavement level. Switch to Material Preview to see the signal clock. The green, amber and red lenses follow the game's 44-second cycle at 24 fps. The display block is a Blender plinth. The game mounts each object on the existing ground.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/avenue.py
npm run release:assets
node --test tests/avenue.mjs tests/scenery-buffer.mjs tests/road-prop-physics.mjs
```

The exporter writes 13 models to `studio-avenue.js`. Local X points away from traffic and local +Z faces the approach. Keep feet at Y = 0 in game coordinates. Keep the light position on the underside of the shade. The renderer and the simulation read the same local bulb position. On a fallen lamp the physics mesh takes over, and the bulb and its pool go dark.

The three additive layers are structure, trim and hardware. Model the full silhouette in the first layer, including the signal lenses. A detail layer can add rivets or shutters but covering an existing face at the same depth will cause flicker. The geometry test compares coplanar triangles after export, including across layers. Bring the bounds in `avenue.js` up to date if an edit extends a model beyond its original silhouette.

## Breeze electric shuttle

Open [Bayline Breeze](../../art/Bayline-breeze.blend) at frame 49 for the open curbside doorway. The eight-second action includes extending the tread, closing the two plug doors, rolling away and steering out of the stop. Unhide the street and distant collections to inspect the reduced meshes.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/breeze.py
npm run release:assets
node --test tests/breeze-model.mjs tests/breeze.mjs
```

The Blender scene and three runtime meshes use metres. Local +X faces the boarding curb and −Z points forwards. The export includes the passenger and pilot positions, steering shaft, front display, door travel, tread and both axles. The script checks both shell variants across steering, rolling and door motions before baking contact shading.

The renderer keeps the body, seats, people and glass on one pitched and banked frame. The wheel rotations and the amount of tread extension are functions of distance and timetable time, so a resumed trip has the same pose in either renderer.

## Timber trail stops

Open [Bayline Waystation](../../art/Bayline-waystation.blend) to inspect the cedar slats, box of folded guides, downpipes, solar roof, enamel flag and sunset print. In **Print rack** enable one of the six sheet collections, including its render toggle. Mount Kalaga is visible by default.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/waystation.py
npm run release:assets
node --test tests/avenue.mjs tests/breeze.mjs tests/hiking.mjs
```

The builder calls Node to sample the current terrain and the same six centre lines that carry the player. Each north-up sheet is an editable ink mesh. The runtime recreates it on first approach from `trail-chart.js` so a changed route updates the sign, distance, scale and climbing profile together. The map and the displayed bank below the deck are excluded from the shared structure export. A metre of buried concrete lets the timber floor stay level.

Local −X faces the street. Project the trailhead along the curb to set the printed arrow and the route around the end post. Check both directions on foot before moving a stop. Position changes affect the location key used by saved trips. If the names or codes change, also regenerate the Breeze announcements.

For a moving Canvas test run `python scripts/terrain-stability.py` with Chromium and Python Playwright installed. It checks four fixed mountain views, then compares the filtered surface with nearest-neighbour sampling on the same camera sweep. The historical lookup referenced a missing variable. The comparison supplies a valid texture to both methods.

## Escarpments and forest ledges

[Bayline Escarpment](../../art/Bayline-escarpment.blend) contains Mount Kalaga, Sawtooth Ridge, Red Bluff and Cedar Crown in metres. The saved camera looks northwest at Kalaga. Switch to Material Preview to inspect the stone finish. The image is packed into the file.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/blender/escarpment.py
BLENDER_OUT="$PWD/art" blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/blender/waystation.py
node --test tests/escarpment.mjs tests/wilderness-terrain.mjs tests/terrain-sampler.mjs tests/lakes.mjs
python scripts/terrain-stability.py
python scripts/terrain-stability.py --webgl --desktop
```

Run from the repository root. The builder calls `park-survey.mjs` with the sculpted surface turned off. That keeps each rebuild independent of the last one. The second command updates the six printed contour maps.

Edit the runs in `SPURS` to move the ridges. Each control gives metres east and south of the summit, extra relief and half width. The Blender groups named **boundary**, **approach**, **path** and **deck** hold the seams fixed. The terrain group can change height without moving the outer survey or interrupting a walk. Blender triangulates the contour, cuts both inside corners of the switchbacks and bakes open sky into a point attribute using 44 rays per vertex. The packed game mesh carries the same faces as the elevation lookup.

The survey removes cells where a bank touches the 20.5 m grid. Keep the complete sequence of candidate sites when regenerating the stone so a removed lakeside face never changes the random positions at the next pass. The runtime joins the perimeter to the coarser 82 m grid. It subtracts those triangles from the plain in the same scan that cuts out the dunes. The combined top area of the three skins is 124,972,129.071 m², excluding raised road shoulders.

Use the following views to check for moving lines of shadow at Sawtooth. Run the WebGL command without `--desktop` to test in SwiftShader.

```sh
python scripts/terrain-stability.py --meadow
python scripts/terrain-stability.py --meadow --webgl --desktop
python scripts/terrain-stability.py --meadow --webgl --desktop --no-derivatives
```

The WebGL control uses the rounded lighting normal for shadow bias. The new comparison projects the plane of the receiving triangle onto all four depth samples. When fragment derivatives are unavailable it uses the depth differences across opposite edges of that square, provided those samples follow one plane. Canvas and WebGL both filter the grass according to camera travel. The same pattern flows across the base of the hills and the dry edge of the chart.

The stone texture has red-channel pigment and two signed slopes. The GPU blends projections on the three principal planes. Canvas selects a plane per triangle and filters the material along the projected camera axes. The two camera checks use Python Playwright with Chromium. Omit `--desktop` on a headless host. The control for Canvas uses nearest samples. The WebGL control holds the filter at its stationary setting. Each run checks exact repeat frames, then counts brief green-channel brightness reversals during a 3.7 cm lateral move per frame.

## Grassrivers boardwalk and rim rails

[Bayline Rim](../../art/Bayline-rim.blend) holds three editable assemblies. The saved camera shows the connection between the 3.2 m walkway and a 6.2 m viewing platform. Orbit to the separate rail on the right to see a repeatable length of the mountain barrier.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/blender/rim.py
npm run release:assets
node --test tests/wilderness-terrain.mjs
python scripts/terrain-stability.py --boardwalk
python scripts/terrain-stability.py --boardwalk --webgl --desktop
```

Local X crosses the path. The next joint lies along negative Z. Each span deforms between the two surveyed mitres. The boards share the four triangles used for walking support. The first span has a threshold and the following spans meet end to end. A rail module supplies one upright and the horizontal pieces. Each run gets one more upright at its far end. In Blender, joint 0 is shared, 1 is near detail and 2 is the hidden distance model.

`cedar.py` makes 24 rows of weathered planks and packs the texture in the project. The red channel carries brightness, green carries the slope across the boards and blue controls the warm and grey tones. Each row has two fasteners above each joist. Keep the number of rows in sync with the vertex decoding in `cedar-light.js`. The image uses the same texture unit as the mountain pass after the static landscape is complete. Canvas derives the projected coordinates from the corners of each triangle.

The moving test samples the ramp, an inside turn, the open channel and the last stretch before the deck. It holds daylight, weather and simulation time steady, then advances 3.7 cm per frame. The Canvas control uses point sampling. The WebGL control uses the same mipmaps with the motion filter disabled. Run without `--desktop` for software WebGL.

## Trail boulders

[Bayline Talus](../../art/Bayline-talus.blend) contains six editable blocks. Each collection opens with its detailed sculpt visible. Unhide the trail and far meshes to compare the silhouettes. The same fracture sheet used on the mountains is packed into the file.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/blender/talus.py
npm run release:assets
node --test tests/talus.mjs tests/wilderness-terrain.mjs
python scripts/terrain-stability.py --talus
python scripts/terrain-stability.py --talus --webgl --desktop
```

Change the cut direction, dip, shape and fracturing in `BEDS`. The builder collapses each 1,280-triangle block to 104 and 24 triangles. It keeps the crest, foot and four horizontal limits fixed, then adjusts the silhouettes against 864 directions. Each level gets its own 40-ray cavity bake and point colours.

One model unit is the reserved radius. The cap is 0.67 units above grade. The lower skirt extends into the terrain according to the local slope. A streamed site stores the same heading, size and slope in both renderers. Near a detail boundary the camera must move past a small margin before the renderer can change levels again. The colour and shadow passes share that choice.

The last two commands move past individual boulders at Kalaga, Sawtooth, Cedar Crown and Red Bluff. Keep the rock coordinates in `scripts/terrain-stability.py` up to date if the forest seed changes. Each test checks the actual streamed locations before rendering.

### Ocean Beach

[Bayline Strand](../../art/Bayline-strand.blend) opens on the foredunes. Switch to Material Preview to see the packed grain tile. In edit mode, use **West seam**, **Sea level**, **Walk-through** and **Dune stabilisation** to inspect the boundaries.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/blender/strand.py
npm run release:assets
node --test tests/strand.mjs tests/coastal-terrain.mjs
python scripts/terrain-stability.py --beach
python scripts/terrain-stability.py --beach --webgl
python scripts/terrain-stability.py --beach --webgl --desktop
```

The chart offset is 5,600 m east. There are 228 sections at 4 m intervals. Edit `COAST`, `PASSAGES` and `form` in the generator to change the shore, then rebuild. Each row exports 45 points in millimetres. The last pair share an east coordinate so the bank closes at each end. The gameplay height query follows the same diagonal as the triangles. Keep the centreline in `strand.js` in sync if you change the lateral drift of a passage.

The image channels carry grain, two slopes and the bubble pattern. The filename uses a hash of the uncompressed channels. WebGL reads this texture in one separate sand pass. Canvas shades the original world triangle after projection. The sea is drawn first, so the last few centimetres of swash can blend to the water already there.

The moving tests cross two areas of dry sand, the damp strandline and a breaking wave with the simulation clock held still. WebGL compares against the same material with motion filtering switched off. Canvas compares against point sampling. The counts measure single-frame brightness reversals during camera movement. They can vary with the graphics driver.

### Shoreline joins

The chart and the Blender beach meet at two exact coordinates, stored separately from the millimetre survey. `coastline.js` joins the exposed edges from the chart sweep, cancels internal borders and indexes only cells that a bank crosses. The Island Line piers still support walkers over water. When changing the chart near a beach endpoint, update the matching contour coordinate in `strand.py` and the three material boundaries in `render.js`.

```sh
node --test tests/coastline.mjs tests/strand.mjs tests/coastal-terrain.mjs
python scripts/terrain-stability.py --bank
python scripts/terrain-stability.py --bank --webgl --desktop
```

These cameras move sideways at water level. The test counts the entire image, including the trees and buildings above the bank. Both paths compare the same shader with the camera displacement enabled and disabled.

### Ocean Watch

[Bayline Watch](../../art/Bayline-watch.blend) opens on the centre station.
The other enamel number plates are hidden in the Outliner. Frames 1, 61,
121 and 181 show the approach, serving window, buoy line and folding
chairs. The roof flag shares a parent with its mast. The chairs instance
the same mesh and each assembly can move independently.

[These six gameplay views](../../docs/ocean-watch.webp) show the kit after
placement on the beach. The deck has 20 level and 32 sloping planks. Its
eight-metre run drops 1.21 m. The collision profile reads the same dimensions
from the Blender export. Each toe is set into the sand by at least 28 mm.
The surface under a shoe changes where the boards emerge. The two lamps
throw light down to the deck and fade out before the sand below.

The edited models keep quads. The export contains 12,476 triangles after
splitting them. Distant chairs and parasols cost 34 and 40 triangles each.
The second colourway shares the decoded geometry. Contact shadows on the
sand share a texture with the dune grass. The WebGL pass uses the actual
orientation of each placement to filter motion along and across the grain.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/shore_watch.py
npm run release:assets
node --test tests/watch.mjs tests/strand.mjs tests/landing.mjs tests/steps.mjs
python scripts/terrain-stability.py --watch
python scripts/terrain-stability.py --watch --webgl --desktop
```

### First Shift

[Ocean Watch crew](../../art/Bayline-shore-team.blend) opens on three
instructors, two swimmers and a runner. Play the 84 frames at 24 fps. Use
the portrait cameras to inspect Tess, Omar, Noor, Beck, Lani and Dion. The
opening shot keeps all six performers in frame. The gallery collections
hold the three detail levels of each head, the cap with goggles and two
sizes of the club kit. The whistle and pockets are separate parts reserved
for the instructors. The game requests the 265 KB library, about 99 KB
compressed, on approach to the beach or when fitting First Shift.

The saved six rigs agree with 912,744 game samples to within 0.082 mm.
The decoded meshes contain 34,848 triangles across all three levels.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/blender/shore_team.py
blender -b art/Bayline-shore-team.blend -t 2 --python-exit-code 1 -P scripts/blender/verify_motion.py
npm run release:assets
node --test tests/beach-life.mjs tests/swim-club.mjs tests/wardrobe.mjs
```

### Breakwater

[Open the two-swimmer rig study](../../art/Bayline-breakwater.blend) and
play frames 1–360 at 30 fps. The first three cuts follow the approach, lift
and catch. Frame 198 isolates the resting scull. The last three views cover
the kick, the outside lane and the finish. The scene has two independent
armatures, close portrait meshes, facial keys, packed paint and stereo
audio. Ellis has already taken nine simulation ticks when the take begins.

[The motion sampler](breakwater.mjs) runs the game at 60 Hz. Each swimmer
follows the same shelf and the same recorded foot, shoulder, jaw and wrist
motion as the playable suits. The cinema study uses a straight training
lane. Surface contacts supply the initial positions and velocities for
the Blender drops. The shader reads the swimmers' actual positions to move
the ripples. [The mix](../music/breakwater.mjs) uses the gameplay foley and
adds a bed of shore wash.

```sh
BLENDER_OUT="$PWD/art" blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/blender/breakwater.py
blender -b -t 3 art/Bayline-breakwater.blend --python-exit-code 1 -P scripts/blender/verify_motion.py
node --test tests/swimming.mjs tests/steps.mjs
```

The verifier opens the saved file, checks cuts, duration and audio, then
compares both root transforms and the final deformed vertices with the
game on every frame. Rerun it after changing a suit or joint channel.

To render the short, run the following with the Blender Python module,
OpenImageDenoise and FFmpeg installed. The first command resumes completed
frames only when the source scene has the same digest.

```sh
python scripts/blender/picture/opening.py /tmp/bayline-swim --film breakwater --threads 3
python scripts/blender/picture/opening.py /tmp/bayline-swim --film breakwater --encode
```

## Wheel Works

Open [Bayline-wheelshop.blend](../../art/Bayline-wheelshop.blend) and
play frames 1–144 at 24 fps. Each stand has its own steering carrier,
axle and close-up camera. The four-piston caliper turns with the
carrier while the tire, vented rotor, hub and spokes turn on the axle.
The gallery instances share their data with the hidden source collection.

```sh
BLENDER_OUT="$PWD/art" blender -b --factory-startup --python-exit-code 1 -P scripts/blender/wheelshop.py
node --test tests/wheelshop.mjs
npm run release:assets
```

The exporter works in tire radii. The axle points along +X on the right.
The game reflects the assembly for the left wheels. Groups 23 and 24
rotate and group 212 stays fixed to the upright. There are two profiles
for each rim and two shared sets of hardware. The simpler meshes in
`Bayline-motors.blend` still supply shadows and distant traffic.

The builder ray-casts through the raised lettering to produce a two-bit
coverage mask. It measures the metal visible over a turn at 192 radii
and records both edges of each blade in a repeating angular section.
To add another split pattern, check the measured coverage against the
recorded intervals. The shader accepts up to two branches per section.

## Quarter panels and door pulls

The eight sports and coupe bodies use the two middle rows between
the latch seam and the rear wheel return for a recessed pocket. The
twelve outer vertices in `side_intakes.py` must match the panel. The
lip, chamfer, throat and backing plate share their edge coordinates.
The metal and graphite blades stop behind the inner walls.

`door_pulls.py` samples the actual door skin for each mounting point.
Both handles and their gaskets belong to the moving door. The two
centres in `meta.pulls` are in metres, outside first, inside second.
Reflect the X coordinate on the driver side before swinging the door.
After changing any of these fits, rebuild the motors and showroom and
run `node --test tests/fenders.mjs`. That check follows each pocket from
its backing plate into the body and tests both ends of all 80 handles.

## Bayline Motor House

Open [Bayline-showroom.blend](../../art/Bayline-showroom.blend) and
play frames 1–240. The Berlinetta turns once in ten seconds. The 58 mm
**Catalogue** camera looks over the brass edge of the platform.
**Forged lip** frames the left front wheel at frame 1. **Reflection**
sits just under a metre above the floor.

The set uses the Novanta from the motor library, the Petal wheel and
upright from Wheel Works, and two palms from the botany collection.
Rebuild those libraries first if their models changed. To rebuild only
the room and its WebP images, run the following from the repository root
with Blender 4.3 and FFmpeg with libwebp.

```sh
BLENDER_OUT="$PWD/art" blender -b --factory-startup --python-exit-code 1 -P scripts/blender/showroom.py
BLENDER_OUT="$PWD/art" blender -b art/Bayline-showroom.blend -t 4 --python-exit-code 1 -P scripts/blender/print_showroom.py
node --test tests/motor-studio.mjs
```

The second command hides the car while it photographs the 1440 × 860
stage and the 1024 × 512 reflection panorama. It reveals the opposite
wall and flags only to the reflection camera. For the release images
use the official build with OpenImageDenoise. The exporter increases
the sample count if that denoiser is unavailable. For a quick check,
set `STUDIO_PROOF=1` for the second command and direct `BLENDER_OUT`
to a temporary directory. The print script also runs under Python
with Blender's bpy package.

The hash in each WebP filename is the first 12 digits of the image's
SHA-256. If either changes, update the two URLs at the top of
`motor-studio.js` before running the test. Check the new images in
the selector and remove superseded WebPs. Run `npm run release:assets`
to refresh the import map.
