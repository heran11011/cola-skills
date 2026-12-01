/**
 * Component: pull-cord (拉绳灯 · Pull Cord Lamp)
 * Adapted & upgraded from guanmo-ai/ui-moments (MIT License).
 * Supports interactive pointer drag, keyboard toggle, autoDemo, and deterministic renderAt(timeSec).
 */

import {
  bindDrag,
  clamp,
  createAutoDemoLoop,
  easeInOutCubic,
  easeOutExpo,
  evalSpring,
  lerp,
  rubberBand,
  springValue,
  vibrateOnTouch,
} from '../shared/interaction.mjs';
import { createDemoCursor } from '../shared/demo-cursor.mjs';

export const meta = {
  id: 'pull-cord',
  name: 'Pull Cord Lamp',
  zhName: '拉绳灯',
  hint: 'Pull down to ignite',
  zhHint: '暖金光束',
  defaultAccent: '#FFB547',
  monoAccent: '#FFD27A',
  loopDuration: 4.0,
  heroTime: 1.58,
};

export function mount(container, options = {}) {
  const {
    autoDemo = false,
    showCursor = true,
    accent = null,
    initialOn = false,
    onChange = null,
  } = options;

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'uim-pull-cord';
  if (accent) root.style.setProperty('--accent', accent);

  root.innerHTML = `
    <div class="uim-lamp-ambient" aria-hidden="true"></div>
    <div class="uim-widget">
      <div class="uim-lamp">
        <span class="uim-lamp-beam" aria-hidden="true"></span>
        <span class="uim-lamp-stem" aria-hidden="true"></span>
        <span class="uim-lamp-shade" aria-hidden="true"></span>
        <span class="uim-lamp-bulb" aria-hidden="true"></span>
        <span class="uim-lamp-cord" aria-hidden="true"></span>
        <button class="uim-lamp-bead" type="button" role="switch" aria-checked="${initialOn ? 'true' : 'false'}" aria-label="Pull Cord Lamp"></button>
      </div>
    </div>
  `;
  container.appendChild(root);

  const lamp = root.querySelector('.uim-lamp');
  const bead = root.querySelector('.uim-lamp-bead');
  const cursor = createDemoCursor(lamp, { show: showCursor });

  let isOn = Boolean(initialOn);
  let origin = 0;
  let scale = 1;
  let pressedAt = 0;
  let lastNotifiedOn = isOn;

  function applyState(pullPx, litAmount) {
    const px = Number.isFinite(pullPx) ? pullPx : 0;
    const lit = clamp(litAmount, 0, 1);
    root.style.setProperty('--pull', `${px.toFixed(2)}px`);
    root.style.setProperty('--cord', ((48 + px) / 112).toFixed(4));
    root.style.setProperty('--lit', lit.toFixed(4));
    const nowOn = lit > 0.5;
    bead.setAttribute('aria-checked', String(nowOn));
    lamp.toggleAttribute('data-on', nowOn);
    if (nowOn !== lastNotifiedOn) {
      lastNotifiedOn = nowOn;
      onChange?.(nowOn);
    }
  }

  const spring = springValue(
    [0],
    ([px]) => applyState(px, isOn ? 1 : 0),
    () => true,
    { damping: 11, freq: 18, duration: 0.72 },
  );

  function toggleManual() {
    isOn = !isOn;
    applyState(spring.value[0], isOn ? 1 : 0);
  }

  // Deterministic timeline for HyperFrames 60fps & autoDemo
  function renderAt(timeSec) {
    root.dataset.frameDriven = 'true';
    const T = meta.loopDuration;
    const t = ((timeSec % T) + T) % T;

    // Bead center in .uim-lamp coordinates: x = 90 + 28 = 118, resting y = 90 + 12 = 102
    const beadX = 118;
    const restY = 102;

    let pull = 0;
    let lit = 0;
    let cx = beadX + 26;
    let cy = restY + 30;
    let pressed = false;
    let cursorOpacity = 0;

    if (t < 0.40) {
      // Approach bead
      const p = easeInOutCubic(t / 0.40);
      cx = lerp(beadX + 34, beadX, p);
      cy = lerp(restY + 26, restY, p);
      cursorOpacity = clamp(t / 0.18, 0, 1);
    } else if (t < 1.05) {
      // Pull cord down with tactile tension
      const p = easeInOutCubic((t - 0.40) / 0.65);
      pull = 38 * p;
      cx = beadX;
      cy = restY + pull;
      pressed = true;
      cursorOpacity = 1;
    } else if (t < 2.75) {
      // Snaps ON at 1.05s! Spring rebound + warm beam bloom
      const dt = t - 1.05;
      pull = evalSpring(dt, 38, 0, -220, 10.5, 19);
      const ignition = easeOutExpo(clamp(dt / 0.24, 0, 1));
      const breathe = 1 - 0.025 * Math.sin(dt * 4.5);
      lit = ignition * breathe;
      // Cursor drifts gracefully aside after release
      const drift = easeInOutCubic(clamp(dt / 0.42, 0, 1));
      cx = lerp(beadX, beadX + 26, drift);
      cy = lerp(restY + 38, restY + 24, drift);
      cursorOpacity = 1 - clamp((dt - 0.55) / 0.45, 0, 0.72);
    } else if (t < 3.35) {
      // Return to bead & pull down to turn OFF
      const dt = t - 2.75;
      if (dt < 0.22) {
        const p = easeInOutCubic(dt / 0.22);
        cx = lerp(beadX + 26, beadX, p);
        cy = lerp(restY + 24, restY, p);
        cursorOpacity = lerp(0.28, 1, p);
        lit = 1;
      } else {
        const p = easeInOutCubic((dt - 0.22) / 0.38);
        pull = 36 * p;
        cx = beadX;
        cy = restY + pull;
        pressed = true;
        cursorOpacity = 1;
        lit = 1;
      }
    } else {
      // Snaps OFF at 3.35s + bead spring return
      const dt = t - 3.35;
      pull = evalSpring(dt, 36, 0, -200, 10.5, 19);
      lit = 1 - easeOutExpo(clamp(dt / 0.18, 0, 1));
      const drift = easeInOutCubic(clamp(dt / 0.35, 0, 1));
      cx = lerp(beadX, beadX + 34, drift);
      cy = lerp(restY + 36, restY + 26, drift);
      cursorOpacity = 1 - clamp((dt - 0.28) / 0.32, 0, 1);
    }

    isOn = lit > 0.5;
    applyState(pull, lit);
    cursor.update({ x: cx, y: cy, pressed, opacity: cursorOpacity });
  }

  const loop = createAutoDemoLoop(renderAt, {
    onModeChange(active) {
      if (active) {
        spring.stop();
        root.dataset.frameDriven = 'true';
      } else {
        delete root.dataset.frameDriven;
        cursor.hide();
      }
    },
  });

  const unbindDrag = bindDrag(bead, {
    start(event) {
      loop.stop();
      delete root.dataset.frameDriven;
      spring.stop();
      scale = lamp.getBoundingClientRect().width / lamp.offsetWidth || 1;
      pressedAt = event.clientY / scale;
      origin = pressedAt - spring.value[0];
    },
    move(event) {
      spring.set([rubberBand(event.clientY / scale - origin, 0, 42, 16)]);
    },
    end(event, { released, vy }) {
      const moved = event.clientY / scale - pressedAt;
      if (released && (spring.value[0] > 18 || (moved > 8 && vy / scale > 300) || Math.abs(moved) < 3)) {
        toggleManual();
        vibrateOnTouch(event);
      }
      spring.to([0], [(vy / scale) * 0.32]);
    },
  });

  function onKeyClick(event) {
    if (event.detail !== 0) return;
    loop.stop();
    delete root.dataset.frameDriven;
    toggleManual();
    spring.set([24]);
    spring.to([0]);
  }
  bead.addEventListener('click', onKeyClick);

  applyState(0, isOn ? 1 : 0);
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
      spring.stop();
      unbindDrag();
      bead.removeEventListener('click', onKeyClick);
    },
  };
}
