// RDCA website chat: one request handler shared by the Vercel function (api/chat.js), the Cloudflare Pages
// Function (functions/api/chat.js) and the local dev server (scripts/chat-dev.mjs).
// No AI model, no storage, no logging of questions. Answers only from chat/knowledge.json (built from site-data.js)
// and data/playhq.json (the fixtures, results and ladders the site already shows).
import { answer } from './engine/assistant.js';
import { fromPlayHQSnapshot } from './engine/association.js';

let cache = null;
export function dataset(kb, snapshot) {
  if (!cache || cache.at !== snapshot.generatedAt) cache = { at: snapshot.generatedAt, data: fromPlayHQSnapshot(snapshot, { siteClubs: kb.clubs.map((c) => c.name) }) };
  return cache.data;
}

// Per-instance soft limit: a speed bump, not a guarantee. Add a platform rate-limit rule before go-live.
// IP addresses are held in memory only, never written anywhere, and dropped once they're a minute old (the privacy
// policy says so: keep it true).
const hits = new Map();
let swept = 0;
function limited(ip, now = Date.now()) {
  if (now - swept > 60_000) { for (const [k, ts] of hits) if (now - ts[ts.length - 1] >= 60_000) hits.delete(k); swept = now; }
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 20;
}
export const _heldIps = () => hits.size; // for the test

/** @returns {{ status: number, body: object }} */
export function handle({ method, origin, selfOrigin, contentLength = 0, raw = '', ip = 'local', kb, snapshot, now }) {
  if (method === 'GET') {
    const d = dataset(kb, snapshot);
    return { status: 200, body: { name: kb.short, fixtures: d.games.length ? { as_of: d.as_of, season: d.season } : null } };
  }
  if (method !== 'POST') return { status: 405, body: { error: 'method' } };
  if (!origin || origin !== selfOrigin) return { status: 403, body: { error: 'origin' } };
  if (contentLength > 2048 || raw.length > 2048) return { status: 413, body: { error: 'too_large' } };
  if (limited(ip, now)) return { status: 429, body: { error: 'slow_down' } };
  let q;
  try { q = JSON.parse(raw).question; } catch { return { status: 400, body: { error: 'bad_json' } }; }
  if (typeof q !== 'string' || !q.trim() || q.length > 400) return { status: 400, body: { error: 'question_length' } };
  return { status: 200, body: { ...answer(q, kb, dataset(kb, snapshot), { now: now ?? Date.now() }), as_of: kb.generated } };
}
