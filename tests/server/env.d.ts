import type { Env as WorkerEnv } from '../../server/env.ts';
declare global {
  namespace Cloudflare {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- augmenting the global Env
    interface Env extends WorkerEnv {}
    interface GlobalProps {
      mainModule: typeof import('../../server/worker.ts');
      durableNamespaces: 'Town' | 'Library';
    }
  }
}
