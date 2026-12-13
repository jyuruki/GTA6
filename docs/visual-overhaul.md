# Leonida Drive visual overhaul

[Watch the 16-second preview](visual-preview.mp4) · [Run the visual checks](../README.md#visual-regression-checks)

The preview was captured before the final distant lane-marking and buffer upload changes. It uses staged cameras and the game's WebGL renderer. It advances in fixed steps at 30 frames per second and has no audio. Its playback speed is independent of the hardware used to render it. The game loads no preview media during play.

![In-game view down Ocean Beach Boulevard at sunset, with the driving HUD visible](visual-street.webp)

The screenshot shows Free play in desktop Chromium with the controls visible. The preview uses the same renderer with the HUD hidden.

## Where to look

| Scene | What changed |
| --- | --- |
| Ocean Beach on foot | The shared human rig has shaped faces, hair, hands, clothing and shoes. Walks and runs transfer weight to the supporting foot. Listeners glance and nod, speakers gesture, blink and move their lower lips. |
| Driving at dusk | The car body, rims, window seals, lights and reflections have more detail at close range. Seated poses account for the height of the cabin. Boats rock gently on the water. |
| Palm Court and other interiors | WebGL bakes light from room fixtures and shadows from obstacle footprints into a small map when it loads a room. Large artwork uses filtered mipmaps where supported. |
| City blocks | Façade details, window reflections, moving palm fronds and local contact shadows add depth to the street. The sun shadow grid snaps to texels to reduce shimmer during small camera movements. |
| Trails and shoreline | All 48 wild species use joint-aware smooth shading up close in WebGL. The two renderers share the updated leg, wing, fin and tail motion. Crests and ripples respond to wind and nearby swimmers in WebGL. |

The changes apply across shared models, materials and animation systems. Individual story scenes and many unique props keep their existing designs. Canvas uses simpler lighting and lower detail to keep the game playable without WebGL.

## Street benchmark

The reference run uses Chromium 156 with SwiftShader at 960 × 540. It compares the start of Ocean Beach on `b9572e3` with the updated renderer. The moving test holds the game clock steady and moves the camera sideways by 2 mm between frames. It excludes traffic and pedestrians. See [the benchmark script](../scripts/visual-benchmark.py) for the camera, sampling window and counters.

| Metric | Original | Updated | Updated without multi-draw |
| --- | ---: | ---: | ---: |
| Initial WebGL buffer bytes | 75,413,784 | 40,274,424 | 40,274,424 |
| Initial WebGL buffer uploads | 1,691 | 41 | 41 |
| Draw API calls in the sampled frame | 233 | 25 | 78 |
| Triangles submitted in the sampled frame | 181,555 | 142,901 | 142,901 |
| Mean absolute change per RGB channel on the pavement, 0–255 | 0.13338 | 0.10302 | 0.10302 |
| Channel changes greater than 12 | 0.1296% | 0.1216% | 0.1216% |

The buffers hold positions at full precision and pack normals, colours and material identifiers. Adjacent visible chunks share submissions. Far lane markings fade into the asphalt before the renderer stops submitting them. Scenery tiles keep their current model until the replacement is ready.

The pavement sample includes part of a stripe. Real movement and texture detail both affect its result. The separate stationary test holds the camera still and compares entire frames once the scenery has loaded. In the reference run all twelve stationary frames matched.

Initial allocations exclude textures, framebuffers and later uploads. API counts depend on browser extension support, visibility and whether the frame updates the shadow map. In this run the median time to draw and read back pixels was 723 ms for the original and 673 ms for the updated renderer. This timing includes a synchronous readback on a software GPU and varied between runs. Physical iOS and Android frame rates, thermal behaviour and flicker across the rest of the map remain unverified.

## Coastal terrain and camera motion

The coast uses the same wet and dry cells as the boat and foot physics. The
renderer filters a 579 × 980, single-channel distance field (567,420 bytes)
to show shoals, channels and deeper water. On land, a scanline pass splits
the surveyed polygons at intersections and emits the top surface. Removing
hidden layers and joining uninterrupted edges eliminates 18,978 triangles.
Runway markings share edges with the asphalt. A small depth offset separates
road shoulders from pavement without changing physical heights.

The following results compare commit `1824152` and the terrain change in
desktop Chromium using SwiftShader. The benchmark holds time and weather
fixed, moves each 800 × 450 camera laterally 6 mm per frame for twelve frames
and compares the same portion of the landscape. Differences include ordinary
motion and changes at object edges. Lower values indicate less variation in
these views. The measurements do not imply a gameplay frame rate.

| Camera and metric | Before | After |
| --- | ---: | ---: |
| Wetlands, mean absolute RGB channel change (0–255) | 1.941 | 0.017 |
| Wetlands, channel changes over 12 | 0.524% | 0.0035% |
| Wetlands, final submitted triangles | 19,832 | 15,923 |
| Mile Zero, mean absolute RGB channel change (0–255) | 5.028 | 0.065 |
| Mile Zero, channel changes over 12 | 17.426% | 0.218% |
| Mile Zero, final submitted triangles | 14,859 | 11,564 |
| Initial GPU buffer allocation, excluding textures | 45,102,744 B | 43,964,064 B |

The stationary Mile Zero run held every channel constant over twelve complete
frames following a thirty-frame warmup. Run either view against a previous
checkout with the optional checkout path.

```bash
python3 scripts/visual-benchmark.py --view wetlands
python3 scripts/visual-benchmark.py --view mile-zero
python3 scripts/visual-benchmark.py --view mile-zero --stationary
```

## Forests and ridges

Red Bluff and Grassrivers, with the original trees on the left and the new
[Blender plants](../art/Bayline-botany.blend) on the right.

![Red Bluff trailhead and Grassrivers boardwalk from the same viewpoints before and after the new plants](visual-forests.webp)

The renderer shares tree meshes, simplifies distant foliage and skips land
behind higher terrain. The visibility check uses the lowest elevation along
a horizontal slice across the whole line of sight to each bounding box.
Uncertain boxes stay visible. In 72 paired cameras it skipped 1,354 bounds.
All 7,008,768 pixels matched the reference with the ridge test disabled.

These measurements compare `c650264` with the plant update in Chromium
using SwiftShader. Each camera moved laterally 6 mm per frame at 800 × 450.
The figures count the last frame after a 30-frame warmup and 12 samples.
Buffer sizes count allocations including scenery and exclude textures.
That version’s atlas added about 1.33 MiB of RGBA pixels including mipmaps.

| View | Triangles before | Triangles after | Buffer MB before | Buffer MB after |
| --- | ---: | ---: | ---: | ---: |
| Red Bluff | 169,853 | 43,235 | 51.55 | 41.12 |
| Cedar Falls | 58,748 | 22,453 | 52.09 | 40.78 |
| Grassrivers | 47,139 | 29,315 | 53.79 | 40.33 |
| Keys Hammock | 41,093 | 10,269 | 49.26 | 40.17 |

Red Bluff used 45 draw calls, up from 39. The new leaf edges increased
mean channel variation during motion from 0.697 to 0.822 on a scale of
0–255. The percentage of channels changing by more than 12 rose from
0.785% to 0.787%. With the same fixed light and wind phase, all twelve
stationary frames were identical. The final Red Bluff frame also matched
pixel for pixel with WebGL instancing disabled. These checks cover the
sampled cameras. They cannot rule out visible shimmer elsewhere.

```bash
python3 scripts/visibility-check.py
python3 scripts/visual-benchmark.py --view red-bluff --capture /tmp/bluff.png
python3 scripts/visual-benchmark.py --view red-bluff --no-instancing --capture /tmp/portable.png
python3 scripts/visual-benchmark.py --view red-bluff --stationary
```

## Wind and leaf edges

![The previous plants on the left and the same views with the new Blender branches on the right](canopies.webp)

The [Blender collection](../art/Bayline-botany.blend) has curved palm fronds,
folded fans, flower stems, tapered cypress knees and wrapped bark. A shared
action moves the plants in the studio. A frame-by-frame check of the wind
against the browser's displacement formula covered 4,086,900 vertex positions
over 300 frames. The largest difference was 0.002 mm. The anchors stayed fixed.

WebGL draws solid leaf centers first, then sorts translucent tips and samples
along the camera motion. Canvas uses smaller copies with transparent borders
and filtered samples. The full leaf and bark textures use about 22.7 MiB of
RGBA storage with mipmaps on WebGL, up from 1.33 MiB. The two downloads
total about 1 MiB. Geometry is shared across instances.

The checks below compare the same plants and camera paths with the motion
filter switched off and on. Each view moves sideways in 18 steps with the
wind held still. A reversal counts a green channel change greater than eight
levels followed by a return within three levels of the first value. This
measure can include actual edges crossing a pixel. It tests six paths through
pine, oak, coconut, palmetto, cattails and ferns. Two stationary frames in
each view matched exactly.

| Chromium renderer | Pixel triplets per run | Reversals off | Reversals on |
| --- | ---: | ---: | ---: |
| Desktop WebGL | 9,699,840 | 172,001 | 59,646 |
| Desktop WebGL without derivatives | 9,699,840 | 172,131 | 58,053 |
| SwiftShader WebGL | 9,699,840 | 172,116 | 59,435 |
| Canvas | 12,188,928 | 233,263 | 49,190 |

```sh
python3 scripts/terrain-stability.py --foliage --desktop --webgl
python3 scripts/terrain-stability.py --foliage --desktop --webgl --no-derivatives
python3 scripts/terrain-stability.py --foliage --desktop
python3 scripts/terrain-stability.py --foliage --webgl
```

## Ocean Beach plantings

![Sea grapes, sea oats, railroad vines and blanketflowers on Ocean Beach](dune-gardens.webp)

Each dune colony starts from the painted **Sea oats** field on the Blender
sand mesh. The game interpolates that field on the same triangles used for
foot placement. The 1,946 plants share four models. The game bends the
base along the local grade and applies wind on top. The 17 shared plant
models together use 488,574 bytes for their vertices and indices. A single
channel of contact shading covers the full beach. It uses about 683 KiB
including mipmaps at full size and borrows texture unit four during the
sand pass. There is no additional sheet of geometry above the sand.

The spacing and contact tests check every root and both levels of detail.
The six moving cameras below use the same reversal metric as the trees.
The comparison toggles only the camera-motion filter on the plants. Both
runs keep the sand filter active. All six stationary pairs matched exactly.

| Chromium renderer | Pixel triplets per run | Reversals off | Reversals on |
| --- | ---: | ---: | ---: |
| Desktop WebGL | 9,699,840 | 192,272 | 111,918 |
| Canvas | 12,188,928 | 261,346 | 127,179 |

```sh
node --test tests/strand.mjs tests/groves.mjs
python3 scripts/terrain-stability.py --dunes --webgl --desktop
python3 scripts/terrain-stability.py --dunes --desktop
```

## Street cast

![Eight of the new residents in an in-engine costume check](visual-residents.webp)

The [resident collection](../art/Bayline-residents.blend) brings the same
Blender rig, animated eyelids and lips, and local shading to the background
cast. The game uses detailed residents at conversational distance. The
middle and far meshes keep the same proportions and colors. See the
[Blender notes](../scripts/blender/README.md) for the build procedure.

The crowd benchmark places two leads, 24 walkers and six cars on the same
street. It uses the full 960 × 540 frame, a 30-frame warmup and twelve
2 mm camera steps with the game clock held constant. The table compares
`2ddcba1` with the new cast on the same desktop Chromium and SwiftShader.

| Crowd metric | Previous cast | Blender residents |
| --- | ---: | ---: |
| Draw calls in the last frame | 65 | 65 |
| Submitted triangles in the last frame | 258,316 | 198,868 |
| Total buffer allocations, including scenery | 45,460,068 B | 44,651,284 B |
| Mean absolute RGB channel change, 0–255 | 0.484 | 0.496 |
| Channel changes over 12 | 1.191% | 1.230% |
| Median draw and readback on SwiftShader | 1,263 ms | 1,254 ms |

The geometry workload fell by 23% in this crowd. A close-up of one
resident uses more geometry than before. The small timing difference is
within run-to-run variation. These results do not establish a change in
device frame rate. Detail at silhouettes slightly increased moving-frame
variation. With the camera stationary all 12 frames matched exactly.

```bash
python3 scripts/visual-benchmark.py --view crowd --capture /tmp/crowd.png
python3 scripts/visual-benchmark.py --view crowd --stationary
```

## Sight lines through the city

Only uninterrupted sections of the six building shells and four shop portals
can hide scenery. The renderer checks the entire bounding box against one
wall at a time. Open doors, storefront glass and rounded corners stay clear,
as do clipping planes used to look through a roof. This check runs for the
view camera only. A building outside the view can still cast a shadow.

The shadow pass also binds the face and UV data when a WebGL driver keeps
those attributes active. Reusing the preceding road buffer could otherwise
cause WebGL to skip an entire batch of buildings.

Run `python3 scripts/city-visibility.py --desktop` with Chromium, Python
Playwright and a desktop OpenGL context. Each pass draws the same sequence
twice per camera and samples the second frame. It compares RGBA hashes with
the wall test off and on, checks WebGL errors at every frame and totals the
submitted geometry across the sampled frames. The portrait case turns off
hardware instancing to exercise the fallback.

| Chromium on Mesa llvmpipe | Triangles before | Triangles after | Draw calls before | Draw calls after | Changed views |
| --- | ---: | ---: | ---: | ---: | ---: |
| 60 landscape views, 800 × 450 | 5,830,835 | 3,237,462 | 3,729 | 2,861 | 0 |
| 60 portrait views, 360 × 628 | 3,074,571 | 1,942,285 | 2,925 | 1,981 | 0 |

The 35,164,800 sampled pixels cover empty streets, shops, bridges, the
waterfront and skylines under four lighting conditions. The baseline has
the same corrected shadow bindings. The comparison measures rendering
workload on a software driver. It does not measure phone frame rates.

To investigate individual samples, add `--swiftshader --capture /tmp/city`.
With Chromium 156 and SwiftShader, five of the same 120 views differed at
19 pixels in total. One close window loses ten bright specks when geometry
behind it is omitted. A diagnostic run with `--single-sample` found ten
pixels across three views. The script returns a failure on **any** difference
and saves the matching pair of PNGs if requested. These results leave
driver-specific edge artifacts to check when changing the depth pass.

## Walking and running

In Free Play, exit the car and hold **C** with the movement keys to walk.
Release **C** for the normal pace. **Space** or **Shift** sprints. A partial
deflection of the movement stick gives fine control on phones and controllers.

The leg solver measures distance after collision handling. It keeps a loaded
foot in the same place while the hip turns, rolls from the heel to the toe
using the shape of the shoe, and checks clearance under the outsole on uneven
ground. A planted leg limits the height of the pelvis. A free leg folds up
on the return and can leave the ground entirely during a run. The two
rendering passes share a pose for each person.

Run `node --test tests/locomotion.mjs tests/visual-quality.mjs` to check
cycle length, heel strike, toe-off, sprint flight, bone lengths and stops.
The surface tests turn through flat pavement, a cross-slope, a 40% grade,
a curb and a staircase at three speeds. They check coverage at the vertices
of each shoe. A short edge falling between samples can still intersect the
sole. Boarding steps on transit vehicles have separate authored marks.

### Fitting room

Choose **Pause → Wardrobe** for 18 complete looks. The four clothing
categories offer 18 tops, 18 bottoms, 18 pairs of shoes and four eyewear
settings. You can mix them into 23,328 combinations per lead. The swim
club unlocks a nineteenth top, bottom and pair of shoes for 27,436
combinations. The original six IDs still work in existing saves. **Wear outfit** confirms the change.
**Back** discards it.

**Morning tide** and **Breakwater** include a rash vest, leggings and
reef boots. Each can be worn separately. The surf cuff replaces the hidden
forearm and shares a ten-point ring with the palm. The original sleeve and
the wet suit follow the same elbow joint. Clothing never changes automatically
when a swimmer enters or leaves the water.

The fitting room starts with two collections. A saved outfit requests only what it
needs. The first 58 Blender exports total 495 KB before compression and about
150 KB with gzip. The 12 swimwear meshes add 98 KB or about 40 KB with gzip.
First Shift reuses the coaches’ meshes, already loaded near Ocean Watch.
The clothing system selects the upper and lower panels independently,
matches exposed skin to each lead and keeps the original hands.
A failed request leaves the other sets available. **Retry** reloads the missing
patterns. The preview keeps one posed model outside the street's
character cache. The fitting room draws into a 2D canvas on selection,
rotation and resize. It needs no second WebGL context.

### The Ocean Watch crew

The [Blender study](../art/Bayline-shore-team.blend) includes six editable
performances. Each instructor has a distinct sculpt, greeting and
recollection of the club. In conversation the eyes track the other
speaker. The lips follow the voice clip. The standing poses use hand
signals from the same motion curves as the Blender scene.

Six runners share a 1.65 km loop. Measuring distance along the bends
keeps the pace steady where the shore curves. On a survey every 10 cm the
distance between samples ranged from 9.98 to 10.06 cm. The centre and both
sidesteps cleared the beach furniture. When visiting a course you may see
someone practising the turns or resting by the flags. They yield the lane
when you enter. The quieter visitors fit the sling of an actual beach
chair. Their posture accounts for leg length, the roll under the head and
the sag of the canvas.

### Clothing through a bend

The two leads, street cast and recurring cast now share two-bone skinning at
the knees, elbows, hips, shoulders and hands. In the editable rigs the armature
modifier uses **Preserve Volume**. The game joins each sleeve or trouser
leg along one ring and blends its surface and lighting normals with the
same rotation. Jacket panels follow the triangles beneath them, including
the curved chest pockets. The packed vertex remains 20 bytes.

For a direct comparison, run the [fabric checks](../scripts/blender/README.md#inspecting-the-fabric).
Here are the measurements for the first 16 looks and 26 characters
with Blender 4.3.2 and Chromium 156 on Linux.

| Comparison | Samples | Largest measured difference |
| --- | ---: | ---: |
| Saved cast, frame 1 and frames 12–44 | 122,128 vertices | 0.0812 mm |
| Saved residents, same frames | 423,504 vertices | 0.0834 mm |
| Saved recurring cast, same frames | 851,972 vertices | 0.0850 mm |
| Saved drivers, frames 1–97 | 266,168 vertices | 0.0811 mm |
| Saved fitting room, frame 1 and frames 12–44 | 545,292 vertices | 0.0841 mm |
| WebGL to Canvas, ANGLE OpenGL | 919,750 vertices | 0.00038 mm per coordinate |
| WebGL to Canvas, SwiftShader | 919,750 vertices | 0.00038 mm per coordinate |

The Blender comparisons use 3D distance across 2,209,064 sampled
positions. They include the weighted fabric and hand seams as well as
the eyes, lids, brows and speech controls. In both browser runs the largest
difference in a rotated unit normal was below 0.00000022 on each axis.
The browser check uses 56 looks with ten poses, including a full sprint,
a seat, a wave and a layup. The two leads also drive with articulated hands. The distant models keep rigid joints.
These checks cover joint continuity and the numerical match between
renderers. Deeply folded cloth can still intersect itself or another layer.

### Speech and eye contact

Mara’s hairline and Ellis’s curls follow the cross sections of their
heads. The edge of the beard is cut into the skin surface to avoid a
second layer flickering over the cheeks. The lid meshes follow the eyes
and retract under the brow. In staged conversations the actors follow
each other’s eyes, allowing for the slope of the street and the height
of a seated listener. A camera cut can reuse the pose from a shadow pass.

The dialogue player takes a short window of samples around the active
point in the recording. Loudness and frequency balance drive the jaw,
lip rounding and brow emphasis. Pauses in the take close the mouth. This
is an estimate from the audio, so it cannot identify individual phonemes.
For unvoiced dialogue the game provides a procedural speaking rhythm.

The [face tests](../tests/facial-motion.mjs) cover 26 characters,
three gaze angles and 13 jaw positions. They check that a closed lid
covers its pupil and that the upper lip stays in place as the lower one
opens. The [audio tests](../tests/voice-motion.mjs) cover sample rates,
silence and the boundary between adjacent takes in one recording.

### The opening scene

The [Spare Keys print](../art/Bayline-keys.blend) plays the two leads’
first conversation in a Blender version of Ocean Boulevard. The game
keeps the same walking, listening, eye and arm motion on the live street
with the player’s current clothes. Mara opens both palms on the question.
Ellis’s glance leads his hand up the street on the answer. In other
conversations the speaker varies the timing and choice of hand. Scenes
that use handheld props keep their dedicated grip.

The [pose tests](../tests/dialogue-performance.mjs) check wrist continuity
across the speaking turns and all 10,930 signed vertex codes for distinct
joint, material and weight combinations. Reopening the saved scene in
Blender 4.3.2 gave 1,120,704 samples at the cloth, hands and facial
controls. The largest 3D difference from the game was 0.08220 mm.

In WebGL the face, hair, eye and metal surfaces now use different amounts
of sky reflection and fill. The extra light fades between 8 and 21 metres.
The surface group travels with each triangle corner, so the neighbouring
fabrics at a shared elbow do not inherit each other’s reflectivity.

#### Skin, hair and cloth

[One 124,300-byte WebP](../art/portraits-1fe694dd98a6.webp) contains a
separate face map for each lead, a three-channel hair and stubble tile
and a woven fabric tile. A 1024 × 1024 RGBA texture uses 5.33 MiB with
all mip levels. WebGL projects the paint from the fitted rest mesh before
moving the joints. It fades between 3.75 and 8.95 metres. A phone, paper
insert or basket keeps its own materials. Canvas retains the base colours.

A local Chromium comparison at 640 × 416 alternated the two leads over
four lenses, a daylight sky and a night sky. Both versions submitted
4,137,458 triangles and 2,439 draws over 96 views. Geometry uploads and
updates were identical. These counts isolate the texture change. The
filtered fetch adds shading work and timing varied on the test machine.
With the image request blocked, 16 views of the two leads matched the
pre-texture renderer at all 6,564,096 pixels.

To isolate drift from camera travel, run
`python scripts/coach-stability.py --portraits`. It locks a talking pose
and a lens 0.524 m away at two times of day, with sunlight diffused by
cloud. Both people and camera translate together, in 23 increments per
case. The comparison covered 2,881,440 pixels per backend, with no change
in the central 180 × 174 crop on ANGLE OpenGL or SwiftShader. This does
not test moving shadows, occlusion by passers-by or the whole map.

#### Portraits in direct sunlight

Mara's swept hair and Ellis's curls have separate Blender meshes for
the street and for close dialogue. The eyes, jaw, brows, shoe soles and
joint locations stay the same through the transition. The camera keeps
its previous selection inside a small band around each cut. A shadow
request for a walker can use the street rig before the camera asks for
either close portrait. A seat in the aircraft still uses row distance.

The table counts triangles for one standing person in the Coast outfit,
including shoes, jewellery, hands and hair. The previous near model also
served as its own middle distance. These counts do not predict frame rate.

| Person | Previous | Portrait | Street | Far |
| --- | ---: | ---: | ---: | ---: |
| Mara | 13,750 | 18,997 | 11,073 | 1,622 |
| Ellis | 15,644 | 21,911 | 13,359 | 1,586 |

The new close-ups add 38% and 40% respectively. At street distance the
savings are 19% and 15%. The nominal portrait boundary for pedestrians
is 3.8 m in WebGL and 2.5 m in Canvas. Zooming in with the camera
extends that range. The [portrait tests](../tests/portrait-rigs.mjs)
exercise the transitions at walking speed with camera jitter.

The four shadow samples that shade a person have a smooth comparison
across the depth of a head. This compensates for the 90 mm width of a
sun texel. The fitted surfaces supply contact shading under the chin.
A very close object can therefore cast a softer shadow on a coat.
Buildings, trees and road surfaces keep the original depth test.

Run `python scripts/coach-stability.py --costumes --sun` and repeat with
`--portraits --sun`. The moving crops sample the crown, collar, eyes and
mouth while rebuilding the sun map at each stop. On ANGLE OpenGL the
largest channel jump on the collars went from 43 to zero. Both OpenGL
and SwiftShader matched across all 5,762,880 pixel comparisons per
backend. An additional stop under a canopy darkened each crop, checking
that real shadows still reach the actors. These tests isolate camera
translation at fixed lighting and do not cover all weather or costumes.

[Last Light](../art/Bayline-portraits.blend) pairs each voice with a
rounded-vowel and a mouth-corner shape in addition to the jaw. The
deformation runs in rest space before skinning. The eyes follow the
speaker's gesture. Ellis's two steps land on the sounds of the boards,
and the handheld camera appears after the loan at the overlook.
On reopening the saved scene, 1,240,536 animated samples differed from
the live rig by at most 0.08300 mm. The smallest opening frame margin
was 6.5% and the largest gap under the supporting sole was 0.700 mm.

Play the [finished eleven-second scene](../cinema/last-light.mp4) from
**Journal → Short films**, the Lantern Key ferry guide or the *Last Light*
entry in the story log once discovered. All five shots are indexed for
seeking. The print carries stereo sound and an English subtitle track.
The in-game player uses the same six cues as WebVTT. On a server with byte
ranges, seeking, replay and closing the player were checked in Chromium
at desktop and phone sizes. Opening the Journal does not fetch the film.

#### Neck, collar and jaw

[The glass shop](../art/Bayline-flex.blend) has the latest close-up rigs.
Each head has five rows of skin between the base of the neck and the
jaw. Mara has 286 weighted points, Ellis 357 including the two cuts in
his beard. The same 16 points join tops with 14, 16 or 24 points at the
neckline. The visible shirt and the chin share edges through the turn.
The long seams on the linen jacket now follow each triangle on the back,
where the original straight strips dipped into the curved fabric.

The neck uses the existing signed weight field and two-bone rotation
blend. The facial controls occupy the spare fourth rows of the rigid root
and spine. There is no new shader uniform or vertex attribute. The street
and far silhouettes keep their original costs. Run
[the wardrobe edge and motion tests](../tests/portrait-neck.mjs) after
changing the neck, a top or the face controls.

Both the game and Blender play the two steps, glance at the drawing,
raised hands and reply in *Sugar Glass*. The saved file includes the
original pane, seven camera cuts and a ten-second mix with glass harp,
footsteps and the two voices. On reopening the file, 1,288,800 point
comparisons had a maximum deviation of 0.08347 mm. The supporting soles
stayed within 0.451 mm of the floor. The Blender verifier also checks
the quantised skin and beard triangles at rest, through a 243-pose grid
and in each of the 240 recorded frames. No non-adjacent triangles crossed
at either neck in these 968 checks.

### Seated passengers and gestures

As a passenger sits down, both elbows move out and the palms turn onto the
thighs. The solve uses the actual hip and knee transforms, arm lengths,
hand size and trouser fit. It also runs when a passenger gets up. At a
walking pace fingers relax. During a run they curl and the thumb turns in.
A wave opens the hand at the wrist.

The surface test in [hand-motion.mjs](../tests/hand-motion.mjs) projects
hand vertices against the rendered triangles at both upper legs. It covers
both hands on 26 characters in five seated positions. The minimum palm
clearance was between 0.1 and 1.9 mm in the seated samples. This is a set
of checks at rest. During motion, the test separately measures joint
continuity and upper-arm and forearm lengths.

### Light aboard a bus or train

The two overhead strips in each Blender model light the passengers and
interior. Near the windows, sky colour changes with time and cloud. In
WebGL the rails and seat coverings catch narrow reflections, the ceiling
picks up bounced light and soft shadows follow the passengers' feet
and hips. Canvas shades the centre of each visible polygon. The light
fades at the doorways, under the floor and outside the body shell.

[Check the fixtures](../tests/coach-light.mjs) with Node. To check for
shimmer in Chromium with Playwright installed, run
`python scripts/coach-stability.py`. Use `--swiftshader` to select the
software renderer explicitly. On a Linux desktop with a display the
default is ANGLE OpenGL.

The test holds the night lighting constant and turns the camera with the
vehicle as it crosses more than 150 metres of the map. It looks straight
up at the vents and down at the floor. The same parts of these surfaces
should remain fixed on screen. A test version of the new lighting using
map coordinates changed 59,923 of 6,127,200 pixel samples by more than
two levels in a colour channel on ANGLE OpenGL. Carrying small offsets
from the coach floor through the shader and filtering narrow slots
reduced the largest change to 1 out of 255. SwiftShader also measured a
peak of 1. The test uses 92 comparisons of the centre 370 × 180 pixels
of a 460 × 260 frame. It excludes passing scenery and moving actors.

### Inside a moving car

For the driver view, press **C** in a car to cycle the cameras, or choose
**Pause → Settings → Camera → Driver seat**. Try the Fiore, Duval, Ocean
and Mesa for the four [Blender interior styles](../scripts/blender/README.md#road-vehicles).
The wheel and spoke controls rotate on the steering column. At night the
two displays cast soft light onto the rim and hands in WebGL.

Mara and Ellis turn the wheel with a separate wrist rotation. Watch this
in the [Blender driver scene](../art/Bayline-drivers.blend) at frames
25 and 73. The [steering test](../tests/steering-grip.mjs) checks both
hands in 20 vehicle shells at 17 steering positions. It casts rays from
the centre line of the rim through its triangles to the hand vertices.
None of the 888,080 sampled points penetrated the rim. The smallest
radial gap for each grip was under 2.5 mm. A second sweep at 65 positions
checks joint continuity, limb length and clearance over the three digits
of the speed display. Both checks use a level road and the standard seat.

The Blender comparison covered 266,168 fabric, hand and face positions across
the 97 frames of each driver's rig. The largest difference from the game
was 0.082 mm, rounded up. These checks cover sampled vertices and poses.
They do not measure every possible intersection between triangles.

[The interior test](../scripts/coach-stability.py) also accepts
`--dashboard`. It samples the hands, lower dash, wheel and instruments
in a 330 × 166 rectangle of a 736 × 414 WebGL frame. It translates
two chassis along the same path, both level and at a fixed lean.
Time, speed, steering angle and lighting stay constant. The test plane
is high above the water so a gap in the footwell exposes moving scenery.

| Chromium 156, 92 comparisons | Peak change per channel | Pixels changing by more than 2 out of 255 |
| --- | ---: | ---: |
| Before the dashboard pass, ANGLE OpenGL | 109 | 156,084 |
| New interiors and camera offsets, ANGLE OpenGL | 0 | 0 |
| New interiors and camera offsets, SwiftShader | 0 | 0 |

There were 5,039,760 samples per run. The renderer subtracts the camera
position before converting moving models and instrument geometry to
32-bit floats. Wall textures stay on static architecture. The Blender
models now have closed toe boards and wheel arch returns. This comparison
captures their combined effect. Real driving also changes the reflections,
steering, road angle and sunlight.

## Indoor visibility and texture movement

The airport marks the bag carousel and moving walkway treads separately
from the fixed panels. The renderer stores the static corners in 20 bytes,
including both UV coordinates. It tests each group against all six
camera planes in room space. An opaque wall may hide a whole group or a
resident only if it covers the complete bounds. Window panes, open doors
and surfaces very close to the camera stay out of that calculation.

The first comparison used 20 cameras, including both sides of the
terminal, the transfer tunnel and three doorway views. On Chromium and
ANGLE OpenGL, at 960 × 555, the culled images matched all 10,656,000
reference pixels. The run counted 710 triangle draw calls with the room
checks and 1,536 with those checks disabled. These measures precede the
new furniture. They include visible and shadow draws in the test views.

Canvas now builds smaller texture levels on demand. It uses perspective
derivatives to choose the levels and mixes the four neighbouring texels
at each level. The renderer draws opaque surfaces first to avoid
filtering the covered pixels. New artwork revisions invalidate their
old levels. WebGL also shades textured tiles near floor height with the
room's contact and fixture light map.

For a repeatable geometry and filtering check, run
`node --test tests/room-detail.mjs tests/visual-quality.mjs`.
A separate movement sample translated the ticket sign and terrazzo by
one eighth of a screen pixel on both axes for 24 steps. At 82 × 21,
the largest red channel change between sign frames fell from 223 to
34. At 55 × 22 the tile peak fell from 31 to 2. This test includes actual
movement and only covers two surfaces. Filtering adds CPU work and
does not remove all aliasing on distant geometry.

### Coast Air terminal

The [terminal scene](../art/Bayline-terminal.blend) supplies the structural
and trim meshes. Shared templates retain panel normals, sharp seams and
the Blender contact bake. The six rooms place 309 fixtures and props.
The packed corners and indices occupy 3,240,358 bytes in all six rooms
together, excluding textures and the existing shell. The game loads
the rooms near the player. Each moving case keeps its own rigid transform
and requires no new mesh upload when it turns.

Run the following checks from the repository root with Chromium, Python
and Playwright installed. The first uses desktop ANGLE when DISPLAY is
set. The second exercises the game's canvas rasterizer.

```bash
python scripts/terminal-stability.py
python scripts/terminal-stability.py --software
node --test tests/terminal-art.mjs tests/airport.mjs
```

The checks compare 29 views with and without room group visibility and
indoor wall rejection. Cameras include both directions through the
transfer tunnel, a ticket held in two hands, a keyboard, an operating
carousel and an open doorway. Chromium on Linux produced identical
RGBA hashes for every pair on each backend.

| Backend | Pixels compared | Changed views |
| --- | ---: | ---: |
| ANGLE OpenGL | 15,451,200 | 0 |
| Canvas | 10,892,284 | 0 |

WebGL submitted 1,047,497 triangles over 1,483 draw calls with these
checks enabled. The reference submitted 3,412,217 triangles over
4,582 calls. These totals include people and the world outside.
The test compares two views of the **same** furnished airport. It
measures geometry work and visibility. The new furniture and artwork
still cost time to draw, particularly on the software renderer.

The contact tests cover eight resident builds, including 1,440
suitcase poses and 864 two-handed ticket poses. The clearance test
projects each moving leg into the rigid case's local frame. It uses
a box around the whole shell, including its rounded edges. The clock
test also checks the boarding window and the next flight past midnight.

### Palm Lanes

[League Night](../cinema/league-night.mp4) follows a tenth-frame bonus roll
in the Ocean Beach hall. Ellis has 170 through nine frames and a spare in
the tenth. His next roll will decide the match. The [Blender scene](../art/Bayline-lanes.blend)
samples the same bowling simulation used for a match against Sam. The
eight shots run for 270 frames at 30 fps with stereo sound and
[English captions](../cinema/league-night.vtt). Open the Journal or
choose **Watch League Night** at any of the three halls. Returning to
the counter preserves the selected ball.

### Palm Grove Market and Harbor Fresh

[Half a Dozen](../cinema/half-a-dozen.mp4) takes Mara and Ellis to the
fruit stand. The [Blender scene](../art/Bayline-basket.blend) keeps both
performances, a carried basket, six limes and the phone in the same aisle
for seven camera angles. The 264 frames play at 24 fps with stereo sound
and [English captions](../cinema/half-a-dozen.vtt). The film can be opened
from the Journal, the pantry, the fruit stand or checkout at Palm Grove.
Backing out returns to the same menu without changing your order.

The 24 fixed views included both ends of the two aisles, each service
counter, the bakery, the street entrance and the view along the cooler
doors. The two runs used the same dressed store, lighting, actors and
cameras. The reference kept the old cell batching and frustum test.
The second run added solid shelf panels, individual product bounds and
batched indexed draws. Counts include the surrounding street and terrain.

| Desktop Chromium, WebGL at 772 × 446 | Reference | Revised |
| --- | ---: | ---: |
| Triangles with multi-draw | 1,771,615 | 1,585,065 |
| Draw calls with multi-draw | 732 | 643 |
| Triangles without multi-draw | 1,771,615 | 1,595,775 |
| Draw calls without multi-draw | 2,128 | 2,126 |

All 8,263,488 pixels matched the reference in both WebGL runs. A separate
24-view test of Harbor Fresh matched all 7,755,264 pixels in the software
renderer. In a projection-only replay of those camera angles the shelves
hid 17,053 of 126,373 queued furniture polygons. These counts measure
render work. The tests did not measure a phone frame rate.

For the shimmer check, hold the clock still, omit people and move the eye
and aim sideways together by 0.55 mm for 20 steps. Count a brief flash
when a channel changes by more than 48 levels and all three return within
six levels of the first sample on the following frame. In 16 views, eight
such changes remained in WebGL and 57 in software. No pixel flashed three
times in the same sweep. Thin trim below the lamp and the ends of a metal
rail had caused repeat flashes. The new lamp uses a continuous profile
and the rail curves down into the counter. This check covers slow lateral
moves in the stores. Oblique views in other rooms can still show aliasing.

#### Shopping, phone calls and the list

Each basket has its own rigid grip attached to the character’s left hand.
Both renderers draw the order separately from the body. The game reuses
the mesh until the contents change. Loose produce never supports another item. Each product keeps its position and
bounds when the camera changes distance. The right hand can hold a
phone while the left carries groceries. Its grip follows the width of
the hand. For calls the game checks the character’s hair and accessories
when placing the earpiece.

Run `MARKET_BENCH=1 node --test tests/shopping.mjs` for the long sweep.
In 10,000 seeded full baskets all 150,000 packages fit without intersecting.
9,827 baskets used the original product sizes. Very bulky orders such as
15 loaves use uniformly smaller props to fit. The smallest scale in this
test was 83.87%. Over 10,800 poses the nearest basket corner or rail was
11.89 mm outside the leg collision volume. Across 13,806 route samples
the fastest planted contact moved 0.152 mm/s. These are simulated contact
points. Loose clothing and another customer can still touch a basket.

A loaded basket needs extra space at corners. The floor guide routes the
player around fixtures and out through the double doors. It found a route
from 2,564 sampled positions. Adding the first item beside a shelf or
restoring an older save can move the player to the nearest open position.
The longest correction found was 4.37 m in a closed gap behind the cases.

The close camera appears only when a player asks a shopper about food.
It checks the view of both faces and yields when the player moves or
turns the camera. Reduced motion keeps the normal view. The offer stays
on screen while the player reads it. Only **Track** changes the saved
recipe. The list and pantry persist independently of the conversation.

## Street lighting hardware and shelters

![A shelter with a network diagram, a green signal, a stitched umbrella and a lamp shade](avenue.webp)

[Bayline Avenue](../art/Bayline-avenue.blend) supplies the bus stops, bins, poles, canopies, benches, grates and traffic hardware. The signal head follows the simulation clock. Street names and exit numbers still come from the road network. The model silhouettes remain in the base mesh. Trim and close hardware stream in separately. The traffic signal, for example, keeps all three lenses when a moving camera crosses a detail boundary.

WebGL reuses each mesh and groups instances that share the same finish. Small pavement sections occupy indexed pages, with independent bounds for wall and camera culling. The driver can combine draws on the same page without reordering the source triangles. WebGL devices without multi-draw use the same ranges individually. The Canvas path caches fixed world coordinates until the surrounding tile leaves the stream.

In 32 fixed Chromium views of the new street art, grouping instances and paging pavement reduced draws from 2,323 to 1,834. All 2,161,477 submitted triangles and all 12,840,949 framebuffer pixels were preserved. A second set of 32 comparisons with instancing and multi-draw disabled kept all 7,533,330 pixels. These are comparisons of rendering paths with the same art. The new art itself changes the image.

Run `node --test tests/avenue.mjs tests/scenery-buffer.mjs` for surface overlap, signal phase, bounds and indexed buffer reuse. Run `python scripts/city-visibility.py --desktop` on a desktop with Chromium to compare wall culling with an unculled reference. See the [rebuild instructions](../scripts/blender/README.md#ocean-beach-street-furniture) for the Blender file.

### Ground contact at street level

`street-shade.js` projects a 128 m square of contact shadows onto the
actual paving, soil and walls. At sunset, look at the bases of the hotel
columns, benches and palms. A trunk leaves a wider pool under its crown
and a darker ring at the root. The red and green channels carry the amount
of lost light and the root tint. The last two bytes store the elevation
in units of 1/64 m so a building cannot shade a road on a different level.
The WebGL version shares the portrait sampler during the static passes.
Canvas uses a smaller one-channel grid for flat ground.

Only newly visible strips of the grid need updating. The 16 m cells wrap
at the same world coordinates on a return trip. A 1.5 m allowance at the
boundary avoids updating when the camera sways. A moved street fixture
invalidates its shadow. The road under a car uses a single soft patch
fitted to the Blender wheel spacing and the slope under each axle.
On Canvas it blends over the road markings after opaque geometry has
established depth.

Run `node --test tests/street-shade.mjs` to check the placement, streaming
and return trips. Run `python scripts/road-stability.py --desktop` to
test the six road cameras on both renderers.

## Lighting a block at night

![A gelato counter, a record shop, the SURF marquee and the promenade after dark](late-shop.webp)

Across the state, 4,121 road lamps and 18 promenade lamps cast different pools of light. Each covered stop has two overhead strips. The 2,759 walk-in shops have illuminated signs and four pendants each. The lamps follow the same fitted width and depth as the Blender shade mounts. Each of the 20 beachfront hotel marquees casts a pair of mint reflections onto the pavement. Nearby display stands, tables, counters and shelving have contact shadows.

Previously, entering an 8 m block from opposite ends could select a different set of four lights for the entire view. With time and camera held fixed, this changed 242,368 WebGL pixels in 20 pairs of views and 279,671 in Canvas. The same views now match in both directions. This check concerns lamp selection. Moving clouds, passing cars, illuminated signals and other animated objects still change the image.

The camera carries a 384 m square of world-aligned cells. It moves in 64 m steps, leaving a margin beyond the 158 m light fade. The grid is rebuilt when a lamp falls or the camera leaves the central block. Each cell stores at most 20 lights. The busiest cell measured on the current state map has 16. WebGL samples a single floating point texel per source when available and two ordinary RGBA texels otherwise. Both formats encode the same positions, down to 1/1024 m on the ground. The upload is 720 KiB or 360 KiB respectively. Full daylight skips the upload. Canvas looks up the same cell using the visible surface depth.

The shader costs more in busy night scenes than the old four-light loop. Smaller 8 m cells let the renderer skip more of the lights on adjoining streets. In a separate check of 54 frames, all 17,350,200 pixels matched between the two WebGL formats. Frame times vary with the browser, available graphics hardware and number of nearby lamps.

Run the following checks from the repository root. The Python checks use local Chromium and Playwright.

```sh
node --test tests/lamp-grid.mjs tests/road-prop-physics.mjs tests/rain-rendering.mjs
python scripts/lamp-stability.py
python scripts/lamp-stability.py --canvas
python scripts/lamp-stability.py --swiftshader
```

The browser check holds all scene inputs fixed, then moves just the light query one centimetre to either side of a grid boundary. All 11 views must stay identical. The WebGL check repeats the comparison with floating point textures disabled. The Canvas check lets Chromium present frames before reading the pixels.

## A view from the water

![Three shoreline comparisons in Canvas 3D at Ocean Beach and in the pine woods](banks.webp)

The earlier shoreline sampled the centre of each roughly 12.5 m map cell. A tree could grow over the water, or a small cove could be missing from the collision map. Along the new shore both walking and swimming use the visible boundary. The checks in [coastline.mjs](../tests/coastline.mjs) step along each exposed bank and compare ground cover 2 mm to either side. The long canal edges in Canvas now stay visible even when their midpoint is well behind the camera.

### Swimming at Ocean Beach

Walk in from the sand or take the bathing steps beside Palm Court Landing.
The bottom shelves over the next few metres. The leads wade, lift their
feet and start swimming without a button press. Release the stick to
tread water. Hold Shift, the Sprint button or LB / L1 for a faster crawl.
On a keyboard, hold C for an easy pace. A turn back toward shore shortens
the pull, pivots the body and accelerates out of the turn.

Each hand has its own entry, catch, pull and recovery. A six-beat kick
follows the stroke. The head turns with the shoulder for a breath. At
rest, the hands sweep out while the knees alternate under the surface.
Foot contacts use the submerged slope until buoyancy takes over. The
camera tracks the shore under the walker, then settles above the swimmer.

In WebGL, the depth pass isolates the nearest skin or fabric before
compositing over the waves. The software renderer bends the same rays
and estimates transmission per pixel. Both retain the dry portion above
the surface. Water contacts trigger the wake and stereo foley. Reduced
motion stops the moving refraction and spray. Reloading a save in deep
water begins in a resting float at the saved position.

### Ocean Watch

![In-game views of the three stations, beach chairs, course markers and night lighting](ocean-watch.webp)

Walk to the sea from the second, fourth or seventh entrance along Ocean
Beach. Each watch station has a numbered serving window and a ramp onto
the sand. The feather flags mark a course entrance. Short orange buoys
come in pairs and the taller red ones mark turns. The three routes are
about 52, 104 and 209 metres long. All eight public paths still run to the
water, including the timber approach to Palm Court.

A heel strike now triggers the footstep. The sound follows the ground
under the planted foot. Sand has a brief shifting scrape. The boards on
the stations, ferry piers and wetland trail give a hollow knock. Rain
adds a soft splash. Wading and swimming take over at the waterline.

## Street surfaces and the Bayline foundry

![Bayline water markings, ironwork and jointed pavement in the game](street-foundry.webp)

Look down along the local streets of Port Gellhorn. The circular covers
change between a sun over the Bayline waves and a blue water seal. The
gutter has two patterns of grates and two access panels. The editable
[Blender foundry](../art/Bayline-foundry.blend) holds all six castings
and the packed relief chart. The game filters their color and slopes
onto the asphalt. Light moves across the ribs with the sun in WebGL.
Canvas uses the same chart with a fixed grazing light.

The new local street profiles cover 1,225 road segments, about 104 km.
Their markings share the road mesh. This removes 46,752 triangles of
layered ironwork at 974 sites. The 9,353 sidewalk sections share a
running joint pattern. Motion filtering integrates the road grain and
narrow curb channels over camera travel. Along raised mountain roads,
the earth extends 94 mm beneath the gravel to close the view into the
valley. The pavement tests check 13,658 raised shoulder points.

### Reproducing the street checks

The comparison below used Chromium on the Linux desktop at fixed
daylight, after all surface art had loaded. Each path tracks ten views
over 20 frames. The detector counts a pixel when its green value moves
more than 10 levels then returns to within 3 of the original value.
A moving edge can also trigger it. The largest WebGL static buffer went
from 14,231,160 to 12,631,840 bytes. This figure describes a single
allocation, separate from the smaller buffers and textures.

| Renderer | Samples | Earlier flashes | New flashes | Mean second difference, earlier → new |
| --- | ---: | ---: | ---: | ---: |
| WebGL | 14,008,320 | 1,354 | 1,001 | 1.245 → 1.692 |
| Canvas | 17,636,940 | 857 | 519 | 0.762 → 1.098 |

Each stationary view matched pixel for pixel. The moving tests still
show variation, particularly at the edges of foliage and streetlights.
The new grain also increases frame-to-frame differences near the camera.
On the uphill fork the WebGL flash count fell from 408 to 57. On the
tree-lined rising road the Canvas count fell from 591 to 301.

```sh
node --test tests/foundry.mjs tests/state-pavement.mjs tests/road-ink.mjs
python3 scripts/road-stability.py --desktop --town --reference 17ef7f6 --frames 20
```

To rebuild the models and their chart, run Blender 4.3 with FFmpeg
available. The export prints the content-addressed chart filename.
Update the file reference in `paving-light.js` if its digest changes.

```sh
BLENDER_OUT=art blender -b --factory-startup --python scripts/blender/foundry.py
npm run release:assets
```

## Vehicle reflections and moving shadows

Street reflections use one cylindrical map shared by the road vehicles
in view. The map follows the occupied car or, on foot, the closest car.
The 512 × 128 RGBA texture holds building profiles, lit windows, palms
and lamps. Four rows encode distances at three elevations so the same
window appears at slightly different angles across the door and fender.
WebGL shades the sky, wet road and clouds separately and filters the
reflections as they sweep across the paint. Canvas shades rows of the
map on demand. Both correct panel orientation for banking, slope,
suspension travel and opening doors.

The map refreshes after 36 cm of motion or when the nearby scenery changes.
A full WebGL upload is 256 KiB before generating mipmaps. Farther cars
gradually lose the building detail. Traffic and pedestrians are omitted
from the reflection map. This approximation can miss individual signs
or shift a reflection as the centre moves past a wall.

On WebGL the street shadow atlas gains a 256 × 256 tile for the nearest
or occupied car. Its position follows the car every frame, independently
of the slower street updates. Turning, steering, opening doors, damage,
body movement and changes in the sun direction can invalidate that tile.
Wheel rotation alone keeps the cached silhouette. Widening the atlas
from 1024 to 1280 adds 1.5 MiB of colour and depth storage. Devices limited
to 1024 retain the shared street shadow.

### Camera tests

Each row combines 28 frames from each of eight views of a Paloma GT in
desktop Chromium. The car and camera travel together. The frozen run
holds the clock and wheel angles still. The rolling run advances them.
Both include a parked control. A reversal is a green-channel change
greater than 10 levels that returns within three levels of its starting
value in the next frame. Counts cover fixed regions, so moving scenery,
rain, rotating wheels and passing highlights also contribute.

| Renderer | Motion | Comparisons | Reversals at `a6963c4` | With local shadows and reflections |
| --- | --- | ---: | ---: | ---: |
| WebGL | Frozen | 8,450,624 | 99,404 | 13,474 |
| WebGL | Rolling | 8,450,624 | 117,266 | 37,447 |
| Canvas | Frozen | 10,572,484 | 8,799 | 8,735 |
| Canvas | Rolling | 10,572,484 | 44,022 | 43,971 |

The test also projects the car into each shot, leaving a one-pixel
margin at the edges of paint and glass. In the frozen WebGL hood view,
41,089 of the original 41,935 reversals occurred behind glass. The new
view had 34 across the crop, zero behind glass and zero on the paint.
The chase crop fell from 17,654 to 905. Some side views picked up small
increases on the paint itself. Canvas showed slightly higher mean
second differences across the whole crop. Stationary repeats matched
exactly in both renderers, with no map uploads during the parked sample.
Detailed close views can cost more to draw. The check includes synchronous
pixel readback, so its timings do not measure gameplay frame rate.

```sh
node --test tests/motor-reflection.mjs
python3 scripts/road-stability.py --desktop --reference a6963c4 --frames 28 --vehicles frozen
python3 scripts/road-stability.py --desktop --reference a6963c4 --frames 28 --vehicles rolling
```

## Wheel motion and detail

[Wheel Works](../art/Bayline-wheelshop.blend) supplies four original rims
to all 48 rentals and seven service variants. Steering follows the fitted
hub of each cabin class. On WebGL the same indexed unit is drawn at each
visible spindle, with its radius and handedness supplied at draw time.
Shadows retain the simpler silhouette. The close-up assembly has
8,302–8,694 triangles, the road assembly 972–1,080. The web library
including the motion data is 94,192 bytes before compression. A failed
request leaves the basic wheels in place.

The road assembly enters at a projected radius of 17 pixels and stays
until 13. The close view enters at 82 and stays until 66. WebGL skips
wheels outside the camera frustum and reduces detail on the far side.
The detailed tire has two circumferential grooves and 96 shoulder cuts.
Its lettering uses a filtered mask baked from the actual embossed type.
A 1024 × 64 texture shares a texture unit with portraits. On smaller
devices the wheel can still turn without this texture.

The shutter approximates a 1/60 second exposure. As speed increases,
a larger fraction of the light comes from the exposed area of each
blade over that interval. The projection places the caliper behind
the spokes and keeps the hub legible. Canvas uses the road assembly,
a ray projected onto the wheel face, and the same blade intervals.
It omits raised lettering, rotor slots and the finest cut metal edges.

### Wheel check

```sh
python3 scripts/road-stability.py --desktop --frames 24 --vehicles wheels
```

Eight desktop Chromium shots hold the street, camera and sun fixed.
The side-on camera covers a stationary wheel and 2, 8, 14, 24 and
37 m/s. The two angled cameras use 22 and 30 m/s. The WebGL control
holds exposure at zero on the same mesh. Canvas was measured separately
before and after enabling its software filter. Large changes count
successive green-channel differences over 60 in the same sample region.

| Path | Comparisons | Reversals before → after | Large changes before → after |
| --- | ---: | ---: | ---: |
| WebGL | 7,743,912 | 356,357 → 157,001 | 886,051 → 183,312 |
| Canvas | 9,709,216 | 550,839 → 190,929 | 771,173 → 86,761 |

Both parked controls were pixel-identical. Visible spokes still cross
the view at low speeds. On Canvas the 8 m/s count fell by only 133,
from 57,651 to 57,518. The 24 m/s count fell from 90,249 to 2,792.
These tests include intended motion. In an earlier isolated WebGL
close-up, culling and detail selection reduced the instrumented
triangle count from 59,676 to 35,150. The profiler counts ordinary
draw calls, excluding extensions such as multi-draw.

## Bayline Motor House

The rental page shares the car, cabin and wheel meshes with the drive.
A fixed perspective lens matches the 58 mm camera in the [Blender
showroom](../art/Bayline-showroom.blend). An opaque depth pass shades the
seats and exterior first. The nearest visible pane then mixes the image
behind it with a tinted reflection. Four contact patches stay under the
axles as the car rotates. The wheel view centres the chosen hub and draws
the inspection mesh only at that corner.

The two WebP photographs weigh 226,036 bytes together. They are requested
when the player opens Car rental. Losing either file leaves the independent
lights, paint, shadow, controls and delivery working. The renderer prepares
the empty set at two scales and converts the panorama to a 256² octahedral
map once. Four neighbouring samples give a continuous reflection across
flat panels. A soft shoulder preserves the contours in Glacier paint.
Only an input or an arriving asset schedules a frame. Dragging draws
432 × 258 pixels and releasing restores 864 × 516. The selector needs no
additional WebGL context.

To check sparkle, I tracked 480 points on the Courier 250's left cargo
panel for 84 views, starting at 2.48 radians and turning 0.0039 radians
per frame. A reversal had to change sign with both steps above two
luminance levels, using channel weights 0.3, 0.6 and 0.1. There were
39,360 comparisons at each scale. The test used the same filtered
panorama, paint, lighting and mesh on both passes.

| Measurement | Nearest texel | Four samples |
| --- | ---: | ---: |
| Reversals, drag | 5,140 | 85 |
| Reversals, released | 5,273 | 92 |
| Changes above eight levels, drag | 724 | 68 |
| Changes above eight levels, released | 709 | 52 |
| Median CPU time per drag frame, Node | 9.57 ms | 10.54 ms |
| Median CPU time per full frame, Node | 30.41 ms | 34.09 ms |

These measurements cover one flat panel in the rental menu. Small changes
remain as the room moves across the van. Timing depends on the host
and includes the whole car. The measurements exclude decoding and DOM work.

`node --test tests/motor-studio.mjs` checks every distinct rental body and
trim at 48 angles. It also checks glass occlusion, repainting, wheel
alignment, continuous reflection samples, fallback rendering and the asset
hashes. In Chromium, test **Pause → Car rental** at desktop size and in
both phone orientations. Drag in each view, press Home, change model and
paint, then take delivery. Repeat with the two WebP requests and the
optional wheel module blocked.

## Fender and cabin clearance

The 20 close road bodies now share angular cuts between the returned
panel edge, the rolled lip and the wheel liner. The earlier arches
combined twelve body cuts with a separate sixteen-section trim piece.
The new opening starts at the sill, rises over the tyre and meets the
sill again on the other side. The leading corner of a front door
follows a slightly broader curve on low cars. The door card, toe board
and lower edge of the dashboard make room for the tyre as it turns.

`node --test tests/fenders.mjs` checks all 80 openings. The 14,962
edges it followed around the rolled returns each join two faces with
opposite winding. A sphere of 1.045 tyre radii, restricted laterally to
the widths swept by the actual wheel meshes, bounds the wheels at any
spin phase and steering angles up to 0.5 radians. The test checks both
doors in 43 poses, up to 1.17 radians. It uses the closest point on each
candidate triangle, including its interior. These are model clearance
checks. Crash deformation is outside the test.

The motor library now shares repeated byte ranges before transport
compression. The 448 parts unpacked to exactly the same 847,476
geometry bytes as the direct export of the revised models. The
decoded 112,592 vertices and 102,865 polygons also matched, including
face order, palette slots, joint IDs and model metadata.

| Motor library | ES module | Python gzip, level 9 |
| --- | ---: | ---: |
| Earlier cars | 1,094,772 B | 521,186 B |
| Revised cars, separate parts | 1,196,248 B | 568,185 B |
| Revised cars, shared ranges | 466,611 B | 275,423 B |

In desktop Chromium 156 I alternated separate and shared exports of
the revised cars in 20 measured pairs of fresh pages after two warm-ups.
The modules and readers together took 570,097 and 278,119 transferred
body bytes respectively. Median time for import and decoding the library
was 218 and 206 ms on the local server. The first Novanta took 15.6
and 21.0 ms to decode. The first request pays for opening the stream.
These timings include neither city construction nor a rendered frame.

On the road, a 20-frame replay from each of eight cameras, with
the car moving and the clock advancing, produced the following counts.

| Path | Old body | New body | Pixel comparisons |
| --- | ---: | ---: | ---: |
| WebGL | 25,280 | 25,208 | 5,850,432 |
| Canvas | 24,330 | 24,174 | 7,319,412 |

These are whole-frame brightness reversals. They include the scenery
and real movement. The change is small. Both stationary controls
remained identical. The largest static vertex buffer in WebGL stayed
at 12,631,840 bytes. Reproduce with the following command.

```sh
python scripts/road-stability.py --desktop --reference 9dde2f9 --frames 20 --vehicles rolling
```

## Shared geometry in the rest of the city

The next conversion covered 42 other Blender libraries. The 902 models use
4,625 independently posed parts. Their 4,444,577 decoded geometry bytes
kept their original order and values. The decoded meshes contained 624,913
vertices and 631,271 polygons. The comparison includes the separate
skinning weights, baked ambient visibility, palettes and attachment metadata.
Run `node scripts/compare-mesh-libraries.mjs 96ce7da` on the format-change
revision to compare it with the earlier separate parts.

| What was measured | Before | With shared ranges |
| --- | ---: | ---: |
| Source of all 42 converted modules | 6,796,361 B | 4,009,584 B |
| Same modules, Python gzip level 9 | 2,759,809 B | 2,338,001 B |
| Converted modules requested before the opening drive | 31 | 31 |
| Encoded body size of those 31 responses | 1,488,064 B | 1,233,032 B |
| All JavaScript requested before the first draw | 3,622,484 B | 3,367,452 B |

The opening-drive comparison used six pairs of fresh Chromium pages after
a warm-up pair. Both variants used the same import map, render settings,
800 × 494 viewport and local gzip server. In each pair, the request order
reversed from the preceding pair. The median time from navigation to the
animation frame after the first world draw was 10.99 s with separate
parts and 10.41 s with sharing, but only one pair finished sooner with
sharing. Blender was rendering in parallel. The byte savings repeated on
every run. The timings do not establish a consistent speed improvement.
The timing runs preceded a fix that lets individual parts load independently.
The 42 library files stayed identical through that fix. The total script byte
counts above include the earlier reader.

### City construction and road heights

The static world now writes each corner into its final 20-byte record.
A 480 KiB page holds 8,192 triangles. Revisiting a cell links a new range
to its previous run, so a wide road does not force every block to reserve
extra capacity. The final visibility order, indexing and GPU format stay
the same. Once the upload is finished the pages can be released.

The road height grid carries the slopes of elevated approaches and the
cuttings along mountain roads. It omits streets that cannot change the
survey height. A separate grid still includes those streets for driving.

Run these commands on the optimization revision against its parent.

```sh
node scripts/compare-city.mjs 78436fa
python scripts/city-visibility.py --desktop --districts --reference 78436fa
```

The first command checks the city buffers, draw ranges, bounds and the
bit patterns of 1,367,552 double-precision height samples. It starts a
fresh Node process for each build and index mode. The measurements below
subtract the heap and backing arrays of the loaded modules. They capture
what the process retained after collection, just before building indices.
They exclude GPU memory.

| Index path | Before | Direct writing | Saved |
| --- | ---: | ---: | ---: |
| 32-bit city, 16-bit shore and road covers | 241,828,310 B | 147,037,328 B | 90.4 MiB |
| 16-bit pages throughout | 241,875,454 B | 147,390,334 B | 90.1 MiB |

Both runs matched the previous revision across 8,392 blocks and 1,256,970
submitted corners. The second command checks the actual WebGL output.
All 60 landscape and 60 portrait cameras gave identical pixel hashes.
The 800 × 450 pass submitted 3,403,395 triangles in 3,066 calls. The
360 × 628 pass disabled instancing, multi-draw and 32-bit indices and
submitted 1,973,993 triangles in 3,608 calls.

Six pairs of Chromium launches used the same local gzip server and
800 × 494 opening drive as the library test, with the bowling film
revision as the control. The median time to the first draw call went
from 7.10 to 6.80 seconds. The median time to the animation frame
after that draw rounded to 8.29 seconds for both versions. Four of six
pairs reached that frame sooner. Blender was rendering in the background.
These runs establish a memory saving. Launch latency remains variable.
