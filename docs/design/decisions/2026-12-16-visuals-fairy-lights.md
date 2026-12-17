Fairy lights hang between neighbouring giant mushrooms (Azia; the PM approved the plan). We built our own code and used Astra's helper only as a reading reference.

- **Where:** tools/world/fairy-lights.ts picks the strands from the built world and writes content/world/fairy-lights.json.
  - Each strand joins the facing rim hooks (light_hook_00..07) of two giants 8–28 m apart, sagging 12% of its length.
  - The `count` strands nearest the dance ground, the market and the arrival win (6 for now). A giant carries at most two strands, never two on one hook.
  - Run the tool again after the giants change. The counts, places and clearances live in the json.
- **Clearances:** every bulb hangs at least 4 m above the ground, and at least 6 m over trails, bridges and places. The cord keeps 0.8 m off every other cap, and stays clear of every other giant's stem and every tree trunk.
  - The canopy walk isn't defined yet; the tool gets that check when paths PR 2 lands.
- **Look:**
  - warm amber and honey bulbs, with a pale teal one now and then;
  - short and long drops on a thin dark cord;
  - a slow twinkle, held steady with reduced motion;
  - a few of the world's warm glow points under each strand, and no real lights.

  The hollow has no daytime look yet, so the lights are always on. When it gets one, they dim by day.
- **Cost:** all strands share three draw calls (one merged cord, one instanced set of drops, one instanced set of bulbs). Frame time is unchanged at High and Low.
- **Rollback:** `?fairylights=off` shows none. Old giants (`?giants=old`) have no hooks, so they show none either.
