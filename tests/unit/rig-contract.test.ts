// The rig contract (tools/blender/README.md): one small skeleton per body plan, written down in
// tools/blender/skeletons.json. Every built kit must match its plan's skeleton exactly (names and
// parents), clips may only move that skeleton's bones, and sockets and face bones may only name them.
// So a clip made for a plan plays on every model of that plan, and a stray one-off bone fails here.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PLANS } from '../../src/creatures/schema.js';

type Node = { name?: string; children?: number[]; skin?: number };
type Gltf = {
  nodes: Node[];
  skins?: { joints: number[] }[];
  animations?: { name?: string; channels: { target: { node?: number; path: string } }[] }[];
};
type Skeleton = { bones: Record<string, string | null> };

/** The JSON chunk of a .glb (no three.js needed). */
function readGlb(path: string): Gltf {
  const b = fs.readFileSync(path);
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8')) as Gltf;
}

const contract = JSON.parse(fs.readFileSync('tools/blender/skeletons.json', 'utf8')) as {
  plans: Record<string, Skeleton>;
};
const kits = fs
  .readdirSync('assets/src/models/creatures')
  .filter((f) => /^kit-[a-z]+\.glb$/.test(f))
  .map((f) => ({ plan: f.slice(4, -4), g: readGlb(`assets/src/models/creatures/${f}`) }));

describe('rig contract', () => {
  it('every kit has a skeleton in the contract, and every contract plan has a kit', () => {
    expect(kits.map((k) => k.plan).sort()).toEqual(Object.keys(contract.plans).sort());
  });

  for (const { plan, g } of kits) {
    describe(plan, () => {
      const want = contract.plans[plan]?.bones ?? {};
      const joints = new Set((g.skins ?? []).flatMap((s) => s.joints));
      const parent = new Map<number, number>();
      g.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
      const name = (i: number | undefined) => (i === undefined ? null : (g.nodes[i]?.name ?? null));

      it('one skeleton: every skin uses the same joints', () => {
        const sets = (g.skins ?? []).map((s) => [...s.joints].sort().join(','));
        expect(new Set(sets).size).toBe(1);
      });

      it("its bones and their parents are exactly the plan's", () => {
        const got: Record<string, string | null> = {};
        for (const j of joints) {
          const p = parent.get(j);
          got[name(j) ?? `#${j}`] = p !== undefined && joints.has(p) ? name(p) : null;
        }
        expect(got).toEqual(want);
      });

      it("clips move only the plan's bones", () => {
        const bad = (g.animations ?? []).flatMap((a) =>
          a.channels
            .filter((c) => c.target.node === undefined || !joints.has(c.target.node))
            .map((c) => `${a.name}: ${name(c.target.node)}.${c.target.path}`),
        );
        expect(bad).toEqual([]);
      });

      it("sockets and face bones name only the plan's bones", () => {
        const info = (PLANS as Record<string, { faceBones?: string[] }>)[plan];
        const raw = g.nodes.map((n) => (n as { extras?: { kit?: string } }).extras?.kit).find(Boolean);
        const data = JSON.parse(raw ?? '{}') as { sockets?: Record<string, { bone: string }> };
        const bones = new Set(Object.keys(want));
        const stray = [
          ...Object.entries(data.sockets ?? {})
            .filter(([, s]) => !bones.has(s.bone))
            .map(([k, s]) => `socket ${k}: ${s.bone}`),
          ...(info?.faceBones ?? []).filter((b) => !bones.has(b)).map((b) => `face bone ${b}`),
        ];
        expect(stray).toEqual([]);
      });
    });
  }
});
