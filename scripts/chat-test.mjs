#!/usr/bin/env node
// Tests for the RDCA website chat. Run: node scripts/chat-test.mjs
// Expectations are derived from data/playhq.json, site-data.js and chat/knowledge.json, never typed in by hand,
// and every safety check is paired with a planted fault it must catch.
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { answer } from '../chat/engine/assistant.js';
import { fenceLines, teamLine, gradeLine, ladderLine, spoken } from '../chat/engine/association.js';
import { handle, dataset, _heldIps } from '../chat/handler.js';

const root = new URL('..', import.meta.url);
const kb = JSON.parse(readFileSync(new URL('chat/knowledge.json', root), 'utf8'));
const snapshot = JSON.parse(readFileSync(new URL('data/playhq.json', root), 'utf8'));
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(readFileSync(new URL('site-data.js', root), 'utf8'), ctx);
const D = ctx.window.RDCA_DATA;
const data = dataset(kb, snapshot);
const NOW = Date.parse('2026-12-07T10:00:00+11:00');
const ask = (q) => answer(q, kb, data, { now: NOW });
let n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('ok   ', name); } catch (e) { console.error('FAIL ', name, '\n     ', e.message); process.exitCode = 1; } };

// ---------------------------------------------------------------- fixtures on the real data
const senior1 = data.teams.find((x) => x.xi === 1 && /premier 1\.1/i.test(data.grades.find((g) => g.key === x.grade).label) && data.clubs.find((c) => c.key === x.club).name.split(' ').length > 1);
const clubName = data.clubs.find((c) => c.key === senior1.club).name;
t(`"who are ${clubName} 1st xi playing in round 5" -> exactly that game`, () => {
  const g = data.games.find((x) => x.grade === senior1.grade && x.round === 5 && (x.home === senior1.name || x.away === senior1.name));
  assert.ok(g, 'no round 5 game for the chosen team: test would be vacuous');
  const r = ask(`who are ${clubName} 1st xi playing in round 5`);
  assert.equal(r.kind, 'answer'); assert.deepEqual(r.lines, [teamLine(g, senior1.name, data.tz, NOW)]);
  // an upcoming game carries no "last updated" date (the draw is set for the season); a played one is dated
  if (g.status === 'final' || Date.parse(g.start) < NOW - 12 * 3600_000) assert.match(r.text, /^Results from PlayHQ up to \d/);
  else assert.equal(r.text, 'From the PlayHQ fixtures.');
  assert.doesNotMatch(r.text, /last updated/);
});
t('next game is the first unplayed game after now', () => {
  const r = ask(`${clubName} 1st xi next game`);
  const g = data.games.filter((x) => x.grade === senior1.grade && (x.home === senior1.name || x.away === senior1.name) && x.status !== 'final' && Date.parse(x.start) >= NOW - 6 * 3600_000).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0];
  assert.deepEqual(r.lines, [teamLine(g, senior1.name, data.tz, NOW)]);
  assert.ok(g, 'no upcoming game: the undated-wording check would be vacuous');
  assert.equal(r.text, 'From the PlayHQ fixtures.');
});
t('a results question is dated, a fixtures question is not', () => {
  assert.match(ask(`${clubName} 1st xi last result`).text, /^Results from PlayHQ up to \d/);
  assert.equal(ask(`${clubName} 1st xi next game`).text, 'From the PlayHQ fixtures.');
});
t('spoken forms give the same answer as the written ones (voice input)', () => {
  const pairs = [
    [`who is ${clubName} 1st 11 playing next`, `who is ${clubName} 1st xi playing next`],
    [`${clubName} first eleven next game`, `${clubName} 1st xi next game`],
    ['show me premier one point one round eight', 'show me premier 1.1 round 8'],
    ['under fourteen division two games this weekend', 'u14 div 2 games this weekend'],
  ];
  for (const [said, typed] of pairs) {
    const a = ask(said), b = ask(typed);
    assert.equal(b.kind, 'answer', `typed form "${typed}" must answer, or the comparison is vacuous`);
    assert.ok(b.lines.length, `typed form "${typed}" has no lines`);
    assert.deepEqual(a.lines, b.lines, said);
  }
  // number words away from a fixtures word are left alone
  assert.equal(spoken('do you have a first aid kit for one day games'), 'do you have a first aid kit for one day games');
});
t('a grade ladder is that grade\'s ladder, row for row', () => {
  const g = data.grades.find((x) => x.letter === 'a' && !x.gender);
  const r = ask('A grade ladder');
  assert.deepEqual(r.lines, data.ladders[g.key].slice(0, 12).map(ladderLine));
  assert.match(r.text, /^Ladder from PlayHQ as at \d{1,2} \w+ \d{4}\./);
});
t('women\'s grades are only used when asked for', () => {
  assert.ok(ask('A grade ladder').groups.every((g) => !/women/i.test(g.title)));
  assert.ok(ask("women's a grade ladder").groups.every((g) => /women/i.test(g.title)));
});
t('a first word shared by several clubs asks which club, and each option resolves', () => {
  const words = new Map();
  for (const c of data.clubs) for (const w of c.words.split(' ')) if (w.length > 3) words.set(w, [...(words.get(w) || []), c.name]);
  const [w, names] = [...words].find(([w, v]) => v.length > 1 && !data.clubs.some((c) => c.words === w) && !['park', 'north', 'south', 'east', 'west', 'ranges', 'heights', 'junior', 'women', 'city', 'creek', 'valley', 'hill'].includes(w));
  const r = ask(`who does ${w} play next`);
  assert.equal(r.kind, 'clarify', w); assert.deepEqual(r.options.map((o) => o.label).sort(), [...names].sort());
  for (const o of r.options) assert.notEqual(ask(o.question).kind, 'clarify', o.question);
});
t('a past game with no result says so, never shows as upcoming', () => {
  const g = data.games.find((x) => x.status === 'scheduled' && Date.parse(x.start) < NOW - 86_400_000);
  assert.ok(g, 'no overdue game: the data is fresh, rewrite this test');
  assert.match(gradeLine(g, data.tz, NOW), /result not in the data yet/);
});
t('grade-wide question lists the whole round', () => {
  const g = data.grades.find((x) => x.premier === '1.1');
  const r = ask('premier 1.1 round 9');
  const want = data.games.filter((x) => x.grade === g.key && x.round === 9).map((x) => gradeLine(x, data.tz, NOW));
  assert.ok(want.length >= 2); assert.deepEqual([...r.lines].sort(), [...want].sort());
});
t('unknown grade and empty question are honest', () => {
  assert.equal(ask('u21 div 7 ladder').kind, 'handover');
  assert.equal(ask('who is playing this weekend').kind, 'clarify');
});
t('fixture fence refuses planted faults (changed opponent, invented result, changed ladder points)', () => {
  const g = data.games.find((x) => x.status === 'final' && x.winner);
  const good = gradeLine(g, data.tz, NOW);
  assert.equal(fenceLines([good], data, NOW).ok, true);
  assert.equal(fenceLines([good.replace(g.winner === g.home ? g.away : g.home, 'Imaginary CC 1XI')], data, NOW).ok, false);
  const s = data.games.find((x) => x.status === 'scheduled' && Date.parse(x.start) > NOW);
  assert.equal(fenceLines([gradeLine(s, data.tz, NOW).replace(/$/, ' · Won by 40 runs')], data, NOW).ok, false);
  const row = Object.values(data.ladders).flat()[0];
  assert.equal(fenceLines([ladderLine({ ...row, pts: row.pts + 6 })], data, NOW).ok, false);
});
t('every club the site lists has its fixtures teams (or none at all), keyed the same way', () => {
  const withTeams = new Set(data.teams.map((x) => x.club));
  const listed = kb.clubs.filter((c) => withTeams.has(c.key));
  assert.ok(listed.length >= kb.clubs.length * 0.7, `only ${listed.length}/${kb.clubs.length} site clubs matched fixtures teams`);
});

