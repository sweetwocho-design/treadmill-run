import { describe, it, expect, beforeEach } from 'vitest';
import { createSettingsStore } from '../../src/ui/settings-store.js';

/** localStorage 흉내 */
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

describe('설정 저장', () => {
  let storage;
  beforeEach(() => { storage = memoryStorage(); });

  it('처음에는 흔들림 켜짐', () => {
    expect(createSettingsStore(storage).get().cameraShake).toBe(true);
  });

  it('끄면 저장되어 다음에도 꺼짐', () => {
    createSettingsStore(storage).set({ cameraShake: false });
    expect(createSettingsStore(storage).get().cameraShake).toBe(false);
  });

  it('저장 내용이 깨져 있으면 기본값', () => {
    storage.setItem('treadmill-run.settings', '{not json');
    expect(createSettingsStore(storage).get().cameraShake).toBe(true);
    storage.setItem('treadmill-run.settings', '{"cameraShake":"yes"}');
    expect(createSettingsStore(storage).get().cameraShake).toBe(true);
  });

  it('바뀌면 알린다', () => {
    const store = createSettingsStore(storage);
    const seen = [];
    store.onChange((s) => seen.push(s.cameraShake));
    store.set({ cameraShake: false });
    store.set({ cameraShake: false });
    expect(seen).toEqual([false]);
  });
});

describe('설정 항목: 키·발소리·음량·디버그 표시', () => {
  let storage;
  beforeEach(() => { storage = memoryStorage(); });

  it('기본값: 키 170cm, 발소리 켬, 음량 60, 디버그 표시 끔', () => {
    expect(createSettingsStore(storage).get()).toEqual({
      cameraShake: true, cameraView: 'follow', heightCm: 170, weightKg: 0, sound: true, volume: 60, showDebug: false, hudSize: 'compact', ageYears: 0, sex: 'none', maxHrBpm: 0, heartShow: 'zone', learnedMaxHr: 0, avatar: 'kaykit', avatarModel: 'meshy/headband',
    });
  });

  it('키는 140~210cm 정수로 맞춘다', () => {
    const store = createSettingsStore(storage);
    store.set({ heightCm: 250 });
    expect(store.get().heightCm).toBe(210);
    store.set({ heightCm: 100 });
    expect(store.get().heightCm).toBe(140);
    store.set({ heightCm: 182.6 });
    expect(store.get().heightCm).toBe(183);
    store.set({ heightCm: Number.NaN });
    expect(store.get().heightCm).toBe(183); // 이상한 값은 무시
  });

  it('음량은 0~100', () => {
    const store = createSettingsStore(storage);
    store.set({ volume: 130 });
    expect(store.get().volume).toBe(100);
    store.set({ volume: -10 });
    expect(store.get().volume).toBe(0);
  });

  it('저장된 키가 범위 밖이면 범위 안으로', () => {
    storage.setItem('treadmill-run.settings', '{"heightCm":90,"volume":"loud"}');
    const s = createSettingsStore(storage).get();
    expect(s.heightCm).toBe(140);
    expect(s.volume).toBe(60);
  });
});

describe('설정 항목: 몸무게 (건너뛰기 가능)', () => {
  let storage;
  beforeEach(() => { storage = memoryStorage(); });

  it('기본은 입력 안 함(0)', () => {
    expect(createSettingsStore(storage).get().weightKg).toBe(0);
  });

  it('30~200kg, 30 아래로 내리면 입력 안 함(0)', () => {
    const store = createSettingsStore(storage);
    store.set({ weightKg: 72.4 });
    expect(store.get().weightKg).toBe(72);
    store.set({ weightKg: 250 });
    expect(store.get().weightKg).toBe(200);
    store.set({ weightKg: 29 });
    expect(store.get().weightKg).toBe(0);
  });
});

describe('설정 항목: 시점', () => {
  it('기본 시점은 follow, 정해진 이름만 받는다', () => {
    const storage = memoryStorage();
    const store = createSettingsStore(storage);
    expect(store.get().cameraView).toBe('follow');
    store.set({ cameraView: 'eye' });
    expect(createSettingsStore(storage).get().cameraView).toBe('eye');
    store.set({ cameraView: 'drone' });
    expect(store.get().cameraView).toBe('eye');
  });
});

describe('설정 항목: 나이·성별·최대심박 (B3-2)', () => {
  let storage;
  beforeEach(() => { storage = memoryStorage(); });

  it('기본은 나이 입력 안 함(0), 성별 고르지 않음, 최대심박 자동(0)', () => {
    const s = createSettingsStore(storage).get();
    expect([s.ageYears, s.sex, s.maxHrBpm]).toEqual([0, 'none', 0]);
  });

  it('나이는 10~90, 10 아래면 입력 안 함', () => {
    const store = createSettingsStore(storage);
    store.set({ ageYears: 41.6 });
    expect(store.get().ageYears).toBe(42);
    store.set({ ageYears: 120 });
    expect(store.get().ageYears).toBe(90);
    store.set({ ageYears: 9 });
    expect(store.get().ageYears).toBe(0);
  });

  it('성별은 none·male·female만', () => {
    const store = createSettingsStore(storage);
    store.set({ sex: 'female' });
    expect(createSettingsStore(storage).get().sex).toBe('female');
    store.set({ sex: 'x' });
    expect(store.get().sex).toBe('female');
  });

  it('최대심박은 120~230, 120 아래면 자동(0)', () => {
    const store = createSettingsStore(storage);
    store.set({ maxHrBpm: 191 });
    expect(store.get().maxHrBpm).toBe(191);
    store.set({ maxHrBpm: 260 });
    expect(store.get().maxHrBpm).toBe(230);
    store.set({ maxHrBpm: 100 });
    expect(store.get().maxHrBpm).toBe(0);
  });
});

describe('캐릭터 모양 (사람 모델 / 캡슐)', () => {
  it('목록에 없는 캐릭터·모양은 기본값으로', () => {
    const mem = new Map();
    const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    const s = createSettingsStore(storage);
    s.set({ avatar: 'robot', avatarModel: '../../etc' });
    expect(s.get().avatar).toBe('kaykit');
    expect(s.get().avatarModel).toBe('meshy/headband');
    s.set({ avatar: 'capsule', avatarModel: 'meshy/ponytail' });
    expect(s.get()).toMatchObject({ avatar: 'capsule', avatarModel: 'meshy/ponytail' });
    // 지운 캐릭터(BL4NK)를 골라 저장해 뒀던 사람은 다음에 열면 처음 캐릭터로
    mem.set('treadmill-run.settings', JSON.stringify({ avatarModel: 'bl4nk/male-hoodie' }));
    expect(createSettingsStore(storage).get().avatarModel).toBe('meshy/headband');
  });
});
