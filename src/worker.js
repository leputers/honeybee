// 꿀벌컴퍼니 사건 파일 — Worker 진입점
//   /                      → 허브 (public/index.html)
//   /<사건>/               → 각 사건 화면 (public/<사건>/)
//   GET  /api/<사건>/chat  → 서버 AI 사용 가능 여부
//   POST /api/<사건>/chat  → 용의자 대사 생성
//   /api/chat              → 예전 주소. 탕비실로 연결 (이전 버전 화면 호환)
import { GAMES } from './games/index.js';
import { json, sameOrigin } from './lib/http.js';
import { overLimit } from './lib/ratelimit.js';
import { generate } from './lib/gemini.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/api\/(?:([a-z0-9-]+)\/)?chat$/);
    if (!m) return env.ASSETS.fetch(request);

    const key = m[1] || 'tangbisil';
    const game = Object.prototype.hasOwnProperty.call(GAMES, key) ? GAMES[key] : null;
    if (!game) return json({ error: 'unknown_game' }, 404);

    if (request.method === 'GET') return json({ ok: !!env.GEMINI_API_KEY });
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    return chat(request, env, key, game);
  },
};

async function chat(request, env, key, game) {
  if (!env.GEMINI_API_KEY) return json({ error: 'not_configured' }, 503);
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const blocked = await overLimit(env, ip);
  if (blocked) return json({ error: 'rate_limited', scope: blocked }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const made = game.makePrompt(body);
  if (made.error) return json({ error: made.error }, 400);

  const out = await generate(env, made.prompt, { game: key });
  if (out.error === 'rate_limited') return json({ error: 'rate_limited', scope: 'gemini' }, 429);
  if (out.error) return json({ error: out.error, status: out.status }, 502);
  return json({ text: game.cleanReply(out.text, made.suspect) });
}
