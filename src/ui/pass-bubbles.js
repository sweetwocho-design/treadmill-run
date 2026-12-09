// 지나칠 때 머리 위에 잠깐 뜨는 작은 말풍선 ("💪 파이팅!" / "👏"). 3D 위치를 화면 좌표로 바꿔 매 프레임 따라간다.
import * as THREE from 'three';
import { PASS } from '../config.js';

/** @param {HTMLElement} container */
export function createPassBubbles(container) {
  /** @type {{ key: string, el: HTMLElement, bornMs: number }[]} */
  const active = [];
  const v = new THREE.Vector3();
  return {
    get count() { return active.length; },
    /** @param {string} key 'me' 또는 친구 id @param {string} text */
    show(key, text, nowMs = performance.now()) {
      const old = active.findIndex((b) => b.key === key);
      if (old >= 0) active.splice(old, 1)[0].el.remove();
      const el = document.createElement('div');
      el.className = 'pass-bubble';
      el.dataset.key = key;
      el.textContent = text;
      el.style.setProperty('--dur', `${PASS.gestureSec}s`);
      container.append(el);
      active.push({ key, el, bornMs: nowMs });
    },
    /**
     * @param {THREE.Camera} camera
     * @param {(key: string) => { x: number, y: number, z: number } | null} headOf 머리 위 3D 위치 (안 보이면 null)
     */
    update(camera, headOf, nowMs = performance.now()) {
      const w = container.clientWidth;
      const h = container.clientHeight;
      for (let i = active.length - 1; i >= 0; i--) {
        const b = active[i];
        if (nowMs - b.bornMs > PASS.gestureSec * 1000) { b.el.remove(); active.splice(i, 1); continue; }
        const p = headOf(b.key);
        if (!p) {
          // 내 눈 시점이라 내 캐릭터가 없으면 화면 아래 가운데에
          if (b.key === 'me') { b.el.hidden = false; b.el.style.left = `${w / 2}px`; b.el.style.top = `${h * 0.62}px`; }
          else b.el.hidden = true;
          continue;
        }
        v.set(p.x, p.y, p.z).project(camera);
        const off = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1;
        b.el.hidden = off;
        if (off) continue;
        // 화면 가장자리에서 잘리지 않게 안쪽으로 (말풍선 폭의 절반 + 여유)
        const half = b.el.offsetWidth / 2 + 8;
        b.el.style.left = `${Math.min(w - half, Math.max(half, ((v.x + 1) / 2) * w))}px`;
        b.el.style.top = `${((1 - v.y) / 2) * h}px`;
      }
    },
  };
}
