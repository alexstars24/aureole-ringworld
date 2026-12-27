# Ringworld

**[Play Ringworld in your browser](https://alexstars24.github.io/aureole-ringworld/)** · Desktop browser with WebGPU

Explore the inside of a continuous 24 km × 2.4 km ring. The road overhead is the road underfoot, twelve kilometres farther along. Walk the villages, watch the herds, take the oars or take a wing down from the high passes. No prologue, errands or unlocks.

## Read

| Question | Start here |
|---|---|
| What makes a place worth exploring? | [Design judgement](docs/PRINCIPLES.md) · [Playtesting in the world](docs/PLAYTESTING.md) |
| How should the game play? | [Game design](docs/GAME_DESIGN.md) · [Development roadmap](docs/ROADMAP.md) |
| What is the setting? | [World — working draft and review](docs/WORLD.md) · [Story — on hold](docs/STORY.md) |
| How is the country lived in? | [Landscapes](docs/LANDSCAPES.md) · [Sky islands](docs/SKY_ISLANDS_DESIGN.md#playable-layout) · [Settlements](docs/SETTLEMENTS.md) · [Life](docs/LIFE.md) |
| What should it look and sound like? | [Art and reference studies](docs/ART.md) · [Plant workshop](art/README.md) · [Audio](docs/AUDIO.md) · [Concepts](docs/concepts/) |
| What changed and why? | [Changelog](CHANGELOG.md) · [Development log and evidence](docs/DEVLOG.md) |
| Where do I work? | [Technical design and tests](docs/TECHNICAL_DESIGN.md) · [Credits](ASSETS.md) · [Collaboration](AGENTS.md) |

## Play

Select **Explore** to begin at a random dry spot on the ring. **Continue** resumes your saved journey. Choose **New game** to start somewhere else without rebuilding the world. **Cancel** keeps the existing save; **Start new game** replaces it but retains your settings. Progress and settings are stored in the browser, not in a GitHub account. The offline **Ringworld.html** keeps a separate save at its original file location. First person is the default; change it in **Settings → Camera view** or while playing.

| Action | Keyboard / mouse | Xbox |
|---|---|---|
| Move / look | WASD / mouse | Left / right stick |
| Sprint / walk | Shift / Alt | RT / LT |
| Jump / vault / rise | Space | A |
| Open or fold the wing over a drop | Press Space in the air | Press A in the air |
| Climb a steep slope | Move uphill and press Space | Push uphill and press A |
| Dive / descend / let go of a slope | C | B |
| Look closer | Hold Q | Hold RB |
| Fire grapple / cancel / release | R | LB |
| On rope: reel in / pay out | Hold X / C | Hold Y / B |
| Interact / board or leave a boat | E | X |
| Map / pause | M / Tab | View / Menu |
| Bearings and hints / hide display in flight | G | Left stick click |
| Switch view / third-person zoom | P / wheel or + and − | D-pad left / up and down |
| Enter or leave free flight here | F | D-pad right |

**Grapple.** Look at a solid surface and press **R / LB**. Walk away and the line feeds automatically up to its limit. Walk back and the slack stays until you reel it in. At a drop the line holds; pay out to descend. Jumping from the ground keeps the rope. Opening the wing when clear of the ground releases it.

**Mouse or trackpad.** Click to capture the pointer and look around. Every action has a keyboard control; no secondary click is needed.

**Settings.** Select **Controls** to see the live keyboard bindings or Xbox layout. Select a keyboard action, then press a key to reassign it. Conflicting keys swap. **Reset keys** restores just the keyboard layout; your camera and audio preferences stay intact. Use the left and right arrows or D-pad to adjust values. **Bearings & hints** hides place names, the pin indicator and brief swimming and climbing reminders without turning off sound captions or the mill control.

**On foot.** Head towards a low wall or rail and jump to climb onto or vault it if there is a clear landing. At the waterline, face a low jetty and press forward and jump to pull up. Underwater, release the rise and dive controls to hold depth. Inside the settlements, walk straight through the open doorways. Through 480 doorways you can enter cottages, raised homes, shops, stores, watch rooms, a mill, galleries and a council chamber. At Crownbridge, climb from the water landing to the west galleries or take the south return off the bridge street to the council chamber. In 153 street buildings the timber stairs lead to working lofts and sleeping places. Face an upstairs window to work its shutters. Your choice survives a reload until the household changes them at dusk or dawn. The 15 watch chambers and two cistern rooms still require flight to their balconies. Not every shaft, tower or ruin has an interior.

**Resting.** Face a bed and press **E / X** to lie down. If someone is asleep, press once to **Wake resident**, wait until they get up, then press again to **Lie down**. Residents leave the bed to you while you rest. Look upstairs above shops, or find a guest room under a green sign with a pale diamond. Press **E / X** again to sleep until local evening or morning. Press it during sleep to wake early. Move or press jump to stand up.

**On the street.** Face someone and press E / X to greet them. Press it again for **Talk**. Ask about work or the district with E / X and R / LB. C / B says farewell. You can also turn away or walk off. The street keeps moving. There are no speech labels over heads.

**Overland.** In Bellhaven, walk up from the quay. Look to the left before the first flight of stone steps. Approach the woven pad of a saddled Woolback and press E / X to ride. Approaching its nose instead offers a scratch. Steer with A / D and move with W / S or use the left stick. Shift / RT runs, Alt / LT walks, C / B brakes. Look around without steering. E / X dismounts to a clear side. The animal waits there, including after a reload. Look for the six pale stitches on the close map. Wild herds do not carry riders.

**On the water.** In Bellhaven face the water and follow the left wooden jetty to the four low boarding steps. Look towards the empty green boat and press E / X to **Take oars**. Use W / S to row or back water, A / D to steer, or use the left stick. Look around independently. Rest the oars to drift. The channel runs faster than the sheltered water by the bank. The close map shows the five rowing boats where they are, including the ones on Thread Lake, Cinder Sound, Sawwater and the Reed Shares. Swim to a passing rower at the surface and face the hull to **Board skiff** as a passenger. E / X steps off towards a nearby landing if possible. Jump to go over the side you're looking towards. A saved passage resumes on board. The large moored sailboats and freight barges are not steerable.

**At Needlewater Cascade.** Use **Fly here** on the map. Find the cleft in the high bank opposite the waterfall. You can wade down four short runs into the lake. The pale gravel bar shelves into a deep channel. Stop swimming there and the current will carry you over the edge. Press jump once airborne to glide or let yourself fall into the reservoir.

**At the mill.** At Barleyford, use **E / X** by a brass wheel on either approach to lower or raise the two leaves together. Wait on the fixed landing. If the crossing is occupied, use the wheel again to **Cancel lift**. Small skiffs pass underneath even with the bridge down.

**Away from the road.** Follow the lower chalk strand out of Bellhaven, walk the bar at Thread Lake, cross the dry saddle between the Winnows, or pass between the two arms of the Split. Look back at your tracks on a soft bank or approach a grazing Woolback at a walk (Alt / LT). Under the cedars, look for hares crossing the clear ground and tap a Bellcap stem in the dark. In town, weavers lend their shuttles between passes. Look for awnings, the marked table above Crownbridge and the arcades beside the water offices. Households travel on local daylight even when you are elsewhere in the ring.

**Above and below.** Look for the three holes in the limestone at **The Sounding Vaults**. From the dry entrance follow the high fork over the lower walk, tap a blue-green crystal with E / X, or take one of three crosscuts down to the stream. Both levels have a way back. On the far bank take the long timber way up to **The Hanging Nursery**. Walk rather than sprint across **The Blue Stair**. Below the high country, follow the break in **The Keels**, wait for the three spouts at **The Breathers** and look for the dry crossing through **The White Orchard**.

**From a height.** Step off and press jump once. Press again to fold. Hold W for distance, S to slow down and descend, A or D to turn. On a controller use the left stick. Let go to coast. Looking steeply down while moving forward trades height for speed. Folding keeps your momentum.

**Field glass.** Hold **Q / RB** to observe. Release to return to normal view. Looking never fires the hook, uses an object, sets a pin or steers the wing.

**Reading the map.** Drag or use WASD / the left stick. Zoom with the wheel, + and − or RB and LB. At street scale a pale notch shows the entrance. The lines on the hills are 12 metres apart in elevation. The map is a plan view: where streets overlap it does not separate levels. Press Q / X to pin the cursor or F / Y to fly there. **Show pin** brings a distant mark back into view. The bearing follows the camera during flight; passing overhead does not clear the mark. Land, climb or swim within five metres to reach it.

**In town.** Face a passer-by to greet them. Approach the open side of a bench, look down and press E / X to sit. You can use the field glass while seated. Start walking or interact again to stand. At the well, draw water and watch the crank and bucket. Inside, the little caged oil lamp stands on the back shelf or writing desk. Its light can be snuffed and relit; the house remembers even after a reload. Use E / X for all of these while standing on the ground. Turning off hints hides the local prompts.

**The village and the crown.** From the bridge street, take the return walk to the belfry or use **F → M → House of the Eight**, then **F** to land. Walk in and look down at either book. Use **E / X** to read the petition on blue or the ruling on red. At the palace the partner desks stand just inside the great arch. The records change with world time. A single bell at the bridge means a reply has arrived.

**The sky castle.** From the White Nail, aim at the grass just west of the circular court on High Downs Oculus. Open the wing early and hold **W / left stick forward** with a level gaze. Ease off as you approach, bank with A / D and slow with **S / left stick back** over the meadow. Follow either path around the field core, through a gate and into the Court of the Keys. To preview it directly, press **F → M → High Downs Oculus**. The other island shortcut, **Needlewater Cascade**, takes you above the hanging lake.

**The high circuit.** At the west meadow, look for the wide stairs furthest from the field core. Climb to either domed lodge. Go on past the hanging lamps, turn along the east gallery behind the towers, then descend to the opposite covered walk and return to the meadow. Or follow the red or blue paving to the open end of a launch deck. Run, jump at the last brass crossbar and open the wing.

**Inside the palace.** Land on the meadow with **F** before walking in. Under the blue hangings, look down at an open book and press **E / X** to read a village record. The red gallery opposite has long tables and seats on both sides. Walk past the last table and turn outwards for the stair to the roof garden. The four doors behind the dais belong to the scribes and stewards. Greet one, then use **E / X** again to talk.

**Free flight.** You fly, not a detached eye. P / D-pad left switches between hands and the full traveller even in the air. Move level, using jump and dive to rise and descend. Sprint goes fast; walk gives fine control. Let go to coast briefly, or press the opposite direction to brake. Time, people, boats and herds keep moving. In the detailed map choose **Fly here** to jump above the cursor. On **Whole ring**, click inside either strip to open the detailed map at that point. In flight, selecting a town takes you above it. Leave flight to continue at the current location, facing the same way. Gravity resumes immediately: glide, fall, land or swim. A solid obstruction can move the traveller just clear of the obstacle. The pause menu offers **Return to safe ground** separately.

**Across the water.** Beyond the river and reservoir opposite Crownbridge, the woodland gives way to red cliffs and bands of wind-shaped sand. On the map, look for the ochre basin beyond the wet fringe.

## Build

We work directly on `main`. Run `git pull --ff-only` before editing, agree on who is changing what, then test, commit and push. Never force-push over someone else's work.

```sh
npm ci
npm run bake                     # required on a clean checkout
node tools/atlas-map.mjs          # refresh the illustration after geography changes
npm test
npm run build                     # typecheck and generate Ringworld.html
node tools/filecheck.mjs captures/start
```

Use Node with TypeScript stripping (tested with Node 26) and installed Google Chrome for browser checks. Use `npm run dev` for local development. With an existing output directory, `RINGWORLD_OUTPUT=captures/review.html npm run build` leaves the player's file alone. See [verification by feature](docs/TECHNICAL_DESIGN.md#verification) before shipping.

**Publishing.** [Publish Ringworld](.github/workflows/pages.yml) runs on game, build and test changes pushed to `main`. It bakes the geography from scratch, runs the tests and publishes the standalone build as `index.html` on GitHub Pages. Documentation-only pushes skip deployment. The generated HTML stays out of Git.
