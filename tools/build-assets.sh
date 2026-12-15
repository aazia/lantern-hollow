#!/bin/sh
# Rebuilds every asset from source: paint textures -> build models in Blender -> compress for the game.
set -e
cd "$(dirname "$0")/.."
.venv/bin/python tools/paint/mushroom_tex.py assets/src/textures
blender -b -P tools/blender/mushroom.py -- assets/src/textures assets/src/models | grep EXPORTED
for f in assets/src/models/*.glb; do
  npx gltf-transform optimize "$f" "assets/models/$(basename "$f")" --compress meshopt --texture-compress webp --texture-size 1024 --simplify-ratio 0.35 --simplify-error 0.002 | tail -1
done
