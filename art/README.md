# Art workshop

This is a build-time workspace. Rebuilding studies alone does not change the game. [Review the six specimens](../docs/concepts/herbarium.jpg) and [the art questions](../docs/ART.md#herbarium-review) before promoting any asset.

## Reproduce the herbarium

From the repository root with the project's Node dependencies installed (`npm ci` on a fresh checkout), Python 3 with Pillow and NumPy, Blender (tested on 5.2.2) and desktop Chrome:

```sh
npm run art:plants
```

No terrain bake, web server or download of models is required. Set `BLENDER` to the executable if it is not on PATH or in the standard macOS app. The script runs one headless Blender job and one browser in sequence. Use an idle machine. Its working set includes a temporary candidate alongside the previous release. Do not run simultaneous builds.

| Local output in `art/build/` | Purpose |
| --- | --- |
| `Review.html` | Open from disk. Pick a plant, orbit, zoom and switch geometry without moving the eye. Reset reframes. The viewer redraws on changes. |
| `Herbarium.blend` | Editable, packed meshes. Use Material Preview. Only Walk is visible initially. Toggle Walk, Bank and Ridge separately. Each object is marked as an asset. |
| `Herbarium.glb` | Metric, Y up. Select **one** named node, e.g. Bower_0. All specimens and cuts share the origin; loading the library as a single scene superposes them. |
| `Field-guide.jpg` / `Cuts.jpg` | Increasing distance with changing geometry / fixed distance with changing geometry. Not game captures. |
| `report.json` | Geometry counts, primitive and instance counts, bounds, texture sizes and budget warnings. |

**Measured forks.** [Bower source and credit](../ASSETS.md#tree-reference-and-field-derivative--2026-12-15). The tracked `plants/fork.json` stores [parent index, fractional sample along parent, XYZ samples in millimetres]. A non-root path starts at its parent socket before those samples. Rebuilding uses this tiny table, not a download. Only to repeat the extraction: use the isolated mesh export in [trace.py](plants/trace.py) with Blender auto-execution disabled, then run the extractor with NumPy and SciPy and compare against the tracked paths.

**Source of truth:** `plants/botany.py` samples the branch hierarchy once. `plants/model.py` resolves its sockets on each simplified centreline and constructs the meshes. `plants/textures.py` draws the leaf sheet and a periodic bark surface. Edit these sources for reproducible variants. For hand edits, Save As outside `art/build/` first and record provenance. The build stages and tests a new set before replacing its own outputs. The local digest file protects modified deliverables, not a substitute for backups. Commit sources and one inspected plate, not generated libraries or the embedded viewer.

## Promote to the game

Only after review, from the same checkout as the workshop build:

```sh
npm run art:promote
npm test && npm run build
node tools/plant-review.mjs
ONLY=wood-hollow,thorn-fork,forest-floor-eye,ground-meadow-eye,cedar-shade node tools/walk-review.mjs captures/plant-walk Ringworld.html
MOVE=1 WARMUP_MS=6500 ONLY=wood-hollow,thorn-fork,forest-floor-eye,ground-meadow-eye,cedar-vale node tools/fps.mjs 6 Ringworld.html
```

`field.py` exports all three cuts from the Blender mesh construction. Promotion checks the local digests, separates the leaf sheet into eight native 512 × 512 layers (including the lobed leaf) and rebuilds the crown projections. Review and commit `plants.bin`, `sprays.png` and `branching.png` together under `src/assets/surfaces/`. Building the game from those files needs no Blender installation. Never promote the review scene, embedded viewer or packed library into the game. Pass a scratch output directory as the first argument to plant-review for ground, ascent and overhead captures.

## Reuse the checks

- `npm run art:check` scans files under `src/assets` for byte duplicates. This is an inventory, **not** loaded game memory. Append `-- path/to/model.glb` to inspect a plain triangle GLB, optionally followed by a reference JSON. Geometry matches are leads: different UVs, animation or materials may be intentional.
- `npm run art:plants` also reopens the packed source, checks all cuts against [the baseline](plants/baseline.json), checks masks, normal maps and foliage in Chrome, and exercises the offline viewer. Invalid streams, missing cuts, non-decreasing face counts or a height change over 10% stop this build. More than 15% growth in tracked costs asks for review, not automatic simplification. Only replace a baseline after explaining a new cost.
- `npm test` runs synthetic corruption and reuse cases without Blender, then the game tests. The full Blender and Chrome checks are local. The RGBA estimate assumes four bytes per texel with mipmaps; it is neither measured GPU residency nor the size of compressed files.

Before distribution, select only approved cuts, share GPU resources per prototype and test a representative patch in motion. Count visible instances, passes, overdraw and shadow work at matched pixels. A cheap mesh is not necessarily a cheap forest. Do not use one detailed Tuft per ordinary patch of ground.
