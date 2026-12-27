# Audio direction

A bend in a river should be audible before it becomes visible. Give the listener time to locate a wheel or a pair of harbour bells between phrases of music. Let the sound of a place change as the body enters a room, dives, or rises above the canopy.

## Sound controls

In **Settings → Sound**, adjust with left/right, the pad or the chevrons. Master volume scales everything. Music stays independent of the listener's room. Footsteps starts at 50% and includes the player's wading steps, climbs and hard landings. Swimming and entering water belong to Water, along with the river, spray and falls. Ambience covers trees, drifting snow and the hearth. Residents includes local voices, steps and work. Wildlife controls animal calls. Effects covers interaction, bells, equipment, hoofbeats and the boat. Reset sound leaves camera, controls and progress alone.

A channel controls the direct path and its room sends together. A sound already in a room can decay. `tools/listen.mjs` isolates a real walking event with water muted, compares it at full, default and zero, then reverses the isolation with a splash. Compare the same steps by ear before deciding on another default.

## Score

**Final score production paused.** The owner supplied an interim Bellhaven MIDI sequence. Preserve it intact. Review phrasing and the space for ambient sound with the authors before choosing a final performance.

### Agreed direction

Write an original instrumental score with a Celtic identity and the range of a full orchestra. No singing, wordless voices or choir. This applies to the score, not to residents or wildlife. Use Minecraft as a reference for when music arrives and leaves room for silence. Take from the Middle-earth scores the idea that a familiar theme can carry different meanings through orchestration. Do not quote existing music or assign a looping track to each biome.

### One theme first

Build the main theme around **Mi–Re–Do–La** (E–D–C–A). Use the original eight bars of *Across the Water* in `aa4da72`, not the delayed entrance in `64469aa`. In 6/8, counting eighth notes, the first two bars are **E(3) D(3) | C(3) A(2) F(1)**. Start on the downbeat. Keep the line easy to sing, remember and edit. Carry the phrase through breaths with a held bass or a shared note. Shape dynamics and releases before changing rhythm. Avoid an abrupt dance break, a new ornament on every turn or a change of player halfway through a thought.

Discuss the musical idea first. Exchange an eight-bar concert-pitch melody in MuseScore or MusicXML. Keep the owner's editable master intact. Review the bare tune together, then agree on harmony and instrumentation, then audition the performance before changing game audio. Develop other cues from the theme only after it holds together on its own.

### Initial palette

| Instrument | Role |
|---|---|
| Irish whistle (tin whistle) | Clear, bright melody for an open road. |
| Low whistle | A softer, lower statement with audible breath. |
| Celtic harp | A sparse answer or a bridge between phrases. Leave whole passages without it. |
| Strings (violins, violas, cellos and double basses) | Sustained bass, open fifths and gradual changes of harmony. Keep the violin within the ensemble. |
| French horn | A broad statement at a major vista or the court. Save it for scale. |

Most exploration passages need only two or three of these colours. The five are a starting palette, not a requirement to play together. Prefer real, redistributable instrument recordings. A generic concert flute is not a whistle sample.

### Playback and release status

The current game embeds [Bellhaven](../src/assets/score/bellhaven.mid) and plays the 1,439.986 s sequence on the Music bus. [cycle.ts](../src/audio/cycle.ts) reads this file’s conductor track and eight parts, scheduling the next 420 ms only.

Live play starts after 12–30 s with a random complete movement. The six starts (0, 192, 384, 624, 816 and 1,040 s) coincide with tempo changes in this particular file. No note spans a boundary. Follow the written order, wrapping once as needed; after all six, vary the opening without immediately repeating the last movement. Leave 6–11 minutes of ambience between movements. This averages about 32% music over long play, not a quota for each short walk. Ease note attacks over the first 6 and last 9 seconds and let tails finish. Do not fade the environment.

Offline previews retain the uninterrupted source. Neither the notes nor tempo map change. Timbres are the game’s samples. Recheck phrase boundaries if replacing the MIDI; tempo changes are not general-purpose phrase markers. The final exploration score stays in round 20.

### Earlier listening studies (not the live programme)

The earlier design biased the next selection after a variable rest. Keep the goal of letting the environment be heard between pieces when the final score resumes.

The four 56-bar airs now use a simple arrangement for review. In [score.ts](../src/audio/score.ts), edit the eight bars of `water` once for the opening statement, harp echo and return. Each pair is a sounding MIDI pitch (zero for a rest) and length in eighths. Keep six eighths to a bar. A repeat should be recognisable before adding any ornament.

In the area 5 render of *Across the Water*, the original line enters on concert flute at **0:20.53**. A recorded D tin whistle answers at **0:40.88**, without harp. The opening texture returns, then the harp carries the line at **1:21.59** and the flute returns at **1:41.94**. There is no dance break or clarinet solo. Cello supports the line; violin stays inside the harmony. The [note bank](../ASSETS.md#instrument-samples--2026-12-15) has an orchestral harp and a concert flute, not a lever harp or low whistle. The larger palette above is a direction, not a list of available recordings.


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
