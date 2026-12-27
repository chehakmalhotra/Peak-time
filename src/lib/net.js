// Rooms and messages. One browser tab (the host) runs the rules in engine.js.
// Everyone else sends requests to it and draws whatever state it sends back.
// In solo mode this tab is the host and nothing goes over the network.
import {
  NIGHTS,
  act,
  answerSwap,
  botMove,
  canSwap,
  gi,
  newGame,
  offerSwap,
  okMove,
  result,
} from './engine.js';
import { blip, isSoundOn, play, setGameVisible, setHot, setSoundOn, stop } from './music.js';

export const MAX_PLAYERS = 5;
const SWAP_WAIT_MS = 25000;
const AWAY_WAIT_MS = 20000;
const BOT_WAIT_MS = 700;

/* global MULTIPLAYER */
export const IS_MULTIPLAYER = typeof MULTIPLAYER !== 'undefined' && Boolean(MULTIPLAYER);

export const load = (key) => {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
};
export const store = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

export function createController(onUpdate) {
  let host = !IS_MULTIPLAYER;
  let room = null;
  let S = null;
  let myId = 'me';
  let version = 0;
  let online = new Set(['me']);
  let joinLink = '';
  let netNote = '';
  let replaced = false;
  let offeredAt = 0;
  let turnKey = '';
  let turnSince = 0;
  let shown = '';
  let wasMine = false;
  let lastLog = '';
  let lastSwap = 0;
  let resultsTimer = null;
  let statusOverride = null;

  let secret = load('pid');
  if (!secret) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    secret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    store('pid', secret);
  }

  const seatOf = (id) => (room ? room.seats.findIndex((s) => s.id == id) : -1);
  const cleanName = (name) =>
    String(name ?? '')
      .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '')
      .trim()
      .slice(0, 14) || 'DJ Nobody';

  function emit(extra = {}) {
    const me = seatOf(myId);
    const hasSave = !IS_MULTIPLAYER && Boolean(load('peaksolo'));
    onUpdate({
      host,
      room: room ? JSON.parse(JSON.stringify(room)) : null,
      S: S ? JSON.parse(JSON.stringify(S)) : null,
      myId,
      me,
      online: new Set(online),
      joinLink,
      netNote,
      replaced,
      hasSave,
      soundOn: isSoundOn(),
      statusOverride,
      ...extra,
    });
  }

  function note(text) {
    netNote = text;
    emit();
  }

  const post = (path, data) =>
    fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Id': secret },
      body: JSON.stringify(data),
    }).catch(() => note('Can’t reach the game. Check you’re on the same Wi-Fi.'));

  function send(message) {
    return host ? handle(myId, message) : post('/do', message);
  }

  let queue = Promise.resolve();
  function share() {
    version++;
    const data = JSON.parse(JSON.stringify({ room, game: S }));
    const v = version;
    if (IS_MULTIPLAYER) queue = queue.then(() => post('/state', { v, data }));
    else store('peaksolo', S && !S.over ? JSON.stringify(data) : '');
    show();
  }

  function take(data, v) {
    version = v;
    room = data ? data.room : null;
    S = data ? data.game : null;
  }

  function fixBots() {
    room.bots = Math.min(room.bots, MAX_PLAYERS - room.seats.length);
    if (room.seats.length + room.bots < 2) room.bots = 1;
  }

  function join(id, wanted) {
    const base = cleanName(wanted);
    let name = base;
    for (let i = 2; room.seats.some((s) => s.id != id && s.name == name); i++)
      name = base.slice(0, 12) + ' ' + i;
    const seat = seatOf(id);
    if (seat >= 0) room.seats[seat].name = name;
    else if (room.seats.length < MAX_PLAYERS) room.seats.push({ id, name });
    else return;
    fixBots();
    share();
  }

  function handle(id, m) {
    if (!host || !room || !m || typeof m != 'object') return;
    if (room.phase == 'lobby') {
      if (m.k == 'join') join(id, m.name);
      return;
    }
    const seat = seatOf(id);
    if (!S || S.over || seat < 0) return;
    if (m.k == 'move' && S.turn == seat && okMove(m.a) && act(S, m.a)) {
      delete S.offer;
      share();
    } else if (m.k == 'swap' && S.turn == seat) {
      const { j, give, get } = m;
      if (!Number.isInteger(j) || !gi(give) || !gi(get) || !canSwap(S, j, give, get)) return;
      if (S.P[j].bot) result(S, seat, offerSwap(S, j, give, get));
      else {
        S.swapped = true;
        S.offer = { by: seat, to: j, give, get };
        offeredAt = Date.now();
      }
      share();
    } else if (m.k == 'answer' && S.offer && S.offer.to == seat) {
      answerSwap(S, m.yes === true);
      share();
    }
  }

  function startGame() {
    if (!host || !room || room.phase != 'lobby' || !room.seats.length) return;
    fixBots();
    S = newGame(
      room.seats.map((s) => s.name),
      room.bots,
    );
    room.phase = 'game';
    share();
  }

  function toLobby() {
    if (!host || !room) return;
    room.phase = 'lobby';
    room.seats = room.seats.filter((s) => s.id == myId || online.has(s.id));
    S = null;
    fixBots();
    share();
  }

  function removePlayer(id) {
    if (!host || !room || room.phase != 'lobby') return;
    room.seats = room.seats.filter((s) => s.id != id);
    fixBots();
    share();
  }

  function setBots(n) {
    if (!host || !room || room.phase != 'lobby') return;
    room.bots = n;
    fixBots();
    share();
  }

  function playForThem() {
    if (!host || !S || S.over) return;
    delete S.offer;
    act(S, botMove(S));
    share();
  }

  function pulse() {
    if (!host || !room || room.phase != 'game' || !S || S.over) return;
    const now = Date.now();
    const key = [S.night, S.turn, S.P[S.turn].left].join('/');
    if (key != turnKey) {
      turnKey = key;
      turnSince = now;
      if (!S.P[S.turn].bot) return;
    }
    if (S.offer) {
      if (now - offeredAt > SWAP_WAIT_MS || !online.has(room.seats[S.offer.to].id)) {
        answerSwap(S, false);
        share();
      }
    } else if (S.P[S.turn].bot) {
      if (now - turnSince > BOT_WAIT_MS) playForThem();
    } else if (!online.has(room.seats[S.turn].id) && now - turnSince > AWAY_WAIT_MS) playForThem();
  }

  function show() {
    if (!room) return;
    if (room.phase == 'lobby') {
      wasMine = false;
      setGameVisible(false);
      if (shown != 'lobby') {
        stop();
        document.title = 'Peak Time';
        scrollTo(0, 0);
      }
      shown = 'lobby';
      statusOverride = null;
      if (resultsTimer) {
        clearTimeout(resultsTimer);
        resultsTimer = null;
      }
      emit({ event: 'lobby' });
      return;
    }

    const me = seatOf(myId);
    const first = shown != 'game';
    shown = 'game';
    setGameVisible(true);
    statusOverride = null;
    if (first) {
      lastSwap = S.res ? S.res.n : 0;
      lastLog = S.log[0];
      scrollTo(0, 0);
      if (isSoundOn()) play();
    }
    setHot(S.hot[Math.min(S.night, NIGHTS - 1)]);
    const my = S && !S.over && S.turn == me;
    const lostTurn = wasMine && !my;
    if (my && !wasMine && !first) {
      navigator.vibrate?.(80);
      blip('turn');
    }
    wasMine = my;
    document.title = my ? 'Your move! Peak Time' : 'Peak Time';
    if (S.log[0] != lastLog) {
      lastLog = S.log[0];
      blip(S.last);
    }

    let swapResult = null;
    if (S.res && S.res.n != lastSwap) {
      lastSwap = S.res.n;
      if (S.res.by == me) swapResult = S.res;
    }

    const openResults = Boolean(S.over && first);
    emit({
      event: first ? 'enter-game' : 'update',
      lostTurn,
      swapResult,
      openResults,
      showResultsSoon: Boolean(S.over && !first),
    });

    if (S.over && !resultsTimer) {
      resultsTimer = setTimeout(() => {
        if (S && S.over) emit({ event: 'show-results' });
      }, 700);
    }
  }

  function findLink() {
    fetch('/info')
      .then((r) => r.json())
      .then((d) => {
        if (d.url == joinLink) return;
        joinLink = d.url;
        if (room && room.phase == 'lobby') emit();
      })
      .catch(() => {});
  }

  function resumeSolo() {
    try {
      const saved = JSON.parse(load('peaksolo'));
      if (!saved.game || !saved.room) throw 0;
      take(saved, 1);
      show();
    } catch {
      store('peaksolo', '');
      show();
    }
  }

  let timers = [];
  let es = null;

  function start() {
    if (IS_MULTIPLAYER) {
      es = new EventSource('/events?id=' + secret);
      es.onerror = () => {
        if (shown != 'game') return note('Connecting…');
        statusOverride = 'Lost the connection. Trying again…';
        emit();
      };
      es.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.t == 'hello') {
          netNote = '';
          myId = m.me;
          if (!host || m.v >= version || m.v == 0) take(m.data, m.v);
          if (m.host && !host) setSoundOn(true);
          host = m.host;
          if (host) {
            if (!room) {
              room = { phase: 'lobby', seats: [], bots: 1 };
              share();
            }
            findLink();
          } else if (!room) note('Waiting for the host’s page to open.');
          show();
        } else if (m.t == 'state' && !host && m.v > version) {
          take(m.data, m.v);
          netNote = '';
          show();
        } else if (m.t == 'online') {
          online = new Set(m.ids);
          if (host && room && room.phase == 'lobby') emit();
        } else if (m.t == 'do') handle(m.from, m.m);
        else if (m.t == 'replaced') {
          host = false;
          es.close();
          replaced = true;
          emit({ event: 'replaced' });
        }
        pulse();
      };
      timers.push(setInterval(() => host && shown == 'lobby' && findLink(), 5000));
    } else {
      setSoundOn(true);
      room = { phase: 'lobby', seats: [], bots: 3 };
      show();
      timers.push(setInterval(pulse, 900));
    }
  }

  function destroy() {
    timers.forEach(clearInterval);
    if (resultsTimer) clearTimeout(resultsTimer);
    if (es) es.close();
    stop();
  }

  return {
    start,
    destroy,
    join: (name) => {
      const cleaned = cleanName(name || 'DJ You');
      store('pname', cleaned);
      send({ k: 'join', name: cleaned });
    },
    send,
    startGame,
    toLobby,
    removePlayer,
    setBots,
    playForThem,
    resumeSolo,
    cleanName,
  };
}
