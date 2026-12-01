/**
 * Component: magnet-grid (磁吸点阵 · Magnet Grid)
 * Adapted & upgraded from guanmo-ai/ui-moments (MIT License).
 * 40-dot high-contrast industrial matrix with near-field highlight wave & deterministic renderAt(timeSec).
 */

import { clamp, createAutoDemoLoop } from '../shared/interaction.mjs';
import { createDemoCursor } from '../shared/demo-cursor.mjs';

export const meta = {
  id: 'magnet-grid',
  name: 'Magnet Grid',
  zhName: '磁吸点阵',
  hint: 'Move pointer across field',
  zhHint: '磁吸波浪',
  defaultAccent: '#7DD3FC',
  porcelainAccent: '#2563EB',
  monoAccent: '#FAFAFA',
  loopDuration: 4.4,
  heroTime: 0.55,
};

export function mount(container, options = {}) {
  const {
    autoDemo = false,
    showCursor = true,
    accent = null,
  } = options;

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'uim-magnet-wrap';
  if (accent) root.style.setProperty('--accent', accent);

  root.innerHTML = `
    <div class="uim-widget">
      <div class="uim-magnet" tabindex="0" role="img" aria-label="Magnet grid: move pointer or arrow keys to attract dots">
        <span class="uim-magnet-field" aria-hidden="true"></span>
      </div>
    </div>
  `;
  container.appendChild(root);

  const pad = root.querySelector('.uim-magnet');
  const field = root.querySelector('.uim-magnet-field');
  const cols = 8;
  const rows = 5;
  const dots = Array.from({ length: cols * rows }, () => pad.appendChild(document.createElement('i')));
  const cursor = createDemoCursor(pad, { show: showCursor });

  // Exact analytical grid centers matching 224x144 with 14px padding
  const padW = 224;
  const padH = 144;
  const inset = 14;
  const cellW = (padW - inset * 2) / cols;
  const cellH = (padH - inset * 2) / rows;
  const centers = dots.map((_, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return [inset + (col + 0.5) * cellW, inset + (row + 0.5) * cellH];
  });

  let manualCursor = null;
  let rafPending = 0;
  let lastEvent = null;

  function attract(x, y, fieldOpacity = 1) {
    field.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    field.style.opacity = fieldOpacity.toFixed(3);

    const radius = 84;
    const maxShift = 12.5;
    for (let i = 0; i < dots.length; i++) {
      const [cx, cy] = centers[i];
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const linear = Math.max(0, 1 - dist / radius);
      // Smooth quadratic falloff for cleaner, less jagged wave contour
      const pull = linear * (0.45 + 0.55 * linear);
      const dot = dots[i];
      dot.style.setProperty('--x', `${((dx / (dist || 1)) * pull * maxShift).toFixed(2)}px`);
      dot.style.setProperty('--y', `${((dy / (dist || 1)) * pull * maxShift).toFixed(2)}px`);
      dot.style.setProperty('--p', pull.toFixed(3));
    }
  }

  function release() {
    cancelAnimationFrame(rafPending);
    rafPending = 0;
    manualCursor = null;
    field.style.opacity = '0';
    for (const dot of dots) {
      dot.style.setProperty('--x', '0px');
      dot.style.setProperty('--y', '0px');
      dot.style.setProperty('--p', '0');
    }
  }

  function renderAt(timeSec) {
    root.dataset.frameDriven = 'true';
    const T = meta.loopDuration;
    const t = ((timeSec % T) + T) % T;
    const theta = (t / T) * Math.PI * 2;

    // Graceful figure-eight Lissajous wave across all 40 dots
    const x = padW / 2 + Math.sin(theta) * 78;
    const y = padH / 2 + Math.sin(theta * 2) * 38;
    attract(x, y, 0.92);
    cursor.update({ x, y, pressed: false, opacity: 0.92 });
  }

  const loop = createAutoDemoLoop(renderAt, {
    onModeChange(active) {
      if (active) {
        root.dataset.frameDriven = 'true';
      } else {
        delete root.dataset.frameDriven;
        cursor.hide();
        release();
      }
    },
  });

  function followEvent(event) {
    const box = pad.getBoundingClientRect();
    const scaleX = box.width / padW || 1;
    const scaleY = box.height / padH || 1;
    manualCursor = {
      x: clamp((event.clientX - box.left) / scaleX, 0, padW),
      y: clamp((event.clientY - box.top) / scaleY, 0, padH),
    };
    attract(manualCursor.x, manualCursor.y, 0.95);
  }

  function onPointerMove(event) {
    if (loop.active) loop.stop();
    delete root.dataset.frameDriven;
    lastEvent = event;
    if (!rafPending) {
      rafPending = requestAnimationFrame(() => {
        rafPending = 0;
        if (lastEvent) followEvent(lastEvent);
      });
    }
  }

  function onPointerDown(event) {
    if (event.isPrimary && event.button === 0) {
      loop.stop();
      delete root.dataset.frameDriven;
      followEvent(event);
    }
  }

  function onPointerLeave() {
    if (!loop.active) release();
  }

  function onKeyDown(event) {
    const move = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key];
    if (!move) return;
    event.preventDefault();
    loop.stop();
    delete root.dataset.frameDriven;
    manualCursor ??= { x: padW / 2, y: padH / 2 };
    manualCursor.x = clamp(manualCursor.x + move[0], 0, padW);
    manualCursor.y = clamp(manualCursor.y + move[1], 0, padH);
    attract(manualCursor.x, manualCursor.y, 0.95);
  }

  pad.addEventListener('pointermove', onPointerMove, { passive: true });
  pad.addEventListener('pointerdown', onPointerDown);
  pad.addEventListener('pointerleave', onPointerLeave);
  pad.addEventListener('blur', onPointerLeave);
  pad.addEventListener('keydown', onKeyDown);

  if (autoDemo) loop.start(0);

  return {
    el: root,
    meta,
    setAutoDemo(enabled, startOffset = 0) {
      if (enabled) loop.start(startOffset);
      else loop.stop();
    },
    setShowCursor(visible) {
      cursor.setVisible(visible);
    },
    setAccent(color) {
      if (color) root.style.setProperty('--accent', color);
      else root.style.removeProperty('--accent');
    },
    renderAt,
    destroy() {
      loop.destroy();
      cancelAnimationFrame(rafPending);
      pad.removeEventListener('pointermove', onPointerMove);
      pad.removeEventListener('pointerdown', onPointerDown);
      pad.removeEventListener('pointerleave', onPointerLeave);
      pad.removeEventListener('blur', onPointerLeave);
      pad.removeEventListener('keydown', onKeyDown);
    },
  };
}
