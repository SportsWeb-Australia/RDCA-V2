// SportsWeb club assistant: association fixtures, results and ladders. Club-agnostic: no association, club or
// grade is named in this file. Canonical copy; consumers keep an identical copy (their tests check it).
//
// Answers "who is Croydon Ranges 1XI playing in round 5", "A Grade ladder", "where is Montrose on the ladder",
// "Vermont U16 next game", "results for Women's A Grade round 1", "who's playing this weekend in Premier 1.1".
//
// Dataset (built by an adapter, e.g. fromPlayHQSnapshot):
//   { mode: 'association', source, as_of: 'YYYY-MM-DD', tz, season,
//     grades: [{ key, label, comp, age, gender, letter, premier, div, t20 }],
//     teams:  [{ key, name, club, xi, grade }],          // one per team per grade
//     clubs:  [{ key, name, words }],                      // from the site's club list, plus names only PlayHQ knows
//     games:  [{ id, grade, round: number|null, roundLabel, start, venue, home, away, status: 'scheduled'|'final', winner }],
//     ladders: { [gradeKey]: [{ pos, team, p, w, l, d, pts, pct }] } }
//
// Every line comes from one of four renderers below; fenceLines() re-renders the dataset and refuses anything else.

const norm = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9.]+/g, ' ').trim();

// ---------------------------------------------------------------- grade descriptors
export function describeGrade(label, comp = '') {
  const s = norm(label), c = norm(comp);
  const prem = s.match(/\bpremier (\d)\.(\d)\b/);
  const letter = s.match(/\b([a-l]) grade\b/);
  const age = s.match(/\bu ?(\d{2})\b/);
  const div = s.match(/\bu ?\d{2}\s*(?:div(?:ision)?\s*)?(\d{1,2})\b/) || s.match(/\bstage (\d)\b/) || s.match(/\bdiv(?:ision)? (\d{1,2})\b/);
  return {
    premier: prem ? `${prem[1]}.${prem[2]}` : null,
    letter: letter ? letter[1] : null,
    age: age ? Number(age[1]) : null,
    div: div ? Number(div[1]) : null,
    gender: /\bwomen|womens\b/.test(s) || /\bwomen/.test(c) ? 'women' : /\bgirls\b/.test(s) ? 'girls' : null,
    t20: /\bt20\b/.test(s), minibash: /\bmini ?bash\b/.test(s), stage: /\bstage\b/.test(s),
    junior: !!age || /\bjunior|mini ?bash|stage\b/.test(s + ' ' + c),
  };
}

// ---------------------------------------------------------------- adapter: the RDCA-style PlayHQ snapshot
// json = { generatedAt, comps: [{ key, name, last: {season, grades}, current: {season, grades} }] },
// grade = { grade, ladder: [{pos, team, p, w, l, d, pts, pct}], fixtures: [{round, date, home, away, venue?}], results: [{..., winner}] }
// siteClubs = the club names the website lists (e.g. "Bayswater CC"). A team belongs to the longest site club its name
// starts with ("Bayswater Park 3XI" -> Bayswater); otherwise to the name left after removing the team suffix.
export function fromPlayHQSnapshot(json, { siteClubs = [], tz = 'Australia/Melbourne', season = 'current' } = {}) {
  const clubNames = siteClubs.map((n) => String(n).replace(/\s+(CC|Cricket Club|Junior Cricket Club|Football Club|FC)$/i, '').trim());
  const clubs = new Map();
  const addClub = (name) => { const key = norm(name); if (!clubs.has(key)) clubs.set(key, { key, name, words: key }); return clubs.get(key); };
  clubNames.forEach(addClub);
  const clubOf = (team) => {
    const t = norm(team);
    const site = clubNames.filter((c) => t === norm(c) || t.startsWith(norm(c) + ' ')).sort((a, b) => b.length - a.length)[0];
    if (site) return addClub(site);
    const derived = String(team).replace(/\s*(-\s*)?(\d+\s*XI|U\d{2}.*|Under \d.*|Stage.*|Mini ?Bash.*|Mini Barkers.*|Women.*|Girls.*|\(\d\).*)$/i, '').trim() || team;
    return addClub(derived);
  };
  const grades = [], teams = new Map(), games = [], ladders = {};
  let seasonName = null;
  for (const comp of json.comps || []) {
    const block = comp[season] || comp.current || comp.last;
    if (!block) continue;
    seasonName = seasonName || block.season;
    for (const g of block.grades || []) {
      const key = norm(comp.key + ' ' + g.grade).replace(/ /g, '-');
      grades.push({ key, label: g.grade, comp: comp.name || comp.key, ...describeGrade(g.grade, comp.key) });
      const teamKey = (name) => {
        const k = key + '|' + norm(name);
        if (!teams.has(k)) {
          const xi = String(name).match(/\b(\d)\s*XI\b/i), n = String(name).match(/\((\d)\)/);
          teams.set(k, { key: k, name, club: clubOf(name).key, xi: xi ? Number(xi[1]) : null, num: n ? Number(n[1]) : xi ? Number(xi[1]) : null, grade: key });
        }
        return k;
      };
      const push = (m, status) => {
        teamKey(m.home); teamKey(m.away);
        const rn = String(m.round || '').match(/^R(?:ound)?\s?(\d+)$/i);
        games.push({ id: `${key}|${m.round}|${m.home}|${m.away}|${m.date}`, grade: key, round: rn ? Number(rn[1]) : null, roundLabel: m.round || null,
          start: m.date || null, venue: m.venue || null, home: m.home, away: m.away, status, winner: status === 'final' ? m.winner || null : null });
      };
      (g.fixtures || []).forEach((m) => push(m, 'scheduled'));
      (g.results || []).forEach((m) => push(m, 'final'));
      ladders[key] = (g.ladder || []).map((r) => ({ pos: r.pos, team: r.team, p: r.p, w: r.w, l: r.l, d: r.d, pts: r.pts, pct: r.pct }));
      for (const r of g.ladder || []) teamKey(r.team);
    }
  }
  return { mode: 'association', source: json.source || 'PlayHQ', as_of: String(json.generatedAt || '').slice(0, 10) || null, tz, season: seasonName,
    grades, teams: [...teams.values()], clubs: [...clubs.values()], games, ladders };
}

