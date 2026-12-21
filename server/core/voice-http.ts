// The voice HTTP calls' bodies and answers (plan A2): validated here, answered by the hub (server/core/voice.ts).
import { z } from 'zod';
import type { VoiceHub } from './voice.ts';

const sdp = z.string().min(10).max(16_000);
const mid = z.string().min(1).max(16);

export const VOICE_OPS = {
  start: z.strictObject({}),
  publish: z.strictObject({ sdp, mid }),
  pull: z.strictObject({ speakers: z.array(z.string().min(1).max(64)).min(1).max(12) }),
  renegotiate: z.strictObject({ which: z.enum(['pub', 'sub']), sdp }),
  leave: z.strictObject({}),
} as const;
export type VoiceOp = keyof typeof VOICE_OPS;

export async function handleVoice(
  hub: VoiceHub,
  playerId: string,
  op: string,
  body: unknown,
): Promise<{ status: number; body: unknown }> {
  if (!(op in VOICE_OPS)) return { status: 404, body: { reason: 'no such call' } };
  const parsed = VOICE_OPS[op as VoiceOp].safeParse(body);
  if (!parsed.success) return { status: 400, body: { reason: 'bad request' } };
  const b = parsed.data as Record<string, unknown>;
  const r =
    op === 'start'
      ? await hub.start(playerId)
      : op === 'publish'
        ? await hub.publish(playerId, b.sdp as string, b.mid as string)
        : op === 'pull'
          ? await hub.pull(playerId, b.speakers as string[])
          : op === 'renegotiate'
            ? await hub.renegotiate(playerId, b.which as 'pub' | 'sub', b.sdp as string)
            : await hub.leave(playerId);
  if (!r.ok) return { status: r.status, body: { reason: r.reason } };
  const rest: Record<string, unknown> = { ...r };
  delete rest.ok;
  return { status: 200, body: rest };
}
