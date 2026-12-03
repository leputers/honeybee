// 사건 목록. 새 사건을 추가하면 여기에 한 줄 등록한다.
// 키 = 주소 이름 (/api/<키>/chat, 화면은 /<키>/)
import * as tangbisil from './tangbisil.js';
import * as chicken from './chicken.js';

export const GAMES = {
  tangbisil,
  chicken,
};
