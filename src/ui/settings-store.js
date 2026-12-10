// 설정 저장 (localStorage). 값이 깨져 있거나 범위 밖이면 기본값·범위 안으로.
import { CAMERA_VIEW_ORDER, HEIGHT_CM, WEIGHT_KG } from '../config.js';

const KEY = 'treadmill-run.settings';

/** @typedef {{ cameraShake: boolean, cameraView: string, heightCm: number, weightKg: number, sound: boolean, volume: number, showDebug: boolean, hudSize: string }} Settings */
/** @type {Settings} */
const DEFAULTS = { cameraShake: true, cameraView: 'follow', heightCm: HEIGHT_CM.default, weightKg: 0, sound: true, volume: 60, showDebug: false, hudSize: 'compact' };

/** 숫자 항목의 허용 범위 */
/** 글자 항목의 허용 값 */
const CHOICES = { cameraView: CAMERA_VIEW_ORDER, hudSize: ['compact', 'big'] };

const RANGES = { heightCm: [HEIGHT_CM.min, HEIGHT_CM.max], weightKg: [0, WEIGHT_KG.max], volume: [0, 100] };

/**
 * 형식이 맞는 값만 받아들인다. 숫자는 정수로 반올림해 범위 안으로.
 * @param {any} raw @param {Settings} base 형식이 틀린 항목은 이 값 유지
 */
function sanitize(raw, base = DEFAULTS) {
  const out = { ...base };
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(DEFAULTS)) {
      const v = raw[key];
      if (typeof v !== typeof DEFAULTS[key]) continue;
      if (typeof v === 'number') {
        if (!Number.isFinite(v)) continue;
        const [lo, hi] = RANGES[key];
        out[key] = Math.min(hi, Math.max(lo, Math.round(v)));
        if (key === 'weightKg' && out[key] < WEIGHT_KG.min) out[key] = 0; // 30kg 아래 = 입력 안 함
      } else if (typeof v === 'string') {
        if (CHOICES[key]?.includes(v)) out[key] = v;
      } else out[key] = v;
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
      const next = sanitize(patch, current);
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
