# Memorial trees grow through four stages

Astra's memorial trees (Batch 6, made by Azia with Astra) come as four models per kin: seedling, sapling, young and
mature.

- **Choosing the model:** `memorialStage(growth)` in src/sim/memorial.ts picks the stage at her thresholds: seedling
  below 0.20, sapling below 0.45, young below 0.75, then mature.
- **Timing:** with the server's growth (0.08 → 1 over 28 days), the stage changes on days 3.65, 11.26 and 20.39.
- **Within a stage:** `memorialStageGrow(growth)` runs 0 → 1, for the model's own growing inside the stage.
- **Who uses it:** the client and tests now. The server will too if it ever needs the stage, for example for a line
  about "the sapling where Kip fell".
- **This replaces** the three-stage proposal (with 0.35 and 0.7) that backend1 had agreed.
