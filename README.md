# Dead Chain

> If it's dead, why are you running?

An endless runner on a tiny graveyard planet. Pip, a cheerful seedling, came to bury a chain, headstone on his back. The chain has other plans.

**[Play it at deadchain.fun](https://deadchain.fun/)**

## Run it

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/`. Run `npm test` to check routes, spacing, graphics formats and chase pacing.

Vercel publishes every push to `main` at [deadchain.fun](https://deadchain.fun/). The game's first address, `yeah-or.github.io/dead-chain`, only sends players there, together with the progress their browser saved.

## Finishing a run

**Bury Injective to win.** Find a grave glowing blue and violet. Place the INJ headstone in the slot at the head of the grave.

The route and the map you unlock at Hydro share a target. The diamond leads to the next action, dots mark other unfinished proofs, and the grove takes over after the twelfth proof. Each of the twelve proofs gives Pip a short break from new ordinary spawns. The third earns one rescue leaf. If Pip also has the shrine charm he spends that first.

Every four proofs become a checkpoint. A free retry after seven brings Pip back to the start with the first four still complete. On the twelfth proof, race to the light in Sprout Grove before the seed fades. If time runs out or Pip gets caught, you keep all twelve proofs. Continue from spawn for free or spend SEED to revive where you fell. Both give you a fresh timer based on the new starting point. Returning to the main menu or reloading starts a fresh journey.

The title visits a different landmark each time you open it. **Play** always starts at the same signpost. Press **Esc** during a run to choose Auto, Ultra or Smooth.

## Escaping a pack

Link moves within 3.2 seconds. Three tricks earn a burst of speed. Slide through a gap, flip off a ledge, carry momentum down a slope and roll on landing. A jump just before contact can dodge a grab. Land on a pursuer to spring away. Kira tries to cut across your route, Nonja commits to his dash after a warning, Benny can trip over a headstone and the kings shove smaller pursuers aside.

## Rankings

**Online runs share scores automatically under a game nickname.** To keep a run private, open [Rankings](https://deadchain.fun/?ranks=1) on the title screen and choose **Stop sharing** before pressing **Play**. The browser remembers your choice. Past public results stay on the boards. Choose **Share scores** before a fresh run to resume.

| Board | What counts |
|---|---|
| 12 proofs | Fastest time to all twelve, including time spent on earlier lives in the same journey |
| Survival | Longest time alive outside shelter in one life |
| Distance | Most metres on foot in one life |
| One life | Fastest seed delivery from the start without a death or revive |

Pausing stops all clocks. Shelter stops the survival clock while both races continue. Parkour combos still earn speed and SEED. After a loss, the results screen shows the top three survival times. After a win it shows **One life**, **12 proofs** if you retried and finished the proofs this life, or **Survival** if you already had all twelve. Your latest run and best place appear separately.

Open **All rankings** for the top 25 and your place, even outside the top 25. Results and rankings refresh every five seconds while visible. If the service is unavailable, **On this device** shows up to ten best completed lives per category. A finished run that could not be sent stays on the device and is delivered once the service answers, also after a reload. Practice, offline play and the ending preview never submit scores.

## X profiles and sharing

An X account is optional. **Connect X** beside **Play** shows sign-in availability before a run. Select it to retry if the service is unavailable. When sign-in and score sharing are enabled, you can also connect in **Rankings** or after a run. Confirm and complete the popup to show your handle and photo on existing and future public scores. Select your **@handle** and confirm removal to restore your nickname and keep your records. **Stop sharing** leaves your profile on past results.

After a run, choose a result and select **Post on X** to open an editable draft. You decide whether to publish. You can do this without linking a profile to the game. Six link previews cover a game invitation, a run challenge, a win, a catch by an Injective order, a second or third place, and first place. A run link can carry your survival target. Podium drafts use the best score on the selected global board. To paste the picture as an attachment, choose **Copy image**, wait for **Copied!**, then select **Post on X** and paste in the composer. The results screen and Rankings both copy the full 1200 × 630 image as PNG. If copying is unavailable, select the thumbnail to download the JPEG. X controls whether a link preview appears.

See the [leaderboard notes](leaderboard/README.md) for deployment, optional X setup and scoring limits.

## Reading the starting sign

Walk up to the front of the board and press **B** or tap **Read world map**. The same printed map opens at reading size and pauses the run. On a phone you can swipe across the index. Press **B**, **Esc** or **Back to Pip** to resume. The top of the compass points along Pip's initial heading. The distances are from the spawn point.

## Inside Pip’s Greenhouse

Visit the glasshouse in Sprout Grove. Press **G** at the door or tap **Greenhouse** to plant. You can also visit from the game-over screen. Unpurchased plants show only a name, silhouette and price.

A fresh collection costs 80 SEED. Pip Seedling, INJ Helix, Oracle Bells, RWA Rose, Validator Fern and Genesis Lotus cost 5, 8, 11, 14, 18 and 24 respectively. A run earns up to 10 SEED. Earn two for each proof and one for each new course stunt. The first three-trick combo, first active minute on foot and first successful escape from a pack each pay one. Escape six pursuers within 12 m by opening a gap of more than 10 m for 1.5 seconds within 12 seconds. Death and victory award no automatic top-up. Saving eight full payouts funds all six plants. The browser keeps your balance and your plants.

On the death screen, **Revive here** keeps the current position, distance and proofs, clears the pack and gives four seconds of protection. The survival clock starts a new life. A revive continues the same run with its remaining allowance. A free retry starts a new run from the last checkpoint.

| Proofs | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Revive (SEED) | 3 | 4 | 6 | 8 | 10 | 13 | 17 | 21 | 26 | 32 | 40 | 50 | 60 |

## Checking a close chase

For a repeatable opening run, append `?offline=1&quality=ultra&profile=frames` to the game address. This selects Ultra in the menu and keeps the run out of the public rankings. Press **Play**, run straight ahead for at least six seconds and pause. Note the actual buffer size, time to the first frame submission, average FPS, 95th percentile and worst interval. The five-second sample starts at first submission and includes the interval crossing five seconds, even if it stalls. It measures CPU-side submission cadence, not panel scanout. No GPU query is issued in this mode. Resuming starts a separate sample. Reload for another opening measurement. Restore your preferred graphics setting afterwards. At 60 FPS the frame budget is 16.67 ms.

For local testing only, run `npm run dev`, append `?horde&quality=ultra` to the Vite address, and press **Play**. Stand still for about 25 seconds. Pause to see the average FPS and the 95th and 99th percentile frame times, plus the shares of frames within the 75 and 90 FPS budgets, for up to 15 seconds of gameplay with all 20 enemies within six metres. The report uses real frame intervals, including stalls. A higher frame time means a slower frame. **H** regroups the pack and resets the sample, as does resuming after a pause.

For a 1440p comparison, check that the pause report shows **2560×1440** without a size range. The reported distance covers the farthest pursuer in the entire sample. **Game update** times the simulation and scene preparation up to the rendering call. The frame interval includes rendering and scheduling. Auto follows sustained refresh rates, targeting 75–90 FPS on faster displays and keeping a 60 Hz cadence on standard panels. Ultra holds its requested quality. A 75 FPS frame has 13.33 ms and a 90 FPS frame has 11.11 ms. Check the slow frames as well as the average.

### GPU breakdown

Use `?horde&quality=ultra&profile=1` in the local build to profile a close chase. Press **Play**, let the pack surround Pip, then pause. The normal game does not issue profiling queries. The optional profiler samples at most one frame in six. In Horde, only frames with all 20 within six metres qualify. It alternates whole-frame and single-pass queries across separate frames. It reports mean timings for the current sampling session. Leave out `profile=1` for final frame-rate comparisons.

- **GPU frame** measures from the start of shadow rendering to the end of the final edge pass. The profiler hides pass timings when their sum disagrees substantially with the whole frame. This can happen when a driver attributes the same work to several passes.
- **GPU ms** measures the shadow pass, lighting into multisampled HDR, bloom, ACES tone mapping and final edge pass. Lighting and the HDR scene share a draw. Hardware timestamps require WebGL 2 disjoint timer queries. Results arrive asynchronously. Invalid samples are discarded.
- **CPU submit ms** measures time spent issuing draw commands. This remains available when the browser omits GPU timers. Frame intervals include browser scheduling and GPU execution as well.
- **Static shadows** counts reuse of an exact depth map. A change to the light projection, static caster set, transform or geometry invalidates it. Moving bodies keep their live shadows. The camera pass batches compatible props across terrain patches and clips fully occluded geometry against opaque walls. It leaves the shadow layer intact.
- **Crowd animation** shares each rig’s full-precision joint rows between its clothing, voxel and depth materials. The vertex shader reads the rows from uniforms, so each skinned vertex no longer samples a bone texture.
- **World view** keeps the original 185 m ground radius. The running camera sits slightly higher with a wider field of view. The rising camera hands individual detailed patches to an orbital surface with matching perimeter vertices, and large landmarks stay visible. The orbital mesh draws only the active patch indices. Changes to scenery and foliage upload the changed part of each instance buffer.

## Beyond the twelve proofs

- **Survival challenges.** The stopwatch counts active play in one life, including a restart from a checkpoint. Menus, pauses, practice and the ending film do not count. Use **Copy challenge link** after a loss or a win. The next player sees the target and whether they beat it. Times are local and links are friendly challenges without server verification.
- **Bonus routes.** Try vaulting both Helix rails, landing on the steam vent at Hydro, chaining higher bounces on the bed or running along the shrine gates. A stunt grants five seconds of speed and can pay one SEED on the first success per run. The nineteen gates cover 29 m. Keep looking forward to move into a lower chase shot, or turn away to leave it.
- **Times Square.** Five screens rotate between the original artwork, Benny's $QUNT memecoin and Pip every seven seconds. Slide across the crosswalk to take over all five for five seconds.
- **The road.** Forty-four routes include 21 large Flyover and Switchback courses, ramps, sunken paths, split levels, broken QUNT and INJ letters, Nonja's training ground, the $QUNT display and Benny's wardrobe.
- **Hacker House.** Press **E** by the lever to drop the crane load on pursuers and set off fireworks on both sides of the stage.
- **Helix.** Ride the moving spiral up to the crown. The 100× lever stops the stairs for 15 seconds and stuns nearby pursuers for seven.
- **Greenhouse.** Plant in Sprout Grove or on the game-over screen. The story seed is separate. Practice does not award currency.
- **The last run.** The countdown gives Pip nine seconds plus his direct travel time at 10.5 m/s with a 40% allowance for detours, rounded up to a whole second, with a minimum of 18 seconds. Pausing freezes it. During the final 132 metres, runners cut in from both sides and the rear pack closes in. Get within 4.6 metres of the light to stop the clock and start the film. Arriving in the last frame counts.
- **The landing.** The three-second jump, catch, landing and seed bounce share one timeline in `src/last-chase.js`, `src/finale.js` and `src/finale-effects.js`. The pursuers follow the seed with their eyes. Once it takes root, the headstone breaks apart and the world comes back to life. After the flag rises, Pip sits in the grass and a butterfly lands on his hand as the music fades. Pip can explore without the stone afterwards.

## Controls

| | Desktop | Touch |
|---|---|---|
| Run in any direction | Hold WASD or arrow keys | Drag and hold |
| Stop | Let go | Let go |
| Look around | Drag with the mouse | Drag a second finger |
| Jump | Space | Tap |
| Vault something low | Space right in front of it | Tap right in front of it |
| Grab an edge and climb | Space twice | Tap twice |
| Leaf parachute | Q to open or fold | Leaves button |
| Plant the INJ headstone or grab it back | E near the slot, then E again to leave | Tap the action button |
| Climb into a ring in the pool | Click it, or E | Tap it |
| Slide | Shift or C | Flick down |
| Greenhouse | G at the glasshouse or the button after a loss | Tap Greenhouse |
| Pause and graphics | P, Esc or the FPS counter | Tap the FPS counter |
| Shoot the slingshot, then throw it | E | The button in the corner |
| Sound on or off | M, or the button in the corner | The button |
| Music on or off | B, or the note beside it | The note |

For local scene testing, `?tour` and `?parade` are available on the Vite development server. The public game has a single play mode.

## What works

- A real sphere to run on (radius 185 m), with a horizon that hides what's ahead
- **It is winter** (`src/snow.js`). Snow lies on everything that faces the sky, from headstones to taxi roofs, and keeps falling. The glowing veins of the chain are warm and melt it back. Pip and everyone after him leave tracks
- **New Year trees** (`src/firs.js`), one of each kind by the start and by every place, and more among the graves. The lovely ones have baubles, a garland, twinkling lights and presents; the dreadful ones have skulls, eyes and bones, bad wiring, a coffin with a ribbon, and a face
- Graves, crypts, fences, trees, lanterns, mist, grass that bends around Pip
- Sprouts everywhere: small ones, giants beside the trees, and a grove straight ahead of the start. About a third outside the grove are withered
- Golden spotted mushrooms in scattered rings, some nearly Pip's size
- Feathered canaries on twigs, sprout leaves and withered stems (`src/birds.js`). They take off when Pip runs close, fly to another free perch and land there; half-dead ones stare at him and leave late
- **Live Injective feed** (`src/chain.js`): every block is a heartbeat, read straight from public nodes with no wallet or key. If the connection drops, the corner says so, the last real orders seen are replayed and the game reconnects
- **Benny from QUNT**, as a zombie: one skinned body that claws its way out of the ground the moment an order lands on Injective, hauls itself over the edge and comes up already running at Pip. Bigger orders make a bigger, faster and more tireless Benny.
- **Nonja**, the second zombie: the long hooded head, sidelong eyes and headband, a rotted mask and a sword on his back. Small ones swagger, big ones sprint bent low with their arms trailing
- **Ninja**, a shiba in a rotten ninja suit. He squeezes out of a hollow in a tree, scuttles down the trunk head first and leaps. While Pip is out of reach in the pool he marks trees and sniffs other Ninjas
- **Kira**, the blue kitten, some lives later. When she meets Ninja while Pip is in the pool they may square up, vanish in a cloud of dust and stars, and chase each other around
- **XIII**, the bandit: stitched rabbit hood, painted grin, a cold flame between the ears. Small ones creep up on tiptoe, big ones sprint
- **Cult of Anons**: the one who is bald and red from the collar up, the one in denim, the one in the beanie, and the king, gold to the skin, with a crown and a cape that streams out behind him
- **Premier Ninjas**, four of them. Heads, crown and flames keep the pixels of their portraits, the rest is cut from cubes a third of that size: the pale one, the crowned one, the one with the cross and the burning skull
- **They think.** Zombies find their way round walls, cut corners, come from the side and change their minds. Everybody climbs: over a wall, onto a roof, after Pip wherever he goes. But a wall costs them time, a man much more than the cat or the dog, and nobody climbs as fast as Pip. Kira drops on him from above. Nonja and the Premier Ninjas cut with swords. Ninja is faster than Pip but only in bursts, and can't turn. Benny sometimes pulls a money gun, and the notes slow Pip down. XIII feints
- Everyone but the cat towers over Pip: the Anons stand over four metres tall, Benny over five, those who come for $1,000 seven, and for $5,000 nine or more
- **Anyone can come for any order**: Benny, Nonja, the Cult of Anons, the Premier Ninjas and XIII take turns, and now and then Kira or Ninja, who never stand taller than Pip. **The size of the order decides how big he is**: about twice Pip for a small one, a two-storey giant from $1,000, and from $5,000 the most dreadful of them, bigger still
- **An order of $5,000 or more is an event.** The sky goes dark, the moon turns red and the ground shakes while something nine metres tall or more hauls itself out, and every step it takes can be felt from far away
- **Chase pacing** (`src/pacing.js`). Ordinary orders can fill seven slots at the outset, rising gradually to fifteen. Special events and the last run to the grove can use the full pool of 20. Stale orders expire. Nearby crowds and giants slow down new arrivals. If a first connection fails and there is nothing to replay, the game labels and uses sample orders.
- Only single orders on markets priced in dollars count, not the chain's other traffic (some 25 transactions a second, 27 MB a minute). Orders are what people placed, not necessarily trades that were filled
- Veins in the ground pulse with every block in Injective's blue (#4d3dff), and light up where each order lands
- Getting caught buries Pip and links to the transaction that did it
- **Planting the stone** (`src/burial.js`). Approach the slot under a blue-violet beam. Pip swings the headstone off his back and drives it into the ground. Jump or steer away to pick it up and run.
- **Choice**. Step through either gate. A win sends Pip to another unfinished place if one remains. A loss calls in up to four zombies. Leave the booth and return after six seconds for a guaranteed second chance.
- **The fan in the pagoda**: every floor has the middle torn out and the roof is broken through. The front door is boarded up and half the porch has come down, so the way in is round the back. Step on the fan and Pip is thrown twenty metres up, over the roof, with his leaves open
- **The opening bell** on the trading floor. Come near and a dozen of them get up all round it at once. Climb to the bell and ring it: most of them fall to pieces, and the rest stand dazed for three or four seconds
- **The quiet room** in the dry garden. The Injective team sits there with their eyes shut: suits, jeans, a hoodie, every one of them masked, every one with a badge. Nobody knows who is under the masks. Nothing dead can cross the sill, so Pip can catch his breath there
- **NO SLEEP**: two of the cans in the trader's room are open, with a straw bent down to Pip's height. One drink and he runs a third faster for fifteen seconds
- **Towers to leap from**: ledges wind round a pillar up to a deck, and from there the leaves carry him a long way
- **The liquidity pool** by Choice, the one safe place on the planet. It is deep enough to swim in, with two rings to climb into and float about. Zombies line up along the edge and stare. Metres don't count while Pip is in the water
- **Proofs of life**. Win at Choice, ring the bell, reach the top of the INJC tower, pull the launch lever, stand still with the team, press BUY INJ, scale Helix, ride the Hydro jet, escape with Pip #1, return the canary, cross the red gates and dance at the lounge. Any order works.
- **Santa is dead too**: red coat, fur, a beard to his belt and one boot. He rises like anybody else for a live order, and there is always one waiting at the Inj Lounge. He brought nothing
- **A light over every place** in its own colour, with its logo or sign in a ring at the top: the Helix wave, the Choice mark, a torii over the shrine, a cocktail over the Inj Lounge. They show over the horizon, so there is always somewhere to run to
- **Slingshot** (E). Take it at the cage for unlimited stones while rescuing the canary. Face the perched bird within 16 metres, shoot, then pick it up. It flutters beside Pip so he can keep firing. Return it to the cage to resume other tasks. Pip then has three shots and one throw at a pursuer within 22 metres.
- **Benny’s Playroom.** After the planet turns green, choose **Walk the living planet**. Follow the gold house on the map to the lift, even if you missed the chart during the run. Press **E** at the porch. The first countdown starts after Pip steps out downstairs. Use the open lanes to intercept Benny, or combine slides and jumps to stay ahead. The existing [playroom preview](https://deadchain.fun/?scout=playroom) opens at the porch without recording a win. Set `TAG_SWEEP=1` when running `node --test test/tag.test.mjs` to check a chase to every navigation node on levels 1 and 9.
- **Red gates are fast**: run through a torii, from either side, and Pip is 30% faster for eight seconds
- **Real holes** (`src/pit.js`). The ground opens: turf lifts, bursts outwards in pieces and leaves a shaft with layers of soil, stones and torn roots. Zombies punch through, lose their grip, haul themselves out and shake off the earth
- Free movement, jumping, sliding around obstacles. Pip stands still until told to run, so there is time to look around, but not forever
- Sound made entirely in code: a heartbeat on every block that grows louder as a Benny closes in, Benny's voice, soil, steps, birds and wind. Each comes from where it happens
- Distant models are swapped for lighter ones, and sharpness drops a little on slower machines

## Not built yet

- The opening film: how Pip got here
- Tuning for phones

## The map

The twelve proof locations, the metro and the grove share the planet with parks, woods and mazes. The median gap between the edges of neighbouring main sites is about 81 m. Signposts, lights and the objective arrow help with navigation.

At night, extra mist builds from 20 to 60 m around the camera. Under load it closes in to 50 m before small props are culled. Surface relief fades in from 43 to 18 m. The mist lifts as the camera climbs into orbit.

| Place | What is there |
|---|---|
| Talis Protocol | An abandoned gallery of real NFTs: Cult of Anons, Premier Ninjas, Injective Quants, and one of Pip |
| Wall Street | A trading floor full of screens. Every price on the planet's screens is made up, and only ever goes up |
| The canary lectern | A lectern in front of the big Nasdaq screen |
| Subway | A real station under the ground: down one side, over the turnstiles, up the other. The INJ Express stands at the platform with its doors open: in by one door, along the two cars, out by another, and the turnstiles are behind you. On the street above, a crate, a parked truck and scaffolding lead up to a hoarding, and a signal mast stands on the far corner; both are for jumping off |
| Times Square | A street corner and the INJC tower. The windows at street level carry the news (the chain has been pronounced dead for the 14th time) and a word from the neighbours. Scaffolding goes up both sides of the tower to its top; from there the leaves carry Pip to any roof. The roofs are all one height, walled with lights and hoardings, so there is no way from one to the next or over the street: everything goes by the tower |
| Helix | A moving double spiral and the 100× lever |
| Choice | Its logo, the liquidity pool, the long-or-short room, two towers and a staircase of trading candles. Premier Ninjas and Benny come here most |
| Hydro | A DeFi place with tiles to climb |
| A trader's room | A giant's desk where 1 INJ is $217, cans of NO SLEEP, and toilet paper for the days that went the other way |
| Zen garden, shrine, pagoda | Japanese places that have seen better days, with red gates here and elsewhere. The shrine keeps a portrait of a Premier Ninja |
| Inj Lounge | A bar that never closed, a short run from the start: neon, bottles lit from behind, a floor of light under a mirror ball, sofas, and Santa's armchair by the fire with an empty sack. Play the record and stay on the floor for ten seconds to win the dance-off. Speakers stack up to the truss |
| Candle Climb, The Mast, Dead Freight | Seven small yards in the widest stretches of graveyard, and one not far from the start: chart candles each a jump higher than the last, a mast with steps round it, freight boxes stacked crosswise. Up by jumps, off the top on his leaves, a hundred metres and more |

Logos and names belong to their projects. Dead Chain is a fan game and is not affiliated with any of them.

## Code map

| File | What it does |
|---|---|
| `src/main.js` | Game loop, movement, collisions, camera, lights |
| `src/records.js`, `src/rankings.js` | Run clocks, saved scores and live boards |
| `src/score-outbox.js` | Delivery of finished runs to the boards, kept until they arrive |
| `src/resting-place.js` | Where Pip is buried after a catch: plain ground, never an open grave |
| `leaderboard/worker.js` | Public rankings and optional X profile linking |
| `src/social.js`, `src/post-copy.js`, `tools/link-cards.mjs` | X profile controls, share drafts and static link previews |
| `src/moved.js`, `tools/old-address.mjs` | Bringing players and their saved progress over from the first address |
| `src/sphere.js` | Terrain height and walking on a sphere |
| `src/world.js` | Places everything on the planet, sky, mist |
| `src/locations.js` | Map plan: sites, sizes, positions |
| `src/places.js` | Walls, floors and ceilings of places, and the way through them |
| `src/sites/` | The places themselves |
| `src/weapons.js` | Swords, their streaks, the money gun and its notes |
| `src/leaf.js` | Leaf and sprout shapes and artwork |
| `src/shapes.js` | Prop geometry |
| `src/materials.js` | Shaders: ground, stone, grass |
| `src/pip.js` | Pip's model and animation |
| `src/chain.js` | Live blocks and orders from Injective |
| `src/enemies.js` | Which orders rise, where, and how they chase |
| `src/moves.js` | Vaulting, climbing and the leaf parachute |
| `src/burial.js` | Planting the stone and tearing it out again |
| `src/pit.js` | The holes zombies climb out of |
| `src/zombie.js` | What all zombies share: modelling tools, skeleton, skin and cloth shader, climbing and running |
| `src/benny.js` | Benny's model |
| `src/nonja.js` | Nonja's model |
| `src/xiii.js` | XIII's model |
| `src/doings.js` | What there is to do in the places, one deed each, and the count of them |
| `src/sites/lounge.js` | The Inj Lounge |
| `src/sites/emblems.js` | The signs at the top of the lights over the places |
| `src/sites/parks.js` | The climbing yards out among the graves |
| `src/firs.js`, `src/snow.js` | New Year trees; falling snow and tracks |
| `src/anons.js` | Four from Cult of Anons, and Santa |
| `src/blocks.js` | The Premier Ninjas, in cubes |
| `src/beast.js` | Four-legged zombies: skeleton, shared pieces, every movement |
| `src/ninja.js`, `src/kira.js` | Ninja's and Kira's models |
| `src/props.js` | Puddles and dust clouds |
| `src/render.js` | Frame pipeline: antialiasing, bloom, tone mapping |
| `src/heartbeat.js` | Block pulse, with a timer when offline |
| `src/turf.js` | Soil and moss textures, and the meadow that grows around Pip |
| `src/synth.js` | Computes every sound, in a worker |
| `src/sound.js` | Plays them: direction, distance, loudness |
| `src/input.js` | Keyboard and touch |

The game builds its character models in code. The six [share images](public/cards/) use separate scenes. See the [art direction and export steps](tools/share-art.md).

## License

The code is MIT licensed, see [LICENSE](LICENSE). Names and characters of other projects, such as Benny from QUNT, Nonja, Ninja, Kira, XIII, the Cult of Anons and the Premier Ninjas, belong to their owners.
