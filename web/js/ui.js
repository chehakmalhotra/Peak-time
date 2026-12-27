// Drawing the board and handling clicks. S is the game state (see CONTRIBUTING.md).
// Text that came from a person must go through esc() before it joins any HTML.
const $ = (i) => document.getElementById(i),
  esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';');
const PC = ['#fff1e0', '#6fe0c4', '#ff8f7a', '#c9b2ff', '#f2c14b'],
  gc = (g) => `--c:var(--g${g})`;
let S = null,
  ME = -1;
const BLANK = { name: '', cash: 0, fans: 0, crew: 0, left: 0, rec: [0, 0, 0, 0], mix: [0, 0, 0, 0], up: {} },
  meP = () => S.P[ME] || BLANK;
const chips = (a, w = '') =>
  a.map((n, g) => (n ? `<span class="chip" style="${gc(g)}">${n} ${G[g]}${w}</span>` : '')).join('');
const mine = () => S && !S.over && S.turn == ME;
const pays = (n) => `<span class="pays">−\u202f₹${n}</span>`,
  earns = (n) => `<span class="earns">+\u202f₹${n}</span>`,
  tint = (t) =>
    esc(t)
      .replace(/−₹(\d+)/g, (_, n) => pays(n))
      .replace(/\+₹(\d+)/g, (_, n) => earns(n));
const does = (id, p) =>
  ({
    shop: `${p.up.phones ? 3 : 2} of one genre ${pays(2)}`,
    dip: `${p.up.phones ? 4 : 3} random records`,
    studio: `Make up to ${p.up.decks ? 4 : 3} mixes`,
    gig: 'Mixes into fans',
    wed: `Play the shaadi ${earns(3)}`,
    gear: 'Buy an upgrade',
    usb: 'Take a rival’s mix',
    viral: '2 fans, go first next',
  })[id];
