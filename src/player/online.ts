// The game's connection to the town server (§13, §19.2): the only place the game uses src/net/client.ts.
// Connects only with a dev identity (`?as=<name>`, ./identity.ts) until accounts (P5); otherwise the game is solo
// and nothing here runs. Sends where you are; hands what arrives to the UI. The client sends intents and shows
// results: it never decides who is admin or what anyone carries.
import { onDeleteRefused, setDeleteSender } from '../ui/accountDelete.ts';
import { showDeleted } from '../ui/notices.ts';
import { dropGladeVendors } from '../npc/fae.ts';
import { dropLanternWalk } from '../npc/goblins.ts';
import { setOff } from '../ui/features.ts';
import { onLesson, onNpcLines, onRequests, setLessonSender } from '../ui/lesson.ts';
import { needsSettler } from '../ui/firstSettler.ts';
import { isBetween } from '../ui/final.ts';
import type { SettlerLook } from '../../shared/settler.ts';
import { setSelfLook } from './view.ts';
import { genomeOf } from './biped.ts';
import { setExportUrl } from '../ui/exportData.ts';
import { NetClient } from '../net/client.ts';
import { ServerMessage } from '../../shared/messages.ts';
import { addAlert, setAlerts, setSeenUrl } from '../ui/alerts.ts';
import { addBubble, inBubbleRange } from '../ui/bubbles.ts';
import { headOf, removeSettler, setSettlers, upsertSettler } from './others.ts';
import { chatLine, setChatSender } from '../ui/chat.ts';
import { setForum } from '../ui/forum.ts';
import { enableRelationships, setRelationshipsUrl } from '../ui/admin-relationships.ts';
import { enableOps, setOpsUrls } from '../ui/admin-ops.ts';
import { setCamps, setCastArrived } from './camps.ts';
import { setTownEvents } from '../world/eventSets.ts';
import { setSleepCloser, slept } from '../ui/pitch.ts';
import { setInventory } from '../ui/inventory.ts';
import { reportDone, reportRefused, setReportSender } from '../ui/report.ts';
import { setVoiceTransport, voice, voiceWelcome } from '../ui/voice.ts';
import { note } from '../ui/notes.ts';
import {
  onAgreements,
  onDealCard,
  onDealDone,
  onDealRefused,
  onDealWares,
  setDealSender,
} from '../ui/deal.ts';
import { onGhost } from '../ui/ghost.ts';
import { livesOnGhost, livesOnWelcome } from '../ui/lives.ts';
import { onJournal, onJournalRefused, onJournalSaved, setJournalSender } from '../ui/journal.ts';
import { onFinal, onReborn, onRebirthRefused, onWelcome, setRebirthSender } from '../ui/final.ts';
import { onSettled, onSettleRefused, onWelcomeSettler, setSettleSender } from '../ui/firstSettler.ts';
import { setMemorials } from './memorials.ts';
import { onGuide } from '../ui/guide.ts';
import { onWeather } from '../ui/weather.ts';
import { clearEffect, onEffect, setEffectSelf, setEffectSkew } from '../ui/effects.ts';
import { onActRefused, onNeeds, onSurvival, setActSender } from '../ui/survival.ts';
import { setServerClock, setTownsfolk, townsfolk } from '../npc/townsfolk.ts';
import { creaturesGone, setCreatures } from '../npc/wild.ts';
import { npcLine } from '../npc/overheard.ts';
import {
  askRefused,
  dealSuggested,
  npcSaid,
  npcThinking,
  setTalkSender,
  talkBagChanged,
  talkError,
  talkingWith,
  onTalkGroup,
  onTalkHeard,
  setTalkSelf,
  ranDeep,
} from '../ui/talk.ts';
import { setFungi } from './fungi.ts';
import { onChess, onChessRefused, onChessWaiting, setChessSender, type ChessOp } from '../ui/chess/play.ts';
import { setItemLabels } from '../ui/items.ts';
import { devIdentity } from './identity.ts';
import { askAdult, saidAdult } from '../ui/adults.ts';
import { P } from './player.ts';

/** A whisper the server wouldn't pass on (`error whisper_refused`). */
const WHISPER_REFUSED: Record<string, string> = {
  offline: "They're asleep just now.",
  unknown_player: 'Nobody here by that name.',
  not_allowed: "You can't whisper to them just now.",
};
import { G } from '../state.ts';

