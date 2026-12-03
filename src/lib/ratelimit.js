// 사용량 보호: IP당 1시간·하루 한도 + 사이트 전체 하루 한도 (모든 사건 합산)
// 숫자는 wrangler.toml의 [vars]에서 바꾼다. KV(RL)가 연결돼 있으면 KV, 없으면 인스턴스 메모리를 쓴다.
const memory = new Map();

export async function overLimit(env, ip) {
  const perHour = +env.RL_PER_HOUR || 60;
  const perDay = +env.RL_PER_DAY || 200;
  const globalDay = +env.RL_GLOBAL_DAY || 2000;
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const hour = day + 'T' + String(now.getUTCHours()).padStart(2, '0');
  const keys = [
    [`h:${ip}:${hour}`, perHour, 3700, 'hour'],
    [`d:${ip}:${day}`, perDay, 90000, 'day'],
    [`g:${day}`, globalDay, 90000, 'global'],
  ];
  const counts = [];
  for (const [k] of keys) counts.push(await get(env, k));
  for (let i = 0; i < keys.length; i++) if (counts[i] >= keys[i][1]) return keys[i][3];
  for (let i = 0; i < keys.length; i++) await put(env, keys[i][0], counts[i] + 1, keys[i][2]);
  return null;
}

async function get(env, k) {
  if (env.RL) return +(await env.RL.get(k)) || 0;
  const m = memory.get(k);
  return m && m.exp > Date.now() ? m.n : 0;
}
async function put(env, k, n, ttl) {
  if (env.RL) return env.RL.put(k, String(n), { expirationTtl: ttl });
  memory.set(k, { n, exp: Date.now() + ttl * 1000 });
}
