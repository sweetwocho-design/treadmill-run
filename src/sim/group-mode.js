// A6 그룹 모드(순수 로직): 속도가 달라도 모두 내 자리에 모여 나란히 달리고, 각자 목표 대비 %만 보여 준다.
// 화면 연결(방 만들 때 고르기, % 표시)은 다음 작업에서 한다.
import { COURSE_LENGTH_M } from '../config.js';

/** 목표 대비 진행률(0~100, 정수로 내림). 목표를 넘겨도 100 */
export function progressPercent(distanceM, goalM = COURSE_LENGTH_M) {
  if (!(goalM > 0) || !(distanceM > 0)) return 0;
  return Math.min(100, Math.floor((distanceM / goalM) * 100));
}

/**
 * 그룹 모드용 친구 목록: 위치는 모두 내 거리로 모으고(나란히), 실제 거리와 %는 따로 남긴다.
 * out 배열과 그 안의 객체는 재사용한다(매 프레임 new 줄이기).
 * @param {import('../scene/remote-runners.js').FriendView[]} views
 * @param {number} myDistanceM
 * @param {Array<any>} out
 */
export function toGroupViews(views, myDistanceM, out, goalM = COURSE_LENGTH_M) {
  out.length = views.length;
  for (let i = 0; i < views.length; i++) {
    const v = views[i];
    const o = out[i] ?? (out[i] = {});
    Object.assign(o, v);
    o.realDistanceM = v.distanceM;
    o.percent = progressPercent(v.distanceM, goalM);
    o.distanceM = myDistanceM;
  }
  return out;
}
