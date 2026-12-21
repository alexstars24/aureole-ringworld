# Roadmap

Work in priority order. These are goals and acceptance checks. [Play](../README.md#play) describes what is available; the [development log](DEVLOG.md) records the tests.

## Stage briefs

[01 · Presence](plans/01-presence.md) — the body, the world and the experience. Keep each agreed brief as a dated snapshot in this repository. Update this page for live priorities, the development log for evidence and the changelog for releases.

## Now — the playable world

Improve terrain, buildings and the logic of everyday life before adding narrative. Fix unstable movement and light, test the actual game in motion and keep startup and rendering costs visible. Replace structural flaws rather than layering effects on top.

| Priority | Work | Ready for review when |
|---|---|---|
| Visual stability | Review slow pans at the starting stairs, in the court and over a distant valley, including fine moving shadows and silhouettes. | A static surface holds still under moving light. Compare fixed-size frame times and repeat on a far shore. |
| Frame times | Profile woodland, water, palace and pasture at fixed 1920 × 1248. Separate browser stalls, rendering and simulation. | Each view exceeds 40 fps, not just the median. Recheck during travel and after a long stay. |
| Third-person framing | Sweep from level to overhead and back in the open, by a doorway and on stairs. Repeat with a moving resident or animal crossing behind the traveller. | [Body and camera](GAME_DESIGN.md#body-and-camera): head remains in frame, no zoom pulses, hiding, ground or wall cuts. Compare the same turn without the passer-by. |
| First-person movement | Walk, accelerate, brake and land across grass, boards and shallows. Repeat with reduced motion. | Hands, weight, sound and tracks agree with foot contact. No skating, horizon shake or steps against a wall. |
| Traversal | Try [vaults and pull-ups](GAME_DESIGN.md#traversal-review) during a real approach to a rail, terrace and jetty. | Both views show support and landing. A slightly early press is predictable; no accidental grabs or new binding. Assess crouching separately against usable low routes. |
| Original score | Review the restored [Mi–Re–Do–La theme](AUDIO.md#score) in the simple arrangement. Exchange edits as eight bars at concert pitch before adding variants. | The unaccompanied line is singable and easy to edit. Compare the bare tune, whistle reply and return on a real journey before expanding the ensemble. |
| Quiet and repetition | Isolate the lakeside hiss and descending tap sequence on [listening routes](AUDIO.md#listening-for-a-cause). | Identify both sources before tuning them. Listen through quiet intervals and on return; a still bank has no automatic surf. |
| Depth at walking distance | Start under a low bough, then inspect a window recess and a rocky bank [from the side](ART.md#material-continuity). | Overlap changes with viewpoint; no broad paper edges, pasted depth or abrupt changes on approach. Compare frame cost. |
| Water and light | Walk from the spring into the lake. Improve submerged edges, wet rock, root tangles and the breakup of falling water. | Compare [the two stream studies](ART.md#spring-to-crown) with the moving ford in both directions. Keep obstructions, moving reflections, footfalls and the sound of each drop together. Check cost at fixed resolution. |
| Architecture | Resolve how the upper gardens drain and how a working shore meets its boats. Test the [inlet and crown studies](ART.md#spring-to-crown) before repeating a facade. | Trace the load to the foundations and the route from water or meadow through an occupied room. Keep all tower doors and the eye clear. |
| Geography | Keep both open plains and rolling country more extensive than any other single landscape. Look for abrupt transitions on detours between the upper and lower walks. | Measure coverage without double counting, then cross each new area in both directions. Compare walking views with the opposite shore. |
| Movement | Review the relay stands, approach, steering and hand positions over longer mixed routes. Relate tack, oars and wing rigging to what moves. | Approach on foot, mount, steer, stop safely and find the animal again. Check the body, hand contact and view in motion. |
| Inhabited places | Give people and animals a reason to stop, interact, share space and return. Connect remaining occupied balconies to the ground. | Follow the same individual over a day. Visit the household and check its whole approach and return. |
| Surfaces | Let a common breeze move water, foliage and cloth. Inspect timber, rock and plaster up close. | Motion is visible at rest without crawling grain, hard cuts or extra camera motion. Measure the cost. |

**Continuity.** Follow one carried parcel from a rack to a home. A next experiment is to put it down at an actual household work surface, then let the next shift use it. Test a distant return, reload and a full shelf. Let these changes be visible in actions and sound, not status text or new errands. Keep the ordinary glide controls and the unmarked view through the glass.

## Next major collaboration — write the world together

The two collaborators plan to discuss the setting first and then use AI to help write and edit a substantial [World](WORLD.md) in their own voice. The existing AI-written draft is working material. Some foundations may survive; no unexplored paragraph becomes canon by default. Names should be easy to recall and say, with room for history rather than obscurity.

Write about the world independent of the traveller. Let centuries of choices leave physical, social and artistic traces. Connect the engineered habitat and its limits to settlement, architecture, authority, livelihoods, belief and art. Distinguish what happened from the stories people tell about it, including conflicting traditions. Explore ideas freely, even when the current engine cannot represent them. Decide separately what to build. The joint rewrite has not started. Leave the long history and final names to the collaborators.

### Setting review

Discussion only. Start with the [open questions](WORLD.md#questions-for-the-authors). Work in this order so later choices have a foundation:

1. **Builders and purpose.** Compare reasons to build a living ring. For each, name one feature it explains, one difficulty and one trace a walker could recognise. Stop for the collaborators to choose or reject the premise.
2. **Habitat.** Check rotation, light, power, water and climate together. Separate what the sky must do from what residents say it means.
3. **Settlement.** Test the expedition’s purpose, contact with home, population, food and surviving industry. Account for what people could build or repair over generations.
4. **History and daily life.** Trace a contested decision from its costs to a present custom, building or dispute. Check that the country still makes sense without the traveller.
5. **Personal history.** Revisit [Maren and Elin](STORY.md#open-questions) only after the setting supports them. Story implementation remains paused.

## Experiments to consider — not in the game

- **A route left behind.** Try a hand winch on the lower shards. The first ascent needs reachable successive holds. On the return the traveller could rig a removable downhill cargo line between two points already visited. It carries a traveller or a load; it never supports an island.
- **A second shoreline.** A mill release might uncover worn paving, mooring sockets and a way beneath a spillway. Let a wet line on a pier, grounded boats and the retreat of feeding birds announce the change. Test the reverse journey as water returns before opening the path.

## Continuing playtests

- Review a whole day's work at a house and a shared station. Improve handoffs, individual behaviour and work sounds before adding routine counts.
- Tune movement after the ground and approaches settle. Compare first and third person and keyboard and controller. Test on a physical Xbox controller when available.
- Compare close materials, night readability and cost along the same forest, waterfront and crowded street routes. Clear 40 fps in each fixed 1920 × 1248 view before aiming for 60. Run a sustained thermal test before claiming the [performance target](TECHNICAL_DESIGN.md#rendering-and-performance).

## Later

Consider extending the underground branches, changing water levels and seasonal vegetation only when support, navigation and persistence can agree. [Story](STORY.md) remains on hold until requested.