type Status = 'connecting' | 'online' | 'reconnecting' | 'refresh' | 'left' | 'adults';
let net: NetClient | null = null;
let chip: HTMLElement | null = null;
/** Your player id, from the server's welcome: your own chat comes back as "You". */
let myId = '';
/** Your settler's name (the delete confirmation names it); null before your first settler. */
let myName: string | null = null;
/** The delete confirmation: your living settler's name, or none between lives (type DELETE then). */
const confirmName = (): string | null => (needsSettler() || isBetween() ? null : myName);
let online = false;
/** The NPC you last spoke to (errors name them). */
let talkingTo = '';
const talkingName = (): string | undefined => townsfolk().find((t) => t.id === talkingTo)?.name;

/** Everything the server sends, in one place. */
/** Further than this from where the server has you, you're moved there (a snapshot lags a few tenths of a metre). */
const CORRECTED_M = 2;
/**
 * Where the server has you, when that's further than CORRECTED_M from here: on arriving (waking at your tent's door,
 * the server's doorPose, facing out) and when it pulled you back (out of a wall the game didn't know about yet). A
 * newcomer arrives where the game already put them, so nothing moves. Only on land.
 */
function placeMe(
  players: readonly { id: string; x: number; z: number; rotY: number }[],
  arriving: boolean,
): void {
  const me = players.find((p) => p.id === myId);
  if (!me || G.mode !== 'land' || Math.hypot(me.x - P.x, me.z - P.z) <= CORRECTED_M) return;
  Object.assign(P, { x: me.x, z: me.z, vx: 0, vy: 0, vz: 0 });
  if (arriving) G.yaw = me.rotY;
}

