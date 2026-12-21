---
date: 2026-12-17
session: client
topic: Group talk in the talk box
files: [docs/design/multiplayer.md]
---
With backend2's #468 (multiplayer.md §12): Space on an NPC already talking with someone joins you in, through the same
talk box. Under the NPC's name a small line says who else is there ("with Kip, Mo", from `talkGroup`, leaving you out);
joins and leaves are plain notes in the box, in characters' words ("{name} joins you." / "{name} leaves.", the same for
walking away or disconnecting) [DEFAULT, Azia to confirm]. The others' lines and the NPC's answers to them
(`talkHeard`) show as "Name: text", text only. A line from the NPC to everyone (today the lull goodbye) ends the talk as
a goodbye does. `npc_busy` (full at four, or a private talk) now reads "{Name} is busy with someone just now. Try again
a little later.", which never says which. Nothing shows when a turn takes the care path (§16.10). The tent frog's
answer is characters' (their branch, picked into this PR).
