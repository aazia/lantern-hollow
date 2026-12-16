# Relationship tells for the six founders (characters)

Azia decided relationship values are never shown to players (PM's #161). Each founder now
shows where you stand through behaviour instead: a table of tells per band in
`specs/relationship-tells.md`, generated from `content/cast/tells/<npc>.json` so the
prompt builder can use it.

- Bands follow the existing unlock thresholds: stranger under 20, acquaintance 20–39,
  friend 40–59, close 60–99, known at 100. [DEFAULT, Azia to confirm]
- Each band lists greetings, body language, topics, invitations and manners. Tells marked to
  leak early may appear now and then before the threshold, so the change feels gradual.
- Each founder also has two "cooled" states, distinct from a stranger: neglect (decayed from
  not visiting) and slight (a recent hurt). For example, Hank goes quiet and waits, Simone
  goes flawlessly charming and closed, and Bernardo slants a small Forum item.
- Tells are behaviour for the prompt, not lines said word for word, and never reveal
  secrets.
- The frog's friendship answer already fits, and no doc implies a visible meter.