// ---------------------------------------------------------------- rendering (the only way data becomes words)
const ROUND_NAMES = { SF: 'Semi final', PF: 'Preliminary final', GF: 'Grand final', EF: 'Elimination final', QF: 'Qualifying final' };
export const roundName = (g) => (g.round !== null && g.round !== undefined ? `Round ${g.round}` : ROUND_NAMES[String(g.roundLabel || '').toUpperCase()] || g.roundLabel || 'Round to be confirmed');
function when(iso, tz) {
  if (!iso) return 'time to be confirmed';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'time to be confirmed';
  const day = d.toLocaleDateString('en-AU', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-AU', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '').toLowerCase();
  return `${day}, ${time}`;
}
const at = (g) => (g.venue ? ` · ${g.venue}` : '');

// A scheduled game more than 12 hours in the past has no result in the data: say so, never show it as upcoming.
const PENDING = 12 * 3600_000;
const overdue = (g, now) => g.status !== 'final' && g.start && Date.parse(g.start) < now - PENDING;
const dayOnly = (iso, tz) => new Date(iso).toLocaleDateString('en-AU', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' });

/** Spoken (or voice-typed) forms into the written ones the parser knows: "premier one point one round eight" ->
 *  "premier 1.1 round 8", "1st 11" -> "1st xi". Only number words next to a fixtures word are changed, so site
 *  questions ("first aid", "one day") are left alone. */
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
const numOf = (w) => (/^\d+$/.test(w) ? w : NUMW[w.toLowerCase()] != null ? String(NUMW[w.toLowerCase()]) : null);
export function spoken(q) {
  return String(q || '')
    .replace(/\b([a-z]+|\d+)\s+point\s+([a-z]+|\d+)\b/gi, (m, a, b) => (numOf(a) && numOf(b) ? `${numOf(a)}.${numOf(b)}` : m))
    .replace(/\b(round|rd|division|div|under|u|grade|premier)\s+([a-z]+)\b/gi, (m, w, n) => (NUMW[n.toLowerCase()] != null ? `${w} ${NUMW[n.toLowerCase()]}` : m))
    .replace(/\b(\d+(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+(?:11|eleven)\b/gi, '$1 xi');
}

/** A game as seen by one team ("v Montrose 1XI (home)"). */
export function teamLine(g, teamName, tz, now = Date.now()) {
  const home = g.home === teamName, opp = home ? g.away : g.home, side = home ? 'home' : 'away';
  if (g.status === 'final') {
    const res = !g.winner ? 'Result: no winner recorded' : g.winner === teamName ? 'Won' : g.winner === opp ? 'Lost' : `Result: ${g.winner}`;
    return `${roundName(g)} · ${res} v ${opp} (${side})`;
  }
  if (overdue(g, now)) return `${roundName(g)} · ${dayOnly(g.start, tz)} · v ${opp} (${side}) · result not in the data yet`;
  return `${roundName(g)} · ${when(g.start, tz)} · v ${opp} (${side})${at(g)}`;
}
/** A game in a grade list ("Croydon Ranges 1XI v Montrose 1XI"). */
export function gradeLine(g, tz, now = Date.now()) {
  if (overdue(g, now)) return `${roundName(g)} · ${dayOnly(g.start, tz)} · ${g.home} v ${g.away} · result not in the data yet`;
  if (g.status === 'final') return `${roundName(g)} · ${g.winner ? `${g.winner} def. ${g.winner === g.home ? g.away : g.home}` : `${g.home} v ${g.away}: no winner recorded`}`;
  return `${roundName(g)} · ${when(g.start, tz)} · ${g.home} v ${g.away}${at(g)}`;
}
export const ladderLine = (r) => `${r.pos}. ${r.team} · P${r.p} W${r.w} L${r.l}${r.d ? ` D${r.d}` : ''} · ${r.pts} pts`;

export function fenceLines(lines, data, now = Date.now()) {
  const hour = Math.floor(now / 3600_000);
  if (!data._lines || data._linesHour !== hour) {
    const tz = data.tz, ok = new Set();
    for (const g of data.games) { for (const t of [now, hour * 3600_000, (hour + 1) * 3600_000]) { ok.add(gradeLine(g, tz, t)); ok.add(teamLine(g, g.home, tz, t)); ok.add(teamLine(g, g.away, tz, t)); } }
    data._linesHour = hour;
    for (const rows of Object.values(data.ladders)) for (const r of rows) ok.add(ladderLine(r));
    data._lines = ok;
  }
  const problems = lines.filter((l) => !data._lines.has(l));
  return { ok: !problems.length, problems };
}

// ---------------------------------------------------------------- question parsing
export const isAssocQuestion = (q) => /\b(fixtures?|draw|results?|scores?|ladder|standings|table|playing|play(s|ed)? (against|next|this|on|in|at)|who (do|are|did|does|is|are) .*\bplay\w*|games?|matche?s|round \d+|rd ?\d+|r\d+\b|next (game|match|week|round)|last (game|match|week|round)|this (weekend|week|round|saturday|sunday)|on the weekend|byes?|(did|do|does) .* (win|lose|lost|won)|how did .* go|semi ?finals?|grand final|finals|versus|top of|position|won|beat)\b/i.test(String(q || ''))
  && !/\b(premierships?|premiers|honou?rs|history|founded|established|life members?|hall of fame|awards? night)\b/i.test(String(q || ''));

export function parseAssoc(question, data) {
  const q = norm(question);
  // Clubs: the longest club name found as whole words in the question wins; a shorter one inside it doesn't count.
  const found = data.clubs.filter((c) => (' ' + q + ' ').includes(' ' + c.words + ' ')).sort((a, b) => b.words.length - a.words.length);
  const clubs = found.filter((c) => !found.some((o) => o !== c && o.words.includes(c.words)));
  // First word only ("croydon") when no full name matched and it names more than one club: ask which.
  let ambiguous = null;
  if (!clubs.length) {
    const firsts = data.clubs.filter((c) => c.words.split(' ').some((w) => w.length > 3 && !/^(park|north|south|east|west|creek|heights|city|valley|ranges|hill|junior|women|girls)$/.test(w) && new RegExp(`\\b${w}\\b`).test(q)));
    if (firsts.length === 1) clubs.push(firsts[0]); else if (firsts.length > 1) ambiguous = firsts.map((c) => c.name);
  }
  const ORD = { first: 1, firsts: 1, second: 2, seconds: 2, third: 3, thirds: 3, fourth: 4, fourths: 4 };
  const xiM = q.match(/\b(\d)\s?(?:st|nd|rd|th)?\s?(?:xi|s|eleven)\b/) || q.match(/\b(firsts?|seconds?|thirds?|fourths?)\b/);
  const xi = xiM ? (ORD[xiM[1]] ?? Number(xiM[1])) : null;
  // "Vermont U16 (2)" / "U16 team 2" numbers junior teams; "1st XI" / "1sts" means a senior XI.
  const numM = q.match(/\b(?:team|no|number)\s?(\d)\b/) || String(question).match(/\((\d)\)/);
  const prem = q.match(/\bprem(?:ier)?\s?(\d)\.(\d)\b/);
  const letter = q.match(/\b([a-l])\s?grade\b/);
  const age = q.match(/\b(?:u|under)\s?(\d{2})s?\b/);
  // Division only when written as one ("div 2", "U14 - 2", "stage 1"); "U16 (2)" is a team number, not a division.
  const div = q.match(/\b(?:div(?:ision)?)\s?(\d{1,2})\b/) || String(question).match(/\bu\s?\d{2}\s*-\s*(\d{1,2})\b/i) || q.match(/\bstage (\d)\b/);
  const roundM = q.match(/\b(?:round|rd)\s?(\d{1,2})\b/) || q.match(/\br(\d{1,2})\b/);
  const roundLabel = /\bgrand final\b/.test(q) ? 'GF' : /\bprelim/.test(q) ? 'PF' : /\bsemi/.test(q) ? 'SF' : /\belimination final\b/.test(q) ? 'EF' : /\bqualifying final\b/.test(q) ? 'QF' : null;
  return {
    clubs: clubs.map((c) => c.key), ambiguous, xi, num: numM ? Number(numM[1]) : null,
    grade: { premier: prem ? `${prem[1]}.${prem[2]}` : null, letter: letter ? letter[1] : null, age: age ? Number(age[1]) : null, div: div ? Number(div[1]) : null,
      gender: /\b(women|womens|ladies)\b/.test(q) ? 'women' : /\bgirls\b/.test(q) ? 'girls' : null, t20: /\bt20\b/.test(q), minibash: /\bmini ?bash\b/.test(q) },
    round: roundM ? Number(roundM[1]) : null, roundLabel,
    where: /\baway\b/.test(q) ? 'away' : /\bhome\b/.test(q) ? 'home' : null,
    when: /\b(next|upcoming|coming up)\b/.test(q) ? 'next' : /\b(last|previous|most recent)\b/.test(q) ? 'last' : /\b(this|on the|the) (weekend|saturday|sunday)\b|\bthis week\b|\bthis round\b|\btomorrow\b|\btoday\b/.test(q) ? 'weekend' : null,
    results: /\b(results?|scores?|did .* (win|lose)|won|lost|beat|how did)\b/.test(q),
    ladder: /\b(ladder|standings|table|top of|position|placed|where .* sit)\b/.test(q),
    list: /\b(all|every|fixtures?|draw|schedule|season|games|matches|list)\b/.test(q),
  };
}

function gradeMatches(g, want) {
  if (want.premier && g.premier !== want.premier) return false;
  if (want.letter && g.letter !== want.letter) return false;
  if (want.letter && !want.gender && g.gender === 'women') return false; // "A Grade" means the men's A Grade
  if (want.age && g.age !== want.age) return false;
  if (want.div && g.div !== want.div) return false;
  if (want.gender && g.gender !== want.gender) return false;
  if (want.t20 && !g.t20) return false;
  if (want.minibash && !g.minibash) return false;
  return true;
}
const gradeAsked = (w) => !!(w.premier || w.letter || w.age || w.div || w.gender || w.t20 || w.minibash);

// ---------------------------------------------------------------- selection
const ts = (g) => (g.start ? Date.parse(g.start) : Number.POSITIVE_INFINITY);
const order = (a, b) => ts(a) - ts(b) || (a.round ?? 99) - (b.round ?? 99);
function weekendWindow(now, tz) {
  const local = new Date(new Date(now).toLocaleString('en-US', { timeZone: tz }));
  const daysToSun = (7 - local.getDay()) % 7;
  return [now - 12 * 3600_000, now + (daysToSun + 1) * 86_400_000 - (local.getHours() * 3600 + local.getMinutes() * 60) * 1000];
}

/**
 * @returns null if not a fixtures/ladder question or no data; else
 *   { kind: 'games'|'ladder'|'ambiguous'|'need-team'|'not-found'|'none', groups: [{ title, lines }], ask, more, results }
 *   results: true when a games answer includes a played (or overdue) game, so the reply can date it
 */
export function selectAssoc(question, data, { now = Date.now(), maxLines = 16 } = {}) {
  if (!data?.games?.length || !isAssocQuestion(question)) return null;
  const ask = parseAssoc(question, data);
  const tz = data.tz;
  if (ask.ambiguous && !gradeAsked(ask.grade)) return { kind: 'ambiguous', ask, options: ask.ambiguous, groups: [] };
  const grades = data.grades.filter((g) => gradeMatches(g, ask.grade));
  const gradeKeys = new Set(grades.map((g) => g.key));
  const gradeOf = new Map(data.grades.map((g) => [g.key, g]));
  let teams = data.teams.filter((t) => (!ask.clubs.length || ask.clubs.includes(t.club)) && (!gradeAsked(ask.grade) || gradeKeys.has(t.grade))
    && (ask.xi === null || (t.xi === ask.xi && (ask.grade.gender || !gradeOf.get(t.grade).gender))) && (ask.num === null || t.num === ask.num));
  const byClub = ask.clubs.length > 0;
  if (!byClub && !gradeAsked(ask.grade)) return { kind: 'need-team', ask, groups: [] };
  if (gradeAsked(ask.grade) && !grades.length) return { kind: 'not-found', ask, what: 'grade', groups: [] };
  if (byClub && !teams.length) return { kind: 'not-found', ask, what: 'team', groups: [] };

  // ---- ladders
  if (ask.ladder) {
    const groups = [];
    if (byClub) {
      const seen = new Set();
      for (const t of teams) {
        if (seen.has(t.key)) continue; seen.add(t.key);
        const row = (data.ladders[t.grade] || []).find((r) => r.team === t.name);
        if (row) groups.push({ title: gradeOf.get(t.grade).label, lines: [ladderLine(row)] });
      }
    } else {
      for (const g of grades.slice(0, 2)) { const rows = data.ladders[g.key] || []; if (rows.length) groups.push({ title: g.label, lines: rows.slice(0, 12).map(ladderLine) }); }
    }
    return { kind: groups.length ? 'ladder' : 'none', ask, groups: groups.slice(0, 8), more: Math.max(0, groups.length - 8) };
  }

  // ---- games: per team when a club was named, per grade otherwise
  const filter = (gs) => {
    if (ask.round !== null) gs = gs.filter((g) => g.round === ask.round);
    if (ask.roundLabel) gs = gs.filter((g) => String(g.roundLabel).toUpperCase() === ask.roundLabel);
    if (ask.round === null && !ask.roundLabel) {
      const future = (g) => g.status !== 'final' && ts(g) >= now - 6 * 3600_000;
      if (ask.when === 'next') gs = gs.filter(future).slice(0, 1);
      else if (ask.when === 'last' || (ask.results && !ask.list)) gs = gs.filter((g) => g.status === 'final' || overdue(g, now)).slice(-1);
      else if (ask.when === 'weekend') { const [a, b] = weekendWindow(now, tz); gs = gs.filter((g) => ts(g) >= a && ts(g) <= b); }
      else if (ask.results) gs = gs.filter((g) => g.status === 'final' || overdue(g, now));
      else if (!ask.list && !ask.where) gs = gs.filter(future).slice(0, 1);
      else gs = gs.filter(future);
    }
    return gs;
  };
  const groups = [];
  let total = 0, more = 0, results = false;
  const played = (gs) => { if (gs.some((g) => g.status === 'final' || overdue(g, now))) results = true; };
  if (byClub) {
    for (const t of teams) {
      let gs = data.games.filter((g) => g.grade === t.grade && (g.home === t.name || g.away === t.name)).sort(order);
      if (ask.where) gs = gs.filter((g) => (ask.where === 'home') === (g.home === t.name));
      gs = filter(gs);
      if (!gs.length) continue;
      const take = gs.slice(0, Math.max(0, maxLines - total)); more += gs.length - take.length; total += take.length;
      played(take);
      if (take.length) groups.push({ title: `${t.name} · ${gradeOf.get(t.grade).label}`, lines: take.map((g) => teamLine(g, t.name, tz, now)) });
      else more += 1;
    }
  } else {
    for (const gr of grades) {
      let gs = data.games.filter((g) => g.grade === gr.key).sort(order);
      if (ask.round === null && !ask.roundLabel && (ask.when === 'next' || (!ask.list && !ask.results && ask.when !== 'weekend'))) {
        // "Premier 1.1 next round": the whole next round, not one game.
        const nxt = gs.find((g) => g.status !== 'final' && ts(g) >= now - 6 * 3600_000);
        gs = nxt ? gs.filter((g) => g.roundLabel === nxt.roundLabel && g.status !== 'final') : [];
      } else if (ask.round === null && !ask.roundLabel && (ask.when === 'last' || ask.results) && !ask.list) {
        const last = gs.filter((g) => g.status === 'final' || overdue(g, now)).pop();
        gs = last ? gs.filter((g) => g.roundLabel === last.roundLabel && (g.status === 'final' || overdue(g, now))) : [];
      } else gs = filter(gs);
      if (!gs.length) continue;
      const take = gs.slice(0, Math.max(0, maxLines - total)); more += gs.length - take.length; total += take.length;
      played(take);
      if (take.length) groups.push({ title: gr.label, lines: take.map((g) => gradeLine(g, tz, now)) });
    }
  }
  return { kind: groups.length ? 'games' : 'none', ask, groups, more, results };
}
