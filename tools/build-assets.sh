#!/bin/sh
# Rebuilds every asset from source: paint textures -> build models in Blender -> compress for the game.
set -e
cd "$(dirname "$0")/.."
.venv/bin/python tools/paint/mushroom_tex.py assets/src/textures
blender -b -P tools/blender/mushroom.py -- assets/src/textures assets/src/models | grep EXPORTED
blender -b -P tools/blender/groundcover.py -- assets/src/models | grep EXPORTED
blender -b -P tools/blender/reef.py -- assets/src/models | grep EXPORTED
# creature designs (contact sheet stage: not used by the game yet)
.venv/bin/python tools/paint/creature_tex.py assets/src/textures/creatures
for c in tools/blender/creatures/*.py; do
  blender -b -P "$c" -- assets/src/models/creatures assets/src/textures/creatures | grep EXPORTED
done
blender -b -P tools/blender/creatures.py -- assets/src/models | grep EXPORTED
# kits are already low-poly: compress, don't simplify or merge (the game looks meshes up by name)
for k in groundcover reef; do
  npx gltf-transform optimize assets/src/models/$k.glb assets/models/$k.glb --compress meshopt --simplify false --join false --palette false --instance false | tail -1
done
for f in assets/src/models/giant-*.glb; do
  npx gltf-transform optimize "$f" "assets/models/$(basename "$f")" --compress meshopt --texture-compress webp --texture-size 1024 --simplify-ratio 0.35 --simplify-error 0.002 | tail -1
done
