// 같이 달리기 통신 약속. 가짜(탭끼리)와 Supabase가 같은 모양을 따른다 → 화면 코드는 어느 쪽인지 모른다.
//   - 멤버 목록(Presence): 방에 누가 있는지. 들어오고 나가거나 내 정보가 바뀔 때만 오간다.
//   - ready(): 연결 준비(로그인 등). selfId는 그 뒤에 정해질 수 있다.
//   - 이벤트(Broadcast): 'state'(1초마다 거리·속도), 'start'(출발 시각), 'cheer'(응원) 등. 나에게는 안 돌아온다.
//   - listen(topic, event): 방과 상관없이 한 채널만 듣기(워치 앱이 보내는 심박 등). 해제 함수를 돌려준다.

/**
 * @typedef {{ id: string, nickname: string, bib?: string | number | null, color: number, host?: boolean, ready?: boolean, mode?: 'distance' | 'group' }} Member
 * @typedef {{
 *   readonly selfId: string,
 *   ready?(): Promise<void>,
 *   join(roomCode: string, me: Member): Promise<void>,
 *   leave(): Promise<void>,
 *   updateMe(patch: Partial<Member>): void,
 *   send(event: string, payload: object): void,
 *   on(event: string, cb: (payload: any, fromId: string) => void): () => void,
 *   onMembers(cb: (members: Member[]) => void): () => void,
 *   listen?(topic: string, event: string, cb: (payload: any) => void): Promise<() => void>,
 * }} Transport
 */

/** 방 코드: 헷갈리는 글자(0·O·1·I·L) 뺀 대문자·숫자 4자리 */
export const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;

/** @param {() => number} [random] */
export function makeRoomCode(random = Math.random) {
  let s = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) s += ROOM_CODE_CHARS[Math.floor(random() * ROOM_CODE_CHARS.length)];
  return s;
}

/** 입력한 코드를 정리(소문자·공백 허용). 올바르지 않으면 null */
export function normalizeRoomCode(input) {
  const s = String(input ?? '').toUpperCase().replace(/\s+/g, '');
  if (s.length !== ROOM_CODE_LENGTH) return null;
  for (const ch of s) if (!ROOM_CODE_CHARS.includes(ch)) return null;
  return s;
}
