// The rules and the bots. Nothing in here touches the page, so tests can run it in Node.
const G = ['House', 'Techno', 'Disco', 'Bolly'],
  NIGHTS = 6,
  R = (n) => Math.floor(Math.random() * n);
const GEAR = {
  phones: ['Good headphones', 'Record shop and lucky dip give 1 extra record', 4],
  decks: ['Better decks', 'Studio makes 1 extra mix each visit', 4],
  pr: ['PR manager', 'Every gig brings 2 extra fans', 5],
  crew: ['Fourth crew member', 'One extra move every night, from tomorrow', 6],
};
const SPOTS = [
  ['shop', 'Record shop'],
  ['dip', 'Lucky dip'],
  ['studio', 'Studio'],
  ['gig', 'Play a gig'],
  ['wed', 'Wedding shift'],
  ['gear', 'Gear shop'],
  ['usb', 'Steal a USB'],
  ['viral', 'Go viral'],
];
const VENUES = [
  [
    'Rooftop sundowner',
    'Basement rave',
    'House party',
    'Late-night radio',
    'Brewery Sunday',
    'Cousin’s sangeet',
  ],
  [
    'Warehouse afterparty',
    'College fest',
    'Beach sunrise',
    'Fashion week',
    'Metro station pop-up',
    'Startup launch',
  ],
  ['Main stage', 'New Year’s Eve', 'Stadium opener', 'Hilltop festival'],
];
const slotsOf = (S, id) =>
  id == 'wed'
    ? 99
    : ['shop', 'studio', 'gig'].includes(id)
      ? [2, 2, 3, 3, 4][S.P.length - 1]
      : id == 'dip' && S.P.length > 3
        ? 2
        : 1;
function newGig() {
  const k = [2, 2, 3, 3, 3, 4][R(6)],
    need = [0, 0, 0, 0];
  for (let i = 0; i < k; i++) {
    let g = R(4);
    if (need[g] > 1) g = (g + 1) % 4;
    need[g]++;
  }
  const v = VENUES[k - 2];
  return { name: v[R(v.length)], need, fans: [4, 7, 11][k - 2] + R(2), cash: k - 1 };
}
function newGame(names, n) {
  const bots = ['DJ Namkeen', 'Bass Rani', 'Uncle Untz', 'Filter Kaapi'];
  const H = names.length,
    P = [...names, ...bots.slice(0, n)].map((name, i) => ({
      name,
      bot: i >= H,
      cash: 4,
      fans: 0,
      crew: 3,
      left: 3,
      rec: [0, 0, 0, 0],
      mix: [0, 0, 0, 0],
      up: {},
      gigs: 0,
    }));
  P.forEach((p) => {
    p.rec[R(4)]++;
    p.rec[R(4)]++;
  });
  const hot = [];
  while (hot.length < NIGHTS + 1) {
    const g = R(4);
    if (g != hot.at(-1)) hot.push(g);
  }
  const S = {
    P,
    hot,
    night: 0,
    first: 0,
    turn: R(P.length),
    used: {},
    gigs: [0, 0, 0, 0].map(newGig),
    log: [],
    over: false,
    swapped: false,
  };
  S.first = S.turn;
  uniq(S);
  return S;
}
function uniq(S) {
  const seen = new Set();
  S.gigs.forEach((g, i) => {
    let t = 0;
    while (seen.has(S.gigs[i].name) && t++ < 30) S.gigs[i] = newGig();
    seen.add(S.gigs[i].name);
  });
}
const sum = (a) => a.reduce((x, y) => x + y, 0),
  free = (S, id) => (S.used[id] || []).length < slotsOf(S, id);
const canGig = (p, g) => g.need.every((n, i) => p.mix[i] >= n);
const worth = (S, p, g) => g.fans + (g.need[S.hot[S.night]] ? 2 : 0) + (p.up.pr ? 2 : 0);
const targets = (S, i) =>
  S.P.map((q, j) => j).filter((j) => j != i && S.P[j].fans >= S.P[i].fans && sum(S.P[j].mix));
