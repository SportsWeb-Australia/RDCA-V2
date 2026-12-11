#!/usr/bin/env node
/* RDCA website chat: builds chat/knowledge.json from site-data.js (window.RDCA_DATA), the file every page renders
   from, so the chat can only repeat what the site says. Re-run after any content change:
     node scripts/chat-knowledge.mjs
   Fixtures, results and ladders are NOT copied here: the chat reads data/playhq.json directly at answer time.
   People (board, committees, players, umpires by name) are deliberately left out of the public chat. */
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('..', import.meta.url);
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('site-data.js', root), 'utf8'), ctx);
const D = ctx.window.RDCA_DATA;
const fail = (m, x) => { console.error(m, x ?? ''); process.exit(1); };
const strip = (h) => String(h || '').replace(/<br\s*\/?>/gi, '; ').replace(/<[^>]+>/g, ' ').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ').trim();
const sentences = (h, n = 4) => strip(h).split(/(?<=[.!?])\s+(?=[A-Z])/).filter((s) => s.length > 20).slice(0, n);
const abs = (u) => (/^https?:/.test(u) ? u : u ? `https://rdca.com${u.startsWith('/') ? '' : '/'}${u}` : null);

// The association's public email, read from the contact page (not typed here): the mailto the page
// labels "Email the association". (admin@rdca.com on that page is labelled for advertising/sponsors.)
const contactHtml = readFileSync(new URL('contact.html', root), 'utf8');
const email = (contactHtml.match(/mailto:([\w.+-]+@[\w.-]+)"(?:(?!<\/a>).)*Email the association/s) || [])[1];
if (!email) fail('No mailto labelled "Email the association" on contact.html');

const chunks = [];
// People stay out of the public chat: a sentence with a mobile number or a named official/player is dropped
// (the site still shows it; the chat points to the page instead).
const PEOPLE = [...new Set((JSON.stringify([D.board, D.committees, D.players, D.teamSelections]).match(/"name":"([^"]+)"/g) || []).map((m) => m.slice(8, -1)).filter((x) => /\s/.test(x)))];
const personal = (x) => /\b04\d{2}\s?\d{3}\s?\d{3}\b|\(04\d{2}\)/.test(x) || PEOPLE.some((p) => x.includes(p) && !new RegExp(p + '\\s+(Shield|Cup|Plate|Trophy|Medal|Oval|Reserve|Award)').test(x));
let droppedPersonal = 0;
const add = (id, title, path, lines, keywords = '') => { const l = lines.filter(Boolean).map((x) => strip(x)).filter(Boolean).flatMap((x) => x.split(/(?<=[.!?])\s+(?=[A-Z])/).filter((y) => !personal(y) || (droppedPersonal++, false)).join(' ') || []).filter(Boolean); if (l.length) chunks.push({ id, title, path, keywords, lines: l }); };
const USED = new Set();
const use = (k) => { USED.add(k); return D[k]; };

const m = use('meta');
add('about', `About the ${m.short}`, 'about', [`${m.assoc} (${m.short}) was established in ${m.est}.`], 'about association history established founded');

const comps = use('competitions');
for (const [k, c] of Object.entries(comps)) add(`comp-${k}`, c.label || k, 'competition', [c.intro, ...(c.groups || []).flatMap((g) => (g.items || []).map((i) => `${g.name}: ${i.grade}${i.shield ? ` (${i.shield})` : ''}`))], 'competition grades divisions shield format');

const sections = use('sections');
const SECTION_PATH = { seniorMen: 'senior-men', seniorWomen: 'senior-women', juniors: 'juniors', veterans: 'veterans' };
for (const [k, s] of Object.entries(sections)) add(`section-${k}`, s.title || k, SECTION_PATH[k] || k.toLowerCase(), [s.blurb, ...sentences(s.aboutText, 4)], `${s.title} ${k}`);

for (const k of ['news', 'articles', 'newsArchive', 'archivedPosts']) for (const n of use(k) || []) add(`news-${n.slug || n.title}`, n.title, n.url ? n.url.replace(/^\//, '') : 'news', [`${n.title}${n.date ? ` (${n.date})` : ''}: ${n.excerpt || n.summary || ''}`], `news ${n.cat || ''}`);

for (const e of use('events') || []) add(`event-${e.slug}`, e.title, `event?slug=${e.slug}`, [`${e.title}: ${e.dateLabel}${e.time ? `, ${e.time}` : ''}${e.venue ? `, ${e.venue}` : ''}${e.address ? `, ${e.address}` : ''}.`], `event events ${e.category}`);

const docs = use('documents');
const byCat = {};
for (const d of docs) (byCat[d.cat || 'Documents'] ||= []).push(`${d.title}: ${abs(d.url)}`);
for (const [cat, lines] of Object.entries(byCat)) add(`docs-${cat}`, `${cat} documents`, 'documents', lines, `documents forms policy pdf download ${cat}`);

const ump = use('umpires');
add('umpires', 'Umpiring', 'umpires', [ump.blurb, ...(ump.links || []).map((l) => `${l.label}: ${abs(l.url)}`)], 'umpire umpires umpiring become accreditation training appointments');

const pol = use('policies');
for (const [k, p] of Object.entries(pol)) add(`policy-${k}`, p.title, k === 'privacy' ? 'privacy-policy' : k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), [`${p.title}: ${abs(k === 'privacy' ? '/privacy-policy' : p.source)}`, ...sentences(p.body, 2)], `policy ${p.title}`);

const soc = use('social');
add('social', 'Social media', 'social', soc.map((s) => `${s.label || s.name || s.platform}: ${s.url || s.href}`), 'social media facebook instagram tiktok follow');
const sp = use('sponsors');
add('sponsors', 'Sponsors', 'sponsors', [`${m.short} sponsors: ${sp.map((s) => s.name).filter(Boolean).join('; ')}.`], 'sponsors sponsor partners sponsorship');
add('contact', 'Contact', 'contact', [`Email the ${m.short}: ${email}`], 'contact email enquiries get in touch admin');
// Clubs: one entry each, keyed the way the fixtures engine keys clubs (lower case, "CC" dropped).
const clubs = use('clubs').map((c) => {
  const short = c.name.replace(/\s+(CC|Cricket Club|Junior Cricket Club)$/i, '').trim();
  const key = short.toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9.]+/g, ' ').trim();
  const lines = [
    c.ground && c.ground !== 'N/A' ? `${c.name} home ground: ${c.ground}${c.suburb && !String(c.ground).includes(c.suburb) ? `, ${c.suburb}` : ''}.` : `${c.name}: home ground not listed on the website.`,
    c.grade ? `${c.name} plays in ${c.grade}.` : null,
    c.established ? `${c.name} was established in ${c.established}.` : null,
    c.site ? `${c.name} website: ${c.site}` : null,
    c.email ? `${c.name} email: ${c.email}` : null,
    c.phone && !personal(c.phone) ? `${c.name} phone: ${c.phone}` : null, // mobiles are usually a volunteer's own phone: left out
  ].filter(Boolean);
  return { key, name: c.name, path: `club?club=${c.key}`, lines };
});
add('clubs', 'Clubs', 'clubs', [`The ${m.short} has ${clubs.length} clubs: ${clubs.map((c) => c.name).join(', ')}.`], 'clubs list member clubs how many');

// Coverage is derived from site-data.js: a new section must be used above or skipped here with a reason.
const SKIP = {
  teamSelections: 'player names', board: 'people', players: 'people', playersNote: 'note', committees: 'people', honours: 'people (premiers by name); to add later',
  clubsNote: 'editor note', photosNote: 'editor note', photoAlbums: 'images', photoStrip: 'images', sectionPhotos: 'images', videosNote: 'editor note', videos: 'video embeds',
  radioShow: 'embed', liveStream: 'embed', socialNote: 'editor note', repCricketNote: 'editor note', repSelection: 'player names', repCricket: 'player names', matchCentreNote: 'editor note',
  matchCentre: 'fixtures come from data/playhq.json', historicalClubs: 'history list; to add later', promoBanner: 'banner',
};
const gap = Object.keys(D).filter((k) => !USED.has(k) && !SKIP[k]);
if (gap.length) fail('site-data.js sections not covered by the chat (use them, or add to SKIP with a reason):', gap);
if (clubs.length < 30 || chunks.length < 20) fail('Knowledge looks too small', { clubs: clubs.length, chunks: chunks.length });

// Pages the live site redirects away (vercel.json) aren't visible to visitors: drop their content, relink the rest.
const redirects = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8')).redirects || [];
const dest = (path) => { const r = redirects.find((x) => x.source === '/' + String(path).split(/[?#]/)[0]); return r ? r.destination : null; };
for (let i = chunks.length - 1; i >= 0; i--) {
  const d = dest(chunks[i].path);
  if (d === '/') { console.log(`  dropped "${chunks[i].title}": /${chunks[i].path} redirects to the home page`); chunks.splice(i, 1); }
  else if (d) chunks[i].path = d.replace(/^\//, '');
  else if (chunks[i]) chunks[i].lines = chunks[i].lines.filter((l) => !(l.match(/https:\/\/rdca\.com(\/[\w-]+)/) && dest(l.match(/https:\/\/rdca\.com\/([\w-]+)/)[1]) === '/'));
}

const kb = { generated: new Date().toISOString().slice(0, 10), name: m.assoc, short: m.short, email,
  links: { fixtures: 'competition', contact: 'contact', privacy: 'privacy-policy', childSafety: 'child-safety', playhq: 'https://www.playhq.com/cricket-australia/org/ringwood-and-district-cricket-association' },
  chunks, clubs };
writeFileSync(new URL('chat/knowledge.json', root), JSON.stringify(kb, null, 1) + '\n');
if (PEOPLE.length < 5) fail('Found no people to keep out: the personal-data filter would be vacuous');
console.log(`  kept out ${droppedPersonal} sentence(s) naming people or giving mobile numbers`);
console.log(`Wrote chat/knowledge.json: ${chunks.length} chunks, ${clubs.length} clubs, contact ${email}`);
