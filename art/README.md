# Art workshop

This is a build-time workspace, independent of the game's survey, renderer and single-file release. [Review the six specimens](../docs/concepts/herbarium.jpg) and [the art questions](../docs/ART.md#herbarium-review) before promoting any asset.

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

**Source of truth:** `plants/botany.py` samples the branch hierarchy once. `plants/model.py` resolves its sockets on each simplified centreline and constructs the meshes. `plants/textures.py` draws the leaf sheet and a periodic bark surface. Edit these sources for reproducible variants. For hand edits, Save As outside `art/build/` first and record provenance. The build stages and tests a new set before replacing its own outputs. The local digest file protects modified deliverables, not a substitute for backups. Commit sources and one inspected plate, not generated libraries or the embedded viewer.

## Reuse the checks

- `npm run art:check` scans files under `src/assets` for byte duplicates. This is an inventory, **not** loaded game memory. Append `-- path/to/model.glb` to inspect a plain triangle GLB, optionally followed by a reference JSON. Geometry matches are leads: different UVs, animation or materials may be intentional.
- `npm run art:plants` also reopens the packed source, checks all cuts against [the baseline](plants/baseline.json), checks masks, normal maps and foliage in Chrome, and exercises the offline viewer. Invalid streams, missing cuts, non-decreasing face counts or a height change over 10% stop this build. More than 15% growth in tracked costs asks for review, not automatic simplification. Only replace a baseline after explaining a new cost.
- `npm test` runs synthetic corruption and reuse cases without Blender, then the game tests. The full Blender and Chrome checks are local. The RGBA estimate assumes four bytes per texel with mipmaps; it is neither measured GPU residency nor the size of compressed files.

Before distribution, select only approved cuts, share GPU resources per prototype and test a representative patch in motion. Count visible instances, passes, overdraw and shadow work at matched pixels. A cheap mesh is not necessarily a cheap forest. Do not use one detailed Tuft per ordinary patch of ground.
