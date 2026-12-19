// Phase 0 test page: a top-down map proving movement sync and server-side dialogue, without touching the 3D
// client (index.html is being reworked by the P1 art pass). Every server/AI string goes in via textContent.
import type { EntityState, NpcState, ServerMessage, WellbeingAlert } from '../shared/messages.ts';
import { WORLD } from '../shared/world.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../shared/colliders.ts';
import { pushOut } from '../src/core/collide.ts';
import { routinePose } from '../src/sim/routine.ts';
import { NetClient } from '../src/net/client.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const NAME_OK = /^[\p{L}\p{N} _-]{1,32}$/u; // the same rule the dev identity check uses
const name = new URLSearchParams(location.search).get('as')?.trim() ?? '';
if (!NAME_OK.test(name)) {
  $('join').hidden = false;
  if (name) $('joinError').textContent = `"${name}" can't be used: letters, numbers, spaces, - and _ only.`;
  $<HTMLFormElement>('joinForm').onsubmit = (e) => {
    e.preventDefault();
    location.search = `?as=${encodeURIComponent($<HTMLInputElement>('nameIn').value.trim())}`;
  };
} else start(name);

function start(myName: string): void {
  const canvas = $<HTMLCanvasElement>('map');
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const log = $('log');
  const say = $<HTMLFormElement>('say');
  const text = $<HTMLInputElement>('text');
  let me = { x: 0, y: 0, z: 0, rotY: 0 };
  let myId = '';
  let others: EntityState[] = [];
  let npc: NpcState | undefined;
  let clockOffset = 0;
  // Only Azia's sockets ever get these (the server sends adminWelcome to admin accounts alone).
  let keeper: { id: string; name: string; x: number; z: number; rotY: number } | undefined;
  let well: { x: number; z: number } | undefined;
  let talkingTo: 'npc' | 'keeper' = 'npc';
  const KEEPER_RANGE = 4;
  const keys = new Set<string>();

  const line = (cls: string, s: string) => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = s;
    log.append(p);
    log.scrollTop = log.scrollHeight;
  };

  const net = new NetClient(
    `${location.origin.replace(/^http/, 'ws')}/ws?as=${encodeURIComponent(myName)}`,
    myName,
    {
      status: (s) => {
        const el = $('status');
        el.className = s;
        el.textContent = {
          connecting: 'connecting…',
          online: `online as ${myName}`,
          reconnecting: 'Reconnecting…',
          refresh: 'The hollow has changed. Refresh to continue.',
          left: 'this settler has left the hollow',
          invite: 'a new account needs an invite code (the game asks for it)',
          adults: 'a new account needs adult=1 (18+)',
        }[s];
      },
      message: (m: ServerMessage) => {
        switch (m.type) {
          case 'welcome': {
            myId = m.playerId;
            clockOffset = m.serverTime - Date.now();
            const self = m.players.find((p) => p.id === myId);
            if (self) me = { x: self.x, y: self.y, z: self.z, rotY: self.rotY };
            others = m.players.filter((p) => p.id !== myId);
            npc = m.npcs[0];
            line('sys', m.resumed ? 'Resumed.' : 'Joined the hollow.');
            break;
          }
          case 'snap': {
            others = m.players.filter((p) => p.id !== myId);
            npc = m.npcs[0];
            const self = m.players.find((p) => p.id === myId);
            // Gentle correction if the server disagrees by more than a step (§19.2 rule 3).
            if (self && Math.hypot(self.x - me.x, self.z - me.z) > 2) me = { ...me, x: self.x, z: self.z };
            break;
          }
          case 'adminWelcome':
            if (!keeper)
              line(
                'sys',
                'You can see the Well-keeper by the wishing well (only you can). Walk up and press Space.',
              );
            keeper = m.keeper;
            well = m.well;
            cards.replaceChildren();
            for (const a of m.pending) actionCard(a);
            $('alertList').replaceChildren();
            for (const a of [...m.alerts].reverse()) alertCard(a);
            break;
          case 'adminAlert':
            alertCard(m.alert);
            break;
          case 'adminReply': {
            line('keeper', `Well-keeper: ${m.text}`);
            for (const a of m.actions) actionCard(a);
            break;
          }
          case 'adminDone':
            line('sys', m.text);
            document.querySelector(`[data-action="${CSS.escape(m.actionId)}"]`)?.remove();
            for (const a of m.actions) actionCard(a);
            showCards();
            break;
          case 'adminNews':
            line('keeper', `Well-keeper: news about your changes: ${m.text}`);
            break;
          case 'joined':
            line('sys', `${m.player.name} arrived.`);
            break;
          case 'left':
            line('sys', 'Someone left.');
            break;
          case 'npcThinking':
            line('sys', m.text);
            break;
          case 'npcSay':
            line('npc', `${npcName()}: ${m.text}`);
            if (m.replyTo.startsWith('opener:')) line('sys', '(press Space to answer, or walk on)');
            if (m.replyTo.startsWith('bye:')) line('sys', `(${npcName()} goes back to what they were doing)`);
            break;
          case 'error':
            if (m.code === 'too_far' && talkingTo === 'keeper')
              line('sys', `The Well-keeper is ${Math.round(keeperDistance())} m away. Walk closer.`);
            else if (m.code === 'too_far')
              line('sys', `${npcName()} is ${Math.round(npcDistance())} m away. Walk closer.`);
            else if (m.code === 'npc_busy')
              line('sys', `${npcName()} is talking with someone else. Try again in a moment.`);
            else if (m.code === 'rate_limited')
              line('sys', 'Slow down a little: one message every few seconds.');
            else line('sys', `(${m.code.replace('_', ' ')})`);
            break;
          default:
            break;
        }
      },
    },
  );
  net.connect();
  // Test hook for Playwright (dev page only): what this tab currently believes.
  (window as unknown as { __lh: unknown }).__lh = {
    others: () => others,
    me: () => me,
    npc: () => npcPose(),
  };

  addEventListener('keydown', (e) => {
    if (document.activeElement === text) {
      if (e.key === 'Escape') closeSay();
      return; // movement keys are disabled while typing (§3)
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (keeper && keeperDistance() <= KEEPER_RANGE - 0.5 && keeperDistance() < npcDistance()) {
        talkingTo = 'keeper';
        text.placeholder = 'Talk to the Well-keeper…';
        text.maxLength = 2000;
        say.hidden = false;
        text.focus();
      } else if (npcDistance() <= WORLD.talkRange - 0.5) {
        talkingTo = 'npc';
        text.placeholder = `Say something to ${npcName()}…`;
        text.maxLength = 500;
        say.hidden = false;
        text.focus();
      } else line('sys', `${npcName()} is ${Math.round(npcDistance())} m away. Follow the amber arrow.`);
      return;
    }
    keys.add(e.key);
  });
  addEventListener('keyup', (e) => keys.delete(e.key));
  say.onsubmit = (e) => {
    e.preventDefault();
    const t = text.value.trim();
    if (!t) return;
    line('me', `${myName}: ${t}`);
    if (talkingTo === 'keeper') {
      net.adminSay(t);
      line('sys', '(the Well-keeper is thinking…)');
    } else if (npc) net.talk(npc.id, t);
    text.value = '';
    closeSay(); // Enter sends and hands the arrow keys straight back; Space opens it again
  };
  function closeSay(): void {
    text.blur();
    say.hidden = true;
  }
  // Typing to the NPC keeps the conversation open (the server ends it only after minutes of real silence).
  text.addEventListener('input', () => {
    if (talkingTo === 'npc' && npc && text.value.trim()) net.typing(npc.id, Date.now());
  });

  // Clicking outside the text box also closes it (§3).
  addEventListener('mousedown', (e) => {
    if (!say.hidden && !say.contains(e.target as Node)) closeSay();
  });

  const npcName = (): string => npc?.name ?? 'the NPC';

  // Predict the NPC from its route clock; while it's talking (pausedAt set) it stands still facing its partner.
  const npcPose = () => {
    if (!npc) return { x: 0, y: 0, z: 0, rotY: 0, name: '(no NPC yet)' };
    if (npc.pausedAt !== null) return npc;
    const p = routinePose(npc.spots, Date.now() + clockOffset - npc.routeOffsetMs);
    return Math.hypot(npc.x - p.x, npc.z - p.z) > 3 ? npc : { ...p, name: npc.name };
  };

  function keeperDistance(): number {
    return keeper ? Math.hypot(keeper.x - me.x, keeper.z - me.z) : Infinity;
  }

  /** Unclicked cards live in their own panel, so a reload or reconnect never loses them. */
  const cardsBox = $('cards');
  const cards = $('cardList');
  const showCards = () => (cardsBox.hidden = cards.childElementCount === 0);

  /** A proposed action: nothing happens unless Azia clicks Do it. */
  /** §16.10: shown to Azia only, at the top, until she marks it seen. All text via textContent. */
  function alertCard(a: WellbeingAlert): void {
    if (document.querySelector(`[data-alert="${CSS.escape(a.id)}"]`)) return;
    const el = document.createElement('div');
    el.className = 'alert';
    el.dataset.alert = a.id;
    const head = document.createElement('div');
    head.textContent = `${a.playerName}, ${new Date(a.at).toLocaleString()}, talking to ${a.npcId}${a.source === 'keyword' ? ' (AI unavailable: keyword match only, may be a false alarm)' : ''}`;
    const said = document.createElement('div');
    said.className = 'said';
    said.textContent = `"${a.text}"`;
    const ctx = document.createElement('div');
    ctx.className = 'ctx';
    ctx.textContent = a.context.length
      ? `Before: ${a.context.map((c) => `${c.speaker}: ${c.text}`).join(' / ')}`
      : '';
    const seen = document.createElement('button');
    seen.textContent = 'Seen';
    seen.onclick = async () => {
      const r = await fetch(
        `/admin/alerts/${encodeURIComponent(a.id)}/seen?as=${encodeURIComponent(myName)}`,
        {
          method: 'POST',
        },
      );
      if (r.ok) {
        el.remove();
        $('alerts').hidden = !$('alertList').children.length;
      }
    };
    el.append(head, said, ctx, seen);
    $('alertList').prepend(el);
    $('alerts').hidden = false;
  }

  function actionCard(a: { id: string; kind: string; label: string; detail: string }): void {
    if (cards.querySelector(`[data-action="${CSS.escape(a.id)}"]`)) return;
    const box = document.createElement('div');
    box.className = a.kind === 'approve_prompt' ? 'card prompt' : 'card';
    box.dataset['action'] = a.id;
    const title = document.createElement('strong');
    title.textContent = a.label;
    const detail = document.createElement('p');
    detail.textContent = a.detail;
    const yes = document.createElement('button');
    const no = document.createElement('button');
    // A written prompt: Approve sends it to be built; Keep planning leaves it as a draft to talk over.
    [yes.textContent, no.textContent] =
      a.kind === 'approve_prompt'
        ? ['Approve', 'Keep planning']
        : a.kind === 'write_prompt'
          ? ['Write the prompt', 'Not yet']
          : ['Do it', 'No'];
    for (const [b, accept] of [
      [yes, true],
      [no, false],
    ] as const)
      b.onclick = () => {
        yes.disabled = no.disabled = true;
        net.adminConfirm(a.id, accept);
        if (accept && a.kind === 'write_prompt')
          line('sys', '(the prompt is being written with Opus; this takes a minute or two…)');
      };
    box.append(title, detail, yes, no);
    cards.append(box);
    showCards();
    line('sys', `(card waiting above: ${a.label})`);
  }

  function npcDistance(): number {
    const n = npcPose();
    return Math.hypot(n.x - me.x, n.z - me.z);
  }

  let last = performance.now();
  const frame = (t: number) => {
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    if (keys.has('ArrowLeft')) me.rotY += 2.2 * dt;
    if (keys.has('ArrowRight')) me.rotY -= 2.2 * dt;
    if (keys.has('ArrowUp')) {
      const v = keys.has('Shift') ? 8 : 4;
      me.x += Math.sin(me.rotY) * v * dt;
      me.z += Math.cos(me.rotY) * v * dt;
    }
    // The game's own collision (trees, mushrooms, the river corridor, rails by height), as the server checks it, so the
    // two agree and the server never has to pull this tab back (src/sim/movement.ts checkMove).
    pushOut(me, PLAYER_RADIUS, COLLIDERS);
    net.move(me.x, me.y, me.z, me.rotY, Date.now());
    const range = talkingTo === 'keeper' ? KEEPER_RANGE : WORLD.talkRange;
    if (!say.hidden && (talkingTo === 'keeper' ? keeperDistance() : npcDistance()) > range + 2) closeSay(); // walking away closes it (§3)
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  function draw(): void {
    const w = (canvas.width = canvas.clientWidth * devicePixelRatio);
    const h = (canvas.height = canvas.clientHeight * devicePixelRatio);
    const s = (Math.min(w, h) / 50) | 0; // 50 m across, centred on you
    const P = (x: number, z: number): [number, number] => [w / 2 + (x - me.x) * s, h / 2 - (z - me.z) * s];
    ctx.strokeStyle = '#173c42';
    for (let g = -30; g <= 30; g += 5) {
      const [x0, y0] = P(Math.round(me.x / 5) * 5 + g, me.z - 40),
        [x1, y1] = P(Math.round(me.x / 5) * 5 + g, me.z + 40);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      const [a0, b0] = P(me.x - 40, Math.round(me.z / 5) * 5 + g),
        [a1, b1] = P(me.x + 40, Math.round(me.z / 5) * 5 + g);
      ctx.beginPath();
      ctx.moveTo(a0, b0);
      ctx.lineTo(a1, b1);
      ctx.stroke();
    }
    const dot = (e: { x: number; z: number; rotY: number }, color: string, label: string, r = 0.6) => {
      const [x, y] = P(e.x, e.z);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(e.rotY) * s * 1.4, y - Math.cos(e.rotY) * s * 1.4);
      ctx.stroke();
      ctx.fillStyle = '#d8f3ee';
      ctx.font = `${12 * devicePixelRatio}px system-ui`;
      ctx.fillText(label, x + s, y - s);
    };
    const n = npcPose();
    const [nx, ny] = P(n.x, n.z);
    ctx.fillStyle = '#ffb34722';
    ctx.beginPath();
    ctx.arc(nx, ny, WORLD.talkRange * s, 0, Math.PI * 2);
    ctx.fill();
    dot(n, '#ffb347', n.name, 0.7);
    if (well && keeper) {
      const [wx, wy] = P(well.x, well.z);
      ctx.strokeStyle = '#7fb8ff';
      ctx.lineWidth = 3 * devicePixelRatio;
      ctx.beginPath();
      ctx.arc(wx, wy, 1.1 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = '#7fb8ff';
      ctx.font = `${12 * devicePixelRatio}px system-ui`;
      ctx.fillText('wishing well', wx - 1.1 * s, wy + 2.2 * s);
      dot(keeper, '#b58cff', 'Well-keeper (only you)', 0.7);
    }
    for (const o of others) dot(o, '#c69cff', o.name);
    dot(me, '#6ff0c8', `${myName} (you)`);
    // Off-screen: an arrow at the edge pointing to the NPC, with the distance.
    const margin = 40 * devicePixelRatio;
    if (nx < margin || nx > w - margin || ny < margin || ny > h - margin) {
      const ang = Math.atan2(ny - h / 2, nx - w / 2);
      const r = Math.min(w / 2 - margin, h / 2 - margin);
      const ax = w / 2 + Math.cos(ang) * r;
      const ay = h / 2 + Math.sin(ang) * r;
      const k = devicePixelRatio;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(14 * k, 0);
      ctx.lineTo(-8 * k, -9 * k);
      ctx.lineTo(-8 * k, 9 * k);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffcf8a';
      ctx.font = `${12 * k}px system-ui`;
      const right = ax > w / 2;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(`${npcName()} ${Math.round(npcDistance())} m`, ax + (right ? -20 : 20) * k, ay + 4 * k);
      ctx.textAlign = 'left';
    }
  }
}
