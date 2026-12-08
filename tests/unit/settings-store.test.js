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
