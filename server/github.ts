// GitHub, through a fine-grained token (Issues: read/write on one repo). Only used when Azia has set
// GITHUB_ISSUES_TOKEN herself; without it, approved prompts wait and file themselves once it's set.
export const REPO = 'aazia/lantern-hollow';

/**
 * The GitHub client, or none. Only a live game files issues: mock, replay and record (tests, e2e, local UI work)
 * never reach GitHub, even when a token is set, so test runs can't file real issues (decisions 2026-12-15).
 */
export function githubFor(
  env: { LLM_MODE: string; GITHUB_ISSUES_TOKEN?: string | undefined },
  fetcher: typeof fetch = fetch,
): Github | undefined {
  if (env.LLM_MODE !== 'live' || !env.GITHUB_ISSUES_TOKEN) return undefined;
  return github(env.GITHUB_ISSUES_TOKEN, fetcher);
}

/**
 * Issues for Azia's alerts (ops alerts part 3), in her PRIVATE alerts repo: the game repo is public, so an alert filed
 * there would be public. Live only, like githubFor; none unless ALERTS_REPO names another repo.
 */
export function alertsGithubFor(
  env: { LLM_MODE: string; GITHUB_ISSUES_TOKEN?: string | undefined; ALERTS_REPO?: string | undefined },
  fetcher: typeof fetch = fetch,
): Github | undefined {
  const repo = env.ALERTS_REPO?.trim();
  if (env.LLM_MODE !== 'live' || !env.GITHUB_ISSUES_TOKEN || !repo) return undefined;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.toLowerCase() === REPO.toLowerCase()) return undefined;
  return github(env.GITHUB_ISSUES_TOKEN, fetcher, repo);
}

export interface IssueState {
  state: 'open' | 'closed';
  labels: string[];
}

export interface Github {
  createIssue(title: string, body: string, labels: string[]): Promise<{ url: string; number: number }>;
  issue(n: number): Promise<IssueState>;
  /** Comment bodies, newest last (first 100). */
  comments(n: number): Promise<string[]>;
}

export function github(token: string, fetcher: typeof fetch = fetch, repo: string = REPO): Github {
  const call = async (method: string, path: string, body?: unknown): Promise<unknown> => {
    const res = await fetcher(`https://api.github.com/repos/${repo}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'lantern-hollow-wellkeeper',
        'content-type': 'application/json',
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    if (!res.ok) throw new Error(`github ${res.status}`);
    return res.json();
  };
  return {
    async createIssue(title, body, labels) {
      const j = (await call('POST', '/issues', { title, body, labels })) as {
        html_url?: string;
        number?: number;
      };
      if (!j.html_url || typeof j.number !== 'number') throw new Error('github: no issue url');
      return { url: j.html_url, number: j.number };
    },
    async issue(n) {
      const j = (await call('GET', `/issues/${n}`)) as {
        state: 'open' | 'closed';
        labels: { name: string }[];
      };
      return { state: j.state, labels: j.labels.map((l) => l.name) };
    },
    async comments(n) {
      const j = (await call('GET', `/issues/${n}/comments?per_page=100`)) as { body?: string }[];
      return j.map((c) => c.body ?? '');
    },
  };
}
