// ⚙ → Privacy and data → "Export my data" (accounts.md §17, backend.md §20.10): GET /me/export, a JSON file you keep.
// Wording: characters' docs/design/drafts/account-delete.md [DEFAULT, Azia to confirm]. One an hour (429); no account
// yet (404). Online only: the file comes from the server. Text only (§15).
let url: string | null = null;

/** online.ts: where this player's export is (with the dev identity locally), or null when solo. */
export function setExportUrl(u: string | null): void {
  url = u;
}

let last: { state: 'idle' | 'busy' | 'ready' | 'refused'; line: string } = { state: 'idle', line: '' };
let objectUrl: string | null = null;

const DESCRIPTION =
  'A copy of your settler and past lives, your conversations with the townsfolk, your chat, your deals, and what the ' +
  "townsfolk remember of you, in one file you can keep. It doesn't change anything in the hollow.";

/** One an hour: say when, if the server says (Retry-After, seconds). */
function tooSoon(retryAfter: string | null): string {
  const s = Number(retryAfter);
  const n = Number.isFinite(s) && s > 0 ? Math.ceil(s / 60) : 0;
  return n > 0 && n < 60
    ? `You made a copy not long ago. You can make another in ${n} minute${n === 1 ? '' : 's'}.`
    : 'You made a copy not long ago. You can make another in an hour.';
}

function fileName(r: Response): string {
  const m = /filename="?([^";]+)"?/i.exec(r.headers.get('content-disposition') ?? '');
  return (m?.[1] ?? 'lantern-hollow-export.json').replace(/[^\w.-]+/g, '-').slice(0, 80);
}

async function run(status: HTMLElement, after: HTMLElement): Promise<void> {
  if (!url) return;
  last = { state: 'busy', line: 'Gathering your things…' };
  status.textContent = last.line;
  after.replaceChildren();
  let r: Response;
  try {
    r = await fetch(url, { credentials: 'same-origin' });
  } catch {
    last = { state: 'refused', line: "Couldn't reach the hollow just now. Try again in a moment." };
    status.textContent = last.line;
    return;
  }
  if (!r.ok) {
    last = {
      state: 'refused',
      line:
        r.status === 429
          ? tooSoon(r.headers.get('retry-after'))
          : r.status === 404
            ? "There's nothing to export yet."
            : "Couldn't make your file just now. Try again in a moment.",
    };
    status.textContent = last.line;
    return;
  }
  const blob = await r.blob();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.className = 'download';
  a.href = objectUrl;
  a.download = fileName(r);
  a.textContent = 'Download';
  last = { state: 'ready', line: 'Your file is ready.' };
  status.textContent = last.line;
  after.replaceChildren(a);
}

/** The export section, for the privacy screen (and, later, the delete screen). */
export function exportSection(): HTMLElement {
  const s = document.createElement('section');
  s.className = 'export';
  const h = document.createElement('h3');
  h.textContent = 'Export my data';
  const p = document.createElement('p');
  p.textContent = DESCRIPTION;
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'exportGo';
  go.textContent = 'Export my data';
  const status = document.createElement('p');
  status.className = 'exportStatus';
  status.setAttribute('aria-live', 'polite');
  const after = document.createElement('div');
  if (!url) {
    go.disabled = true;
    status.textContent = "You can export once you're connected to the hollow.";
  }
  go.addEventListener('click', () => void run(status, after));
  s.append(h, p, go, status, after);
  return s;
}

/** For tests. */
export const exportState = () => ({ url, ...last });
