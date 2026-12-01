/**
 * Component: hue-orbit (色轮 · Hue Orbit)
 * Adapted & upgraded from guanmo-ai/ui-moments (MIT License).
 * Full-spectrum OKLCH orbital wheel with ambient chromatic diffusion & deterministic renderAt(timeSec).
 */

import { bindDrag, createAutoDemoLoop } from '../shared/interaction.mjs';
import { createDemoCursor } from '../shared/demo-cursor.mjs';

export const meta = {
  id: 'hue-orbit',
  name: 'Hue Orbit',
  zhName: '光谱色轮',
  hint: 'Circle to sweep spectrum',
  zhHint: '全光谱环',
  defaultAccent: '#A78BFA',
  monoAccent: '#A78BFA',
  loopDuration: 4.8,
  heroTime: 1.72,
};

export function mount(container, options = {}) {
  const {
    autoDemo = false,
    showCursor = true,
    initialHue = 270,
    onChange = null,
  } = options;

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'uim-hue-wrap';

  root.innerHTML = `
    <div class="uim-hue-ambient" aria-hidden="true"></div>
    <div class="uim-widget">
      <div class="uim-hue" role="slider" tabindex="0" aria-label="Hue Orbit" aria-valuemin="0" aria-valuemax="330" aria-valuenow="${initialHue}">
        <span class="uim-hue-track" aria-hidden="true"></span>
        <span class="uim-hue-core" aria-hidden="true"></span>
      </div>
    </div>
  `;
  container.appendChild(root);

  const wheel = root.querySelector('.uim-hue');
  const core = root.querySelector('.uim-hue-core');
  const swatches = Array.from({ length: 12 }, (_, index) => {
    const swatch = document.createElement('i');
    swatch.style.setProperty('--h', `${index * 30}deg`);
    return wheel.appendChild(swatch);
  });
  const cursor = createDemoCursor(wheel, { show: showCursor });

  let hue = ((Math.round(initialHue / 30) * 30) % 360 + 360) % 360;
  let pulseAnim = null;

  function applyHue(snappedHue, coreScale = 1, activeScale = 1.46) {
    root.style.setProperty('--hue', String(snappedHue));
    root.style.setProperty('--core-scale', coreScale.toFixed(4));
    wheel.setAttribute('aria-valuenow', String(snappedHue));
    wheel.setAttribute('aria-valuetext', `Hue ${snappedHue}°`);
    swatches.forEach((swatch, index) => {
      const active = index * 30 === snappedHue;
      swatch.toggleAttribute('data-on', active);
      swatch.style.setProperty('--s', active ? activeScale.toFixed(3) : '1');
    });
  }

  function setManualHue(next, pulse = true) {
    const snapped = ((Math.round(next / 30) * 30) % 360 + 360) % 360;
    const changed = snapped !== hue;
    hue = snapped;
    applyHue(hue, 1, 1.46);
    if (changed && pulse) {
      pulseAnim?.cancel();
      pulseAnim = core.animate(
        [{ scale: '1' }, { scale: '1.11' }, { scale: '1' }],
        { duration: 300, easing: 'cubic-bezier(.3,1.5,.5,1)' },
      );
      onChange?.(hue);
    }
  }

  function renderAt(timeSec) {
    root.dataset.frameDriven = 'true';
    pulseAnim?.cancel();
    const T = meta.loopDuration;
    const t = ((timeSec % T) + T) % T;

    // Smooth continuous clockwise orbit starting at 210deg so opening frames hit vivid cyan/violet/amber/coral
    const rawDeg = (210 + (t / T) * 360) % 360;
    const snapped = ((Math.round(rawDeg / 30) * 30) % 360 + 360) % 360;

    // Elapsed time since last 30deg detent crossing (0..0.40s)
    const stepDur = T / 12;
    const stepPhase = (((rawDeg + 15) % 30) / 30) * stepDur;
    // Crisp damped elastic core pulse right on each chromatic snap
    const pulse = 1 + 0.11 * Math.exp(-13 * stepPhase) * Math.sin(Math.min(1, stepPhase / 0.24) * Math.PI);
    const swatchScale = 1.46 + 0.14 * Math.exp(-15 * stepPhase) * Math.sin(Math.min(1, stepPhase / 0.2) * Math.PI);

    hue = snapped;
    applyHue(snapped, pulse, swatchScale);

    // Cursor glides around orbital ring (center = 84, 84, radius = 66)
    const rad = ((rawDeg - 90) * Math.PI) / 180;
    const cx = 84 + Math.cos(rad) * 66;
    const cy = 84 + Math.sin(rad) * 66;
    cursor.update({ x: cx, y: cy, pressed: true, opacity: 0.9 });
  }

  const loop = createAutoDemoLoop(renderAt, {
    onModeChange(active) {
      if (active) {
        root.dataset.frameDriven = 'true';
      } else {
        delete root.dataset.frameDriven;
        cursor.hide();
      }
    },
  });

  function fromPointer(event) {
    loop.stop();
    delete root.dataset.frameDriven;
    const box = wheel.getBoundingClientRect();
    const angle =
      (Math.atan2(event.clientX - (box.left + box.width / 2), -(event.clientY - (box.top + box.height / 2))) * 180) /
      Math.PI;
    setManualHue(angle, true);
  }

  const unbindDrag = bindDrag(wheel, {
    horizontal: true,
    start: fromPointer,
    move: fromPointer,
  });

  function onKeyDown(event) {
    const delta = { ArrowRight: 30, ArrowUp: 30, ArrowLeft: -30, ArrowDown: -30 }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    loop.stop();
    delete root.dataset.frameDriven;
    setManualHue(hue + delta, true);
  }
  wheel.addEventListener('keydown', onKeyDown);

  applyHue(hue, 1, 1.46);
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
      // Hue Orbit is full-spectrum; optionally accepts numeric hue degree or ignores hex
      if (typeof color === 'number' && Number.isFinite(color)) {
        setManualHue(color, false);
      }
    },
    renderAt,
    destroy() {
      loop.destroy();
      pulseAnim?.cancel();
      unbindDrag();
      wheel.removeEventListener('keydown', onKeyDown);
    },
  };
}
