/** 전체 화면 안내판. show/hide만 한다. @param {string} id */
export function createOverlay(id) {
  const el = /** @type {HTMLElement} */ (document.getElementById(id));
  return {
    show() { el.hidden = false; },
    hide() { el.hidden = true; },
    get visible() { return !el.hidden; },
  };
}
