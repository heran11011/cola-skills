/**
 * Minimalist synthetic pointer overlay for autoDemo & HyperFrames 60fps rendering.
 * Coordinates are given relative to the widget's center (dx, dy in widget-local px)
 * so the cursor tracks accurately regardless of container scaling.
 */

export function createDemoCursor(widgetEl, { show = true } = {}) {
  const el = document.createElement('div');
  el.className = 'uim-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="uim-cursor-ring"></span><span class="uim-cursor-dot"></span>';
  if (!show) el.dataset.hidden = 'true';
  widgetEl.appendChild(el);

  let enabled = show;

  return {
    el,
    setVisible(v) {
      enabled = Boolean(v);
      el.dataset.hidden = enabled ? 'false' : 'true';
    },
    update({ x = 0, y = 0, pressed = false, opacity = 1 } = {}) {
      if (!enabled) {
        el.style.opacity = '0';
        return;
      }
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      el.style.opacity = String(opacity);
      el.dataset.pressed = pressed ? 'true' : 'false';
    },
    hide() {
      el.style.opacity = '0';
      el.dataset.pressed = 'false';
    },
  };
}
