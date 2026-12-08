// 화면 숫자 형식. 달리면서 곁눈으로 읽으므로 짧고 일정한 자리수.

const pad2 = (n) => String(n).padStart(2, '0');

/** 거리(m) → "2.35" (km, 소수 2자리, 내림: 5km 전에 5.00이 뜨지 않게). */
export function formatDistanceKm(m) {
  return (Math.floor(m / 10) / 100).toFixed(2);
}

/** 경과 시간(초) → "mm:ss", 1시간부터 "h:mm:ss". */
export function formatTime(sec) {
  const s = Math.floor(sec + 1e-6); // 719.9999…초가 11:59로 보이지 않게
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s % 60)}` : `${pad2(m)}:${pad2(s % 60)}`;
}

/** 속도(km/h) → 페이스 "7'30"" (분'초"/km). 속도 0이면 "--'--"". */
export function formatPace(kmh) {
  if (!(kmh > 0)) return `--'--"`;
  const total = Math.round(3600 / kmh);
  return `${Math.floor(total / 60)}'${pad2(total % 60)}"`;
}

/** 속도(km/h) → "8.0". */
export function formatSpeed(kmh) {
  return kmh.toFixed(1);
}
