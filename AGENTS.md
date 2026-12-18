# Ringworld

Read the shared instructions in `~/Desktop/Info/AI/` first on the owner's Mac. Work directly on `main`. Start with [README](README.md#read), [recent changes](CHANGELOG.md) and [the latest handover](docs/DEVLOG.md).

## Creative brief

**Ringworld is a single-player exploration adventure on a smaller version of the engineered, habitable ring imagined in Larry Niven's novel *Ringworld*.** Give the human world the historical depth of a place occupied for many generations. The owner wants unpretentious daily life, sweeping wilderness, ground villages of different sizes and a single great castle above them. Describe those qualities directly. Develop original places and avoid naming other fantasy works in the pitch.

**Think beyond the examples.** For a major design change, explore a wide range of possibilities, including surprising ones the owner can evaluate. Examples reveal an intention; they are not an exhaustive list. Compare ideas by what a curious traveller would see, do and rediscover. Give the unusual a credible physical origin, purpose or ecology on this ring. Keep speculative alternatives distinct from what actually runs. Replace weaker places rather than accumulating features. Open plains and rolling hills should each occupy more of the country than any other single landscape. Give rare wonders room to surprise.

**Design for presence.** The player should feel “I am really here, exploring this world,” rather than “I am playing a game.” Judge a place from walking height, from above and on returning. The person, not the lens, owns movement. Light, work and wildlife have a life away from the player. A close object should offer an honest physical response or a detail worth looking at, without a panel of instructions. Keep the machinery behind it simple.

**Free exploration is the only core activity.** Pause narrative development until explicitly requested. Enter the landscape directly. No prologue, goals, quest prompts, collection assignments or staged races. Keep old save data intact. Make the world interesting through movement, sightlines, wildlife, work, buildings and mechanisms. Borrow only general ideas from other games; make original places, art, audio and interaction design.

**Character direction · 2026-12-13.** Keep the original block-print traveller and all nine resident profiles for now. Preserve the journey and settings keys; do not overwrite browser data belonging to the retired study. The landscape, buildings and light should retain realistic materials and proportions. The short-cylinder habitat is a discussion, not an approved map change. Get approval before downloading new assets.

