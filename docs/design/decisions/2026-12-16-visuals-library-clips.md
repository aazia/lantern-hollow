---
date: 2026-12-16
session: visuals
topic: Ten people clips from Quaternius' animation library, baked offline
files: [tools/blender/retarget.py, tools/blender/clips/ual-biped.json, tools/blender/plans/biped.py, tools/blender/lh/rig.py]
---
- The biped kit gains ten clips retargeted from the Universal Animation Library (Quaternius, CC0, in CREDITS.md):
  sit_enter, sit_exit, sit_talk, interact, pick_up, kneel_fix, swim, swim_idle, torch_idle, crouch_walk. Nothing plays
  them yet; client and characters wire them in.
- They are baked offline into tools/blender/clips/ual-biped.json (world turns from rest per bone and frame), so the kit
  builds without the library, and the download is deleted. The spine, chest and neck keep 70–80% of the library's lean.
- Library clips keep their own length (lh.rig honours fn.frames); our clips stay one 25-frame loop, unchanged.
- Our walk, idle, sit, talk and crouch are unchanged. The library's sit, talk and crouch are baked alongside for Azia
  to compare (contact sheet docs/contact-sheets/clips/); switching one is a one-line change in plans/biped.py.
