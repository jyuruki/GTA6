# Home and recreation

Open **Pause → Journal → Home & recreation** to mark a safehouse or activity. Drive to the waypoint, park, then walk to the court, bowling lane, exercise station or pier. Activities use the same **Interact** button as the rest of the game (E on keyboard, A / Cross on a controller). They are available during free roam without a wanted level. During a match, use **Pause → End match** to return to the street.

## Bayside safehouse

The apartment is available immediately in Free play and after collecting the keys in the campaign. Its existing front door opens into the furnished living room and balcony. There is now a bed in the sleeping corner.

- **Sleep six hours** at the bed restores health, advances the day by six hours, and saves progress.
- **Cook** at the counter using groceries from Palm Grove Market or Harbor Fresh Grocery. Track a recipe, fill your basket, pay at the register and return to Bayside. Timing the steps improves the finished meal. The pantry holds 60 ingredients and there is room for 12 prepared meals.
- **Play a record** uses the existing turntable.
- **Plan a day out** at the board opens the activity directory.

## Basketball

Choose **Play basketball** at Ocean Beach, Bayside or Gellhorn. Play **1 on 1** or **2 on 2** on the half court, or choose **Five-shot practice** for an unopposed round. In a pickup game, score at least 11 and lead by two. A basket inside the arc counts for two points. A shot from beyond it counts for three.

Use the uniform button to cycle through **Teal jersey**, **Coral jersey** and **Street clothes**. Your choice lasts for the match, including saves and replays. Leaving the court restores what you were wearing.

**Five-shot practice** starts at the free throw line, then moves to the corner, a layup, the right wing and the top of the arc. Dribble to a different spot if you like. The middle number shows how many attempts remain. A saved round resumes at the first unfinished attempt. The best score out of five is separate from match wins.

- Hold **Shoot** and release inside the green band. Distance, fatigue and defensive pressure change the window. Near the rim, the shooter goes up for a layup. A quick tap still plays the entire motion and counts as an early release.
- Change hands with **Cross**. Use **Step back** in singles or **Pass** in doubles. Cut down an open lane and call for a return. A defender can intercept an exposed pass.
- On defense, **Guard** helps close the gap to the ball handler. Time a steal while the ball is low or jump to contest a shot. After a steal or a defensive rebound inside the arc, take the ball outside before shooting.
- The shot clock starts at 14 seconds. A rebound by the shooting team after the ball touches the rim resets it to 12.

| Control | Keyboard | Standard controller |
| --- | --- | --- |
| Move | WASD or arrows | Left stick |
| Shoot, call or jump | Space | A / Cross |
| Cross, call or steal | Q | X / Square |
| Step back, pass, cut or guard | E | B / Circle |
| Sprint | Shift | LB / L1 |

The four touch buttons show the current actions. A saved game restores the score and possession at check ball.

## Ten-pin bowling

At **Palm Lanes**, choose **Solo game** or **Bowl against Sam**. The ball button cycles through Amethyst, Lagoon, Tangerine and Hibiscus. The finishes play alike. Your choice stays with the scorecard through saves and replays.

Ocean Beach, Bayside and Gellhorn each have a five-lane hall. Walk through the open doors to the marked approach on lane three. In a game against Sam, the left board shows your frame, score and pins. The right board shows Sam’s. In solo play both boards show your score. The ten lights beside the **3** on the pin deck show which pins are still up. Follow the mint dots to aim for the pocket.

After the first roll, watch the table lift the standing pins out of the way of the sweep. These are the pins left for your second shot. An end-of-frame reset brings down a fresh rack. The last frame can have up to three deliveries.

| Control | Keyboard | Standard controller |
| --- | --- | --- |
| Aim left or right | A / D or arrows | Left stick across |
| Adjust hook | W / S or arrows | Left stick up or down |
| Step left or right | Q / E | X / Square or B / Circle |
| Center stance, aim and hook | R | Y / Triangle |
| Hold for power, release to bowl | Space | A / Cross |

A strike earns the next two rolls as a bonus and a spare earns the next one. A strike or spare in the tenth frame earns extra rolls. A saved game keeps the scorecard and standing pins. If you leave during a roll, the next session starts at the last completed delivery.

## Catch and release fishing

The statewide map has angling spots at Key Lento, Waning Sands waterfront, East Basin Landing and Lake Juniper. These spots use the ends of existing supported piers and cast into actual water. The compact campaign map has a shoreline spot in Key Lento.

Tap **Cast fishing line**, wait for **Bite!**, then tap **Hook fish** before it gets away. Tap **Reel** in short bursts. The tension percentage rises with each tap and falls while resting; exceeding 100% breaks the line. Filling the progress meter lands and releases the fish. Catch count and largest fish are saved. The four catch types are mangrove snapper, spotted seatrout, redfish and snook.

## Outdoor workout

The fitness stations beside each court use a short six-rep timing activity. Tap roughly once each second; rapid repeated taps do not count. Finishing a session restores up to eight health and records the completed session.

## Motion and scoring

Pickup uses a fixed 120 Hz simulation. A shared ball path drives the prop, both hands and the start of free flight. The actor's fitted shoulder height adjusts the release. A moving receiver leads the catch with both hands, and the physics solver resolves the last fraction of the incoming step at contact. Court footwork tracks planted shoes through turns and shortens the stride on a defensive shuffle.

The court's board shows both scores and the shot clock. Watch the net to see the direction and speed of the ball as it passes through. The six seated spectators and two bystanders follow play and react to a basket.

Run `node --test tests/hardcourt.mjs tests/court-handling.mjs tests/sports.mjs tests/locomotion.mjs` for the handoffs, wrist and ankle checks, match rules, scoring and save round trips.