export function route(m: ServerMessage): void {
  switch (m.type) {
    case 'welcome':
      welcomedAt = performance.now();
      setOff(m.off); // before anything draws an action or a HUD word
      setEffectSkew(m.serverTime, Date.now());
      setEffectSelf(m.playerId);
      dropLanternWalk();
      dropGladeVendors();
      onWelcome(m);
      voiceWelcome(m.voice === true, m.playerId);
      onWelcomeSettler(m);
      livesOnWelcome(m);
      selfLook(m.look); // your own body, seen over the shoulder (src/player/view.ts)
      myId = m.playerId;
      setTalkSelf(m.playerId);
      myName = m.players.find((p) => p.id === m.playerId)?.name ?? null;
      placeMe(m.players, true);
      setServerClock(m.serverTime);
      setSettlers(m.players, myId);
      setTownsfolk(m.npcs);
      break;
    case 'snap':
      placeMe(m.players, false);
      setSettlers(m.players, myId);
      setTownsfolk(m.npcs);
      // creatures come only in your own snaps; a snap without them means nothing changed
      if (m.creatures && m.serverTime !== undefined) setCreatures(m.creatures, m.serverTime);
      break;
    case 'creatures':
      setCreatures(m.creatures, m.serverTime);
      break;
    case 'gone':
      creaturesGone(m.gone);
      break;
    case 'npcSay': {
      if (m.deep) ranDeep(m.npcId);
      const t = townsfolk().find((x) => x.id === m.npcId);
      npcSaid(
        m.npcId,
        t?.name ?? m.npcId,
        m.text,
        m.replyTo,
        t?.obj.position.x ?? P.x,
        t?.obj.position.z ?? P.z,
      );
      break;
    }
    case 'npcLine':
      npcLine(m);
      break;
    case 'reportDone':
      reportDone(m.replyTo);
      break;
    case 'notice':
      // Azia's word to you, sent once on arrival (from "The Upper Years"): a quiet note, as text
      note(`${m.from}: ${m.text}`, true);
      break;
    case 'npcThinking':
      npcThinking(m.npcId, m.text);
      break;
    case 'error':
      if (m.code === 'act_refused') {
        if (m.replyTo && asks.delete(m.replyTo)) askRefused(m.reason);
        else if (!onDealRefused(m.replyTo, m.reason)) onActRefused(m.reason);
      } else if (m.code === 'report_refused') reportRefused(m.reason);
      else if (m.code === 'whisper_refused')
        chatLine(WHISPER_REFUSED[m.reason ?? ''] ?? 'Nobody here by that name.', 'note');
      else if (m.code === 'chess_refused') onChessRefused(m.reason ?? '');
      else if (m.code === 'ghost') talkError('ghost', talkingName() ?? 'They');
      else if (m.code === 'rebirth_refused') onRebirthRefused(m.replyTo, m.reason);
      else if (m.code === 'journal_refused') onJournalRefused(m.replyTo, m.reason);
      else if (m.code === 'delete_refused') onDeleteRefused(m.replyTo);
      else if (m.code === 'settle_refused') onSettleRefused(m.replyTo, m.reason);
      else if (m.code === 'settle_first')
        break; // creation is open: nothing else answers until you've made one
      else if (m.replyTo) talkError(m.code, talkingName() ?? 'They');
      break;
    case 'chess':
      onChess(m);
      break;
    case 'chessWaiting':
      onChessWaiting(m);
      break;
    case 'talkHeard':
      onTalkHeard(m);
      break;
    case 'talkGroup':
      onTalkGroup(m.npcId, m.members);
      break;
    case 'accountDeleted':
      // gone for good: never reconnect (the server closes the socket next), and only the closing line shows
      net?.close();
      showDeleted();
      break;
    case 'joined':
      if (m.player.id === myId) myName = m.player.name;
      upsertSettler(m.player, myId);
      break;
    case 'left':
      clearEffect(m.playerId);
      removeSettler(m.playerId);
      break;
    case 'chat': {
      if (m.mode === 'whisper') {
        // private: in your log only, never a bubble over anyone
        if (m.fromId === myId) chatLine(`you whisper to ${m.toName ?? 'them'}: ${m.text}`, 'whisper');
        else chatLine(`${m.fromName} whispers to you: ${m.text}`, 'whisper');
        break;
      }
      const who = m.fromId === myId ? 'You' : m.fromName;
      chatLine(`${who}: ${m.text}`);
      if (inBubbleRange(m.x, m.z)) addBubble(who, m.text, m.x, m.z, () => headOf(m.fromId));
      break;
    }
    case 'inventory':
      // labels first: nothing is drawn with a name you haven't earned, even for a frame
      setItemLabels(m.labels);
      setInventory({ capacity: m.capacity, items: m.items });
      talkBagChanged();
      break;
    case 'fungi':
      setFungi(m.spots);
      break;
    case 'forum':
      setForum(m);
      break;
    case 'camps':
      setCamps(m.camps, myId);
      break;
    case 'townEvents':
      setTownEvents(m.events);
      break;
    case 'townsfolk':
      setCastArrived(m.npcIds);
      break;
    case 'slept':
      slept(m.underStars === true);
      break;
    case 'needs':
      onNeeds(m);
      break;
    case 'ghost':
      livesOnGhost(m);
      if (m.state === 'final') onFinal();
      else onGhost(m);
      break;
    case 'reborn':
      onReborn(m);
      break;
    case 'settled':
      myName = m.name;
      onSettled(m);
      selfLook(m.look);
      {
        // a new arrival's home: the server has put you at your tent's door (absent while its flag is off)
        const { pose } = m as { pose?: { x: number; z: number; rotY: number } };
        if (pose) placeMe([{ id: myId, ...pose }], true);
      }
      break;
    case 'journal':
      // the one sent on joining is the journal you already had (no gift line); a gift comes from a talk, much later
      onJournal(m.journal, talkingWith(), performance.now() - welcomedAt < JOIN_BURST_MS);
      break;
    case 'journalSaved':
      onJournalSaved(m);
      break;
    case 'memorials':
      setMemorials(m.memorials);
      break;
    case 'survival':
      onSurvival(m);
      break;
    case 'lesson':
      onLesson(m.lesson);
      break;
    case 'requests':
      onRequests(m);
      break;
    case 'npcLines':
      onNpcLines(m.npcId, m.lines);
      break;
    case 'effect':
      onEffect(m);
      break;
    case 'guide':
      onGuide(m);
      break;
    case 'weather':
      onWeather(m);
      break;
    case 'voice':
      voice().onVoice(m.hear);
      break;
    case 'voiceBlocks':
      voice().onBlocks(m.blocked);
      break;
    case 'voiceTalking':
      voice().onTalking(m.playerId, m.talking);
      break;
    case 'adminWelcome':
      setAlerts(m.alerts);
      enableRelationships();
      enableOps();
      break;
    case 'adminAlert':
      addAlert(m.alert);
      break;
    case 'dealWares':
      onDealWares(m);
      break;
    case 'dealCard':
      onDealCard(m);
      break;
    case 'dealSuggest':
      dealSuggested(m.npcId, m);
      break;
    case 'dealDone':
      onDealDone(m);
      break;
    case 'agreements':
      onAgreements(m);
      break;
    default:
      break;
  }
}

