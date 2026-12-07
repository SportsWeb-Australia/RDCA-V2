// Cloudflare Pages Function: POST /api/chat, GET /api/chat. Same handler as the Vercel function (api/chat.js).
import kb from '../../chat/knowledge.json';
import snapshot from '../../data/playhq.json';
import { handle } from '../../chat/handler.js';

const respond = ({ status, body }) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export async function onRequest({ request }) {
  const url = new URL(request.url);
  const raw = request.method === 'POST' ? (await request.text()).slice(0, 4096) : '';
  return respond(handle({ method: request.method, origin: request.headers.get('origin'), selfOrigin: url.origin,
    contentLength: Number(request.headers.get('content-length') || 0), raw, ip: request.headers.get('cf-connecting-ip') || 'unknown', kb, snapshot }));
}
