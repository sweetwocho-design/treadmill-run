// 화면 꺼짐 방지 (Screen Wake Lock). https에서만 동작.
// 화면을 숨기면 브라우저가 자동으로 풀어 버리므로, 다시 보일 때 새로 요청한다(MDN 권장 방식).

/**
 * @param {{ onUnsupported: (message: string) => void }} opts 지원 안 될 때 1번 안내
 */
export function createWakeLock({ onUnsupported }) {
  /** @type {WakeLockSentinel | null} */
  let sentinel = null;
  let wanted = false; // 달리기를 시작한 뒤로는 계속 켜 두고 싶음
  let warned = false;
  let requestCount = 0;

  const warnOnce = (message) => {
    if (warned) return;
    warned = true;
    onUnsupported(message);
  };

  async function acquire() {
    if (!('wakeLock' in navigator)) {
      warnOnce('이 브라우저는 화면 꺼짐 방지를 지원하지 않아요. 폰 설정에서 화면 꺼짐 시간을 늘려 주세요');
      return;
    }
    if (sentinel && !sentinel.released) return;
    try {
      requestCount++;
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => { sentinel = null; });
    } catch {
      // 절전 모드·배터리 부족 등으로 거절될 수 있음. 앱은 계속 동작
      warnOnce('화면 꺼짐 방지를 켜지 못했어요 (절전 모드인지 확인해 주세요)');
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible') acquire();
  });

  return {
    get requestCount() { return requestCount; },
    get active() { return !!sentinel && !sentinel.released; },
    /** 시작 버튼을 누를 때 호출 (사용자 동작 안에서 요청해야 잘 받아들여짐) */
    keepOn() {
      wanted = true;
      acquire();
    },
    /** 달리기가 끝나면 풀어 준다(배터리). */
    release() {
      wanted = false;
      sentinel?.release();
      sentinel = null;
    },
  };
}
