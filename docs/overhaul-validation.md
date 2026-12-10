# Leonida Drive overhaul

This release targets the existing Home Screen web app on iOS Safari and Android Chrome. It retains the buildless WebGL renderer and Canvas fallback.

## Changes

- Weapon-specific two-handed grips, an independent weapon joint, arm inverse kinematics, steadier locomotion and revised adult proportions. These are procedural models, not scanned or externally rigged AAA character assets.
- Larger zoo and Oceanarium campuses with connected visitor routes, habitat/tank separation and service areas. See [venue design](venue-overhaul.md).
- Furnished, walk-through ground floors for street-facing generated shops. Rear buildings, towers' upper floors and many authored buildings remain exterior-only.
- Coordinated police search/interception, sampled observations, cover and friendly firing-lane checks.
- Multi-stage explosion fire, smoke, debris, shockwave, scene lighting and audio, with bounded effects and cleanup.
- Incidental running contact produces a non-damaging NPC stagger and player shove.
- Safehouse sleep and meals; basketball, catch-and-release fishing and workouts accessible through Journal → Home & recreation.
- Distant wrecks, abandoned cars and transient effects retire after sustained time out of view. Injured ambient actor records expire after 90 seconds away from the scene. Current, parked, companion and job vehicles remain protected.
- Larger room streams use actual floorplate distance and unload far sections; decoded dialogue caches are bounded to three clips / 24 MiB. Existing detail levels and scenery streaming remain in use.
- Versioned asset URLs prevent a refreshed Home Screen app from mixing old cached modules with the update. Run `npm run release:assets` after changing source files.

## Fidelity and voice limitations

The official downloadable Rockstar poster was checked against the existing digitized coastline/roads. Confirmed map destinations were added and the Oceanarium moved to Catalan Key. See the [source audit](map-reference-audit.md) for URLs, map details and departures, including the retained original northern extension. This is not an exact 1:1 GTA VI world or reconstruction of its interiors.

The two opening lines of **Welcome to Vice City** now use newly rendered Eleven v4 speech via fal, using stock Rachel and Adam voices with conversational delivery tags. They were generated under limited free use and ship as local MP3 files (117 KB combined); the game needs no speech API or credentials. All other dialogue retains its existing recordings, and full campaign subtitle coverage remains intact. Playback mixing and decoded-audio caching also improved. Both files decode successfully; speech recognition confirmed the spoken lines without reading the direction tags aloud (Dre’Quan was transcribed phonetically as “Draquan”). Loudness was normalized to −18 LUFS with a −2 dB true-peak target. Voice quality remains a listening preference. This is an opening-scene voice upgrade, not a full campaign revoice.

## Validation scope

Node simulation, geometry, navigation and rendering checks cover the changed systems. Headless Chromium checks exercise WebGL and Canvas rendering and a touch-sized Home & recreation menu. Cloud rendering is not a physical iPhone or Android performance benchmark. Thermal behavior, memory pressure, sustained frame rate and touch feel still need testing on actual target devices.
