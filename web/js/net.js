// Rooms and messages. One browser tab (the host) runs the rules in engine.js.
// Everyone else sends requests to it and draws whatever state it sends back.
// In solo mode this tab is the host and nothing goes over the network.

const MAX_PLAYERS = 5;
const SWAP_WAIT_MS = 25000; // a swap offer nobody answers is turned down
const AWAY_WAIT_MS = 20000; // then a bot plays the turn of someone who dropped out
const BOT_WAIT_MS = 700;

let host = !MULTIPLAYER;
let room = null; // { phase: 'lobby' | 'game', seats: [{ id, name }], bots }
let myId = 'me';
let version = 0; // goes up with every change, so late messages are ignored
let online = new Set(['me']);
let joinLink = '';

const load = (key) => {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};
const note = (text) => ($('net').textContent = text);

// ---------- identity and sending ----------

let secret = load('pid');
if (!secret) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  secret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  store('pid', secret);
}
$('nm').value = load('pname');

const post = (path, data) =>
  fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Id': secret },
    body: JSON.stringify(data),
  }).catch(() => note('Can’t reach the game. Check you’re on the same Wi-Fi.'));

// Ask for something: the host handles it directly, everyone else goes through the server.
const send = (message) => (host ? handle(myId, message) : post('/do', message));

let queue = Promise.resolve();
// Host only: tell everyone the new state, in order.
function share() {
  version++;
  const data = JSON.parse(JSON.stringify({ room, game: S }));
  const v = version;
  if (MULTIPLAYER) queue = queue.then(() => post('/state', { v, data }));
  else store('peaksolo', S && !S.over ? JSON.stringify(data) : '');
  show();
}

function take(data, v) {
  version = v;
  room = data ? data.room : null;
  S = data ? data.game : null;
}

// ---------- host: rooms and requests ----------

const seatOf = (id) => (room ? room.seats.findIndex((s) => s.id == id) : -1);

const cleanName = (name) =>
  String(name ?? '')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '')
    .trim()
    .slice(0, 14) || 'DJ Nobody';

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

let offeredAt = 0;
// Never trust a message: it can come from anyone on the Wi-Fi.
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
  if (!host || room.phase != 'lobby' || !room.seats.length) return;
  fixBots();
  S = newGame(
    room.seats.map((s) => s.name),
    room.bots,
  );
  room.phase = 'game';
  share();
}

function toLobby() {
  if (!host) return;
  room.phase = 'lobby';
  room.seats = room.seats.filter((s) => s.id == myId || online.has(s.id));
  S = null;
  fixBots();
  share();
}

function removePlayer(id) {
  if (!host || room.phase != 'lobby') return;
  room.seats = room.seats.filter((s) => s.id != id);
  fixBots();
  share();
}

