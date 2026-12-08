// 설정 저장 (localStorage). 값이 깨져 있으면 기본값으로.

const KEY = 'treadmill-run.settings';

/** @typedef {{ cameraShake: boolean }} Settings */
/** @type {Settings} */
const DEFAULTS = { cameraShake: true };

/** 저장된 값 중 형식이 맞는 것만 받아들인다. */
function sanitize(raw) {
  const out = { ...DEFAULTS };
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(DEFAULTS)) {
      if (typeof raw[key] === typeof DEFAULTS[key]) out[key] = raw[key];
    }
  }
  return out;
}

/** @param {Pick<Storage, 'getItem' | 'setItem'>} storage */
export function createSettingsStore(storage = localStorage) {
  let current;
  try {
    current = sanitize(JSON.parse(storage.getItem(KEY) ?? 'null'));
  } catch {
    current = { ...DEFAULTS };
  }
  const listeners = new Set();

  return {
    /** @returns {Settings} */
    get: () => current,
    /** @param {Partial<Settings>} patch */
    set(patch) {
      const next = sanitize({ ...current, ...patch });
      if (Object.keys(next).every((k) => next[k] === current[k])) return;
      current = next;
      storage.setItem(KEY, JSON.stringify(current));
      for (const cb of listeners) cb(current);
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
