// Items as data (shared/items.ts) and the chat + inventory messages (shared/messages.ts).
import { describe, it, expect } from 'vitest';
import {
  checkInventory,
  checkItems,
  freshness,
  ItemDef,
  MAX_STACK,
  type ItemStack,
} from '../../shared/items.ts';
import { ClientMessage, ServerMessage } from '../../shared/messages.ts';
import { MAX_CHAT_CHARS, PROTOCOL_VERSION } from '../../shared/protocol.ts';
import examples from './fixtures/items.json' with { type: 'json' };

const H = 3_600_000;
const { items, errors } = checkItems(examples);
const defs = new Map(items.map((d) => [d.id, d]));

describe('item definitions', () => {
  it('the examples are valid, with defaults filled in', () => {
    expect(errors).toEqual([]);
    expect(defs.get('reed-cord')).toMatchObject({ rarity: 'common', tradable: true, tags: [] });
  });

  it('food says what eating does; tools list their actions', () => {
    const bad = (x: object) => ItemDef.safeParse({ ...examples[3], ...x }).success;
    expect(bad({ kind: 'food' })).toBe(false);
    expect(bad({ kind: 'tool' })).toBe(false);
    expect(bad({ kind: 'food', food: { hunger: 10 } })).toBe(true);
  });

  it('rejects bad ids, unknown fields, impossible spoilage and oversized stacks', () => {
    const ok = examples[1]!;
    expect(ItemDef.safeParse({ ...ok, id: 'Puffhopper Meat' }).success).toBe(false);
    expect(ItemDef.safeParse({ ...ok, price: 3 }).success).toBe(false);
    expect(ItemDef.safeParse({ ...ok, stack: MAX_STACK + 1 }).success).toBe(false);
    expect(
      ItemDef.safeParse({ ...ok, food: { hunger: 5, spoils: { staleAfterH: 10, rottenAfterH: 5 } } }).success,
    ).toBe(false);
  });

  it('ids are unique across a set', () => {
    expect(checkItems([examples[0], examples[0]]).errors.join()).toMatch(/used twice/);
  });
});

describe('inventory', () => {
  it('knows its items, their stack sizes and its slot count', () => {
    expect(checkInventory({ capacity: 4, items: [{ item: 'knife', qty: 1 }] }, defs)).toEqual([]);
    expect(checkInventory({ capacity: 4, items: [{ item: 'knife', qty: 2 }] }, defs).join()).toMatch(
      /stacks to 1/,
    );
    expect(checkInventory({ capacity: 4, items: [{ item: 'gold', qty: 1 }] }, defs).join()).toMatch(
      /unknown/,
    );
    const full = Array.from({ length: 3 }, () => ({ item: 'reed-cord', qty: 1 }));
    expect(checkInventory({ capacity: 2, items: full }, defs).join()).toMatch(/3 stacks in 2 slots/);
  });

  it('food spoils: fresh, then stale, then rotten; things that keep stay fresh', () => {
    const meat = defs.get('puffhopper-meat')!;
    const s: ItemStack = { item: 'puffhopper-meat', qty: 2, madeAt: 0 };
    expect(freshness(meat, s, 11 * H)).toBe('fresh');
    expect(freshness(meat, s, 12 * H)).toBe('stale');
    expect(freshness(meat, s, 36 * H)).toBe('rotten');
    expect(freshness(meat, { item: 'puffhopper-meat', qty: 1 }, 99 * H)).toBe('fresh');
    expect(freshness(defs.get('reed-cord')!, { item: 'reed-cord', qty: 1, madeAt: 0 }, 9999 * H)).toBe(
      'fresh',
    );
  });
});

describe('chat and inventory messages', () => {
  const env = { v: PROTOCOL_VERSION, msgId: 'abcdefgh-1', seqAck: 0 };
  it('a chat line is one trimmed line of at most 300 characters', () => {
    expect(ClientMessage.safeParse({ type: 'chat', ...env, text: '  hello  ' }).data).toMatchObject({
      text: 'hello',
    });
    expect(ClientMessage.safeParse({ type: 'chat', ...env, text: '   ' }).success).toBe(false);
    expect(
      ClientMessage.safeParse({ type: 'chat', ...env, text: 'x'.repeat(MAX_CHAT_CHARS + 1) }).success,
    ).toBe(false);
  });

  it('the server sends chat to everyone with where it was said, and the whole inventory', () => {
    const chat = {
      type: 'chat',
      v: 1,
      seq: 4,
      fromId: 'p1',
      fromName: 'Kip',
      mode: 'say',
      text: 'hi',
      x: 1,
      z: 2,
    };
    expect(ServerMessage.safeParse(chat).success).toBe(true);
    expect(ServerMessage.safeParse({ ...chat, mode: 'shout' }).success).toBe(false);
    const inv = { type: 'inventory', v: 1, seq: 5, capacity: 12, items: [{ item: 'knife', qty: 1 }] };
    expect(ServerMessage.safeParse(inv).success).toBe(true);
    expect(ServerMessage.safeParse({ ...inv, items: [{ item: 'knife', qty: 0 }] }).success).toBe(false);
  });
});
