---
date: 2026-12-21
session: client
topic: Astra's UI part 2: clock, minimap, objective card, what people say, shortcut pill
files: [src/ui/clock.ts, src/ui/lesson.ts, src/ui/theme.css]
---
- The clock is New York time with a sun from 6 am to 6 pm and a moon otherwise; the round minimap (north up, 42 m to the rim) sits under it, and clicking it or M opens the whole map.
- The minimap and the map pulse what the lesson `marker` points at (an NPC, a place id, or `home`); on the minimap a far target stays on the rim.
- The server's `lesson` card is drawn top left (title, **bold** and {key:X} as elements, move ticks, count, ✕ leaves the lessons); each `say` plays once in a leaf panel at the bottom, the frog with its portrait; the farewell stays until closed, then `dialogueClosed` is reported. V, M and I are reported on the current step.
- A → Offer (when someone within 3 m asked for what you carry) and A → Take mushrooms together (open per `requests.together`) send `offer` / `together`. `npcLines` show as that NPC speaking.
- The shortcut pill is bottom left and hides while someone is talking. The settings button is bottom right.
- Follow and lead errands need nothing new: they are the same wire errand the client already walks (it re-plans from where the NPC is, so the pose is continuous).
- NPCs on the minimap are initials on amber discs until there is portrait art for them.
