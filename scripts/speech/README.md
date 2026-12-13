# Original neighborhood voices

The shipped MP3 files and the generated timing index work offline after the
browser loads them. The browser requests a bank only when a speaker needs
it. Captions and all choices work without a recording or an audio device.

The neighborhood dialogue in [neighborhood-script.js](../../neighborhood-script.js)
uses synthetic voices made locally with [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M)
and stock voice embeddings. No cast recordings or cloned voices were used
for these banks. See the [Apache 2.0 model license](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/LICENSE)
and the [kokoro-onnx runtime](https://github.com/thewh1teagle/kokoro-onnx).
Only the finished audio, cues and build scripts belong in the game repository.

## Rebuild

Install Node, Python and FFmpeg with libmp3lame. Download `kokoro-v1.0.onnx`
and `voices-v1.0.bin` from the [versioned model release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)
into a folder outside the repository. The builder checks both SHA-256 digests
before inference. Run these commands from the game root and adjust the paths.

```bash
python3 -m venv /tmp/ld-speech
source /tmp/ld-speech/bin/activate
python -m pip install kokoro-onnx==0.5.0 soundfile==0.14.0
python scripts/speech/render.py scripts/speech/neighbors.mjs neighborhood-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/neighbors.mjs neighborhood-takes.js
npm run release:assets
node --test tests/neighborhood.mjs
```

The script stores per-line audio in the external cache to make retakes
inexpensive. A plan is a Node module that prints a JSON object. Each named
bank supplies a voice and ordered lines. A line contains the subtitle
hash, exact text, and an optional pronunciation override. A subtitle edit
without a new take will stay silent. The builder writes hashed MP3 names.
Review changes to the manifest and retire any newly obsolete MP3s after
checking other uses. Different FFmpeg or ONNX versions may change a hash.

## Check the sound

The audit decodes every finished MP3, checks the hash, cue order, duration,
speech level and silence at both ends of every clip. For an optional speech
recognition pass install `faster-whisper==1.2.1` with NumPy in a separate
environment. Add `--whisper /path/to/local/faster-whisper-base.en` to the
audit command. It reports likely misses for review. This is a transcription
check. It does not grade the acting.

The first neighborhood set has 32 banks and 400 takes across eight voice
styles. Both leads have their own reactions. Residents use six stock voice
mixtures, with one job-specific pair for each of twelve occupations.

## Street encounters

The eight hosts each have five lines. Mara and Ellis each have eight replies. All 56 cues use the same local voice process as the neighborhood banks.

```bash
python scripts/speech/render.py scripts/speech/corners.mjs corner-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/corners.mjs corner-takes.js
npm run release:assets
node --test tests/corner-encounters.mjs
```

## Company recordings

The recurring cast uses one audio bank per performer. The 22-episode build includes 200 performances in 19 banks, including the two versions of *Next Thursday*. The music and field recordings in *Room Tone* come from [the score generator](../music/supper.py). [The script plan](company.mjs) collects all story subtitles, alternate choices and meetings, as well as the two possible lead performances of each shared waterfront job. The game resolves a take by the exact combination of speaker and subtitle. `Keys FM` and the desk scenes share that lookup.

```bash
python scripts/speech/render.py scripts/speech/company.mjs company-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 3
python scripts/speech/audit.py scripts/speech/company.mjs company-takes.js
npm run release:assets
node --test tests/company-cast.mjs tests/story-audio.mjs
```

## Bayline announcements

The [announcement plan](bayline.mjs) covers both destinations on all five lines,
changes between services, and the next stop and arrival at all 12 locations.
The 39 takes use one stock synthetic voice. The game loads the bank on boarding
when sound is enabled. Captions follow the timetable even if the MP3 is unavailable.

```bash
python scripts/speech/render.py scripts/speech/bayline.mjs transit-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/bayline.mjs transit-takes.js
npm run release:assets
node --test tests/transit-cabin.mjs
```

## Coast Air

The [terminal and flight plan](coast-air.mjs) records 42 lines across nine
small MP3 banks. Check-in, the bag drop, lost property, passenger service and
boarding respond to the current passenger's progress. The nine files use stock
Kokoro voice blends. [The captions](../../flight-lines.js) are the script.
[Flight timing](../../flight-announcements.js) follows elapsed seconds on
the two routes, including a resumed ticket. Direct voices animate the staff
member at that counter. PA and flight crew use a filtered intercom.

```bash
python scripts/speech/render.py scripts/speech/coast-air.mjs flight-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/coast-air.mjs flight-takes.js
npm run release:assets
node --test tests/flight-calls.mjs tests/airline.mjs tests/airport.mjs
```

## Palm Grove and Harbor Fresh

The [market script](../../market-lines.js) contains 54 replies for six
shoppers, two deli cooks and two cashiers. Mara and Ellis have four lines
for *Half a Dozen*. The same stock voice blends used around town read
these parts. In the store, the game fetches a speaker's bank when they
first speak with sound on. The prompt, captions and recipe choices are
available with sound off. A shopper who offers a suggestion can give an
ingredient hint or react when the player has everything.

```bash
python scripts/speech/render.py scripts/speech/market.mjs market-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/market.mjs market-takes.js
npm run release:assets
node --test tests/market-visit.mjs
```

## Island Line

The pilot uses the local synthetic voice `m1`. The stop, departure and
passage cues share the unwrapped ferry clock with the live captions.
A through ticket triggers a short stop message, and the evening sailing
calls attention to the city lights. The 16 takes share one audio file.

```bash
python scripts/speech/render.py scripts/speech/island.mjs island-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/island.mjs island-takes.js
npm run release:assets
node --test tests/island-line.mjs
```

## Two Short, One Long

On Lantern Key, Pearl James speaks with Mara or Ellis. Her synthetic voice
blends `af_river` and `af_jessica`. All 38 lines, including the three
telescope notes, use the caption text in `keeper-lines.js`. Each actor
has a separate bank. The turntable uses a separate stereo recording.
The bell pair and the long piano note return in its closing bars.

```bash
python scripts/speech/render.py scripts/speech/keeper.mjs keeper-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/keeper.mjs keeper-takes.js
python scripts/music/porch.py
npm run release:assets
node --test tests/keeper.mjs
```

## Breeze stop recordings

The release groups the spoken pickups and arrivals by destination. Each local bank serves up to 12 shelters. A separate bank covers transfers to the main bus and rail network. The rider only needs the bank for the chosen destination. The build plan reads names from the stop finder and spells out the individual digits of each boarding code.

```sh
python scripts/speech/render.py scripts/speech/breeze.mjs breeze-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/breeze.mjs breeze-takes.js
npm run release:assets
node --test tests/breeze.mjs
```

## Ocean Watch

Five speech banks cover the conversations on the three station decks.
Each instructor has greetings for the hour, rain, returning swimmers and
club members. Mara and Ellis ask about the route, pacing, the early years
of First Shift and the club kit. The 48 cues share their text with the
captions. Each speaker's clip loads on first use.

```sh
python scripts/speech/render.py scripts/speech/shore.mjs shore-takes.js \
  --models /tmp/ld-weights --cache /tmp/ld-lines --threads 2
python scripts/speech/audit.py scripts/speech/shore.mjs shore-takes.js
npm run release:assets
node --test tests/beach-life.mjs
```