const sentForTests: { npcId: string; text: string }[] = [];
const voiceForTests: string[] = [];
const deletesForTests: string[] = [];
let typedForTests = 0;
/** For tests (no server): talk as if connected, keeping what would be sent. */
export function fakeConnection(): void {
  setExportUrl('/me/export?as=Test');
  setDeleteSender((confirm) => {
    deletesForTests.push(confirm);
    return `del${deletesForTests.length}`;
  }, confirmName);
  setTalkSender({
    talk: (npcId, text) => {
      sentForTests.push({ npcId, text });
      talkingTo = npcId;
      return true;
    },
    typing: () => void typedForTests++,
    ask: (itemId) => {
      asksForTests.push(itemId);
      talkingTo = 'hank';
      asks.add(`ask${asksForTests.length}`);
      return true;
    },
  });
  setLessonSender({
    lessonReport: (step, what) => void lessonForTests.push({ op: 'report', step, what }),
    lessonSkip: () => void lessonForTests.push({ op: 'skip' }),
    offer: (npcId, item) => void lessonForTests.push({ op: 'offer', npcId, item }),
    together: (npcId) => void lessonForTests.push({ op: 'together', npcId }),
  });
  setActSender((a) => {
    actsForTests.push(a);
    return `act${actsForTests.length}`;
  });
  setVoiceTransport(
    (op) => `/voice/${op}`,
    (talking) => void voiceForTests.push(talking ? 'talk' : 'stop'),
    (id, blocked) => void voiceForTests.push(`${blocked ? 'block' : 'unblock'} ${id}`),
  );
  setReportSender((playerId, reason) => {
    reportsForTests.push({ playerId, reason });
    return `report${reportsForTests.length}`;
  });
  setDealSender((a) => {
    dealsForTests.push(a);
    return `deal${dealsForTests.length}`;
  });
  setRebirthSender((settler) => {
    rebirthsForTests.push(settler);
    return `rebirth${rebirthsForTests.length}`;
  });
  setChatSender((text, to) => {
    chatForTests.push(to ? { text, to } : { text });
    return true;
  });
  setSettleSender((settler) => {
    settlesForTests.push(settler);
    return `settle${settlesForTests.length}`;
  });
  setJournalSender({
    save: (d) => {
      journalForTests.push({ op: 'save', ...d });
      return `journal${journalForTests.length}`;
    },
    del: (entryId) => {
      journalForTests.push({ op: 'delete', entryId });
      return `journal${journalForTests.length}`;
    },
    share: (entryId) => {
      journalForTests.push({ op: 'share', entryId });
      return `journal${journalForTests.length}`;
    },
  });
  setChessSender(
    (op) => {
      chessForTests.push(op);
      return `chess${chessForTests.length}`;
    },
    () => 'p_me',
  );
}
const chessForTests: ChessOp[] = [];
const journalForTests: Record<string, unknown>[] = [];
/** Your own look: rebuilt only when it changes (a reconnect's welcome sends the same one again). */
let selfLookKey: string | null = null;
function selfLook(look: SettlerLook | undefined): void {
  const key = look ? JSON.stringify(look) : '';
  if (key === selfLookKey) return;
  selfLookKey = key;
  setSelfLook(genomeOf(look));
}
/** What the server sends straight after `welcome` (your journal, deals…) arrives within this. */
const JOIN_BURST_MS = 3000;
let welcomedAt = -Infinity;
const chatForTests: { text: string; to?: string }[] = [];
const rebirthsForTests: unknown[] = [];
const settlesForTests: unknown[] = [];
const asksForTests: string[] = [];
const dealsForTests: unknown[] = [];
const actsForTests: unknown[] = [];
const lessonForTests: unknown[] = [];
const reportsForTests: { playerId: string; reason: string }[] = [];
export const sentState = () => ({
  talk: [...sentForTests],
  deleteAccount: [...deletesForTests],
  typing: typedForTests,
  act: [...actsForTests],
  lesson: [...lessonForTests],
  report: [...reportsForTests],
  voice: [...voiceForTests],
  deal: [...dealsForTests],
  rebirth: [...rebirthsForTests],
  settle: [...settlesForTests],
  ask: [...asksForTests],
  chess: [...chessForTests],
  journal: [...journalForTests],
  chat: [...chatForTests],
});

/** For tests: feed a message as if it came from the server (parsed the same way the client parses). */
export function feed(raw: unknown): void {
  route(ServerMessage.parse(raw));
}

