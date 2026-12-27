# Ringworld · working agreement

Read the shared instructions in `~/Desktop/AI/` on the owner's Mac. The repository alone must suffice elsewhere. Start with **One shared branch** below, then read the [latest handoff](docs/DEVLOG.md), [active milestone](docs/ROADMAP.md#now--the-playable-world) and [recent changes](CHANGELOG.md). [README](README.md#read) indexes the specialist documents.

## What are we making?

An original single-player exploration adventure on a small engineered, inhabited ring. Ordinary work in settlements of different sizes, extensive wilderness and one great court above them. Give open plains and rolling hills more room each than any other single landscape. Keep a sense of generations passing. Describe the world on its own terms, without pitching it through other franchises.

Use [What makes this world worth exploring?](docs/PRINCIPLES.md) to judge a proposal. **What can a traveller notice here, act on, remember and recognise from somewhere else?** Test whether it is worth making the trip as well as whether the trip works. Protect quiet intervals and the freedom to do nothing. A place should still make sense if nobody visits.

## How to interpret a request

- Separate the **experience reported**, the **suggested remedy** and the **authority to act**. Take the report seriously even if the diagnosis is wrong. A comparison suggests an effect to investigate, not a specification to copy. Frequency of mention is not a design vote.
- Discuss first unless asked to implement. A question, an attractive proposal or a collaborator's draft does not authorise edits, downloads or publication. Respect explicit limits and stopping points. Within authorised work, independently look for omissions, counterexamples and simpler alternatives. Explain material disagreements and bring decisions about scope or identity back to the owners.
- Test your own default too. Name the strongest alternative, the cost of the choice and what would change your mind. A previous agent's solution is evidence of a decision, not proof it still works. Correct the owning document when a decision changes; do not turn each example into a permanent rule.

