// 같이 달리기 화면: 닉네임·배번표 번호 → 방 만들기 / 코드로 들어가기 → 대기실(코드·멤버·출발) → 카운트다운.
import { BIB } from '../config.js';
import { normalizeRoomCode, makeRoomCode } from '../net/transport.js';
import { normalizeBib, normalizeNickname } from '../net/profile.js';
import { drawBib } from '../scene/bib.js';
import { createOverlay } from './overlays.js';

const ERRORS = {
  nickname: '닉네임을 적어 주세요',
  bib: '번호는 숫자 4자리까지예요',
  code: '방 코드 4자리를 확인해 주세요',
  network: '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요',
};

/**
 * @param {{
 *   profiles: ReturnType<import('../net/profile.js').createProfileStore>,
 *   session: ReturnType<import('../net/room.js').createRoomSession>,
 *   onProfile: (p: { nickname: string, bib: string }) => void,
 *   onUserGesture: () => void,
 * }} deps onUserGesture: 버튼을 누른 순간(소리를 미리 깨워 둠 — 친구 폰은 출발 때 누르는 버튼이 없으므로)
 */
export function createLobby({ profiles, session, onProfile, onUserGesture }) {
  const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
  const overlay = createOverlay('overlay-together');
  const openButton = /** @type {HTMLButtonElement} */ ($('btn-together'));
  const nickInput = /** @type {HTMLInputElement} */ ($('input-nickname'));
  const bibInput = /** @type {HTMLInputElement} */ ($('input-bib'));
  const codeInput = /** @type {HTMLInputElement} */ ($('input-room-code'));
  const error = $('together-error');
  const preview = /** @type {HTMLCanvasElement} */ ($('bib-preview'));
  const previewCtx = /** @type {CanvasRenderingContext2D} */ (preview.getContext('2d'));
  const panel = $('room-panel');
  const startButton = /** @type {HTMLButtonElement} */ ($('btn-room-start'));
  const waitText = $('room-wait');
  const countdown = $('countdown');
  const countdownNum = $('countdown-num');
  const countdownHint = $('countdown-hint');
  const roomSpeed = $('room-speed');
  preview.width = BIB.texW;
  preview.height = BIB.texH;

  function drawPreview() {
    const bib = normalizeBib(bibInput.value);
    drawBib(previewCtx, 0, 0, { nickname: normalizeNickname(nickInput.value) ?? '닉네임', number: bib || (bib === '' ? '자동' : bibInput.value) });
  }

  function open() {
    const p = profiles.get();
    nickInput.value = p?.nickname ?? '';
    bibInput.value = p?.bib ?? '';
    error.textContent = '';
    drawPreview();
    overlay.show();
  }

  const actionButtons = /** @type {HTMLButtonElement[]} */ ([$('btn-room-create'), $('btn-room-join')]);
  let busy = false;

  /** 프로필을 저장하고 방에 들어감. 실패하면 이유를 보여 줌 */
  async function enter(code, host) {
    if (busy) return;
    onUserGesture();
    const r = profiles.save({ nickname: nickInput.value, bib: bibInput.value });
    if (!r.ok) { error.textContent = ERRORS[r.reason]; return; }
    onProfile(r.profile);
    busy = true;
    for (const b of actionButtons) b.disabled = true;
    error.textContent = '연결하는 중…';
    try {
      await session.join(code, r.profile, host);
      error.textContent = '';
      overlay.hide();
    } catch (err) {
      console.warn('방 연결 실패', err);
      error.textContent = ERRORS.network;
    } finally {
      busy = false;
      for (const b of actionButtons) b.disabled = false;
    }
  }

  openButton.addEventListener('click', open);
  $('btn-together-close').addEventListener('click', () => overlay.hide());
  nickInput.addEventListener('input', drawPreview);
  bibInput.addEventListener('input', () => { bibInput.value = bibInput.value.replace(/\D/g, ''); drawPreview(); });
  codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.toUpperCase(); });
  $('btn-room-create').addEventListener('click', () => enter(makeRoomCode(), true));
  $('btn-room-join').addEventListener('click', () => {
    const code = normalizeRoomCode(codeInput.value);
    if (!code) { error.textContent = ERRORS.code; return; }
    enter(code, false);
  });
  startButton.addEventListener('click', () => { onUserGesture(); session.requestStart(); });
  $('btn-room-leave').addEventListener('click', () => session.leave());

  function renderRoom() {
    $('room-code').textContent = session.code || '----';
    const list = $('room-members');
    list.replaceChildren(...session.members.map((m) => {
      const li = document.createElement('li');
      li.className = 'member';
      const card = document.createElement('span');
      card.className = 'member-bib';
      card.textContent = m.bib ? `${m.nickname} ${m.bib}` : m.nickname;
      li.append(card);
      if (m.host) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = '방장'; li.append(t); }
      return li;
    }));
    startButton.hidden = !session.canStart;
    waitText.hidden = session.canStart;
    document.body.classList.toggle('in-room', session.joined);
  }
  session.onChange(renderRoom);
  renderRoom();

  let goUntilMs = 0;
  return {
    get visible() { return overlay.visible; },
    /**
     * 매 프레임. @param {import('../sim/run-state.js').RunPhase} phase
     * @param {number | null} remainingSec 출발까지 남은 초 (session.update 결과)
     * @param {number} speedKmh 내가 입력한 속도 (대기실에 크게 보여 줌)
     */
    update(phase, remainingSec, speedKmh) {
      const ready = phase === 'ready';
      const showOpen = ready && !session.joined;
      if (openButton.hidden === showOpen) openButton.hidden = !showOpen;
      const showPanel = session.joined && ready && remainingSec === null;
      if (panel.hidden === showPanel) panel.hidden = !showPanel;
      if (!ready && overlay.visible) overlay.hide();
      if (showPanel) {
        const t = speedKmh.toFixed(1);
        if (roomSpeed.textContent !== t) roomSpeed.textContent = t;
      }

      let text = '';
      if (remainingSec !== null && remainingSec > 0) text = String(Math.ceil(remainingSec));
      else if (remainingSec === 0) goUntilMs = performance.now() + 1000;
      if (!text && performance.now() < goUntilMs) text = '출발!';
      if (countdownNum.textContent !== text) countdownNum.textContent = text;
      const hint = text !== '' && text !== '출발!';
      if (countdownHint.hidden === hint) countdownHint.hidden = !hint;
      if (countdown.hidden === !!text) countdown.hidden = !text;
    },
  };
}
