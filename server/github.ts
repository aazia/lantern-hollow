// Files a GitHub issue with a fine-grained token (Issues: read/write on one repo). Only used when Azia has set
// GITHUB_ISSUES_TOKEN herself; otherwise changes stay queued for `npm run petitions:file`.
export const REPO = 'aazia/lantern-hollow';

export function githubIssues(token: string, fetcher: typeof fetch = fetch) {
  return async (title: string, body: string, labels: string[]): Promise<string> => {
    const res = await fetcher(`https://api.github.com/repos/${REPO}/issues`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'lantern-hollow-wellkeeper',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ title, body, labels }),
    });
    if (!res.ok) throw new Error(`github ${res.status}`);
    const json = (await res.json()) as { html_url?: string };
    if (!json.html_url) throw new Error('github: no issue url');
    return json.html_url;
  };
}