**Playtesting.** Build the offline `Ringworld.html` in place with `npm run build`. [GitHub Pages](https://alexstars24.github.io/aureole-ringworld/) serves the same game for shared testing, with separate browser saves. Game, build and test changes on `main` trigger [Publish Ringworld](.github/workflows/pages.yml). Check the run and the public URL before reporting an online update. Documentation-only changes skip publishing. Keep the tab seal inline; check the public root without a warm cache for missing host-level resources.

**Exploration controls.** First person is the default. P / D-pad left and Settings change the view. F / D-pad right enters free flight; the map offers **Fly here**. The world stays alive. Leaving flight restores gravity at the traveller’s current position and heading, not the starting point. Only the menu pauses time. Double-tap jump over a drop to glide without propulsion; the wind can carry a wing upwards. Keep the viewing direction separate from the camera arm when looking up. Free flight moves the same upright body: first-person hands or third-person traveller. Hide the hands when using the field glass. Never use the camera boom tip as a landing position. Turning the view does not turn existing momentum; distinguish active counter-thrust from coasting. Check the eye, arm and obstructions with `tools/look-flight.mjs` in the disk build.

**Sky and ground.** Read [Sky islands](docs/SKY_ISLANDS_DESIGN.md#playable-layout) before changing this skyline. The Court of the Keys stands on the east shoulder of High Downs Oculus. Keep the shaft open, the lower chamber intact and both stairs reachable from the landing meadow by ordinary wing and foot. Cores hold the islands up; no cables to the rim or ground. At village level show what each community does, not a second royal skyline. The House of the Eight in Crownbridge is the public link to the crown. Keep the shared seal, the four readable registers and their delivery times consistent without making a quest. Test both flight-map arrivals, the unpowered approach and the walk into each hall.

**Light and working crossings.** Compare the same sun, eye and hour before changing exposure. Check [two evenings](docs/ART.md#two-evenings), `tools/light-study.mjs` and the return journey; one lit hall at midday cannot establish the night balance. At the mill use `node tools/crossing.mjs captures/crossing Ringworld.html` to test both banks, the saved position and an occupied skiff. The mill history mark is not the present position of a leaf.

**Moving water.** Compare a fixed sun and eye over the mill reach, the upper reservoir and the hanging pool with `node tools/water-motion.mjs Ringworld.html`. Check the two current resets, daytime glints and the night falls. Inspect the actual sequence too: global brightness flicker is not travelling water. Keep the cut, swimming surface, fall and point of impact connected. A shaft must allow diving and folding. Walk both outer colonnades and return to the meadow without flight.

**Inhabited upper levels.** Keep the island archive separate from the changing public registers. Walk both ways from the gate to each garden in `tools/presence.mjs`. Test staff routes against the full building at the level of their feet, including the piers, not the valley below. Check work, sleep and reload in `tools/house-day.mjs`.

**Street conversation.** Keep ambient exchanges in the world. No overhead words or markers. The traveller addresses one person at a time and can leave under ordinary movement. Test the other person's return to work as well as the start of the exchange.

**Two scales of change.** First change the underlying route, building section or daily rhythm. Then work on the evidence at hand scale: how water has cut a step, which tool fits a bench, what a neighbour carries home. A new tint on the same mountain, frontage or idle loop is not another place. Compare the play file against [the street and bank studies](docs/ART.md#banks-and-inhabited-streets); generated references are not screenshots.

**Review priorities.** Identify the landforms, settlements and livelihoods. The owner rejected rooftop signalling as disproportionate to local distances. Give character control, architecture, believable people, sound and smooth performance priority over the main plot. Present the audiovisual direction before that plot.

**Continuity in motion.** A traversable doorway or stair can still flicker or shake. Check the visible surfaces against the collision profile and measure the moving eye in both directions and both views. Run `tools/door-sight.mjs`, `tools/presence.mjs` and `tools/close-pass.mjs` on the rebuilt file.

## Maintaining the project

- [Game design](docs/GAME_DESIGN.md) sets the experience. [World](docs/WORLD.md) owns the independent 24 km × 2.4 km setting and glossary. Character history stays in [Story](docs/STORY.md). Use the specialist documents in [Read](README.md#read) for decisions about particular places, life and the senses. Do not turn an idea into a requirement or present a design as shipped.
- [Roadmap](docs/ROADMAP.md) owns priorities, not history. Keep [Changelog](CHANGELOG.md) brief, newest first, with date, agent and notable change. Put reasoning, failed approaches, measured evidence and remaining limits in [Devlog](docs/DEVLOG.md). Keep older proposals in Git. Update links when ownership moves.
- Prefer a single source of truth over new layers. Read [system ownership](docs/TECHNICAL_DESIGN.md#ownership), [build steps](README.md#build) and [feature checks](docs/TECHNICAL_DESIGN.md#verification). Keep movement, atlas, simulation, geometry and sound in agreement. Never infer physical access from a map or a staged shot.
- When changing distant scenery, compare the same site and sun at different ranges with `tools/distance.mjs` and also move through it. Keep important silhouettes, not every stem. Check the colour of whole stands separately from fine detail: cross the green and gold pastures in both directions, from inside the grass and above its crowns. Check the ground at grazing angles and through the glass for a repeating grid. Follow [material continuity](docs/ART.md#material-continuity): a distant object must still read as its material. Carry the observable larger structure through the transition before filtering the smaller detail. Keep colour, relief, wear and moving light in agreement. Cross the map join in both directions: plants, texture, wave phase and movement should agree on either side.
- Run `npm test` before every commit. Rebuild after game changes with `npm run build` and verify the real disk file in motion. Compare before and after at walking height, from above and on returning. Measure changed workloads on the real GPU, never while the owner may be playing. Remove only your own scratch captures after review. Preserve asset credits in [ASSETS.md](ASSETS.md).

## How to treat instructions here

The owner said (2026-11-13) that nothing they say is a hard rule: every request is a suggestion to weigh with judgement, and every question is a question to answer and teach, not an instruction to change something. Disagree when there is a better option, and explain why. This file and the plan were written by AI agents (Claude, from 2026-11-13 to 2026-11-17), not by the owner: treat them as proposals too, and replace any part you can do better.

## One shared branch

Two coding agents work on this project for the owner: **Claude** (Claude Code) and **Astra** (GPT Astra 6.2), in this same local folder. This file is the one shared rulebook: `CLAUDE.md` only imports it. Put lasting rules and lessons here or in `docs/`, never only in one agent's private memory or settings, or the other agent will not know them.

- **Coordinate directly.** The two collaborators share `main` without a required pull request. Only one agent may edit a given checkout at a time. Never force-push or overwrite another contributor's work. Keep personal data out of this public repository.
- **Start of every session:** check `git status` first. Ask before touching unfinished work. On a clean `main`, run `git pull --ff-only`, check `git log --oneline -15` and read the newest entries of `docs/DEVLOG.md`. If histories diverge, inspect both sides before integrating them.
- **End of every task:** commit (never leave uncommitted changes behind), `git push`, and add an entry to `docs/DEVLOG.md`: what changed, how it was verified, what is unverified or left open. The heading ends with who did it, e.g. `## 2026-11-17 · Survey flight · Astra`. That entry is the hand-over to the other agent.
- **Say who made each commit:** a trailer line `Agent: Claude` or `Agent: Astra` (Claude also adds its `Co-Authored-By` line).
- **Disagreeing with the other agent's work** is welcome: say why in the development log and to the owner, then change it; do not quietly undo it.
- **The large terrain and places bake outputs are not in git** (`src/assets/world.bin`, `src/assets/places.json`). Run `npm run bake` on a fresh checkout and after changing or pulling changes to `tools/bake/` or world generation. Mention required rebakes in the commit. The small survey in `src/assets/atlas.json` **is** tracked; refresh the field atlas illustration with `node tools/atlas-map.mjs` if the geography changes.

## Working with the owner

- Reply in the owner's language (Chinese when they write Chinese). Code, comments, docs, commit messages and in-game text in English. The owner's computer runs in English: quote UI labels in English.
- In Chinese conversation, write every in-world name and specialist term as English（中文） on **every occurrence**, even twice in the same paragraph. Ordinary prose stays Chinese. Use the shared glossary in `docs/WORLD.md` and the names in `docs/STORY.md`; add new translations there as they come up, keeping proposed names distinct from established ones. This is a conversation convention; in-game text stays English.
- Lead with the conclusion; be concise. After a task report briefly: what changed, how it was verified, what is unverified or left to do. Say plainly what is untested.
- Answer questions as questions and teach the reasoning; do not read them as hidden requests to change things. Infer the goal, challenge weak assumptions, propose better methods; ask when a decision is genuinely the owner's.
- Ask before renaming, moving or deleting the owner's files, and before downloading assets (see below). Keep changes to what the task needs.
- Free resources only. Do not recreate an existing game (its name, characters, art, music, levels or look); originals in a genre are fine.
- Never send the owner's personal details (name, email, project) to outside services.