function setBots(n) {
  if (!host || room.phase != 'lobby') return;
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

let turnKey = '';
let turnSince = 0;
// Host only, about once a second: bots, people who dropped out and unanswered swaps.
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

// ---------- everyone: showing the current state ----------

let shown = ''; // which screen is up
let wasMine = false;
let lastLog = '';
let lastSwap = 0;
let resultsShown = false;

function show() {
  if (!room) return;
  if (room.phase == 'lobby') return showLobby();
  ME = seatOf(myId);
  const first = shown != 'game';
  shown = 'game';
  if (first) {
    close();
    $('start').hidden = true;
    $('game').hidden = false;
    $('quit').hidden = !host;
    $('snd').textContent = on ? 'Sound on' : 'Sound off';
    resultsShown = false;
    lastSwap = S.res ? S.res.n : 0;
    lastLog = S.log[0];
    scrollTo(0, 0);
    if (on) play();
  }
  setHot(S.hot[Math.min(S.night, NIGHTS - 1)]);
  const my = mine();
  if (wasMine && !my) close();
  draw();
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
  showSwap();
  if (S.over && !resultsShown) {
    resultsShown = true;
    setTimeout(() => S && S.over && results(), 700);
  }
}

function showSwap() {
  const offer = S.offer;
  const asking = $('dlg').querySelector('[data-ans]');
  if (offer && offer.to == ME) {
    if (!asking)
      ask(`<h2>Swap?</h2>
        <p>${esc(S.P[offer.by].name)} wants 1 of your ${G[offer.get]} records for 1 of their ${G[offer.give]} records.</p>
        <div class="opts"><button class="go" data-ans="y">Deal</button><button class="opt" data-ans="n">No way</button></div>`);
  } else if (asking) close();
  if (S.res && S.res.n != lastSwap) {
    lastSwap = S.res.n;
    if (S.res.by == ME)
      ask(`<h2>${S.res.yes ? 'Deal' : 'No deal'}</h2><p>${esc(S.res.text)}</p>
        <div class="opts"><button class="go" data-x>Back to the game</button></div>`);
  }
}

function showLobby() {
  ME = -1;
  wasMine = false;
  if (shown != 'lobby') {
    close();
    stop();
    $('game').hidden = true;
    $('start').hidden = false;
    document.title = 'Peak Time';
    scrollTo(0, 0);
  }
  shown = 'lobby';
  const joined = seatOf(myId) >= 0;
  $('play').textContent = joined ? 'Change name' : MULTIPLAYER ? 'Join the game' : 'Play';
  $('resume').hidden = MULTIPLAYER || joined || !load('peaksolo');
  $('lobby').hidden = !joined && !(host && MULTIPLAYER);
  const people = room.seats.length;
  const player = (s) => {
    const away = host && !online.has(s.id) ? ' (away)' : '';
    const remove =
      host && s.id != myId
        ? `<button class="kick" data-kick="${esc(s.id)}" aria-label="Remove ${esc(s.name)}">×</button>`
        : '';
    return `<li>${esc(s.name)}${s.id == myId ? ' (you)' : away}${remove}</li>`;
  };
  const bot = '<li style="opacity:.6">Bot</li>';
  const choices = Array.from({ length: MAX_PLAYERS }, (_, n) => n).filter(
    (n) => n + people <= MAX_PLAYERS && n + people > 1,
  );
  const choice = (n) =>
    `<button class="quiet botn" data-bots="${n}" aria-pressed="${n == room.bots}">${n}</button>`;
  const controls = `<div class="row2">
      <fieldset><legend>Bots</legend><div class="pick">${choices.map(choice).join('')}</div></fieldset>
      <button class="go" id="startg" ${people ? '' : 'disabled'}>Start the night</button></div>`;
  $('lobby').innerHTML = `<div>
      <h2>${joined ? 'You’re in' : 'Waiting for players'}</h2>
      <ul>${room.seats.map(player).join('')}${bot.repeat(room.bots)}</ul>
      ${host ? controls : '<p>The game starts when the host taps Start.</p>'}</div>
    ${host && MULTIPLAYER ? `<div class="qr">${qrSvg(joinLink)}Friends on your Wi-Fi scan this or open<br><b>${esc(joinLink)}</b></div>` : ''}`;
}

function qrSvg(text) {
  if (!text) return '';
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}

$('setup').addEventListener('submit', (e) => {
  e.preventDefault();
  warm();
  const name = cleanName($('nm').value || 'DJ You');
  store('pname', name);
  send({ k: 'join', name });
});

document.addEventListener('pointerdown', () => {
  if (on && ac && ac.state == 'suspended') ac.resume();
  if (on && shown == 'game' && !loop) play();
});

// ---------- connecting ----------

function connect() {
  const events = new EventSource('/events?id=' + secret);
  events.onerror = () => {
    if (shown != 'game') return note('Connecting…');
    const line = $('say') && $('say').querySelector('span');
    if (line) line.textContent = 'Lost the connection. Trying again…';
  };
  events.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t == 'hello') {
      note('');
      myId = m.me;
      // A host that only dropped for a moment keeps its own newer state.
      if (!host || m.v >= version || m.v == 0) take(m.data, m.v);
      if (m.host && !host) on = true; // music on the host only, so phones don't clash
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
      note('');
      show();
    } else if (m.t == 'online') {
      online = new Set(m.ids);
      if (host && room && room.phase == 'lobby') showLobby();
    } else if (m.t == 'do') handle(m.from, m.m);
    else if (m.t == 'replaced') {
      host = false;
      events.close();
      ask('<h2>The game moved to another tab</h2><p>You have it open twice. Use the newer tab.</p>');
    }
    pulse();
  };
  setInterval(() => host && shown == 'lobby' && findLink(), 5000);
}

function findLink() {
  fetch('/info')
    .then((r) => r.json())
    .then((d) => {
      if (d.url == joinLink) return;
      joinLink = d.url;
      if (room && room.phase == 'lobby') showLobby();
    })
    .catch(() => {});
}

function playSolo() {
  on = true;
  room = { phase: 'lobby', seats: [], bots: 3 };
  $('resume').addEventListener('click', () => {
    try {
      const saved = JSON.parse(load('peaksolo'));
      if (!saved.game || !saved.room) throw 0;
      take(saved, 1);
      show();
    } catch {
      store('peaksolo', '');
      showLobby();
    }
  });
  show();
  setInterval(pulse, 900);
}

if (MULTIPLAYER) connect();
else playSolo();
