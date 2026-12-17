# The Forum board: Astra's model, lamp on the right as delivered

Azia: "just use the lamp on the right".

This supersedes the earlier call to keep the lamp on the reader's left and ask Astra to move it.

- The game uses Astra's Batch 3 Forum board as delivered. Her lamp hangs on the reader's right.
- The board stays where it was: content/world/places.json `forum-board`, by Palm Court, facing the end of its trail.
- It keeps the same solid circle (r 0.55), one lamp light and one glow, now at her lamp socket.
- Asking Astra for a fixed board is no longer needed.
- The model comes from assets/models/landmarks.glb (tools/assets/landmarks.mjs).
- src/world/board.ts falls back to tools/blender/board.py's board when that model isn't there, and under `?props=old`.
