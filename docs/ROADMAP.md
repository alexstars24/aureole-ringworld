# Roadmap

**Goal:** a walk from the landing through a village to the high court should feel continuous, solid and inhabited. This is the live delivery order for the playable game. The checks below are targets, not claims about the current build.

[Experience and controls](GAME_DESIGN.md) · [System owners and tests](TECHNICAL_DESIGN.md) · [What works today](../README.md#play) · [Evidence and outstanding defects](DEVLOG.md)

## Now — the playable world

**Milestone 1 · A stable walk.** Fix visible failures before adding content. Work in this order; measure cost throughout.

| Focus | Review in play | Exit check |
|---|---|---|
| Flicker and shadows | Start on the quay. Walk both ways on palace and village steps. Pan slowly, stop and return. Repeat at a threshold, on the forest road, ice and reeds, and across the valley. | With clock and eye fixed the same scene repeats. Separate moving sunlight from moving viewpoint. No flashing faces, crawling seams, jumps between shadow ranges or disappearing distant paths on the route. Inspect the sequence, not just counts. |
| Solid routes | Walk and fly at walls, sheds, awnings, landings, both island chambers and the rotating cores. Approach from above, below and the side. | Body and camera stop at the visible surface. Doors, stairs, the open shaft and the route under a canopy still work. No invisible corner, forced climb or snap through thin roofs. |
| Material depth | Step sideways under an awning, past a bed and along a branch at eye height. Repeat across the street. | Thickness, supports, folds and silhouette hold up from both sides. A thin surface does not become a row of flashing lines or a single flat edge. |
| Light and water | Compare the court and valley at the same hour, then noon, rim crossing and night. Follow a stream to the falls, row across the pool and dive. | The upper shore can stay lit after the lower street darkens. Faces retain depth in shade. Water carries light, makes a broken reflection and lands where the pool responds. No tiled fronts, flat spray cards or whiteout. |

**Performance is a release check for every milestone.** Compare both builds on the same moving routes in both orders after equal warm-up. Include palace, forest, pasture, crowded street and falls. At fixed 1920 × 1248 clear 40 fps in **each** view, then aim for 60. Report slow frames, first entry, long stays and adaptive play separately. Do not hide a regression behind a lower resolution or a missing landmark.

## Next — an inhabited journey

**Milestone 2 · Leave at dusk, return in the morning.** Follow one household from the lane to work and back. Test by walking, leaving the area and reloading.

- **People and animals.** Check all eight villages at local morning, midday and night. Separate residents assigned, outside, visible from an approach and reachable. A quiet lane should have an explanation: work nearby, shelter or sleep. Test work handoffs and a conversation, not just population counts. Follow wildlife between cover, food and water.
- **Interaction.** Check [rest and waking](GAME_DESIGN.md#rest-and-waking) in each village, including an interrupted night. Compare a traveller asleep and away at the same hour. Then follow a parcel from a rack to a household bench and let the next shift use it. Test a full shelf, a blocked approach, leaving and reloading. Let the result show in the room rather than a task list.
- **Body and sound.** Compare [both views and traversal](GAME_DESIGN.md#body-and-camera) at a rail, stairs and jetty. Preserve held input, hand and foot contact, a stable horizon and third-person framing with a passer-by. Test reduced motion and controller. Trace hiss and repeated taps to [actual sources](AUDIO.md#listening-for-a-cause). A still shore can be quiet.

## Later — distinct places and routes

**Milestone 3 · Recognise a place from both shores.** Retain two broad forms of open country, plains and hills, each larger than any other single landscape. Measure without double counting. Walk the transitions between green and gold pasture, forest, ice and sand. Check foliage, rock, wall recesses and timber from the side and across distance. A breeze should move water, cloth and leaves coherently.

Trace a route from the working quay through an occupied building to the upper gardens. Resolve foundations, drainage, balconies and tower access before adding ornament. Compare [the inlet and crown studies](ART.md#spring-to-crown) with play. Repeat on foot, by mount, boat and wing; check hand positions, steering and safe dismount. Keep the ordinary glide controls and unmarked field glass.

### Candidates, not commitments

- **A route left behind.** Try a hand winch on the lower shards. The first ascent needs reachable successive holds. On the return the traveller could rig a removable downhill cargo line between two points already visited. It carries a traveller or a load; it never supports an island.
- **A second shoreline.** A mill release might uncover worn paving, mooring sockets and a way beneath a spillway. Let a wet line on a pier, grounded boats and the retreat of feeding birds announce the change. Test the reverse journey as water returns before opening the path.

- **Underground and seasonal routes.** Extend branches or change water levels and plant cover only when collision, navigation and persistence can follow the change. Test crouching only against a useful low passage.

## Deferred

**Music production.** Keep the [score brief](AUDIO.md#score) and existing playback. Reopen after the playable priorities settle and the collaborators can compare actual performances. This does not block work on physical sound sources.

## Maintaining this plan

Keep one active milestone. Put a reproducible defect and its evidence in the [handoff](DEVLOG.md), not a second task list here. Move a milestone on only after reviewing its route. Keep agreed stage briefs as snapshots: [01 · Presence](plans/01-presence.md).
