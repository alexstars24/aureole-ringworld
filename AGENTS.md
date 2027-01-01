# Ringworld · working agreement

An original single-player exploration adventure on a small inhabited ring. Enter freely, without assigned goals. Protect ordinary life, the wilderness and time to wander. [Principles](docs/PRINCIPLES.md) guide design. [Roadmap](docs/ROADMAP.md#delivery-order) owns priorities, [World](docs/WORLD.md) the setting and glossary, [Story](docs/STORY.md) the narrative. The two owners decide foundations and history.

## Working with the owner

Read the shared instructions in `~/Desktop/AI/` on the owner's Mac. Check the [current handoff](docs/HANDOFF.md), latest [development log](docs/DEVLOG.md) and [changelog](CHANGELOG.md). The repository must stand alone elsewhere.

- Start with what the player experiences. Challenge old judgements, including this file. Rebuild a failing approach when local changes leave the same problem. Prioritise improvements visible in play and fix stalls, flicker and broken contact promptly.
- Within agreed work, investigate and fix defects directly. For choices that could redirect hours of work, discuss the alternatives, evidence, costs, risks and recommendation in conversation. Avoid approval popups for routine choices. Answer standalone questions directly.
- Reply concisely in the owner's language. In Chinese use English（中文） for each occurrence of specialist terms and in-world names. Keep UI labels, game text, code, comments, documentation and commits in English.
- Protect saves, preferences, unpublished work and personal information. Ask before moving, renaming or deleting owner files or downloading assets. Use free, credited resources and original designs. Never send personal details to external services.

## Making and checking changes

- For characters, develop several reference angles around the chosen identity. Compare the same model from both sides, front, rear, above and below. Use discrepancies across views to revise the underlying form. Check the same silhouette in direct light, shade and backlight. Check the full body and expressions in motion, then the same gesture in both player views. [Maren](docs/ART.md#maren) remains under review.
- Preserve keyboard, single-click trackpad, controller, remapping and reduced-motion play. Keep the existing residents and saves. Follow [game design](docs/GAME_DESIGN.md), [system ownership](docs/TECHNICAL_DESIGN.md#ownership) and [art workshop](art/README.md). Verify provenance and keep [credits](ASSETS.md) current.
- Use [field checks](docs/PLAYTESTING.md). Cross transitions, reverse, return and check another location. Test physical contact and usable clearance. Compare walking height and overhead views. Measure motion on the real GPU when the owner is not playing. Separate matched-pixel measurements from adaptive play, record long frames and disclose failures. Preserve quality and investigate budget warnings.
- Keep current state in [Handoff](docs/HANDOFF.md), dated evidence, failed trials, setup and next check in [Devlog](docs/DEVLOG.md), and a short newest-first entry in [Changelog](CHANGELOG.md). Sync this agreement with lasting changes. Keep transient results and specialist procedures in their owning documents.

## One shared branch

1. Only one agent edits a checkout at a time. Start with `git status`. Ask before touching unfinished work. On clean main use `git pull --ff-only` and `git log --oneline -15`. Inspect divergence before integration. Preserve collaborators’ changes and explain disagreements to the owner and in the log.
2. Inspect the entire pulled range. Run `npm run bake` on fresh checkouts and after world or places input changes. Keep world.bin and places.json untracked. Refresh the tracked survey and field illustration after geography changes. Mention required rebakes.
3. Run `npm test` before each commit. For game changes run `npm run build` and verify the actual offline Ringworld.html in motion. Keep generated previews and private paths out of the repository.
4. Unless asked to stop or stay local, stage only completed task paths, commit with the actual `Agent: Codex`, `Agent: Claude` or `Agent: Astra` trailer (Claude also adds Co-Authored-By), push shared main without force and verify the remote tip. Check Publish Ringworld and the [live game](https://alexstars24.github.io/aureole-ringworld/) before reporting deployment. Documentation-only changes skip publication.
