# Street gameplay audit

## Why a pedestrian could ignore a hit

The previous street-fighting system changed a civilian's pose without subtracting health. It also kept some outdoor crowds in the renderer alone. We reproduced both symptoms outside Palmetto Galleria. From 1.6 metres away with clear line of sight, a punch left the entrance worker talking. A shot consumed a round and left the same worker talking.

The renderer and combat simulation now share those street actors. The same touch sequence on the updated build recorded 100 → 84 HP on a jab, 72 on a shove, 38 on a stomp and zero on a sidearm hit. Reloading the save kept the worker on the ground. We exercised this sequence in portrait WebKit and landscape Chromium. The test placed a fresh save beside the worker, then used the game controls.

## Why cars piled up

Civilian drivers used to check the car ahead only near the player. Outside that area, cars could occupy the same stretch of lane. A queue could also enter a junction with nowhere for the lead car to go. Drivers now check their neighbors across the active road network, wait for room beyond a junction and look for a clear passing lane around a parked obstruction. A queue can clear while the player watches it.

We ran each world for three simulated minutes from a fresh free-roam start, with the player stationary. We sampled the civilian cars once a second. The proximity check counted car pairs whose centers came within 3.1 metres, once per pair in each of the near and distant areas. This measures crowding and can include cars passing side by side.

| Observation | Before | After |
| --- | ---: | ---: |
| Close car pairs in the campaign city | 52 | 0 |
| Close car pairs in Explore Leonida | 4 | 0 |
| Campaign cars stopped at once for more than five seconds, excluding their own signal waits | 14 | 3 |
| Longest such campaign stop | 176 s | 17 s |

These figures describe the two sampled runs. Tests also exercise stop-and-go convoys and parked obstructions away from the player. [Traffic regression tests](../tests/traffic-flow.mjs)

## What to try on the street

| In the game | What to look for |
| --- | --- |
| Pull over and get out | The driver uses their door. On a shared outing, a companion exits through the other door. If the driver's door is blocked, the driver can climb across to the passenger side. Take an occupied car to see its driver pulled from the seat, fall and get back up. |
| Walk beside a resident and tap **Talk** | Couriers carry parcels, porters handle luggage and photographers stop to work. Six occupations have day, evening or night routines. Residents have names and lines for their current activity. |
| Fight on foot | Tap **Punch** or press **Q** within reach. Hold **Guard** or **G** to block. Some residents fight back and nearby witnesses may run. Drag the view to aim the starter sidearm, then hold **Shoot** or **F** while walking. A driver can use the sidearm with **Shoot** or **X** while steering. **Reload** or **R** moves spare rounds into the magazine. |
| Watch a wanted response | The first call has a seven-second dispatch delay. An available patrol or a station reserve drives to the call. Officers can park, leave the cruiser and pursue on foot. At one or two stars, **Surrender** becomes available within nine metres. At three or more stars, officers use armed pursuit. Five stars can bring ten units. |
| Open **Pause → Journal → Jobs → Neighborhood dispatch** | Pick up groceries, drive a damage-sensitive photo delivery or make a two-stop neighborhood round. Get out to **Collect parcel** and **Hand over parcel** at each marked counter or recipient. A saved shift resumes after reloading. |

## Aquarium, zoo and wild animals

At Blue Current Aquarium, sardines circle the central column, schools bank through turns with individual tailbeats, and penguins dive beneath the surface. At Sundown Wildlife Park, the outdoor viewing route passes resting animals whose feet settle when they stop. On wilderness trails, a mammal's leg motion follows distance traveled as it changes from grazing to running. The zoo and aquarium each retain 14 modeled species. [Aquarium and zoo checks](../tests/wildlife-venues.mjs) · [Wilderness checks](../tests/wilderness-fauna.mjs)

## What was playtested

Automated Chromium and WebKit sessions used the game controls to check on-foot combat, parcel handoffs, payment and surrender. The two-stop courier run produced a receipt in both browsers. A portrait WebKit run also checked the touch targets and verified that firing and reloading changed the ammunition counter. These were desktop-hosted browser runs with mobile viewports. Physical-phone touch feel, frame rate and sustained performance remain unmeasured.
