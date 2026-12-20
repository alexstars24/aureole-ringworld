# Audio direction

A bend in a river should be audible before it becomes visible. Give the listener time to locate a wheel or a pair of harbour bells between phrases of music. Let the sound of a place change as the body enters a room, dives, or rises above the canopy.

## Score

**When to play.** Take the relationship between wandering and silence in Minecraft as the reference, not its melodies or instrumentation. A journey can begin with footsteps alone. Choose the next piece after a variable rest. Let the listener walk out of the valley where it began without a crossfade or restart. After the last note, give the place back to the listener.

**What to write.** Original Celtic-inspired music. A wind player carries a whole thought. A harp marks the two pulses or takes a return. The cello grounds the harmony, while the violin enters softly on an inner note, joins across the bar and has long rests. A notated melody for editing need not be a solo in play. Use the lift of two groups of three, open fifths, a raised sixth in the Dorian passages and an occasional short cut. Let a long note or a missing downbeat do as much work as an ornament. Keep the same musical family across the ring without imposing the same mood everywhere.

**Co-writing.** Exchange editable eight-bar melody sketches in MusicXML or MuseScore at concert pitch. The owner revises the line in MuseScore Studio and returns the edited notation or comments by bar. Retain the native MuseScore master and exchange MusicXML. Sing or play the phrase without accompaniment: can the listener follow the opening gesture, anticipate a return and hear why a surprise resolves? Develop the agreed melody before writing harmony, variants or orchestration. Review a rendered performance before replacing any game cue. This is a creative exchange, not a live link to the game.

**In play.** The notes are currently written in TypeScript. MS Basic supplied instrument samples, not the composition or a notation project. The current score has four 56-bar arrangements. The quay opens with clarinet, the uplands with flute. The crossing leaves its first bar open to harp and cello. One pulse carries the neighbouring air too. The opening returns on harp before the last statement and a slowing cadence.

**Across the Water.** The flute carries bars 9–16, beginning E–D, C–A–F. Bars 41–48 answer on clarinet: E–D | C–A | G–C | A | F–E | D–C | E–F | D (concert pitch). This is a setting of the owner's recollection, not a verified transcription of what they heard. In the 16-bar melody reduction these are A and B respectively. Review the second half of B for the placement of the breath and the fall back to D. The [recorded note bank](../ASSETS.md#instrument-samples--2026-12-15) supplies harp, cello, violin, flute for the whistle line, and clarinet. These are sampled notes, not live takes of the pieces. Keep the natural pluck and let bowed and blown notes sustain; check seams, repeated attacks and grace notes by ear.

## Sound in a place

### Listening for a cause

Judge a quiet shore at rest before adding layers. Proximity to water alone does not imply surf. Tie a wash to water actually breaking on the bank, a rustle to nearby movement, and a splash to contact. A distant or hidden source should still have a direction and a reason to be audible. Allow silence between events and between musical phrases.

Follow a calling animal in flight, turn across it and leave before the phrase ends. The same emitter should move through the stereo field and recede. Harbour and registry bells share that spatial path. A musical phrase has no position in the valley. The dry grass front changes the texture of existing footsteps, not the number of sounds.

Trace the reported steady hiss and recurring five taps followed by a pitch drop separately. Isolate score, ambience and individual emitters during a long stationary listen, then walk away and return. Check the source, interval and overlap before changing gain or frequency. Avoid retriggering a phrase simply because the listener crossed a boundary twice.

### Listening routes

| Listener | What should be audible |
|---|---|
| Lane to house | A step changes from paving to boards to wool. The near fire comes forward and the reflection shortens. |
| House of the Eight | One low stroke when a ruling reaches the bridge. Listen from the return walk, then indoors. No arrival chime on entering earshot. |
| Bridge to water | The arch gives a longer return. A dive softens outside activity. A wheel stroke should coincide with a passing paddle. |
| Forest to open sky | Leaves thin with height. Keep a stationary hover quiet. Flight rush follows actual travel and descent; only an open wing has cloth noise. There is no continuous wind bed. The four spring steps share a running-water voice weighted by distance and bearing. The hanging fall has a moving hiss along the drop and a separate low impact at its wind-shifted foot. Compare the ford, lip and reservoir with `tools/listen.mjs`. |
| On soft ground | Separate loose grit, damp ground and dry sand from paving. Follow a boot print back to the step that made it. |
| At the oars | A short splash belongs to the catch. Do not repeat it on the return or when coasting. |
| Under cover | Shutters knock against their stops. A tapped stem has a hollow pitched answer unlike the sound of wood. |
| At the three outlets | A quiet leak precedes each pulse. The far plume's rush follows its rise. |
| Under limestone | Let footsteps, drips and pitched crystal strikes share a longer tail. Attenuate outdoor sources beneath the rock. |
| At work | Give striking, snuffing, drawing water, the shuttle and moving bridge different attacks and durations. Keep a distant mallet in phase with its visible source. |

## At the doorstep

A call, answer or greeting is a short voiced gesture, not a reading of the written line. A person's register stays recognisable while the vowels and stress change. Hide ambient speech text. Shift the sound across the listener as the view turns, reduce it through a wall and keep it at its real height. The shuttle and well sound only when their moving part actually starts. Boot strokes, parcels, the potter's turn, paper and weights carry less far than voices.

## Listening check

Render *Across the Water* and *Long Crossing* with `node tools/listen.mjs captures/audio`. Then start a normal game, cross a boundary while music plays, wait through the full rest and compare the next choice. Listen again standing still. A cut, a recurring five-hit noise and a bird call are different events: identify the source before editing the mix.

World audio uses stereo panning, distance gain and filtering for tracked events. It does not model binaural front/back or vertical cues. Some short sounds use only the onset position. The body locates the ear; looking around changes direction without moving the listener out of a room. Offer captions independently from hints. Compare music muted, environment alone and the full mix, including menu entry and return. Check stereo placement and intelligibility on laptop speakers. Offline levels catch clipping and excess bass; they cannot judge whether a tune wears out its welcome.

[Instruments and checks](TECHNICAL_DESIGN.md#verification) · [Provenance](../ASSETS.md)
