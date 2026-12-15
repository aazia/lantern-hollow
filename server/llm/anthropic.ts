// The live transport. The SDK already retries 429/5xx/connection errors with backoff and honours retry-after,
// so there is no retry loop here; we set its retry count and a per-attempt timeout (§20.7).
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import { TransportError, type Completion, type Transport, type TransportRequest } from './types.ts';

export function anthropicTransport(apiKey: string): Transport {
  const client = new Anthropic({ apiKey, maxRetries: SIM_CONFIG.ai.maxRetries });
  return {
    async complete(req: TransportRequest): Promise<Completion> {
      const cacheControl = { type: 'ephemeral' as const, ...(req.cacheHour && { ttl: '1h' as const }) };
      try {
        if (req.refusalFallback) {
          // If a safety classifier declines, the API retries on its fallback model.
          const res = await client.beta.messages.create(
            {
              model: req.model,
              max_tokens: req.maxTokens,
              system: [{ type: 'text', text: req.system, cache_control: cacheControl }],
              messages: [{ role: 'user', content: req.user }],
              output_config: { effort: req.effort, format: betaZodOutputFormat(req.schema) },
              betas: ['server-side-fallback-2026-07-01'],
              fallbacks: 'default',
            },
            { timeout: req.timeoutMs },
          );
          const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
          return { text, usage: res.usage, stopReason: res.stop_reason };
        }
        const res = await client.messages.create(
          {
            model: req.model,
            max_tokens: req.maxTokens,
            // The system prompt is trusted and stable: cache it (§19.4). Volatile text stays in the user turn.
            system: [{ type: 'text', text: req.system, cache_control: cacheControl }],
            messages: [{ role: 'user', content: req.user }],
            output_config: { effort: req.effort, format: zodOutputFormat(req.schema) },
          },
          { timeout: req.timeoutMs },
        );
        const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
        return { text, usage: res.usage, stopReason: res.stop_reason };
      } catch (e) {
        if (e instanceof Anthropic.APIConnectionTimeoutError) throw new TransportError('timeout', 'timeout');
        if (e instanceof Anthropic.RateLimitError) throw new TransportError('rate limited', 'rate_limit');
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
          throw new TransportError('auth', 'auth');
        if (e instanceof Anthropic.InternalServerError)
          throw new TransportError(`server ${e.status}`, 'server');
        if (e instanceof Anthropic.APIConnectionError) throw new TransportError('connection', 'connection');
        if (e instanceof Anthropic.APIError) throw new TransportError(`api ${e.status}`, 'other');
        throw e;
      }
    },
  };
}