function status(s: Status): void {
  online = s === 'online';
  if (s === 'adults') askAdult(() => net?.reconnectTo(adultUrl?.(true) ?? ''));
  if (!chip) return;
  chip.dataset.status = s;
  chip.replaceChildren();
  const t = document.createElement('span');
  t.textContent = {
    connecting: 'Connecting…',
    online: 'Online',
    reconnecting: 'Reconnecting…',
    refresh: 'The hollow has changed.',
    left: 'This settler has left the hollow.',
    adults: 'Not connected.',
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

/** The socket's address, with or without `adult=1` (set by initOnline). */
let adultUrl: ((adultOk: boolean) => string) | null = null;

/** "What is this?" asks waiting for an answer: their refusals go to the talk box, not the notes. */
const asks = new Set<string>();

export function initOnline(): void {
  const as = devIdentity(location.search);
  if (!as) return; // solo
  chip = document.createElement('div');
  chip.id = 'netStatus';
  document.body.append(chip);
  const q = `as=${encodeURIComponent(as)}`;
  setSeenUrl((id) => `/admin/alerts/${encodeURIComponent(id)}/seen?${q}`);
  setRelationshipsUrl(`/admin/relationships?${q}`);
  setOpsUrls(`/admin/ops-alerts?${q}`, (id) => `/admin/ops-alerts/${encodeURIComponent(id)}/seen?${q}`);
  setExportUrl(`/me/export?${q}`);
  // adults only (accounts.md §17): a device that has said yes says so on every connection; otherwise the server asks
  // for it only if this is a new account (4005), and the card asks the player
  // a local test account makes its first settler only when asked (`&create=1`, server/town.ts); pass that on
  const create = new URLSearchParams(location.search).get('create') === '1' ? '&create=1' : '';
  const wsUrl = (adultOk: boolean) =>
    `${location.origin.replace(/^http/, 'ws')}/ws?${q}${create}${adultOk ? '&adult=1' : ''}`;
  adultUrl = wsUrl;
  net = new NetClient(wsUrl(saidAdult()), as, { message: route, status });
  setDeleteSender((confirm) => net?.deleteAccount(confirm) ?? '', confirmName);
  setTalkSender({
    talk: (npcId, text) => {
      if (!net || !online) return false;
      talkingTo = npcId;
      net.talk(npcId, text);
      return true;
    },
    // throttled in NetClient (src/net/typing.ts), so every keystroke can call it
    typing: (npcId) => {
      if (net && online) net.typing(npcId, Date.now());
    },
    ask: (itemId) => {
      if (!net || !online) return false;
      talkingTo = 'hank';
      asks.add(net.ask(itemId));
      return true;
    },
  });
  setLessonSender({
    lessonReport: (step, what) => net && online && net.lessonReport(step, what),
    lessonSkip: () => net && online && net.lessonSkip(),
    offer: (npcId, item) => net && online && net.offer(npcId, item),
    together: (npcId) => net && online && net.together(npcId),
  });
  setActSender((a) => (net && online ? net.act(a) : ''));
  setDealSender((a) => (net && online ? net.deal(a) : ''));
  setChessSender(
    (a) => (net && online ? net.chess(a) : ''),
    () => myId,
  );
  // a report waiting while you reconnect is resent with the same msgId (NetClient), so it's sent even then
  setReportSender((playerId, reason) => (net ? net.report(playerId, reason) : ''));
  setVoiceTransport(
    (op) => `/voice/${op}?${q}`,
    (talking) => net?.voiceTalk(talking),
    (id, blocked) => net?.voiceBlock(id, blocked),
  );
  setRebirthSender((settler) => (net && online ? net.rebirth(settler) : ''));
  setSettleSender((settler) => (net && online ? net.settle(settler) : ''));
  // the journal (J1): '' while offline, so the page keeps the draft and says it isn't connected; sharing waits for J4
  setJournalSender({
    save: (d) => (net && online ? net.journalSave(d) : ''),
    del: (entryId) => (net && online ? net.journalDelete(entryId) : ''),
  });
  setSleepCloser(() => net?.close());
  setChatSender((text, to) => {
    if (!net || !online) return false;
    net.chat(text, to);
    return true;
  });
  net.connect();
}

/** Each frame: tell the server where you are (NetClient throttles this to MOVE_SEND_HZ). */
export function updOnline(nowMs: number): void {
  if (net && G.started && G.mode === 'land') net.move(P.x, P.y, P.z, G.yaw, nowMs);
}
