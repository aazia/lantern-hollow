---
date: 2026-12-17
session: client
topic: Cook in the A menu
files: [docs/design/survival.md]
---
With backend2's #359 on main: within 3 m of the town's cooking fire (places.json kind "fire"), A offers "Cook {the
item}" for the first raw thing in your bag that cooks (`cookable`, content/rules/cooking.json), and sends
`act {type:'cook', slot}`. The server's `cooked` event shows as characters' line "You cook {the raw item} over the
fire: {what came off it}, hot and fresh." Refusals: rotten "That's gone rotten. Fire won't save it.", not cookable
"That won't cook."; anything else (e.g. no fire here) reads as the server sent it.