const GN = { phones: 'headphones', decks: 'decks', pr: 'PR', crew: '4th crew' };
const cache = {};
let stageState = { hot: -1, nt: -1, nextHot: -1 };
function setHtml(id, html) {
  if (cache[id] === html) return false;
  cache[id] = html;
  $(id).innerHTML = html;
  return true;
}
function focusKey(el) {
  if (!el || !$('game').contains(el)) return null;
  if (el.id) return '#' + el.id;
  for (const k of ['spot', 'gig', 'dj']) if (el.dataset && el.dataset[k] != null) return `[data-${k}="${el.dataset[k]}"]`;
  return null;
}
function syncStage(nt, h) {
  const nextHot = nt < NIGHTS - 1 ? S.hot[nt + 1] : -1;
  const stage = $('stage');
  if (!stage.querySelector('.stage-main')) {
    stage.innerHTML = `<svg class="stage-disc" viewBox="0 0 100 100" aria-hidden="true">${vinyl(h, 50, 50, 49)}</svg><div class="stage-main"><div class="big"></div><p></p></div><button type="button" class="nx" data-next hidden><svg viewBox="0 0 100 100" role="img" aria-label=""></svg><span></span></button>`;
    stageState = { hot: -1, nt: -1, nextHot: -1 };
  }
  if (stageState.hot !== h) {
    const label = stage.querySelector('.stage-disc circle[fill^="var(--g"]');
    if (label) label.setAttribute('fill', `var(--g${h})`);
    stage.querySelector('.big').textContent = `${G[h]} is hot`;
  }
  if (stageState.hot !== h || stageState.nt !== nt) {
    stage.querySelector('.stage-main p').innerHTML =
      `Night ${nt + 1} of ${NIGHTS}<span class="xt">. ${G[h]} gigs get 2 extra fans.</span>`;
  }
  const nx = stage.querySelector('.nx');
  if (nextHot < 0) {
    nx.hidden = true;
  } else if (stageState.nextHot !== nextHot) {
    nx.hidden = false;
    nx.title = `Tomorrow: ${G[nextHot]}`;
    nx.setAttribute('aria-label', `Tomorrow: ${G[nextHot]}`);
    nx.querySelector('svg').innerHTML = vinyl(nextHot, 50, 50, 49);
    nx.querySelector('svg').setAttribute('aria-label', `Tomorrow: ${G[nextHot]}`);
    nx.querySelector('span').innerHTML = `Tomorrow<br>${G[nextHot]}`;
  }
  stageState = { hot: h, nt, nextHot };
}
function draw() {
  const p = meP(),
    nt = Math.min(S.night, NIGHTS - 1),
    h = S.hot[nt],
    my = mine();
  const prevFocus = $('dlg').open ? null : focusKey(document.activeElement);
  $('game').style.setProperty('--hot', `var(--g${h})`);
  syncStage(nt, h);
  setHtml(
    'gigs',
    S.gigs
      .map((g, i) => {
        const c = canGig(p, g),
          ok = my && c && free(S, 'gig');
        return `<button class="gig ${c ? 'can' : ''}" data-gig="${i}" ${ok ? '' : 'disabled'} style="${gc(g.need.indexOf(Math.max(...g.need)))}"><h3>${g.name}</h3><div class="chips">${chips(g.need)}</div><div class="pay"><span><b>${worth(S, p, g)}</b> fans</span>${earns(g.cash)}</div></button>`;
      })
      .join(''),
  );
  setHtml(
    'spots',
    SPOTS.map(([id, n]) => {
      const u = S.used[id] || [],
        k = slotsOf(S, id);
      return `<button class="spot" data-spot="${id}" aria-disabled="${!my || !!why(S, id)}"><svg viewBox="0 0 52 44" aria-hidden="true">${IC[id]}</svg><h3>${n}</h3><p>${does(id, p)}</p><div class="slots">${Array.from({ length: k > 9 ? u.length + 1 : k }, (_, j) => (j < u.length ? `<span class="slot on" style="--p:${PC[u[j]]}" title="${esc(S.P[u[j]].name)}">${esc(init(S.P[u[j]].name))}</span>` : '<span class="slot"></span>')).join('')}</div></button>`;
    }).join(''),
  );
  setHtml(
    'djs',
    S.P.map((q, j) => [q, j])
      .sort((a, b) => b[0].fans - a[0].fans)
      .map(
        ([q, j]) =>
          `<button type="button" class="dj o${(j - S.first + S.P.length) % S.P.length} ${S.over ? '' : j == S.turn ? 'now' : q.left ? '' : 'out'}" data-dj="${j}" style="--p:${PC[j]};--o:${(j - S.first + S.P.length) % S.P.length}" aria-label="${esc(q.name)}: ${q.fans} fans, tap for details"><span class="face">${esc(init(q.name))}</span><b>${esc(q.name)}</b><div class="fan">${q.fans}<small> fans</small></div><div class="more"><span class="x">₹${q.cash}</span><span class="x">${sum(q.rec)} record${sum(q.rec) == 1 ? '' : 's'}</span>${sum(q.mix) ? `<span class="chips"><span class="x ml">Mixes</span>${q.mix.map((n, g) => (n ? `<span class="chip" style="${gc(g)}" title="${n} ${G[g]}" aria-label="${n} ${G[g]}">${n}</span>` : '')).join('')}</span>` : ''}${
            Object.keys(q.up).length
              ? `<span class="x">Has ${Object.keys(q.up)
                  .map((k) => GN[k])
                  .join(', ')}</span>`
              : ''
          }</div></button>`,
      )
      .join(''),
  );
  const N = S.P.length,
    nx = S.P.map((_, k) => (S.turn + k + 1) % N).find((j) => S.P[j].left > 0 && j != S.turn);
  setHtml(
    'order',
    S.P.map((_, k) => (S.first + k) % N)
      .map((j) => {
        const q = S.P[j],
          c = S.over ? '' : j == S.turn ? 'up' : !q.left ? 'done' : j == nx ? 'next' : '';
        return `<li class="${c}" style="--p:${PC[j]}" ${c == 'up' ? 'aria-current="step"' : ''} title="${esc(q.name)}: ${q.left} crew left"><span class="nm">${esc(q.name)}</span><span class="left">${'<i></i>'.repeat(q.left)}</span></li>`;
      })
      .join(''),
  );
  $('kit').className = my ? 'mine' : '';
  $('kit').style.setProperty('--p', PC[S.over ? 0 : S.turn]);
  setHtml('log', S.log.map((t) => `<li>${tint(t)}</li>`).join('') || '<li>Night one. Send someone out.</li>');
  const latest = tint(S.log[0] || 'Night one. Send someone out.');
  setHtml(
    'kit',
    `<div id="say"><div class="txt"><span>${S.over ? 'That’s a wrap.' : my ? (S.offer ? 'Waiting for ' + esc(S.P[S.offer.to].name) + ' to answer…' : 'Your move. Pick a spot.') : (ME < 0 ? 'You’re watching. ' : '') + esc(S.P[S.turn].name) + ' is moving…'}</span><button type="button" class="logbtn" data-log aria-label="View recent activity"><span class="logtxt">${latest}</span><span class="logmore">Log</span></button></div>${S.over ? '<button class="go" id="res">See results</button>' : host && !my && !S.P[S.turn].bot ? '<button class="quiet" id="skip">Play for them</button>' : ''}</div><div class="stats"><span><b>${p.fans}</b> fans</span><span><b>₹${p.cash}</b> cash</span><span><b>${p.left}</b> crew left</span></div><div class="row">${G.map((g, i) => `<div class="gen" style="${gc(i)}"><b>${g}</b><span>${p.rec[i]} rec</span> <span>${p.mix[i]} mix</span></div>`).join('')}<button id="swap" title="Swap a record with a rival" ${my && !S.swapped && sum(p.rec) ? '' : 'disabled'}>Swap</button></div>`,
  );
  if (prevFocus) {
    const el = $('game').querySelector(prevFocus);
    if (el && !el.disabled) el.focus({ preventScroll: true });
  }
}
const init = (n) => n.replace(/^DJ /i, '').trim().charAt(0).toUpperCase() || '?';
function ask(html) {
  $('dlg').innerHTML = html;
  $('dlg').open || $('dlg').showModal();
}
const close = () => $('dlg').open && $('dlg').close();
const cancel = '<button class="close" data-x>Never mind</button>';
function go(a) {
  close();
  if (mine()) send({ k: 'move', a });
}
let pick = [0, 0, 0, 0],
  sw = {};
