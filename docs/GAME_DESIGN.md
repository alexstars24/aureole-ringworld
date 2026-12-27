# Game design

**Ringworld** is a single-player exploration adventure on the inner surface of an engineered ring. Stand on the shore and the country above you is close enough to recognise. Everything between the two shores is a possible route.

For the reasons behind these choices and how to challenge them, read [What makes this world worth exploring?](PRINCIPLES.md).

## Free exploration

The first **Explore** and each confirmed **New game** start at a random dry location in local daylight. Reject steep approaches, water, low ceilings and nearby solid obstacles. Keep the previous stop at a distance when starting over. The quay is an emergency fallback and a repeatable test fixture, not a mandatory beginning. Cancelling, resuming and recovering do not draw a new position.

The player chooses a destination, decides how to reach it and follows whatever catches their attention on the way. This is the only core activity. Open directly into the country. No required itinerary, unlocks, timed courses, species list or narrative gate.

- **From a distance**, a large shape should make sense: the dam holds back a lake, an elevated street joins two banks. The field glass magnifies actual ground overhead. Observation never changes the map. Pin a place in the atlas.
- **On approach**, the landscape presents a choice. A crest costs a climb but buys a long descent. A low route reveals the spaces under a bridge. Leave stretches of quiet between discoveries.
- **At hand**, let the player try something. A lamp goes dark, a loom answers a stroke, the mill leaves lower into a path across the water. Use one contextual action with a clear reach and an unobstructed target.
- **On return**, a familiar street should be recognisable in different light. Workers finish an errand while the player is away. A changed lamp stays changed. A different approach reveals a door hidden on the first visit.

<a id="rest-and-waking-proposal"></a>

## Rest and waking

Lying down and passing time are separate choices. Every actual bed works, from the small cot in the guest house to a first landing above a workshop. A green sign with a pale diamond marks a guest house, not a restriction on where the traveller may rest. A chest of the same dimensions is still a chest.

Use **Wake resident** to rouse a sleeper. The owner sits up and leaves the berth before **Lie down** becomes available. Give the traveller a moment to take it. If it stays empty the owner can return; while it is taken, the owner can wait at home. Daylight still starts the ordinary workday.

From the bed, choose **Sleep until evening** by day or **Sleep until morning** at night. A sky cycle takes 24 minutes of active play. The destination is local to the bed, but everyone shares the elapsed time. Wake early without losing time already spent. On standing or loading, return to the approach on the same floor, never to the mattress. A visitor's claim ends there.

## Movement and presence

The person owns position, momentum and senses. First person is the default. Leave the view clear on foot, jumping and in free flight. Show hands for actions such as a stroke, a climb, an interaction or holding the glider. Third person follows the same traveller. Looking straight up must leave the eye clear of the ground. Accept brief taps and maintain held travel directions through mode changes.

| Movement | Design contract |
|---|---|
| Walk, run, climb | Vary pace continuously on a stick. Reach a clear landing over a low rail, grip a steep bank deliberately and let go immediately. |
| Swim and dive | Cross the surface in either view. Hold depth with no rise or dive command. Pull out onto a reachable edge. |
| Ride overland | Approach the saddle or muzzle. Six feet must find a dry line before a turn or descent. Follow the eye independently of the reins. Leave the animal in a place that can be found again. |
| Board or row | A passenger can look about and leave mid-crossing. At the oars, steer the hull independently of the eye. A grounded bow should back out. A boat left behind becomes a reason to recognise that bank. |
| Grapple | Hook what is straight ahead without a separate aiming mode. Walk out the line on solid ground; feel it catch at the edge. Reel or pay out by hand while suspended. |
| Glide | Press jump once in open air to glide, again to fold. Spend height, trade a dive for speed and keep momentum on folding. Use ordinary movement: forward extends the glide, back slows the approach, left and right bank. Judge the landing by eye. No powered ascent. |
| Free flight | Steer the upright traveller. Look independently while coasting. Time continues. Leave at the current feet and heading; safe recovery is separate. |

### Body and camera