**Realism is the target within a playable frame budget.** Optimise how a real effect is represented, not whether a defect is acceptable. A visible solid that can be crossed, unintended overlaps between models, missing clearance and conspicuously flat or repeating surfaces are defects. Test all four. Preserve geometry where motion reveals depth. When small forms merge, preserve what they collectively hide, reveal and do in the light. Judge the inhabited view in motion, not the substrate in isolation. Test both sides of a contact change: a member should stop the body, and the space next to it must still admit the intended movement. Pair a geometry sweep with the actual controller, including angled entries. Count samples separately from distinct defects. See [the pasture comparison](docs/ART.md#pasture-across-distance) and [field checks](docs/PLAYTESTING.md).

## What is currently agreed?

- [Free exploration](docs/GAME_DESIGN.md#free-exploration) is the core. Enter directly. No prologue, assigned goals, quests, collection chores, staged races or rooftop signalling. Preserve the block-print traveller, nine resident profiles and existing saves and settings, including the retired study's separate data.
- Keep keyboard and single-click Mac trackpad play viable without Ctrl, secondary or middle click. Preserve remapping, controller access and reduced motion. Leave the current grapple alone. Respect [playable controls](README.md#play); test the body, not just the lens.
- [Playable defects](docs/ROADMAP.md#now--the-playable-world) precede expansion, new core art and the wider underground network. Measure performance throughout. Keep physical sound working; [score production](docs/AUDIO.md#score) is paused. Discuss performance examples and rights before new samples, models or variants.
- [World](docs/WORLD.md#setting-review) owns the provisional 24 km × 2.4 km setting and glossary. Keep working names. The two authors choose the foundations and write the history together. Separate events, records, beliefs and [alternatives](docs/WORLD.md#questions-for-the-authors). No short-cylinder conversion. [Story](docs/STORY.md) is on hold. The [maintenance machines](docs/ROADMAP.md#ark-maintenance-machines--collaborator-proposal-on-hold) need a restart and design selection before modelling; no test yard or combat work.

**Test the transition, not just the endpoints.** For cover, contact or distance changes, use the [moving survey](docs/ART.md#motion-and-ground-contact). Cross the old and new cut, look back, rise and descend; keep an unrelated control. A repeatable pop can pass an identical-eye return test. Use the normal controller as well as the staged camera for a physical crossing.

**Land use is not a distance setting.** Read [the planting contract](docs/TECHNICAL_DESIGN.md#ownership) before changing vegetation. Compare the same walk through tended ground, its boundary and open country, then retreat. Preserve low cover where people cut the grass, not a bare patch or taller grass as a substitute for density. Compare uncovered slopes both across the horizon and from above. A profile that disappears from one direction is not volume. Check both the collision and the space that must remain usable.

**Water across distance.** A shelf must be legible to a diver without every grain reading as dry land to someone on the bank. Compare [approaches and overhead exposures](docs/ART.md#moving-water) at fixed time, then move. Preserve draft and wet margins in the bake. Rebuild from `0d56765` with `npm run bake` and `npm run build`. Use `tools/water-{motion,entry,visibility}.mjs` and the cascade landing in `tools/scenery-review.mjs`. Check [the matched land and water views](docs/ART.md#field-comparisons).

**One surface, two elevations.** Finish drainage and preserve the plain before cutting underground. Use the folded land grid for the upper grade. An opening must have a lower surface. Inspect both portals at eye level, not just the hill from above. Rebuild changed ground plates with `node tools/bake/fabrics.ts` and keep the generated assets with their source.

**Passage follows construction.** Soft brush grows low from overlapping basal sprays. No bark, trunk collider or invisible obstacle. Check hand-placed groups and procedural stands alike, especially where the ground has more than one level. Keep the planting envelope separate from movement. Preserve actual trunks, including thin leaders. Test an unobstructed walk through brush as well as positive contacts on trunks, rock and masonry.

## Working cycle

1. **Find the failure and its reach.** Trace the journey before, during and after it. Check a different place using the same rule and a place that should behave differently. Look for whole classes of mistakes, including lost access, false barriers, confusing recovery and work done twice. Triage by consequences; keep a reproducer if a low-impact case stalls wider review.
2. **Choose the smallest convincing change.** Read [system ownership](docs/TECHNICAL_DESIGN.md#ownership). Seek independent references and [production methods](docs/ART.md#from-observation-to-a-playable-place) when useful. Share causes across geometry, motion, sound, light and saves. Replace a failing generator rather than burying it under exceptions. Keep a reliable system when a local correction suffices. Try one inhabited place before a rollout.
3. **Try to break it.** Use the relevant [field checks](docs/PLAYTESTING.md) and [feature tests](docs/TECHNICAL_DESIGN.md#verification). Compare approaches, reversals, returns and an unrelated control. Batch routes; review compact comparisons first. Profile startup, streaming, simulation, memory, rendering and audio before adding work. Remove needless work before caching it. Distinguish a measured change from an aesthetic judgement or a player's experience.
4. **Leave a usable handoff.** [Roadmap](docs/ROADMAP.md) owns priorities, not lore. Archive agreed stages once as [numbered briefs](docs/plans/01-presence.md), without later results. Keep lasting decisions in the relevant tracked documents, not private chats. Update this agreement, the brief newest-first [changelog](CHANGELOG.md) and [development log](docs/DEVLOG.md) for meaningful changes. Include date, actual agent, setup from the previous revision, decisions, failed trials, evidence, limits and a specific next check. Keep links current.

## One shared branch

Both collaborators may use different agents and separate checkouts. This file is the one shared rulebook: `CLAUDE.md` only imports it. Put lasting rules and lessons here or in `docs/`, never only in one agent's private memory or settings, or the other agent will not know them.

- **Coordinate directly.** The two collaborators share `main` without a required pull request. Only one agent may edit a given checkout at a time. Never force-push or overwrite another contributor's work. Keep personal data out of this public repository.
- **Start of every session:** check `git status` first. Ask before touching unfinished work. On a clean `main`, run `git pull --ff-only`, check `git log --oneline -15` and read the newest entries of `docs/DEVLOG.md`. If histories diverge, inspect both sides before integrating them. Check the entire pulled range for bake inputs, not only its last commit.
- **Finish authorised edits:** unless asked to stop earlier or keep work local, stage only the task's paths, commit, push to shared main and verify the remote tip. Do not commit or publish discussion, unfinished experiments or unrelated changes.
- **Say who made each commit:** a trailer line naming the actual agent, e.g. `Agent: Codex`, `Agent: Claude` or `Agent: Astra` (Claude also adds its `Co-Authored-By` line).
- **Disagreeing with the other agent's work** is welcome: say why in the development log and to the owner, then change it; do not quietly undo it.
- **The large terrain and places bake outputs are not in git** (`src/assets/world.bin`, `src/assets/places.json`). Run `npm run bake` on a fresh checkout and after changing or pulling changes to `tools/bake/` or world generation. Mention required rebakes in the commit. The small survey in `src/assets/atlas.json` **is** tracked; refresh the field atlas illustration with `node tools/atlas-map.mjs` if the geography changes.
- Run `npm test` before every commit. Rebuild after game changes with `npm run build` and verify the real disk file in motion. Compare before and after at walking height, from above and on returning. Measure changed workloads on the real GPU, never while the owner may be playing. Remove only your own scratch captures after review. Preserve asset credits in [ASSETS.md](ASSETS.md).

**Performance gate.** Report adaptive play and fixed-pixel comparisons separately. A short moving survey finds suspects; retest individual misses with a longer warm-up and the same route before drawing conclusions. Track actual scale, p95 and long frames, not a median alone. Preserve visibility and edge stability while reducing work.

**Playtesting.** Build the offline `Ringworld.html` in place with `npm run build`. [GitHub Pages](https://alexstars24.github.io/aureole-ringworld/) serves the same game for shared testing, with separate browser saves. Game, build and test changes on `main` trigger [Publish Ringworld](.github/workflows/pages.yml). Check the run and the public URL before reporting an online update. Documentation-only changes skip publishing. Keep the tab seal inline; check the public root without a warm cache for missing host-level resources.

## Working with the owner

- Reply in the owner's language (Chinese when they write Chinese). Code, comments, docs, commit messages and in-game text in English. The owner's computer runs in English: quote UI labels in English.
- In Chinese conversation, write every in-world name and specialist term as English（中文） on **every occurrence**, even twice in the same paragraph. Ordinary prose stays Chinese. Use the shared glossary in `docs/WORLD.md` and the names in `docs/STORY.md`; add new translations there as they come up, keeping proposed names distinct from established ones. This is a conversation convention; in-game text stays English.
- Lead with the conclusion; be concise. After a task report briefly: what changed, how it was verified, what is unverified or left to do. Say plainly what is untested.
- Answer questions as questions and teach the reasoning; do not read them as hidden requests to change things. Infer the goal, challenge weak assumptions, propose better methods; ask when a decision is genuinely the owner's.
- Ask before renaming, moving or deleting the owner's files, and before downloading assets (see below). Keep changes to what the task needs.
- Free resources only. Do not recreate an existing game (its name, characters, art, music, levels or look); originals in a genre are fine.
- Never send the owner's personal details (name, email, project) to outside services.