function studio() {
  const p = meP(),
    cap = p.up.decks ? 4 : 3,
    n = sum(pick);
  ask(
    `<h2>Studio</h2><p>Pick up to ${cap} records to turn into mixes. You’ve picked ${n}.</p><div class="opts">${G.map((g, i) => `<button class="opt ${pick[i] ? 'on' : ''}" style="${gc(i)}" data-pick="${i}" ${p.rec[i] ? '' : 'disabled'}>${g}: using ${pick[i]} of ${p.rec[i]}</button>`).join('')}<button class="go" data-mix ${n ? '' : 'disabled'}>Make ${n || ''} ${n == 1 ? 'mix' : 'mixes'}</button></div>${cancel}`,
  );
}
function swapper() {
  const p = meP(),
    q = S.P[sw.j];
  ask(`<h2>Swap records</h2><p>Offer one record for one of theirs. You get one try per turn, and it doesn’t use up crew.</p>
 <div class="opts"><b>With</b><div class="chips">${S.P.map((x, j) => (j == ME ? '' : `<button class="opt ${sw.j == j ? 'on' : ''}" data-sj="${j}">${esc(x.name)}</button>`)).join('')}</div><b>You give</b><div class="chips">${G.map((g, i) => (p.rec[i] ? `<button class="opt ${sw.give == i ? 'on' : ''}" style="${gc(i)}" data-sg="${i}">${g}</button>` : '')).join('')}</div>${q ? `<b>You get</b><div class="chips">${G.map((g, i) => (q.rec[i] ? `<button class="opt ${sw.get == i ? 'on' : ''}" style="${gc(i)}" data-st="${i}">${g} (${q.rec[i]})</button>` : '')).join('') || 'They have no records.'}</div>` : ''}<button class="go" data-offer ${sw.j != null && sw.give != null && sw.get != null && sw.give != sw.get ? '' : 'disabled'}>Make the offer</button></div>${cancel}`);
}
function spot(id) {
  const p = meP();
  if (id == 'shop')
    ask(
      `<h2>Record shop</h2><p>Which genre? ${pays(2)}</p><div class="opts">${G.map((g, i) => `<button class="opt" style="${gc(i)}" data-shop="${i}">${g}<small>You have ${p.rec[i]} records and ${p.mix[i]} mixes</small></button>`).join('')}</div>${cancel}`,
    );
  else if (id == 'studio') {
    pick = [0, 0, 0, 0];
    const cap = p.up.decks ? 4 : 3;
    if (sum(p.rec) <= cap) pick = [...p.rec];
    studio();
  } else if (id == 'gig')
    ask(
      `<h2>Play a gig</h2><div class="opts">${S.gigs.map((g, i) => (canGig(p, g) ? `<button class="opt" data-gig="${i}">${g.name}<small>${worth(S, p, g)} fans and ${earns(g.cash)}</small></button>` : '')).join('')}</div>${cancel}`,
    );
  else if (id == 'gear')
    ask(
      `<h2>Gear shop</h2><p>You have ₹${p.cash}.</p><div class="opts">${Object.entries(GEAR)
        .map(
          ([k, u]) =>
            `<button class="opt" data-gear="${k}" ${p.up[k] || p.cash < u[2] ? 'disabled' : ''}>${u[0]} ${p.up[k] ? '(owned)' : pays(u[2])}<small>${u[1]}</small></button>`,
        )
        .join('')}</div>${cancel}`,
    );
  else if (id == 'usb')
    ask(
      `<h2>Steal a USB</h2><p>You’ll get one of their mixes at random.</p><div class="opts">${targets(S, ME)
        .map(
          (j) =>
            `<button class="opt" data-usb="${j}">${esc(S.P[j].name)}<small>${S.P[j].mix
              .map((n, g) => (n ? `${n} ${G[g]}` : ''))
              .filter(Boolean)
              .join(', ')}</small></button>`,
        )
        .join('')}</div>${cancel}`,
    );
  else go({ id });
}
function inspectDj(j) {
  const q = S.P[j];
  if (!q) return;
  const gear = Object.keys(q.up);
  ask(
    `<h2>${esc(q.name)}${j == ME ? ' (you)' : ''}</h2>
    <p><b>${q.fans}</b> fans · <b>₹${q.cash}</b> cash · <b>${q.left}</b> of ${q.crew} crew left</p>
    <div class="opts inspect">
      <div><b>Records (${sum(q.rec)})</b><div class="chips">${sum(q.rec) ? chips(q.rec) : '<span class="muted">None</span>'}</div></div>
      <div><b>Mixes (${sum(q.mix)})</b><div class="chips">${sum(q.mix) ? chips(q.mix) : '<span class="muted">None</span>'}</div></div>
      <div><b>Gear</b><p>${gear.length ? gear.map((k) => esc(GEAR[k][0])).join(', ') : 'No upgrades yet.'}</p></div>
    </div>
    <button class="go" data-x>Done</button>`,
  );
}
function openLog() {
  ask(
    `<h2>What just happened</h2><ol class="loglist">${S.log.map((t) => `<li>${tint(t)}</li>`).join('') || '<li>Night one. Send someone out.</li>'}</ol><button class="go" data-x>Done</button>`,
  );
}
function rules() {
  ask(
    `<h2>How it works</h2><ul><li>Everyone takes turns sending one crew member to a spot. Spots fill up, so order matters.</li><li>Records become mixes in the studio. Gigs need mixes, not records.</li><li>The strip above the gigs shows the turn order, and dots are crew left to send. On a phone, read the DJs left to right and tap any DJ to inspect them.</li><li>Gigs are first come, first served.</li><li>Each night one genre is hot. Gigs that need it bring 2 extra fans.</li><li>You can only steal from someone level with you or ahead of you.</li><li>Most fans after six nights wins. Each unused mix counts as 1 fan at the end.</li></ul><button class="go" data-x>Got it</button>`,
  );
}
function results() {
  const r = [...S.P].sort((a, b) => b.fans - a.fans || b.cash - a.cash),
    w = r[0] == S.P[ME];
  ask(
    `<h2>${w ? 'You own this city' : esc(r[0].name) + ' takes the city'}</h2><p>Unused mixes added 1 fan each. Ties go to whoever has more cash.</p><div class="opts">${r.map((p, i) => `<div class="opt" style="border-radius:10px;${i ? '' : '--c:var(--g3)'}">${i + 1}. ${esc(p.name)}, ${p.fans} fans<small>${p.gigs} gigs played, ${p.spare} unused mixes</small></div>`).join('')}${host ? '<button class="go" data-again>Play again</button>' : '<p>The host can start another one.</p>'}</div><button class="close" data-x>Look at the board</button>`,
  );
}
$('dlg').addEventListener('click', (e) => {
  if (e.target === $('dlg') && !$('dlg').querySelector('[data-ans]')) close();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if ('x' in d) close();
  else if (d.spot) {
    if (mine()) {
      const w = why(S, d.spot);
      if (w) {
        const names = (S.used[d.spot] || []).map((j) => S.P[j].name).join(', ');
        $('say').querySelector('span').textContent = w === 'Full tonight' && names ? `${w} (${names}).` : `${w}.`;
      } else spot(d.spot);
    }
  } else if (d.dj != null) inspectDj(+d.dj);
  else if ('log' in d) openLog();
  else if ('next' in d) {
    const nt = Math.min(S.night, NIGHTS - 1);
    if (nt < NIGHTS - 1 && $('say'))
      $('say').querySelector('span').textContent = `Tomorrow: ${G[S.hot[nt + 1]]} is hot (+2 fans).`;
  } else if (d.gig) go({ id: 'gig', i: +d.gig });
  else if (d.shop) go({ id: 'shop', g: +d.shop });
  else if (d.gear) go({ id: 'gear', u: d.gear });
  else if (d.usb) go({ id: 'usb', t: +d.usb });
  else if (d.pick) {
    const p = meP(),
      i = +d.pick,
      cap = p.up.decks ? 4 : 3;
    pick[i] = pick[i] >= p.rec[i] || sum(pick) >= cap ? 0 : pick[i] + 1;
    studio();
  } else if ('mix' in d) go({ id: 'studio', m: pick });
  else if (d.sj) {
    sw.j = +d.sj;
    sw.get = null;
    swapper();
  } else if (d.sg) {
    sw.give = +d.sg;
    swapper();
  } else if (d.st) {
    sw.get = +d.st;
    swapper();
  } else if ('offer' in d) {
    close();
    send({ k: 'swap', j: sw.j, give: sw.give, get: sw.get });
  } else if (d.ans) {
    close();
    send({ k: 'answer', yes: d.ans == 'y' });
  } else if ('again' in d) host && toLobby();
  else if (b.id == 'quit')
    ask(
      `<h2>End this game?</h2><p>Everyone goes back to the lobby.</p><div class="opts"><button class="go" data-again>End it</button></div>${cancel}`,
    );
  else if (b.id == 'skip') {
    if (S.turn != ME) playForThem();
  } else if (b.id == 'startg') startGame();
  else if (d.bots) setBots(+d.bots);
  else if (d.kick) removePlayer(d.kick);
  else if (b.id == 'swap') {
    sw = {};
    swapper();
  } else if (b.id == 'help') rules();
  else if (b.id == 'res') results();
  else if (b.id == 'snd') {
    on = !on;
    b.textContent = on ? 'Sound on' : 'Sound off';
    on ? play() : stop();
  }
});
