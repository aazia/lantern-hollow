// Wing parts with their own look (PM, after client's #429): Lune's dusky moth wings and Augie's smoked glass
// (docs/design/character-sheets/lune.md, augie.md). A wing part's colour, edge, ring and lead win over the palette's;
// opacity < 1 is glassy; fold lays it down the back; spots: false drops its glowing eyespots.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';
import { sanitizeGenome } from '../../src/creatures/schema.js';
import { wingMaterial } from '../../src/assembly/materials.js';

const preset = (id: string) => JSON.parse(fs.readFileSync(`content/creatures/${id}.json`, 'utf8'));
const wingOf = (g: { parts: { type: string }[] }) =>
  g.parts.find((p) => p.type.startsWith('wings.')) as Record<string, unknown>;
/** The colours a wing material paints with (its shader's uniforms). */
function uniforms(m: THREE.Material): Record<string, string> {
  const s = {
    uniforms: {} as Record<string, { value: unknown }>,
    fragmentShader: '#include <common>\n#include <map_fragment>',
    vertexShader: '#include <common>',
  };
  m.onBeforeCompile(
    s as unknown as THREE.WebGLProgramParametersWithUniforms,
    undefined as unknown as THREE.WebGLRenderer,
  );
  return Object.fromEntries(
    Object.entries(s.uniforms).flatMap(([k, u]) =>
      u.value instanceof THREE.Color ? [[k, '#' + u.value.getHexString()]] : [],
    ),
  );
}

describe('wing parts with their own look', () => {
  it("keeps a wing's colours, opacity, fold and spots, clamped; other parts get none of them", () => {
    const g = sanitizeGenome({
      ...preset('lune'),
      parts: [
        {
          type: 'wings.fae',
          socket: 'wing',
          colour: '#b8a888',
          edge: '#efe0c0',
          ring: '#6a5a7a',
          lead: 'nope',
          opacity: 0.05,
          fold: 3,
          spots: false,
        },
        { type: 'ear.round', socket: 'ear', edge: '#ffffff', opacity: 0.5, fold: 1 },
      ],
    });
    expect(wingOf(g)).toMatchObject({
      colour: '#b8a888',
      edge: '#efe0c0',
      ring: '#6a5a7a',
      opacity: 0.2,
      fold: 1,
      spots: false,
    });
    expect(wingOf(g).lead).toBeUndefined();
    const ear = g.parts.find((p: { type: string }) => p.type === 'ear.round');
    expect(ear).not.toHaveProperty('edge');
    expect(ear).not.toHaveProperty('opacity');
    expect(ear).not.toHaveProperty('fold');
  });
  it("paints with the part's own colours over the palette's", () => {
    const palette = {
      back: '#111111',
      belly: '#222222',
      accent: '#333333',
      pattern: '#444444',
      wing: '#e8f0f8',
      wingEdge: '#b8d8f0',
    };
    const own = uniforms(
      wingMaterial(
        { map: null },
        { palette },
        { colour: '#b8a888', edge: '#efe0c0', ring: '#6a5a7a', lead: '#a89878' },
      ),
    );
    expect(own).toMatchObject({ uRoot: '#b8a888', uEdge: '#efe0c0', uRing: '#6a5a7a', uLead: '#a89878' });
    const plain = uniforms(wingMaterial({ map: null }, { palette }));
    expect(plain).toMatchObject({ uRoot: '#e8f0f8', uEdge: '#b8d8f0', uRing: '#444444', uLead: '#333333' });
  });
  it("a wing with its own colours takes its rim from them, so edge-on it isn't the night's pale teal", () => {
    const palette = {
      back: '#111111',
      belly: '#222222',
      accent: '#333333',
      pattern: '#444444',
      wing: '#e8f0f8',
    };
    const rim = (w: Parameters<typeof wingMaterial>[2]) => {
      const s = {
        uniforms: {} as Record<string, { value: unknown }>,
        fragmentShader: '#include <common>\n#include <map_fragment>',
        vertexShader: '#include <common>',
      };
      wingMaterial({ map: null }, { palette }, w).onBeforeCompile(
        s as unknown as THREE.WebGLProgramParametersWithUniforms,
        undefined as unknown as THREE.WebGLRenderer,
      );
      return (
        Object.values(s.uniforms)
          .map((u) => u.value)
          .find(
            (v): v is THREE.Color =>
              v instanceof THREE.Color &&
              v.b > 0.05 &&
              Math.abs(v.b - v.r) > 0.01 &&
              !(v.r === v.g && v.g === v.b),
          ) ?? null
      );
    };
    const lune = new THREE.Color(),
      plain = new THREE.Color();
    const r1 = rim({ colour: '#b8a888', edge: '#efe0c0' }),
      r0 = rim(null);
    expect(r1 && r0).toBeTruthy();
    lune.copy(r1 as THREE.Color);
    plain.copy(r0 as THREE.Color);
    expect(lune.r).toBeGreaterThan(lune.b); // warm, from the grey-gold edge
    expect(plain.b).toBeGreaterThan(plain.r); // the default stays the night's teal
  });
  it('glassy wings blend and keep their cut-out shape; solid ones keep the alpha test', () => {
    const palette = { back: '#111111', belly: '#222222', accent: '#333333', pattern: '#444444' };
    const glass = wingMaterial({ map: null }, { palette }, { colour: '#6a5a70', opacity: 0.45 });
    expect(glass.transparent).toBe(true);
    expect(glass.opacity).toBeCloseTo(0.45);
    expect(glass.depthWrite).toBe(false);
    const solid = wingMaterial({ map: null }, { palette });
    expect(solid.transparent).toBe(false);
    expect(solid.alphaTest).toBe(0.5);
    expect(glass.customProgramCacheKey()).not.toBe(solid.customProgramCacheKey());
  });
  it("Augie's are smoked glass, folded, without glowing spots; Lune's are dusky moth wings, folded (their sheets)", () => {
    expect(wingOf(sanitizeGenome(preset('augie')))).toMatchObject({
      colour: '#6a5a70',
      opacity: 0.45,
      fold: 1,
      spots: false,
    });
    expect(wingOf(sanitizeGenome(preset('lune')))).toMatchObject({
      colour: '#b8a888',
      ring: '#6a5a7a',
      edge: '#efe0c0',
      spots: false,
    });
  });
});
