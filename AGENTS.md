# Ringworld

## Current creative brief · 2026-12-15

**Ringworld is a single-player exploration adventure on a smaller version of the engineered, habitable ring imagined in Larry Niven's novel *Ringworld*.** Give the human world the historical depth of a place occupied for many generations. The owner wants unpretentious daily life, sweeping wilderness and castles and cities of epic stature. Describe those qualities directly. Develop original places and avoid naming other fantasy works in the pitch.

**Implementation in progress.** The owner approved making the game in `docs/PLAN.md`, with latitude to improve it during production. Work on `codex/ringworld-directions`. Build the file playably end to end, evaluate in motion and iterate across play, world, picture, sound and accessibility. The plan defines targets; the latest entries in `docs/NOTES.md` describe what was actually verified. Test the disk file with the current scripts listed in `README.md`.

**Design for presence.** The player should feel “I am really here, exploring this world,” rather than “I am playing a game.” Judge a place from walking height, from above and on returning. The person, not the lens, owns movement. Light, work and wildlife have a life away from the player. A close object should offer an honest physical response or a detail worth looking at, without a panel of instructions. Keep the machinery behind it simple.

**Free exploration is the only core activity.** Pause narrative development until explicitly requested. Enter the landscape directly. No prologue, goals, quest prompts, collection assignments or staged races. Keep old save data intact. Make the world interesting through movement, sightlines, wildlife, work, buildings and mechanisms. Borrow only general ideas from other games; make original places, art, audio and interaction design.

**Character direction · 2026-12-13.** Keep the original block-print traveller and all nine resident profiles for now. `Ringworld.html` is the only playable release. Build it in place with `npm run build`. Preserve its journey and settings keys; do not overwrite browser data belonging to the retired study. The landscape, buildings and light should retain realistic materials and proportions. The short-cylinder habitat is a discussion, not an approved map change. Get approval before downloading new assets.

**Exploration controls.** First person is the default. P / D-pad left and Settings change the view. F / D-pad right enters free flight; the map offers **Fly here**. The world stays alive. Leaving flight restores gravity at the traveller’s current position and heading, not the starting point. Only the menu pauses time. Double-tap jump over a drop to glide with no lift or propulsion. Keep the viewing direction separate from the camera arm when looking up. Free flight moves the same upright body: first-person hands or third-person traveller. Hide the hands when using the field glass. Never use the camera boom tip as a landing position. Turning the view does not turn existing momentum; distinguish active counter-thrust from coasting. Check the eye, arm and obstructions with `tools/look-flight.mjs` in the disk build.

**Two scales of change.** First change the underlying route, building section or daily rhythm. Then work on the evidence at hand scale: how water has cut a step, which tool fits a bench, what a neighbour carries home. A new tint on the same mountain, frontage or idle loop is not another place. Compare the play file against [the street and bank studies](docs/ENVIRONMENT-STUDIES.md); generated references are not screenshots.

**Keep changes local.** Prefer one owner for each rule over more layers. Start with the project map in `README.md`. The action layout in `src/game/controls.ts` supplies defaults, controller buttons and labels. Call one travel solver per frame: `player.update` under gravity or `advanceFlight` in `src/game/flight.ts` under power, then the same body and follow-camera update. Use `src/game/reach.ts` for local actions and `tools/living-world.mjs` for the disk checks. Keep map picking beside drawing in `src/game/atlas.ts`, and save compatibility in `src/game/shelf.ts`. The active game does not import the paused narrative.

**Finding a way in.** The close atlas uses the same houses and door offsets as walking. Check a pin through approach, overflight and landing. Use the shared round-body contact in `src/ring/rooms.ts` for rectangular masonry and fittings. A centred door test misses square corners: `tools/free-roam.mjs` now also grazes both jambs. The mill crossing in `src/ring/masonry.ts` supplies the map, physical span and moving leaves; `tools/routes.mjs` operates it during the walk.