In play, the same stride drives hands, weight transfer, step sounds and marks. Stair slopes reduce the extra vertical motion. Moving people and animals still block the body but no longer push the camera arm in. Keep checking these targets in both views:

- **First person.** Let actual strides set the alternating transfer of weight, arm swing, sound and marks. Convey starts, braking, slopes and landings mostly through the body; keep distant sights steady. No walking cycle while blocked, airborne or coasting. Reduced motion should preserve contact cues without forcing head sway.
- **Third person.** Frame the whole traveller at normal walking distance. As the player looks high, let the feet leave first and retain the head and shoulders at the lower edge, with room to see the sky. Preserve the requested view direction. A visible model outside the picture fails this test.
- **Passing bodies.** A neighbour may briefly cross the view. Keep camera distance, lens angle and framing steady. Treat persistent obstruction separately; test revealing just the obscured region before moving the eye. Preserve physical contact and never blink the traveller out.
- **Solid boundaries.** Keep the lens out of walls, roofs and ground. Where a full body cannot fit, favour a continuous shoulder view. Restore the chosen distance smoothly once the way is clear, without oscillating at an edge or silently switching views.

### Traversal review

Use movement and jump together on approach. The traveller checks the rise, the higher back of a bench, headroom and a place to land. A run permits a slightly earlier press. No separate vault command.

Keep one deliberate jump input. Approaching a narrow rail should suggest a quick hand plant and leg clearance; a broad ledge calls for pulling the weight up and planting a foot. Water exits start below the lip. Match contact points to the obstacle in both views. Preserve momentum when a safe running vault allows it. Ordinary jumps, a low beam, a blocked landing and a drop with no foothold must not cause an involuntary grab. Check real approaches at different speeds, angles and press times before proposing any new button.

**Candidate, not a binding:** crouching could let the traveller pass under a fallen trunk or look beneath a low arch. Only pursue it with usable routes, a shorter collision volume, matched eye and body heights, quieter steps where warranted and safe headroom before standing. Slow walking already serves careful approaches; a second slow walk alone adds little.

## Conversation

Let neighbours exchange a word without subtitles or signs overhead. A greeting is enough on a passing walk. A second deliberate action opens a private exchange with that person. Keep their work and the district in the answers. No required dialogue, camera cut or control lock.

## Finding a way

The atlas connects the two directions around the ring to a street plan and its entrances. A pin identifies a surface location. Passing overhead does not count as arrival. The map cannot distinguish stacked storeys: use the street itself to show changes of level.

## Interface and access

Keep the travel view quiet. Give an action the same name in settings, prompts and controller help. Allow keyboard reassignment, Xbox operation, sensitivity adjustment, reduced motion, independent music level and sound captions. Turning off hints should leave the world understandable.

## Presence is a play criterion

Judge a stretch without the display. Does it invite a detour? Does the next surface change how the traveller moves, sounds or leaves a trace? Does a living thing respond differently to haste and patience? Can an action change the route or the view, and is the result still there on turning back? Can the traveller leave partway through without a reset? A boat, for instance, should work all the way from steps to open water, over the side, back to shore and on a later visit.

Observe a first outing and a return with no instructions. Record where the visitor chose to stop, doubled back, tried something that failed or ran out of reasons to explore. Counts of buildings and interactions cannot stand in for that observation.

## Review a change

Separate two questions. **Would someone choose this route?** Use an [unprompted outing](PLAYTESTING.md#two-kinds-of-evidence) before explaining the design. **Does the route repay that choice?** Revisit the same approach in both views, try changing your mind halfway, then come back by another way after local work has changed. Identify what the player could learn, not how many actions they performed.

For example, a sheltered crossing might be plainly visible but never chosen. Did the traveller miss the entrance, expect a dead end, prefer the exposed path for the view, or simply enjoy the bank? Those observations suggest different decisions, including leaving it alone. Try a change in sightline or access in one place before adding a prompt or a world-wide mechanic.

[Controls and playable limits](../README.md#play) · [World](WORLD.md) · [Art](ART.md) · [Audio](AUDIO.md) · [Pending work](ROADMAP.md) · [Test evidence](DEVLOG.md)
