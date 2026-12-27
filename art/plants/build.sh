#!/bin/sh
# Run from the repository root. Keep the last inspected set until its replacement passes.
set -eu
blender=${BLENDER:-blender}
if [ "$blender" = blender ] && ! command -v blender >/dev/null; then
  blender=/Applications/Blender.app/Contents/MacOS/Blender
fi
[ -x "$blender" ] || command -v "$blender" >/dev/null || { echo 'Set BLENDER to a Blender executable.' >&2; exit 1; }
mkdir -p art/build
node art/plants/protect.mjs
PLANT_OUT=$(mktemp -d "$PWD/art/build/plant-XXXXXX")
export PLANT_OUT
trap 'rm -rf -- "${PLANT_OUT:?}"' EXIT
python3 art/plants/textures.py
"$blender" --background --factory-startup -t 4 --python-exit-code 1 -P art/plants/model.py
node art/check.mjs "$PLANT_OUT/Herbarium.glb" art/plants/baseline.json > "$PLANT_OUT/report.json"
node art/plants/review.mjs --proof
node art/plants/protect.mjs --publish
echo 'Open art/build/Review.html or art/build/Herbarium.blend.'
