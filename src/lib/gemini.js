// Gemini 호출 — 일시적 오류(500/502/503/504, 연결 실패)는 잠깐 쉬고 다시 시도한다.
// 실패하면 이유를 Cloudflare 로그(관찰 가능성 → 로그)에 남긴다. API 키는 로그에 남기지 않는다.
const RETRY_STATUS = new Set([500, 502, 503, 504]);
const WAITS = [400, 1000]; // 재시도 간격(ms). 최대 2번 더 시도

const sleep = ms => new Promise(r => setTimeout(r, ms));

// 반환: { text } 또는 { error, status? }
export async function generate(env, prompt, { game = '-', temperature = 0.9, maxOutputTokens = 400 } = {}) {
  const model = env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, maxOutputTokens },
  });

  for (let attempt = 0; ; attempt++) {
    let r;
    try {
      r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body,
      });
    } catch (e) {
      if (attempt < WAITS.length) { await sleep(WAITS[attempt]); continue; }
      log(game, model, attempt, 'unreachable', String(e && e.message || e));
      return { error: 'upstream_unreachable' };
    }

    if (r.ok) {
      const data = await r.json().catch(() => null);
      const cand = data?.candidates?.[0];
      const text = (cand?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (text) return { text };
      log(game, model, attempt, 'empty', JSON.stringify({
        finishReason: cand?.finishReason, blockReason: data?.promptFeedback?.blockReason,
      }));
      return { error: 'empty' };
    }

    if (RETRY_STATUS.has(r.status) && attempt < WAITS.length) { await sleep(WAITS[attempt]); continue; }
    const detail = (await r.text().catch(() => '')).slice(0, 500);
    log(game, model, attempt, r.status, detail);
    if (r.status === 429) return { error: 'rate_limited', status: 429 };
    return { error: 'upstream', status: r.status };
  }
}

function log(game, model, attempt, what, detail) {
  console.error(`[gemini] game=${game} model=${model} tries=${attempt + 1} fail=${what} ${detail}`);
}