**Camera and interface.** Solve the eye from the resulting body pose in `src/game/follow.ts`. A falling body must not accumulate a stair filter offset. Settings → Controls has separate keyboard and Xbox sheets. Keep movement hints short and optional. `tools/controls-check.mjs` tests these in the disk build, including a small viewport. Vite must inline `src/ui/explorer.css` as well as the script.

**Current playable build.** Eight settlements, 493 furnished rooms (436 lower rooms plus 55 tower lanterns and two cistern rooms). Use both `tools/door-sight.mjs` for the rendered threshold and `tools/free-roam.mjs` for the body. Test errands and local night away from the camera with `tools/house-day.mjs`. Check both directions on the west stair and both high gallery returns, not only the doors. Keep fine relief out of occupied floors on the CPU and GPU; smoothing the bake alone is insufficient. Keep walls, fittings, doors, steps and collision in agreement via `src/ring/rooms.ts`, `src/render/household.ts` and the masonry registry. Keep new plots off paths, gardens and house lots. See `src/ring/quarters.ts`, `src/ring/footways.ts` and `tools/bake/relief.ts`. Maintain the ten skiff courses in deep water and clear of piers. Preserving scene motion in free flight is independent of the manual camera used by screenshot tools.

The town counters, trader, customer route, worn ground and work sounds share measurements in `src/ring/workday.ts`. Use `tools/water-entry.mjs` to check both views on either side of a dive, `tools/free-roam.mjs` for room access, market stops, movement, routes at sea and transitions, `tools/pad-trip.mjs` for synthetic controller input, `tools/poses.mjs` for figures, `tools/routes.mjs` for physical obstructions and `tools/light-study.mjs` for exposure. Compare fixed views in `tools/shots.mjs` with actual walking and flight. Use `tools/listen.mjs` for stereo scenes and `tools/score-check.mjs` for each tune. Source credits and the optional material bake are in `ASSETS.md`. `tools/validate-journey.mjs` belongs to the paused story build.

**Review priorities.** Identify the landforms, settlements and livelihoods. The owner rejected rooftop signalling as disproportionate to local distances. Give character control, architecture, believable people, sound and smooth performance priority over the main plot. Present the audiovisual direction before that plot.

**Setting.** A 24 km × 2.4 km ring with eight settlements and open travel. Use `docs/TWO-VALLEYS.md` for the world independent of the traveller; `docs/WORLD.md` indexes the setting, terminology and archived narrative studies. Keep the asymmetric bank profiles in `tools/bake/banks.ts` distinct; measure local relief on dry ground rather than altitude. Prior V2 instructions about two imported travellers, controls, coordinates, UI or tests refer to the archived game. `src/render/maren.ts` drives the traveller. The block figures are in `src/render/block-traveller.ts` and `src/render/block-residents.ts`.

**Narrative background (on hold).** The protagonist belonged to the founding expedition. Her individual sleeping capsule went off course during descent, orbited near the ring for centuries and arrived alone. Her companions recorded her as missing. She knows the founders personally and discovers their descendants’ world alongside the player. Leave the duration open. Elin, the shared survey and the guesthouse map anchor the personal journey. The older studies in `docs/WORLD.md` are historical. When a discovery relies on a story or clue, check that players can learn it in play, regardless of which route they take.

`docs/DIRECTIONS.md` records earlier work. The fish market, radio caller and industrial port premise felt out of place to the owner. The earlier five genre pitches were unconvincing as games and difficult to realise.

Evaluate the whole experience: what is enjoyable to do, why people care, narrative and worldbuilding, immersion, flow and pacing, audiovisual identity, legible interaction feedback and humane, accessible design. Judge a design across a first encounter, mastery and a return visit. Keep test plans and design rationale in `docs/NOTES.md`. Reuse prior work only on its own merits.

The 30 km browser game is the previous experiment. Its design notes (`docs/V2_PLAN.md` and the V2 section of `docs/WORLD.md`), older creative preferences below, and previous production queue are historical references. They impose no creative requirements on a new game. For work on that build, read the folder map in `README.md`, the plan and the milestone log with measured frame times in `docs/NOTES.md`.

