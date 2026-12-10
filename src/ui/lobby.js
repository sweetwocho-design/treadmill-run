// 같이 달리기 화면: 닉네임·배번표 번호 → 방 만들기 / 코드로 들어가기 → 대기실(코드·멤버·출발) → 카운트다운.
import { BIB, CHEER } from '../config.js';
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
  const cheerButton = /** @type {HTMLButtonElement} */ ($('btn-cheer'));
  const cheerPicker = $('cheer-picker');
  const cheerFloats = $('cheer-floats');
  let pickerCloseAtMs = 0;
  let cheerFloatCount = 0; // 띄운 응원 수 (테스트용)
  cheerPicker.replaceChildren(...CHEER.kinds.map((k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.kind = k.id;
    b.textContent = k.emoji;
    b.setAttribute('aria-label', k.label);
    return b;
  }));
  function setPicker(open) {
    cheerPicker.hidden = !open;
    cheerButton.setAttribute('aria-expanded', String(open));
    pickerCloseAtMs = open ? performance.now() + CHEER.pickerCloseSec * 1000 : 0;
  }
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
  /** 방 만들 때 고른 종류 */
  let roomMode = 'distance';
  const modeButtons = /** @type {HTMLButtonElement[]} */ ([...$('room-mode').querySelectorAll('button')]);
  for (const b of modeButtons) b.addEventListener('click', () => {
    roomMode = b.dataset.mode === 'group' ? 'group' : 'distance';
    for (const x of modeButtons) x.setAttribute('aria-checked', String(x === b));
  });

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
      await session.join(code, r.profile, host, roomMode);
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
  // 응원: 버튼 → 고르는 칸(5가지). 칸은 누르는 동안 열려 있고, 몇 번이든 눌러도 됨 (내 화면에도 떠오름)
  cheerButton.addEventListener('click', () => {
    onUserGesture();
    setPicker(cheerPicker.hidden);
  });
  cheerPicker.addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b) return;
    if (session.sendCheer(b.dataset.kind)) spawnFloat(b.dataset.kind);
    setPicker(true); // 누를 때마다 닫히는 시간을 다시 셈
  });

  /** 이모티콘 하나가 좌우로 살랑이며 빠르게 떠올랐다 사라짐 */
  function spawnFloat(kindId) {
    const kind = CHEER.kinds.find((k) => k.id === kindId) ?? CHEER.kinds[0];
    const item = document.createElement('div');
    item.className = 'cheer-float';
    item.dataset.kind = kind.id;
    item.style.setProperty('--x', `${Math.round(Math.random() * -36)}px`);
    item.style.setProperty('--sway', `${(Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10)}px`);
    const durSec = CHEER.showSec * (0.85 + Math.random() * 0.15);
    item.style.setProperty('--dur', `${durSec.toFixed(2)}s`);
    const emoji = document.createElement('span');
    emoji.className = 'emoji';
    emoji.textContent = kind.emoji;
    item.append(emoji);
    cheerFloats.append(item);
    cheerFloatCount++;
    while (cheerFloats.children.length > CHEER.maxFloats) cheerFloats.firstElementChild?.remove();
    setTimeout(() => item.remove(), durSec * 1000 + 50);
  }

  function renderRoom() {
    $('room-code').textContent = session.code || '----';
    $('room-mode-text').textContent = session.mode === 'group' ? '그룹: 속도가 달라도 나란히 달려요' : '실제 거리로 같이 달려요';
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
    get cheerFloatCount() { return cheerFloatCount; },
    /**
     * 응원을 받았을 때: 이모티콘만 개수만큼 하나씩 떠오름.
     * 누가 보냈는지는 안 보여 줌 (꼭 답해야 할 것 같은 부담 없이 자연스럽게 주고받게)
     */
    showCheer(kindId, count = 1) {
      for (let i = 0; i < count; i++) setTimeout(() => spawnFloat(kindId), i * CHEER.burstGapMs);
    },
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

      // 응원 버튼: 같이 달리는 중에만 (일시정지 땐 그 자리에 설정 버튼)
      const showCheer = session.joined && phase === 'running';
      if (cheerButton.hidden === showCheer) cheerButton.hidden = !showCheer;
      if (!showCheer && !cheerPicker.hidden) setPicker(false);
      if (!cheerPicker.hidden && performance.now() > pickerCloseAtMs) setPicker(false); // 안 고르면 저절로 닫힘
    },
  };
}