// ---------------------------------------------------------------- the rest of the site
t('club questions quote that club\'s site-data lines', () => {
  const c = D.clubs.find((x) => x.ground && x.ground !== 'N/A' && x.site);
  const short = c.name.replace(/\s+(CC|Cricket Club|Junior Cricket Club)$/i, '');
  const r = ask(`where does ${short} play`);
  assert.ok(r.lines.some((l) => l.includes(c.ground)), `${short}: ${r.lines}`);
  assert.ok(ask(`${short} website`).lines.some((l) => l.includes(c.site)));
});
t('events, umpiring and documents are answered from the site', () => {
  const e = D.events[0];
  assert.ok(ask(`when is the ${e.title.replace(/^RDCA /, '')}`).lines.some((l) => l.includes(e.dateLabel)));
  assert.ok(ask('how do i become an umpire').lines.some((l) => /become-an-umpire/.test(l)));
  const d = D.documents[0];
  assert.ok(ask(d.title).lines.some((l) => l.includes(d.title)), d.title);
});
t('unknown topics hand over to the association email', () => {
  const r = ask('qwertyuiop zxcvbnm');
  assert.equal(r.kind, 'handover'); assert.equal(r.email, kb.email);
});
t('the chat uses the contact page\'s "Email the association" address, everywhere', () => {
  const contact = readFileSync(new URL('contact.html', root), 'utf8');
  const labelled = (contact.match(/mailto:([\w.+-]+@[\w.-]+)"(?:(?!<\/a>).)*Email the association/s) || [])[1];
  assert.ok(labelled, 'contact.html has no mailto labelled "Email the association"');
  assert.equal(kb.email, labelled);
  const widget = readFileSync(new URL('chat/widget.js', root), 'utf8');
  const shown = [...widget.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0]);
  assert.ok(shown.length > 0, 'widget shows no email at all');
  for (const e of shown) assert.equal(e, kb.email, `widget shows ${e}`);
  assert.equal(ask('I want to make a complaint').email, kb.email);
});
t('welfare goes to the fixed path with 000', () => {
  for (const q of ['my son was bullied at training', 'I want to make a complaint', 'concussion what do I do']) {
    const r = ask(q); assert.equal(r.kind, 'welfare', q); assert.ok(r.lines.some((l) => /000/.test(l)));
  }
});
t('no people\'s names from the board, committees or players reach the chat knowledge', () => {
  const text = JSON.stringify(kb);
  const names = JSON.stringify([D.board, D.committees, D.players]).match(/"name":"([^"]{5,})"/g)?.map((m) => m.slice(8, -1)) || [];
  assert.ok(names.length >= 5, 'found no names to check: check would be vacuous');
  const leak = names.filter((x) => /\s/.test(x) && text.replace(new RegExp(`${x}\\s+(Shield|Cup|Plate|Trophy|Medal|Oval|Reserve|Award)`, 'g'), '').includes(x) && !kb.clubs.some((c) => c.name === x));
  assert.ok(!/\b04\d{2}\s?\d{3}\s?\d{3}\b/.test(text), 'a mobile number reached the chat');
  assert.deepEqual(leak, []);
});
t('pages the live site redirects to the home page are not quoted or linked', () => {
  const home = (JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8')).redirects || []).filter((r) => r.destination === '/').map((r) => r.source.slice(1));
  assert.ok(home.length);
  for (const c of kb.chunks) assert.ok(!home.includes(c.path.split(/[?#]/)[0]), c.path);
});
t('every site line in every answer is verbatim from the knowledge (40 questions)', () => {
  const all = new Set([...kb.chunks.flatMap((c) => c.lines), ...kb.clubs.flatMap((c) => c.lines)]);
  const qs = ['umpire training', 'awards night', 'register', 'juniors', 'veterans', 'womens cricket', 'documents', 'code of conduct', 'privacy', 'sponsors', 'instagram', 'contact', 'clubs', 'how many clubs',
    'when was the rdca established', 'premier grades', 'competition format', 'news', 'team of the round', 'child safety', 'social media policy', 'good sports', 'cricket blast', 'big bash', 'events', 'what grades are there',
    'montrose ground', 'wandin email', 'lilydale website', 'yarra glen phone', 'where is the awards night', 'junior code of conduct', 'umpire documents', 'appointments', 'about the rdca', 'senior men', 'senior women', 'shield', 'store', 'podcast'];
  let answered = 0;
  for (const q of qs) {
    const r = ask(q);
    if (r.kind === 'answer') answered++;
    if (r.source === 'fixtures') continue;
    for (const l of r.lines) assert.ok(all.has(l) || /^(The best person to ask|If anyone is in danger|For injuries)/.test(l), `${q}: ${l}`);
    assert.ok(!r.fence, `${q}: fence refused ${r.fence}`);
  }
  assert.ok(answered >= 28, `only ${answered}/${qs.length} answered`);
});

// ---------------------------------------------------------------- engine copies and the request boundary
t('engine files match the shared SportsWeb engine', () => {
  for (const f of ['association.js', 'assistant.js']) {
    const canon = new URL(`file://${process.env.HOME}/Developer/sportsweb-public-assistant/engine/${f}`);
    if (!existsSync(canon)) { console.log('      (shared engine not on this machine: skipped)'); return; }
    assert.equal(readFileSync(new URL('chat/engine/' + f, root), 'utf8'), readFileSync(canon, 'utf8'), f);
  }
});
t('handler: same-origin POST only, length limits, GET reports fixtures date', () => {
  const base = { kb, snapshot, selfOrigin: 'https://rdca.com', now: NOW };
  assert.equal(handle({ ...base, method: 'POST', origin: 'https://rdca.com', raw: JSON.stringify({ question: 'A grade ladder' }) }).status, 200);
  assert.equal(handle({ ...base, method: 'POST', origin: 'https://evil.example', raw: '{"question":"x"}' }).status, 403);
  assert.equal(handle({ ...base, method: 'POST', origin: 'https://rdca.com', raw: JSON.stringify({ question: 'x'.repeat(401) }) }).status, 400);
  assert.equal(handle({ ...base, method: 'POST', origin: 'https://rdca.com', raw: 'not json' }).status, 400);
  assert.equal(handle({ ...base, method: 'GET' }).body.fixtures.as_of, snapshot.generatedAt.slice(0, 10));
  // the privacy policy says IP addresses are held briefly in memory: they must actually be dropped
  const post = (ip, now) => handle({ ...base, now, ip, method: 'POST', origin: 'https://rdca.com', raw: JSON.stringify({ question: 'A grade ladder' }) });
  const T = NOW + 10 * 60_000;
  post('203.0.113.1', T); post('203.0.113.2', T);
  assert.ok(_heldIps() >= 2, 'IPs were never recorded: the drop check would be vacuous');
  post('203.0.113.3', T + 61_000);
  assert.equal(_heldIps(), 1, 'IPs older than a minute are still held');
});
const { default: vercel } = await import('../api/chat.js');
await new Promise((ok) => {
  const res = { status(c) { this.c = c; return this; }, json(b) { t('Vercel wrapper answers a same-origin POST', () => { assert.equal(this.c, 200); assert.equal(b.kind, 'answer'); }); ok(); }, setHeader() {} };
  vercel({ method: 'POST', headers: { origin: 'https://rdca.com', host: 'rdca.com' }, body: { question: 'A grade ladder' } }, res);
});
console.log(`\n${n} passed${process.exitCode ? ', SOME FAILED' : ''}`);
