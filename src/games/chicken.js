// 사건 #2 새벽 1시, 법카 치킨 30만 원 — 서버 쪽 처리
// 화면은 "누구에게 무슨 말을 했는지"만 보내고, 프롬프트는 여기서 조립한다.
import CASE from '../../public/chicken/case-data.js';
import { buildPrompt } from '../../public/chicken/prompt.js';

const SUS = Object.fromEntries(CASE.suspects.map(s => [s.id, s]));
const EV_IDS = new Set(CASE.evidence.map(e => e.id));
const MAX_MSG = 200;
const MAX_HISTORY = 24;

export function makePrompt(body) {
  const s = SUS[body?.suspect];
  if (!s) return { error: 'bad_suspect' };
  const presented = (Array.isArray(body.presented) ? body.presented : []).filter(id => EV_IDS.has(id)).slice(0, 12);
  // "털어놓음" 표시는 그 증거를 실제로 보여 줬고, 그 사람에게 공개 조건이 있는 증거일 때만 인정
  const revealed = (Array.isArray(body.revealed) ? body.revealed : [])
    .filter(id => presented.includes(id) && s.reveals[id]).slice(0, 5);
  const history = (Array.isArray(body.history) ? body.history : []).slice(-MAX_HISTORY).map(x => ({
    from: x?.from === 'me' ? 'me' : s.id,
    text: String(x?.text || '').slice(0, MAX_MSG),
    ev: EV_IDS.has(x?.ev) ? x.ev : null,
  }));
  const last = history[history.length - 1];
  if (!last || last.from !== 'me') return { error: 'no_question' };
  const turn = {};
  if (body.turn?.chatReveal && s.chatReveal) turn.chatReveal = true; // 대화로 증명 자료를 요구한 순간
  else if (body.turn && EV_IDS.has(body.turn.ev)) {
    turn.ev = body.turn.ev;
    turn.reveal = !!body.turn.reveal && !!s.reveals[turn.ev];
  }
  return { prompt: buildPrompt(CASE, s, { presented, revealed, history }, turn), suspect: s };
}

export function cleanReply(text, suspect) {
  return text
    .replace(new RegExp('^' + suspect.name + '\\s*[:：]\\s*'), '')
    .replace(/^["“]|["”]$/g, '')
    .trim()
    .slice(0, 600);
}