## How to treat instructions here

The owner said (2026-11-13) that nothing they say is a hard rule: every request is a suggestion to weigh with judgement, and every question is a question to answer and teach, not an instruction to change something. Disagree when there is a better option, and explain why. This file and the plan were written by AI agents (Claude, from 2026-11-13 to 2026-11-17), not by the owner: treat them as proposals too, and replace any part you can do better.

## Two agents, one folder

Two coding agents work on this project for the owner: **Claude** (Claude Code) and **Astra** (GPT Astra 6.2), in this same local folder. This file is the one shared rulebook: `CLAUDE.md` only imports it. Put lasting rules and lessons here or in `docs/`, never only in one agent's private memory or settings, or the other agent will not know them.

- **One at a time.** Both agents edit the same checkout, so never work at the same time. Larger or experimental work goes on its own branch (or a `git worktree`); merge it only when the owner agrees.
- **GitHub is the backup and the meeting point:** `origin` was verified public on 2026-12-12. The owner explicitly permits public visibility. Keep personal data out of published work. Check the current branch and handover before switching; keep unapproved work separate from `master`.
- **Start of every session:** `git pull` (the other agent may have pushed from elsewhere), `git status` (it must be clean; uncommitted changes are someone's unfinished work: ask the owner before touching them), `git log --oneline -15`, and the newest entries of `docs/NOTES.md`. Code may have changed since you last looked; read before you assume.
- **End of every task:** commit (never leave uncommitted changes behind), `git push`, and add an entry to `docs/NOTES.md`: what changed, how it was verified, what is unverified or left open. The heading ends with who did it, e.g. `## 2026-11-17 · Survey flight · Astra`. That entry is the hand-over to the other agent.
- **Say who made each commit:** a trailer line `Agent: Claude` or `Agent: Astra` (Claude also adds its `Co-Authored-By` line).
- **Disagreeing with the other agent's work** is welcome: say why in the NOTES entry and to the owner, then change it; do not quietly undo it.
- **The large terrain and places bake outputs are not in git** (`src/assets/world.bin`, `src/assets/places.json`). After changing `tools/bake/` or the world constants, run `npm run bake` and say so in the commit; the other agent then uses the new files from the same folder. The small survey in `src/assets/atlas.json` **is** tracked; refresh the field atlas illustration with `node tools/atlas-map.mjs` if the geography changes.

## Working with the owner

- Reply in the owner's language (Chinese when they write Chinese). Code, comments, docs, commit messages and in-game text in English. The owner's computer runs in English: quote UI labels in English.
- In Chinese conversation, write every in-world name and specialist term as English（中文） on **every occurrence**, even twice in the same paragraph. Ordinary prose stays Chinese. Use the shared glossary in `docs/WORLD.md`; add new translations there as they come up, keeping proposed names distinct from established ones. This is a conversation convention; in-game text stays English.
- Lead with the conclusion; be concise. After a task report briefly: what changed, how it was verified, what is unverified or left to do. Say plainly what is untested.
- Answer questions as questions and teach the reasoning; do not read them as hidden requests to change things. Infer the goal, challenge weak assumptions, propose better methods; ask when a decision is genuinely the owner's.
- Ask before renaming, moving or deleting the owner's files, and before downloading assets (see below). Keep changes to what the task needs.
- Free resources only. Do not recreate an existing game (its name, characters, art, music, levels or look); originals in a genre are fine.
- Never send the owner's personal details (name, email, project) to outside services.

## Historical V2 direction (reference only)

- One playable world: every place reachable; you are a character, not a free camera; flight early for travel; teleport anchors; Genshin Impact as a reference for what works.
- The player sets their own goals on the Band: explore to understand the world, survive in it, or change it. Settling down, wandering and helping a town are choices, not required stages. The ring is the setting, not a place to escape.
- The Band itself is the first wonder. One inhabited architectural **district** is the greatest built sight; the four teleport Pillars come next. Judge the district from the opposite ground, on approach and walking under it. Keep the design and location provisional until the owner chooses. For the district, test the daylight silhouette at walking eye height without lamps, dwellings or explanatory text. If the only thing one can describe is its size, change the massing before adding details.
- Treat the map as physical geography: name rivers, lakes, ranges and passes from the actual bake. Distinguish a continuous river from a drainage course and a range's mapped span from a hike along its crest. Wildlife should have habitat in all regions, with genuine sparse stretches; towns need real places to enter and use.
- Landscape and light realistic and visually striking; characters may be stylized.
- Varied landscapes, swimmable water, towns with residents. Moderate combat, mostly against the ring's native creatures (owner, 2026-11-16).
- Sound weighs as much as the picture.
- Visual choices (sky, black hole, aurora, sun, stars) are the agents' to make for the most striking result; they are not player settings.
- Find and fix flaws yourself: test in a real browser on the real GPU, look critically, refine before reporting.
- Places come in tiers: villages; the Pillars; about 16 landmarks; about 60 medium places; about 300 small finds. Embers are collected in the world and attuned at outposts for stamina (2026-11-16).
- Do not box yourself in: villages need not stand on level ground and may climb over several heights (2026-11-16).
- Changing the look is fine and variety is welcome, as long as it is a meaningful change and never uglier; the meadows were already good, so changes there should remove the painted, tiled look rather than restyle them (2026-11-16).
- Carefully chosen CC0 assets are welcome: compare candidates before choosing and record each in `ASSETS.md` (2026-11-16).
- Characters move like ordinary people: upright in flight (as in creative-mode games), arms close to the body without wide swings; the camera always orbits the character, at any height (2026-11-16).

## Historical V2 queue (2026-11-17–18)

- Work on world and character foundations: physical movement and appearance, landscape and settlement visuals, sound, procedural generation, performance, and bugs. Story, quests and narrative unlocks are parked until the owner reopens them. See the current queue in `docs/V2_PLAN.md` §9; earlier milestone notes are history.
- Worldbuilding is active: improve the setting, cultures and physical traces of everyday life in `docs/WORLD.md`. This is distinct from plot and quests. Keep alternatives for the single monumental site labelled as proposals until the owner chooses a direction.
- For character changes, verify both travellers in motion and at the waterline, not just a still of one model. Use `tools/travellers.mjs` for matched poses, `tools/play.mjs` for real controls. The Blender export armature is rotated: strip root travel in **rig space**, never by assuming that the hips' local Y is up. Preserve the active asset provenance in `ASSETS.md`. Check ground contact against the skinned soles with `tools/footing.mjs`; a pose staged clear of the ground cannot validate footing.

## V2 build and presentation conventions

- Interface: serif type (the owner's Anthropic Serif, `src/claude-serif.woff2`; Georgia for titles but never for digits); dark `#141413` or ivory `#F0EEE6` backgrounds; Claude orange `#D97757` as the single accent; hairline rules; no rounded cards, pills, gradients or icon decoration.
- After visual changes, capture the standard views (`tools/shots.mjs`) and compare before and after. After performance-relevant changes, record frame rate in the real game loop (`tools/fps.mjs`) and the work per frame (`tools/load.mjs`: triangles and draw calls by part, which heat cannot distort); compare two builds with `tools/ab.mjs`. Never benchmark while the owner may be playing: both share the GPU.
- Downloading assets needs the owner's go-ahead per batch; record each in `ASSETS.md`.
- Commit small and often; run `npm test` first. Old versions live in git history, not in the folder.
- Rebuild `Ringworld.html` (`npm run build`) after changes: the owner plays that file, opened from disk. `tools/filecheck.mjs` opens it and plays.
- Survey flight (Space twice) and the number keys are development aids for looking over the map, not part of play.
- `captures/` is scratch for before/after comparisons: once a pass is committed, delete its captures (the owner asked to keep the folder small; nothing there is kept).

## Build and tools

- `npm run dev` for development (http://localhost:5173). `npm run build` writes one self-contained `Ringworld.html` (git-ignored; the temporary `dist/` is removed); it runs when opened from disk.
- `tools/` drives the installed Google Chrome, which gets the real Apple GPU even headless: `shots.mjs` (captures), `fps.mjs` (frame rate per view in the real loop at the owner's display density), `cost.mjs` (cost of each scene part), `filecheck.mjs` (opens the build from disk and plays). Headless and a visible window measured the same.
- Owner's machine: MacBook Air M4, 16 GB, 2560 × 1664, no fan (long runs throttle).

## Lessons that cost time

- Measure performance only in the real requestAnimationFrame loop. Three.js renders a scene pass at most once per animation frame, so calling render() many times in one task measures only post-processing; waiting for the GPU after every frame measures latency and low GPU clocks instead.
- Three.js data textures are not sRGB-decoded; decode photographs in the shader.
- Three.js WebGPU: shadow updates are per light (`light.shadow.autoUpdate/needsUpdate`); a shadow camera needs `updateProjectionMatrix()` after its bounds change; materials with a custom `positionNode` need `receivedShadowPositionNode`; inside a post pass the camera nodes refer to the pass's own camera.
- Run `npm test` before every commit (a constant change once went untested).
- Latch one-shot controls on keydown, consume them once in the simulation, ignore OS repeats, and clear them on blur. A press and release can both happen between frames.
- On Apple GPUs, timestamp queries per pass overlap; attribute time by the gaps between consecutive pass ends.
- WGSL: derivatives and implicit-LOD sampling must sit in uniform control flow; `target`, `meta` and `fn` are reserved words (also as attribute names); use an own `sstep` because `smoothstep` with reversed edges is undefined on some backends.
- A page opened from disk cannot load neighbouring files; everything the build needs must be inlined.
- Ridged noise combined with slope-based erosion needs a smooth absolute value, or heights jump along ridge crests.
- Level-of-detail distance must be the identical expression on CPU and GPU, or neighbouring tiles disagree.
- Screen-space derivatives of large or wrapped coordinates are garbage; derive filter widths from the precise coordinate.
- Pure metering overexposes daylight; cap exposure by whether the camera itself is sunlit.
- Stars must sit far below the daytime sky's radiance; night emissive averages near 0.05, or cities turn into glowing slabs.
- For laptop speakers keep less than about 60% of the energy below 150 Hz.
- The fanless laptop throttles within minutes of benchmarking; frame times drift by 2x. Judge cost by triangles per frame and by interleaved A/B, not by sequential runs.
- For distant scenery, cull the **curved** bounds of non-shadow-casting water against the actual camera, never against along-strip distance. The land overhead is kilometres away by road and can still be in the centre of a walking view. Check directly overhead as well as along the arch.
- Grids over the ring must divide 30 000 m exactly (a 32 m cell gave a fractional width and silently broke the lookup).
- Per-instance work belongs in a compute pass (`instancedArray`), not in every vertex: grass did its ground rules in all 42 vertices of each tuft.
- Compile shaders behind the title (`renderer.compileAsync`), or the first frames freeze.
- Strip coordinates (s, h, z) are not metric off the ground: a metre of s is (R − h) / R metres in the world, and near the axis the frame turns within a few metres. Lay out anything three-dimensional around a point (the camera boom) in world space.
- Per-instance geometry needs `InstancedBufferGeometry`; a varying of max(|x|, |z|) is useless (take the absolute values per pixel).
- To find what causes a visual flaw, switch parts off one at a time and look; guessing from photographs cost hours (the canyon-floor grid was an 18 m noise repeat).
- Check that an edit landed: a chained shell command (`a && b`) skips `b` when `a` fails, and a type check passes on unchanged code.
