/**
 * Component: jelly-pad (果冻方块 · Jelly Cube)
 * Adapted & upgraded from guanmo-ai/ui-moments (MIT License).
 * Translucent coral-orange glass gel with elastic directional stretch, aura, and deterministic renderAt(timeSec).
 */

import {
  bindDrag,
  clamp,
  createAutoDemoLoop,
  easeInOutCubic,
  evalSpring,
  lerp,
  rubberBand,
  springValue,
} from '../shared/interaction.mjs';
import { createDemoCursor } from '../shared/demo-cursor.mjs';

export const meta = {
  id: 'jelly-pad',
  name: 'Jelly Cube',
  zhName: '果冻方块',
  hint: 'Drag to stretch & snap',
  zhHint: '弹性果冻',
  defaultAccent: '#FF6B4A',
  monoAccent: '#FAFAFA',
  loopDuration: 3.8,
  heroTime: 1.04,
};

export function mount(container, options = {}) {
  const {
    autoDemo = false,
    showCursor = true,
    accent = null,
  } = options;

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'uim-jelly-wrap';
  if (accent) root.style.setProperty('--accent', accent);

  root.innerHTML = `
    <div class="uim-widget">
      <button class="uim-jelly" type="button" aria-label="Jelly Cube: drag or use arrow keys">
        <span class="uim-jelly-anchor" aria-hidden="true"></span>
        <span class="uim-jelly-aura" aria-hidden="true"></span>
        <span class="uim-jelly-cube" aria-hidden="true">
          <span class="uim-jelly-surface"></span>
        </span>
      </button>
    </div>
  `;
  container.appendChild(root);

  const pad = root.querySelector('.uim-jelly');
  const cube = root.querySelector('.uim-jelly-cube');
  const aura = root.querySelector('.uim-jelly-aura');
  const cursor = createDemoCursor(pad, { show: showCursor });

  let origin = [0, 0];
  let scale = 1;
  let resetTimer = 0;

  function paintJelly(x, y, vx = 0, vy = 0, dragging = false) {
    cube.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    aura.style.transform = `translate3d(${(x * 0.88).toFixed(2)}px, ${(y * 0.88 + 10).toFixed(2)}px, 0) scale(${(1 + Math.min(0.32, Math.hypot(x, y) / 170)).toFixed(3)})`;

    // Combine displacement tension and rebound velocity for authentic gel squash-stretch
    const dispMag = Math.hypot(x, y);
    const velMag = Math.hypot(vx, vy);
    const useVel = !dragging && velMag > 90;
    const angle = useVel ? Math.atan2(vy, vx) : Math.atan2(y, x);
    const stretch = clamp(dispMag / 220 + (useVel ? velMag / 2200 : 0), 0, 0.25);

    cube.style.setProperty('--stretch', stretch.toFixed(4));
    cube.style.setProperty('--angle', `${angle.toFixed(4)}rad`);
    aura.style.setProperty('--stretch', stretch.toFixed(4));
    if (dragging) pad.dataset.drag = '';
    else delete pad.dataset.drag;
  }

  const position = springValue(
    [0, 0],
    ([x, y]) => paintJelly(x, y, 0, 0, pad.hasAttribute('data-drag')),
    () => true,
    { damping: 8, freq: 18, duration: 0.9 },
  );

  function renderAt(timeSec) {
    root.dataset.frameDriven = 'true';
    const T = meta.loopDuration;
    const t = ((timeSec % T) + T) % T;
    const centerX = 112;
    const centerY = 76;

    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;
    let dragging = false;
    let cx = centerX;
    let cy = centerY;
    let cursorOpacity = 0;

    if (t < 0.34) {
      // Cursor approaches cube center
      const p = easeInOutCubic(t / 0.34);
      cx = lerp(centerX - 36, centerX, p);
      cy = lerp(centerY - 24, centerY, p);
      cursorOpacity = clamp(t / 0.16, 0, 1);
    } else if (t < 1.12) {
      // First big elastic pull toward lower-right
      const p = easeInOutCubic((t - 0.34) / 0.78);
      x = 58 * p;
      y = 22 * p;
      dragging = true;
      cx = centerX + x;
      cy = centerY + y;
      cursorOpacity = 1;
    } else if (t < 2.02) {
      // Release -> juicy underdamped jelly bounce!
      const dt = t - 1.12;
      const eps = 0.008;
      x = evalSpring(dt, 58, 0, 120, 7.2, 18.5);
      y = evalSpring(dt, 22, 0, 50, 7.2, 18.5);
      const x2 = evalSpring(dt + eps, 58, 0, 120, 7.2, 18.5);
      const y2 = evalSpring(dt + eps, 22, 0, 50, 7.2, 18.5);
      vx = (x2 - x) / eps;
      vy = (y2 - y) / eps;
      const drift = easeInOutCubic(clamp(dt / 0.55, 0, 1));
      cx = lerp(centerX + 58, centerX, drift);
      cy = lerp(centerY + 22, centerY, drift);
      cursorOpacity = 1 - clamp((dt - 0.2) / 0.45, 0, 0.55);
    } else if (t < 2.74) {
      // Second pull toward upper-left
      const p = easeInOutCubic((t - 2.02) / 0.72);
      x = -52 * p;
      y = -24 * p;
      dragging = true;
      cx = centerX + x;
      cy = centerY + y;
      cursorOpacity = 1;
    } else {
      // Release & settle
      const dt = t - 2.74;
      const eps = 0.008;
      x = evalSpring(dt, -52, 0, -110, 7.6, 18.5);
      y = evalSpring(dt, -24, 0, -50, 7.6, 18.5);
      const x2 = evalSpring(dt + eps, -52, 0, -110, 7.6, 18.5);
      const y2 = evalSpring(dt + eps, -24, 0, -50, 7.6, 18.5);
      vx = (x2 - x) / eps;
      vy = (y2 - y) / eps;
      const drift = easeInOutCubic(clamp(dt / 0.5, 0, 1));
      cx = lerp(centerX - 52, centerX - 36, drift);
      cy = lerp(centerY - 24, centerY - 24, drift);
      cursorOpacity = 1 - clamp((dt - 0.35) / 0.45, 0, 1);
    }

    paintJelly(x, y, vx, vy, dragging);
    cursor.update({ x: cx, y: cy, pressed: dragging, opacity: cursorOpacity });
  }

  const loop = createAutoDemoLoop(renderAt, {
    onModeChange(active) {
      if (active) {
        position.stop();
        root.dataset.frameDriven = 'true';
      } else {
        delete root.dataset.frameDriven;
        cursor.hide();
      }
    },
  });

  const unbindDrag = bindDrag(pad, {
    horizontal: true,
    start(event) {
      loop.stop();
      delete root.dataset.frameDriven;
      clearTimeout(resetTimer);
      position.stop();
      scale = pad.getBoundingClientRect().width / pad.offsetWidth || 1;
      origin = [event.clientX / scale - position.value[0], event.clientY / scale - position.value[1]];
      pad.dataset.drag = '';
    },
    move(event) {
      const limits = [pad.offsetWidth / 2 - 34, pad.offsetHeight / 2 - 34];
      position.set([event.clientX, event.clientY].map((val, axis) => {
        const limit = limits[axis];
        return rubberBand(val / scale - origin[axis], -limit, limit, 20);
      }));
    },
    end(_event, { vx, vy }) {
      delete pad.dataset.drag;
      position.to([0, 0], [(vx / scale) * 0.38, (vy / scale) * 0.38]);
    },
  });

  function nudge(dx, dy) {
    if (pad.hasAttribute('data-pointer-active')) return;
    loop.stop();
    delete root.dataset.frameDriven;
    clearTimeout(resetTimer);
    position.set([dx * 22, dy * 22]);
    position.to([0, 0], [dx * 340, dy * 340]);
  }

  function onKeyDown(event) {
    const push = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!push) return;
    event.preventDefault();
    nudge(...push);
  }
  function onKeyClick(event) {
    if (event.detail === 0) nudge(0, -1);
  }
  pad.addEventListener('keydown', onKeyDown);
  pad.addEventListener('click', onKeyClick);

  paintJelly(0, 0, 0, 0, false);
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
      position.stop();
      clearTimeout(resetTimer);
      unbindDrag();
      pad.removeEventListener('keydown', onKeyDown);
      pad.removeEventListener('click', onKeyClick);
    },
  };
}
