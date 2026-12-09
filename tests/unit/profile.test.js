import { describe, it, expect } from 'vitest';
import { createProfileStore, normalizeBib, normalizeNickname } from '../../src/net/profile.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

describe('닉네임·번호 정리', () => {
  it('닉네임: 공백 정리, 8글자까지, 비면 null', () => {
    expect(normalizeNickname('  달림  이 ')).toBe('달림 이');
    expect(normalizeNickname('가나다라마바사아자차')).toBe('가나다라마바사아');
    expect(normalizeNickname('   ')).toBeNull();
    expect(normalizeNickname(null)).toBeNull();
  });
  it('번호: 숫자 4자리까지, 비우면 자동(""), 틀리면 null', () => {
    expect(normalizeBib('007')).toBe('007');
    expect(normalizeBib(' 1024 ')).toBe('1024');
    expect(normalizeBib('')).toBe('');
    expect(normalizeBib('12345')).toBeNull();
    expect(normalizeBib('12a')).toBeNull();
  });
});

describe('프로필 저장', () => {
  it('처음엔 없음 → 저장 후 그대로 읽힘', () => {
    const store = createProfileStore(memoryStorage());
    expect(store.get()).toBeNull();
    const r = store.save({ nickname: '달림이', bib: '1024' });
    expect(r.ok).toBe(true);
    expect(store.get()).toEqual({ nickname: '달림이', bib: '1024' });
  });
  it('번호를 비우면 1~9999 자동, 다시 읽어도 같은 번호', () => {
    const store = createProfileStore(memoryStorage(), () => 0.5);
    const r = store.save({ nickname: '런린이', bib: '' });
    expect(r.ok && r.profile.bib).toBe('5000');
    expect(store.get()?.bib).toBe('5000');
  });
  it('잘못된 입력은 저장하지 않고 이유를 알려 줌', () => {
    const store = createProfileStore(memoryStorage());
    expect(store.save({ nickname: ' ', bib: '1' })).toEqual({ ok: false, reason: 'nickname' });
    expect(store.save({ nickname: '가', bib: 'abc' })).toEqual({ ok: false, reason: 'bib' });
    expect(store.get()).toBeNull();
  });
});
