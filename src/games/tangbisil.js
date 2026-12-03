// Ep.1 탕비실 노트북 실종 사건 — 서버 쪽 처리
// 화면은 "누구에게 무슨 말을 했는지"만 보내고, 프롬프트는 여기서 조립한다.
// 그래서 이 주소로는 용의자 연기 말고 다른 질문을 Gemini에 보낼 수 없다.
import CASE from '../../public/tangbisil/case-data.js';
import { buildPrompt } from '../../public/tangbisil/prompt.js';

const SUS = Object.fromEntries(CASE.suspects.map(s => [s.id, s]));
const EV_IDS = new Set(CASE.evidence.map(e => e.id));
const MAX_MSG = 200;    // 플레이어 한 마디 최대 글자 수
const MAX_HISTORY = 24; // 함께 보내는 대화 줄 수

// 요청 본문을 검사해서 프롬프트를 만든다. 잘못된 요청이면 { error } 반환.
export function makePrompt(body) {
  const s = SUS[body?.suspect];
  if (!s) return { error: 'bad_suspect' };
  const presented = (Array.isArray(body.presented) ? body.presented : []).filter(id => EV_IDS.has(id)).slice(0, 10);
  const history = (Array.isArray(body.history) ? body.history : []).slice(-MAX_HISTORY).map(x => ({
    from: x?.from === 'me' ? 'me' : s.id,
    text: String(x?.text || '').slice(0, MAX_MSG),
    ev: EV_IDS.has(x?.ev) ? x.ev : null,
  }));
  const last = history[history.length - 1];
  if (!last || last.from !== 'me') return { error: 'no_question' };
  const turn = {};
  if (body.turn && EV_IDS.has(body.turn.ev)) {
    turn.ev = body.turn.ev;
    turn.newCrack = !!body.turn.newCrack && s.breakers.includes(turn.ev);
  }
  // 화면이 보낸 "자백함" 표시는 결정적 증거를 실제로 제시했을 때만 인정
  const cracked = !!body.cracked && presented.some(id => s.breakers.includes(id));
  return { prompt: buildPrompt(CASE, s, { presented, cracked, history }, turn), suspect: s };
}

// 모델이 붙이는 "이름:" 머리말이나 따옴표 정리
export function cleanReply(text, suspect) {
  return text
    .replace(new RegExp('^' + suspect.name + '\\s*[:：]\\s*'), '')
    .replace(/^["“]|["”]$/g, '')
    .trim()
    .slice(0, 600);
}
