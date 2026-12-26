// Bots play thousands of games. Fails on an illegal move, a stuck game or an unfair seat.
// Run: node tests/balance.js
const fs = require('fs');
const path = require('path');
const rules = fs.readFileSync(path.join(__dirname, '../web/js/engine.js'), 'utf8');
const { newGame, botMove, act, sum } = new Function(rules + '; return { newGame, botMove, act, sum };')();

const GAMES = 3000;
let failed = false;
for (const bots of [1, 2, 3, 4]) {
  const players = bots + 1;
  const wins = Array(players).fill(0);
  let best = 0;
  let worst = 0;
  let gigs = 0;
  for (let g = 0; g < GAMES; g++) {
    const S = newGame(['A'], bots);
    for (let moves = 0; !S.over; moves++) {
      const move = botMove(S);
      if (!act(S, move)) throw Error('Illegal bot move: ' + JSON.stringify(move));
      if (moves > 400) throw Error('The game never ends');
      for (const p of S.P)
        if (p.cash < 0 || [...p.rec, ...p.mix].some((n) => n < 0)) throw Error('Went below zero');
    }
    const fans = S.P.map((p) => p.fans);
    const top = Math.max(...fans);
    const winners = fans.flatMap((f, i) => (f == top ? [i] : []));
    for (const w of winners) wins[w] += 1 / winners.length;
    best += top;
    worst += Math.min(...fans);
    gigs += sum(S.P.map((p) => p.gigs)) / players;
  }
  const share = wins.map((w) => w / GAMES);
  const fair = share.every((s) => Math.abs(s - 1 / players) < 0.05);
  if (!fair) failed = true;
  console.log(
    `${players} players: ${fair ? 'fair' : 'UNFAIR'}, wins by seat ${share.map((s) => Math.round(s * 100) + '%').join(' ')},` +
      ` winner ${(best / GAMES).toFixed(0)} fans, last ${(worst / GAMES).toFixed(0)}, ${(gigs / GAMES).toFixed(1)} gigs each`,
  );
}
process.exit(failed ? 1 : 0);