function why(S, id) {
  const i = S.turn,
    p = S.P[i];
  if (!free(S, id)) return 'Full tonight';
  if (id == 'shop' && p.cash < 2) return 'You don’t have enough cash for records';
  if (id == 'studio' && !sum(p.rec)) return 'You have no records';
  if (id == 'gig' && !S.gigs.some((g) => canGig(p, g))) return 'You don’t have the mixes yet';
  if (id == 'gear' && !Object.keys(GEAR).some((k) => !p.up[k] && p.cash >= GEAR[k][2]))
    return 'You can’t afford an upgrade yet';
  if (id == 'usb' && !targets(S, i).length) return 'Nobody worth robbing';
  return '';
}
function say(S, t) {
  S.log.unshift(t);
  S.log.length > 40 && S.log.pop();
}
function act(S, a) {
  const i = S.turn,
    p = S.P[i],
    id = a.id;
  if (S.over || why(S, id)) return false;
  let t = '';
  if (id == 'shop') {
    const n = p.up.phones ? 3 : 2;
    p.cash -= 2;
    p.rec[a.g] += n;
    t = `bought ${n} ${G[a.g]} records (−₹2)`;
  }
  if (id == 'dip') {
    const got = [];
    for (let k = 0; k < (p.up.phones ? 4 : 3); k++) {
      const g = R(4);
      p.rec[g]++;
      got.push(G[g]);
    }
    t = 'dug up ' + got.join(', ');
  }
  if (id == 'studio') {
    const m = a.m;
    if (!m || !sum(m) || sum(m) > (p.up.decks ? 4 : 3) || m.some((n, g) => n > p.rec[g])) return false;
    m.forEach((n, g) => {
      p.rec[g] -= n;
      p.mix[g] += n;
    });
    t =
      'made ' +
      m
        .map((n, g) => (n ? `${n} ${G[g]}` : ''))
        .filter(Boolean)
        .join(' and ') +
      (sum(m) > 1 ? ' mixes' : ' mix');
  }
  if (id == 'gig') {
    const g = S.gigs[a.i];
    if (!g || !canGig(p, g)) return false;
    const f = worth(S, p, g);
    g.need.forEach((n, k) => (p.mix[k] -= n));
    p.fans += f;
    p.cash += g.cash;
    p.gigs++;
    t = `played “${g.name}” for ${f} fans (+₹${g.cash})`;
    S.gigs[a.i] = newGig();
    let k = 0;
    while (k++ < 30 && S.gigs.some((x, j) => j != a.i && x.name == S.gigs[a.i].name)) S.gigs[a.i] = newGig();
  }
  if (id == 'wed') {
    p.cash += 3;
    t = 'played a wedding (+₹3)';
  }
  if (id == 'gear') {
    const u = GEAR[a.u];
    if (!u || p.up[a.u] || p.cash < u[2]) return false;
    p.cash -= u[2];
    p.up[a.u] = 1;
    if (a.u == 'crew') p.crew++;
    t = 'bought: ' + u[0].toLowerCase() + ` (−₹${u[2]})`;
  }
  if (id == 'usb') {
    if (!targets(S, i).includes(a.t)) return false;
    const q = S.P[a.t],
      bag = q.mix.flatMap((n, g) => Array(n).fill(g)),
      g = bag[R(bag.length)];
    q.mix[g]--;
    p.mix[g]++;
    t = `stole a ${G[g]} mix from ${q.name}`;
  }
  if (id == 'viral') {
    p.fans += 2;
    S.nextFirst = i;
    t = 'went viral for 2 fans';
  }
  (S.used[id] = S.used[id] || []).push(i);
  p.left--;
  say(S, `${p.name} ${t}.`);
  S.last = id;
  next(S);
  return true;
}
function next(S) {
  S.swapped = false;
  const n = S.P.length;
  for (let k = 1; k <= n; k++) {
    const j = (S.turn + k) % n;
    if (S.P[j].left > 0) {
      S.turn = j;
      return;
    }
  }
  S.night++;
  if (S.night >= NIGHTS) {
    S.over = true;
    S.P.forEach((p) => {
      p.spare = sum(p.mix);
      p.fans += p.spare;
    });
    return;
  }
  S.first = S.nextFirst ?? (S.first + 1) % n;
  delete S.nextFirst;
  S.turn = S.first;
  S.used = {};
  S.P.forEach((p) => (p.left = p.crew));
  say(S, `Night ${S.night + 1}. ${G[S.hot[S.night]]} is hot, and ${S.P[S.first].name} goes first.`);
}
// ---------- bots ----------
function aim(S, p) {
  let best = null,
    bv = -1e9;
  const nights = NIGHTS - S.night;
  S.gigs.forEach((g) => {
    let lackM = 0,
      lackR = 0;
    g.need.forEach((n, k) => {
      const m = Math.max(0, n - p.mix[k]);
      lackM += m;
      lackR += Math.max(0, m - p.rec[k]);
    });
    const v = worth(S, p, g) - lackM * 1.3 - lackR * 1.5 - (lackR > 1 && nights < 2 ? 6 : 0);
    if (v > bv) {
      bv = v;
      best = g;
    }
  });
  return best;
}
const useful = (p, g, k) => g.need[k] - p.mix[k] - p.rec[k];
function botMove(S) {
  const i = S.turn,
    p = S.P[i],
    g = aim(S, p),
    late = NIGHTS - S.night,
    A = [],
    add = (v, a) => why(S, a.id) || A.push([v + Math.random() * 1.2, a]);
  S.gigs.forEach((x, k) => canGig(p, x) && add(worth(S, p, x) + 3, { id: 'gig', i: k }));
  const cap = p.up.decks ? 4 : 3,
    m = [0, 0, 0, 0];
  let u = 0;
  for (let k = 0; k < 4; k++)
    while (sum(m) < cap && m[k] < p.rec[k] && p.mix[k] + m[k] < g.need[k]) {
      m[k]++;
      u++;
    }
  for (let t = 0; sum(m) < cap && t < 9; t++) {
    const k = [0, 1, 2, 3]
      .filter((k) => p.rec[k] > m[k])
      .sort((a, b) => p.mix[a] + m[a] - p.mix[b] - m[b])[0];
    if (k == null) break;
    m[k]++;
  }
  if (sum(m)) add(1.5 + u * 2 + (sum(m) - u) * 0.7, { id: 'studio', m });
  const lack = [0, 1, 2, 3].map((k) => Math.max(0, useful(p, g, k)));
  const k = lack.indexOf(Math.max(...lack));
  const dig = late < 2 && p.left < 2 ? -3 : 0;
  add(1 + lack[k] * 1.6 + dig, { id: 'shop', g: k });
  add(2.2 + (sum(lack) > 1 ? 1 : 0) + dig, { id: 'dip' });
  add(1.2 + (p.cash < 2 ? 1.2 : 0) - (late < 2 ? 2 : 0), { id: 'wed' });
  if (late > 2)
    for (const x of ['crew', 'decks', 'phones', 'pr'])
      if (!p.up[x] && p.cash >= GEAR[x][2]) {
        add(x == 'crew' ? 5 + late * 0.5 : 3.6 + late * 0.3, { id: 'gear', u: x });
        break;
      }
  const T = targets(S, i);
  const top = Math.max(...T.map((j) => S.P[j].fans));
  const richest = T.filter((j) => S.P[j].fans == top);
  if (T.length) add(3.1, { id: 'usb', t: richest[R(richest.length)] });
  add(2.7 + (late < 2 ? 1 : 0), { id: 'viral' });
  A.sort((a, b) => b[0] - a[0]);
  return A[0][1];
}
function offerSwap(S, j, give, get) {
  const p = S.P[S.turn],
    q = S.P[j];
  if (S.swapped || p.rec[give] < 1 || q.rec[get] < 1 || give == get) return null;
  S.swapped = true;
  const g = aim(S, q),
    a = useful(q, g, give) > 0,
    b = useful({ rec: q.rec.map((n, k) => n - (k == get)), mix: q.mix }, g, get) > 0,
    yes = (a && !b) || (a == b && Math.random() < 0.35);
  if (yes) {
    p.rec[give]--;
    q.rec[give]++;
    q.rec[get]--;
    p.rec[get]++;
  }
  say(
    S,
    yes
      ? `${q.name} swapped ${G[get]} for ${p.name}’s ${G[give]}.`
      : `${q.name} turned down ${p.name}’s swap.`,
  );
  return yes;
}
function canSwap(S, j, give, get) {
  const p = S.P[S.turn],
    q = S.P[j];
  return !S.over && !S.swapped && q && j != S.turn && give != get && p.rec[give] > 0 && q.rec[get] > 0;
}
function result(S, by, yes) {
  S.res = { n: (S.res ? S.res.n : 0) + 1, by, yes, text: S.log[0] };
}
function answerSwap(S, yes) {
  const o = S.offer;
  if (!o) return;
  delete S.offer;
  const p = S.P[o.by],
    q = S.P[o.to];
  yes = yes && p.rec[o.give] > 0 && q.rec[o.get] > 0;
  if (yes) {
    p.rec[o.give]--;
    q.rec[o.give]++;
    q.rec[o.get]--;
    p.rec[o.get]++;
  }
  say(
    S,
    yes
      ? `${q.name} swapped ${G[o.get]} for ${p.name}’s ${G[o.give]}.`
      : `${q.name} turned down ${p.name}’s swap.`,
  );
  result(S, o.by, yes);
}
const gi = (x) => Number.isInteger(x) && x >= 0 && x < 4;
function okMove(a) {
  return (
    a &&
    typeof a == 'object' &&
    SPOTS.some((x) => x[0] == a.id) &&
    (a.id != 'shop' || gi(a.g)) &&
    (a.id != 'gig' || gi(a.i)) &&
    (a.id != 'gear' || Object.keys(GEAR).includes(a.u)) &&
    (a.id != 'usb' || Number.isInteger(a.t)) &&
    (a.id != 'studio' ||
      (Array.isArray(a.m) && a.m.length == 4 && a.m.every((n) => Number.isInteger(n) && n >= 0 && n < 5)))
  );
}

export {
  G,
  NIGHTS,
  GEAR,
  SPOTS,
  slotsOf,
  newGame,
  sum,
  free,
  canGig,
  worth,
  targets,
  why,
  act,
  botMove,
  offerSwap,
  canSwap,
  result,
  answerSwap,
  gi,
  okMove,
};
