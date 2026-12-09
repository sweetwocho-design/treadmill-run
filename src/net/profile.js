// 내 프로필: 닉네임과 배번표 번호. 기기에 저장 (기획 5장 — 나이·성별·체중은 심박 단계(B)에서 추가).
import { ROOM } from '../config.js';

const NICK_KEY = 'treadmill-run.nickname';
const BIB_KEY = 'treadmill-run.bib';

/** 앞뒤 공백 제거, 가운데 공백은 하나로, 최대 글자 수까지. 비면 null */
export function normalizeNickname(input) {
  const s = String(input ?? '').trim().replace(/\s+/g, ' ');
  const chars = [...s].slice(0, ROOM.nicknameMax);
  return chars.length ? chars.join('') : null;
}

/** 숫자만, 최대 자리수. 비우면 ''(자동), 숫자가 아니거나 너무 길면 null */
export function normalizeBib(input) {
  const s = String(input ?? '').trim();
  if (s === '') return '';
  if (!/^\d+$/.test(s) || s.length > ROOM.bibMaxDigits) return null;
  return s;
}

/** 자동 번호 1~9999 */
export function randomBib(random = Math.random) {
  return String(1 + Math.floor(random() * 9999));
}

/** @param {Storage} [storage] @param {() => number} [random] */
export function createProfileStore(storage = localStorage, random = Math.random) {
  return {
    /** @returns {{ nickname: string, bib: string } | null} 아직 정하지 않았으면 null */
    get() {
      const nickname = normalizeNickname(storage.getItem(NICK_KEY));
      if (!nickname) return null;
      return { nickname, bib: normalizeBib(storage.getItem(BIB_KEY)) || '' };
    },
    /**
     * @param {{ nickname: string, bib: string }} input
     * @returns {{ ok: true, profile: { nickname: string, bib: string } } | { ok: false, reason: 'nickname' | 'bib' }}
     */
    save(input) {
      const nickname = normalizeNickname(input.nickname);
      if (!nickname) return { ok: false, reason: 'nickname' };
      let bib = normalizeBib(input.bib);
      if (bib === null) return { ok: false, reason: 'bib' };
      if (bib === '') bib = randomBib(random);
      storage.setItem(NICK_KEY, nickname);
      storage.setItem(BIB_KEY, bib);
      return { ok: true, profile: { nickname, bib } };
    },
  };
}
