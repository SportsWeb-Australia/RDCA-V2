// SportsWeb public assistant: the reply composer for an association (or club) website. No AI model, no network.
// Canonical copy; consumers keep an identical copy. Order: welfare -> fixtures/ladders -> a named club's details ->
// site content (quoted lines only) -> handover to the right email. Every line is either a fixed template, a verbatim
// line from the site's knowledge, or a rendering from the fixtures data (fenced in association.js).
//
// kb = { name, short, email, generated, links: { fixtures, contact, privacy }, chunks: [{ id, title, path, keywords, lines }],
//        clubs: [{ key, name, path, lines }] }      // clubs[].key must equal the association dataset's club keys
import { selectAssoc, fenceLines, isAssocQuestion, spoken } from './association.js';

const STOP = new Set(('a an the is are am was were be been do does did i we you our your my me to for of in on at and or what whats when where how who whom ' +
  'which can could would will it its this that there any about with from by as please hi hello hey thanks thank tell know get got have has had if so ' +
  'up out just need want go going like much many some us they them their rdca club clubs cricket').split(' '));
const tokens = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]+/g) || [];
const stem = (w) => w.replace(/(?<=...)(ing|es|s)$/, '');
const content = (s) => tokens(s).filter((w) => !STOP.has(w));

export const WELFARE = /\b(hurt(s|ing)? me|hit(s|ting)? me|touch(ed|es|ing)? me|abus(e|ed|ing)|unsafe|scared|bull(y|ied|ying)|groom(ed|ing)?|self[- ]?harm|kill myself|suicid\w*|hurt myself|not safe|racis[mt]|harass\w*|concussion|injur(y|ed|ies)|complain\w*|child safety concern)\b/i;
const CLUB_INFO = /\b(where|ground|oval|reserve|venue|address|located|location|contact|email|phone|call|website|site|established|founded|colours?|join|register|play for)\b/i;

const reply = (kind, text, groups, links, email, extra = {}) => ({ kind, text, groups, lines: groups.flatMap((g) => g.lines), links, email, ...extra });
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'an unknown date');

function retrieve(q, kb, max = 4) {
  if (!kb._df) {
    const df = new Map(); let n = 0;
    for (const c of kb.chunks) for (const l of c.lines) { n++; for (const w of new Set(content(l).map(stem))) df.set(w, (df.get(w) || 0) + 1); }
    kb._df = df; kb._n = n;
  }
  const idf = (w) => Math.log(1 + kb._n / (1 + (kb._df.get(w) || 0)));
  const qs = [...new Set(content(q).map(stem))];
  if (!qs.length) return [];
  const scored = [];
  for (const c of kb.chunks) {
    const head = new Set(content(c.title + ' ' + (c.keywords || '')).map(stem));
    const headScore = qs.reduce((a, w) => a + (head.has(w) ? idf(w) : 0), 0);
    c.lines.forEach((line, i) => {
      const ls = new Set(content(line).map(stem));
      const hits = qs.filter((w) => ls.has(w));
      const s = hits.reduce((a, w) => a + idf(w), 0);
      if (!s && !headScore) return;
      scored.push({ c, line, i, score: s + 0.8 * headScore, hits: hits.length });
    });
  }
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  if (!scored.length) return [];
  const top = scored[0].score, keep = [];
  for (const s of scored) {
    if (keep.length >= max || s.score < Math.max(2.5, top * 0.55)) break;
    if (!s.hits || keep.some((k) => k.line === s.line)) continue;
    keep.push(s);
  }
  return keep;
}

/** Lines quoted from the site must be verbatim lines of the knowledge. */
export function fenceSite(lines, kb) {
  if (!kb._all) kb._all = new Set([...kb.chunks.flatMap((c) => c.lines), ...(kb.clubs || []).flatMap((c) => c.lines)]);
  const problems = lines.filter((l) => !kb._all.has(l));
  return { ok: !problems.length, problems };
}

