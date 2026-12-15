#!/bin/sh
# Rebuilds assets from source. Everything is described in assets/manifest.json and built by
# tools/assets/build.mjs (only what changed; pass ids or --force). Kept for muscle memory.
cd "$(dirname "$0")/.." && exec node tools/assets/build.mjs "$@"
