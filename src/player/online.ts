// The game's connection to the town server (§13, §19.2): the only place the game uses src/net/client.ts.
// Connects only with a dev identity (`?as=<name>`, ./identity.ts) until accounts (P5); otherwise the game is solo
// and nothing here runs. Sends where you are; hands what arrives to the UI. The client sends intents and shows
// results: it never decides who is admin or what anyone carries.
import { NetClient } from '../net/client.ts';
import { ServerMessage } from '../../shared/messages.ts';
import { addAlert, setAlerts, setSeenUrl } from '../ui/alerts.ts';
import { devIdentity } from './identity.ts';
import { P } from './player.ts';
import { G } from '../state.ts';

type Status = 'connecting' | 'online' | 'reconnecting' | 'refresh';
let net: NetClient | null = null;
let chip: HTMLElement | null = null;

/** Everything the server sends, in one place. */
export function route(m: ServerMessage): void {
  switch (m.type) {
    case 'adminWelcome':
      setAlerts(m.alerts);
      break;
    case 'adminAlert':
      addAlert(m.alert);
      break;
    default:
      break;
  }
}

/** For tests: feed a message as if it came from the server (parsed the same way the client parses). */
export function feed(raw: unknown): void {
  route(ServerMessage.parse(raw));
}

function status(s: Status): void {
  if (!chip) return;
  chip.dataset.status = s;
  chip.replaceChildren();
  const t = document.createElement('span');
  t.textContent = {
    connecting: 'Connecting…',
    online: 'Online',
    reconnecting: 'Reconnecting…',
    refresh: 'The hollow has changed.',
  }[s];
  chip.append(t);
  if (s === 'refresh') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Refresh';
    b.addEventListener('click', () => location.reload());
    chip.append(b);
  }
}

export function initOnline(): void {
  const as = devIdentity(location.search);
  if (!as) return; // solo
  chip = document.createElement('div');
  chip.id = 'netStatus';
  document.body.append(chip);
  const q = `as=${encodeURIComponent(as)}`;
  setSeenUrl((id) => `/admin/alerts/${encodeURIComponent(id)}/seen?${q}`);
  net = new NetClient(`${location.origin.replace(/^http/, 'ws')}/ws?${q}`, as, { message: route, status });
  net.connect();
}

/** Each frame: tell the server where you are (NetClient throttles this to MOVE_SEND_HZ). */
export function updOnline(nowMs: number): void {
  if (net && G.started && G.mode === 'land') net.move(P.x, P.y, P.z, G.yaw, nowMs);
}