export function answer(question, kb, data = null, opts = {}) {
  const q = String(question || '').trim().slice(0, 400);
  const now = opts.now ?? Date.now();
  const handover = (text) => reply('handover', text, [{ title: null, lines: [`The best person to ask is ${kb.email}.`] }], kb.links?.contact ? [{ label: 'Contact', path: kb.links.contact }] : [], kb.email);
  if (!q) return reply('handover', `Ask me anything about the ${kb.short}.`, [], [], kb.email);

  if (WELFARE.test(q)) {
    return reply('welfare', 'Thanks for telling us. This needs a person, not a chatbot.', [{ title: null, lines: [
      'If anyone is in danger right now, call 000.',
      `For injuries, child safety or complaints, please contact ${kb.short} directly at ${kb.email}.`,
    ] }], kb.links?.childSafety ? [{ label: 'Child safety', path: kb.links.childSafety }] : [], kb.email);
  }

  // ---- fixtures, results, ladders
  const sq = spoken(q);   // "premier one point one round eight" -> "premier 1.1 round 8" (voice input, mostly)
  if (isAssocQuestion(sq)) {
    const fixturesLinks = [...(kb.links?.fixtures ? [{ label: 'Fixtures & ladders', path: kb.links.fixtures }] : []), ...(kb.links?.playhq ? [{ label: 'PlayHQ', url: kb.links.playhq }] : [])];
    if (!data?.games?.length) return reply('handover', 'I can\'t see the fixtures right now, so I won\'t guess.', [{ title: null, lines: [`The best person to ask is ${kb.email}.`] }], fixturesLinks, kb.email);
    const r = selectAssoc(sq, data, { now });
    // The season's fixtures are set once and rarely change, so an upcoming-games answer carries no date (a "last updated"
    // date there reads as if the draw itself might be out of date). Ladders and results move every round, so those are dated.
    const asOf = r?.kind === 'ladder' ? `Ladder from PlayHQ as at ${fmtDate(data.as_of)}.` : r?.results ? `Results from PlayHQ up to ${fmtDate(data.as_of)}.` : 'From the PlayHQ fixtures.';
    if (r?.kind === 'ambiguous') return reply('clarify', 'Which club do you mean?', [], [], kb.email, { options: r.options.map((name) => ({ label: name, question: `${sq} (${name})` })) });
    if (r?.kind === 'need-team') return reply('clarify', 'Which club, team or grade? For example "Montrose 1st XI next game", "A Grade ladder" or "U14 div 2 round 3".'.replace(/Montrose/, data.clubs[0]?.name || 'Montrose'), [], fixturesLinks, kb.email);
    if (r?.kind === 'not-found') return reply('handover', `I can't find that ${r.what} in this season's fixtures (${data.season || 'current season'}).`, [{ title: null, lines: [`The best person to ask is ${kb.email}.`] }], fixturesLinks, kb.email);
    if (r && (r.kind === 'games' || r.kind === 'ladder')) {
      const f = fenceLines(r.groups.flatMap((g) => g.lines), data, now);
      if (!f.ok) return { ...handover('I couldn\'t check that against the fixtures.'), fence: f.problems };
      return reply('answer', asOf + (r.more ? ` ${r.more} more on the fixtures page.` : ''), r.groups.map((g) => ({ title: g.title, lines: g.lines })), fixturesLinks, kb.email, { source: 'fixtures' });
    }
    if (r?.kind === 'none') return reply('handover', `I can't see a game matching that. ${asOf}`, [{ title: null, lines: [`The best person to ask is ${kb.email}.`] }], fixturesLinks, kb.email);
  }

  // ---- a named club's details
  if (kb.clubs?.length && CLUB_INFO.test(q)) {
    const nq = ' ' + tokens(q).join(' ') + ' ';
    const hit = kb.clubs.filter((c) => nq.includes(' ' + c.key + ' ')).sort((a, b) => b.key.length - a.key.length)[0];
    if (hit) return reply('answer', null, [{ title: hit.name, lines: hit.lines }], hit.path ? [{ label: hit.name, path: hit.path }] : [], kb.email);
  }

  // ---- the rest of the site, quoted
  const hits = retrieve(q, kb);
  if (!hits.length) return handover(`I couldn't find that on the ${kb.short} website.`);
  const groups = new Map();
  for (const h of hits) { if (!groups.has(h.c.id)) groups.set(h.c.id, { title: h.c.title, path: h.c.path, lines: [] }); groups.get(h.c.id).lines.push(h.line); }
  const gs = [...groups.values()];
  const f = fenceSite(gs.flatMap((g) => g.lines), kb);
  if (!f.ok) return { ...handover(`I couldn't find that on the ${kb.short} website.`), fence: f.problems };
  return reply('answer', null, gs, gs.filter((g) => g.path).slice(0, 3).map((g) => ({ label: g.title, path: g.path })), kb.email);
}

export const redact = (s) => String(s || '')
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
  .replace(/(?:\+?\(?\d[\d ().-]{6,}\d)/g, (m) => (m.replace(/\D/g, '').length >= 8 ? '[phone]' : m))
  .slice(0, 400);
