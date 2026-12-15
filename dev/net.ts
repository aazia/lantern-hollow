// Phase 0 test page: a top-down map proving movement sync and server-side dialogue, without touching the 3D
// client (index.html is being reworked by the P1 art pass). Every server/AI string goes in via textContent.
import type { EntityState, ServerMessage } from '../shared/messages.ts';
import { WORLD } from '../shared/world.ts';
import { routinePose, TEST_NPC } from '../src/sim/testNpc.ts';
import { NetClient } from '../src/net/client.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const name = new URLSearchParams(location.search).get('as');
if (!name) {
  $('join').hidden = false;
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
  let npc: EntityState | undefined;
  let clockOffset = 0;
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
            line(m.care ? 'care' : 'npc', `${m.care ? '' : 'Lamplighter: '}${m.text}`);
            break;
          case 'error':
            line('sys', `(${m.code.replace('_', ' ')})`);
            break;
          default:
            break;
        }
      },
    },
  );
  net.connect();
  // Test hook for Playwright (dev page only): what this tab currently believes.
  (window as unknown as { __lh: unknown }).__lh = { others: () => others, me: () => me };

  addEventListener('keydown', (e) => {
    if (document.activeElement === text) {
      if (e.key === 'Escape') text.blur();
      return; // movement keys are disabled while typing (§3)
    }
    if (e.key === ' ') {
      e.preventDefault();
      const n = npcPose();
      if (Math.hypot(n.x - me.x, n.z - me.z) <= WORLD.talkRange - 0.5) {
        say.hidden = false;
        text.focus();
      } else line('sys', 'Nobody close enough to talk to.');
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
    net.talk(TEST_NPC.id, t);
    text.value = '';
  };

  const npcPose = () =>
    npc &&
    Math.hypot(
      npc.x - routinePose(Date.now() + clockOffset).x,
      npc.z - routinePose(Date.now() + clockOffset).z,
    ) > 3
      ? npc
      : { ...routinePose(Date.now() + clockOffset), name: TEST_NPC.name };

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
    me.x = Math.max(-WORLD.halfWidth, Math.min(WORLD.halfWidth, me.x));
    me.z = Math.max(-WORLD.halfLength, Math.min(WORLD.halfLength, me.z));
    net.move(me.x, me.y, me.z, me.rotY, Date.now());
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
    dot(n, '#ffb347', TEST_NPC.name, 0.7);
    for (const o of others) dot(o, '#c69cff', o.name);
    dot(me, '#6ff0c8', `${myName} (you)`);
  }
}
