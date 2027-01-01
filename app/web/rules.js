export function shuffle(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Platzfolge: oben links/rechts, unten links/rechts; beim Zusatzeinzel nur links/rechts.
export function handicaps(ids, {players, step, cap}) {
  function single(a, b) {
    const diff = players[b].ttr - players[a].ttr;
    return Math.sign(diff) * Math.min(cap, Math.floor(Math.abs(diff) / step));
  }
  const top = single(ids[0], ids[1]);
  if (ids.length === 2) return [top];
  const bottom = single(ids[2], ids[3]);
  return [top, bottom, Math.trunc((top + bottom) / 2)];
}

export function points(match, factor) {
  if (match.override) return match.override;
  const extra = match.ids.length === 2;
  if (match.results.includes(null)) return null;
  const totals = [0, 0];
  let wins = 0;
  for (const result of match.results) {
    const [a, b] = result.split(':').map(Number);
    const missing = (extra ? 7 : 5) - a - b;
    totals[0] += 2 * a + missing;
    totals[1] += 2 * b + missing;
    if (a > b) wins++;
  }
  const winner = wins > match.results.length / 2 ? 0 : 1;
  return match.ids.map((_, i) =>
    Math.round(totals[i % 2] * (extra ? factor : 1)) + (i % 2 === winner ? 3 : 0));
}

export function roundPoints(state, round) {
  const values = state.players.map(() => state.pause);
  for (const match of round.matches) {
    const scores = points(match, state.factor);
    match.ids.forEach((id, i) => values[id] = scores?.[i] ?? null);
  }
  return values;
}

export function pauses(state, id) {
  return state.rounds.filter(r => r.done && (r.bye === id || r.out.includes(id))).length;
}

export function byePool(state, active) {
  const counts = active.map(id => pauses(state, id));
  const min = Math.min(...counts);
  return active.filter((_, i) => counts[i] === min);
}

export function byeCount(state, size) {
  return size % (state.extraSingles === false ? 4 : 2);
}

// For compatibility with v2.1.2, additional byes are also in the paid
// pauses list (out). Keep them separate from voluntary pauses on screen.
export function roundBreaks(round) {
  const extra = round.extraByes ?? [];
  return {
    byes: round.bye === null ? [] : [round.bye, ...extra],
    out: round.out.filter(id => !extra.includes(id))
  };
}

const pair = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;

function links([a, b, c, d]) {
  const keys = ['E' + pair(a, b)];
  if (c !== undefined) keys.push('E' + pair(c, d), 'D' + pair(a, c), 'D' + pair(b, d));
  return keys;
}

// Tausche nur innerhalb einer Gruppe und ohne die Zusatzeinzel-Belastung zu erhöhen.
function improve(games, upper, extras, cost) {
  const slots = games.flatMap(game=>game.map((id,i)=>({game,i,top:upper.includes(id)})));
  for (let pass=0;pass<slots.length;pass++) {
    let changed = false;
    for (const a of shuffle(slots)) {
      if (!cost(a.game)) continue;
      for (const b of shuffle(slots)) {
        if (a.top!==b.top || a.game===b.game) continue;
        const x=a.game[a.i], y=b.game[b.i];
        if (a.game.length!==b.game.length && extras[x]!==extras[y]) continue;
        const before = cost(a.game)+cost(b.game);
        a.game[a.i]=y;
        b.game[b.i]=x;
        if (cost(a.game)+cost(b.game)<before) {
          changed=true;
          break;
        }
        a.game[a.i]=x;
        b.game[b.i]=y;
      }
    }
    if (!changed) break;
  }
}

export function draw(state, bye = null) {
  const {players, rounds} = state;
  const extraSingles = state.extraSingles !== false;
  const out = players.flatMap((p, i) => p.active ? [] : [i]);
  const ids = players.flatMap((p, i) => p.active ? [i] : []);
  const needed = byeCount(state, ids.length);
  if (!extraSingles && ids.length < 4)
    throw Error('Ohne Zusatzeinzel sind mindestens vier aktive Spieler erforderlich.');
  if (ids.length < 2 || (bye !== null && (!needed || !ids.includes(bye))) ||
      (extraSingles && needed && bye === null)) throw Error('Bitte Teilnahme und Freilos prüfen.');
  const extraByes = [];
  for (let i = 0; i < needed; i++) {
    const id = i === 0 && bye !== null ? bye : shuffle(byePool(state, ids))[0];
    ids.splice(ids.indexOf(id), 1);
    if (i === 0) bye = id;
    else extraByes.push(id);
  }
  out.push(...extraByes);
  ids.sort((a, b) => players[b].ttr - players[a].ttr || players[a].lot - players[b].lot);
  const extras = players.map(() => 0);
  const seen = new Map();
  for (const r of rounds.filter(r => r.done)) {
    for (const {ids} of r.matches) {
      if (ids.length === 2) ids.forEach(id => extras[id]++);
      for (const key of links(ids)) seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }

  const mid = ids.length / 2;
  const splits = extraSingles && ids.length % 4 ? [mid - 1, mid + 1] : [mid];
  const penalty = game=>links(game).reduce((n,key)=>n+(seen.get(key)??0),0);
  let best, bestLoad = Infinity, bestCost = Infinity, ties = 0;
  // Beide Gruppengrenzen prüfen. Zufällige Stichproben begrenzen die Laufzeit.
  for (const split of splits) {
    const upper = ids.slice(0, split);
    const lower = ids.slice(split);
    for (let trial = 0; trial < 500; trial++) {
      const a = shuffle(upper), b = shuffle(lower);
      const games = [];
      let load = 0;
      if (extraSingles && a.length !== b.length) {
        const larger = a.length > b.length ? a : b;
        const extra = [...larger].sort((x, y) => extras[x] - extras[y]).slice(0, 2);
        for (const id of extra) larger.splice(larger.indexOf(id), 1);
        load = extras[extra[0]] + extras[extra[1]];
        games.push(extra);
      }
      if (load > bestLoad) continue;
      for (let i = 0; i < a.length; i += 2) games.push([a[i], a[i+1], b[i], b[i+1]]);
      let cost = games.reduce((n,game)=>n+penalty(game),0);
      if (cost && trial<Math.min(32, Math.ceil(500/ids.length)) && (load<bestLoad || bestCost>0)) {
        improve(games, upper, extras, penalty);
        cost = games.reduce((n,game)=>n+penalty(game),0);
      }
      if (load < bestLoad || cost < bestCost) ties = 0;
      else if (cost > bestCost) continue;
      if (Math.random() < 1 / ++ties) {
        bestLoad = load;
        bestCost = cost;
        best = {upper, lower, games};
      }
    }
  }
  const matches = best.games.map(ids => ({ids, results: Array(ids.length === 2 ? 1 : 3).fill(null)}));
  const round = {upper: best.upper, lower: best.lower, matches, bye, out, done: false};
  if (extraByes.length) round.extraByes = extraByes;
  return round;
}
