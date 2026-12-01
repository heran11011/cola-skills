/**
 * Component: detent-dial (刻度旋钮 · Detent Dial)
 * Adapted & upgraded from guanmo-ai/ui-moments (MIT License).
 * Precision instrument orange (#FF6B2C) ticks, magnetic detent snap & rolling digital readout.
 */

import {
  bindDrag,
  clamp,
  createAutoDemoLoop,
  easeInOutCubic,
  easeOutCubic,
  evalSpring,
  lerp,
  rubberBand,
  springValue,
} from '../shared/interaction.mjs';
import { createDemoCursor } from '../shared/demo-cursor.mjs';

export const meta = {
  id: 'detent-dial',
  name: 'Detent Dial',
  zhName: '刻度旋钮',
  hint: 'Drag to click detents',
  zhHint: '刻度翻数',
  defaultAccent: '#FF6B2C',
  monoAccent: '#FAFAFA',
  loopDuration: 4.4,
  heroTime: 2.38,
};

export function mount(container, options = {}) {
  const {
    autoDemo = false,
    showCursor = true,
    accent = null,
    initialValue = 4,
    onChange = null,
  } = options;

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'uim-dial-wrap';
  if (accent) root.style.setProperty('--accent', accent);

  root.innerHTML = `
    <div class="uim-widget">
      <div class="uim-dial">
        <span class="uim-dial-glow" aria-hidden="true"></span>
        <div class="uim-dial-ticks" aria-hidden="true"></div>
        <div class="uim-dial-knob" role="slider" tabindex="0" aria-label="Detent Dial" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${initialValue}">
          <span class="uim-dial-notch" aria-hidden="true"></span>
        </div>
        <div class="uim-dial-readout" aria-hidden="true">
          <span class="uim-dial-window">
            <output class="uim-dial-value">${initialValue}</output>
          </span>
        </div>
      </div>
    </div>
  `;
  container.appendChild(root);

  const dial = root.querySelector('.uim-dial');
  const knob = root.querySelector('.uim-dial-knob');
  const output = root.querySelector('.uim-dial-value');
  const ticks = root.querySelector('.uim-dial-ticks');
  const cursor = createDemoCursor(dial, { show: showCursor });

  const min = 0;
  const max = 10;
  const sweep = 135;
  const step = (sweep * 2) / max;
  const angleOf = (val) => -sweep + val * step;
  const normalize = (val) => clamp(Math.round(val), min, max);

  let value = normalize(initialValue);
  let dragAngle = angleOf(value);
  let offset = 0;
  let popAnim = null;

  ticks.append(
    ...Array.from({ length: max + 1 }, (_, index) => {
      const tick = document.createElement('i');
      tick.style.setProperty('--a', `${angleOf(index)}deg`);
      return tick;
    }),
  );
  const tickList = Array.from(ticks.children);

  function paintAngle(turnDeg) {
    dial.style.setProperty('--turn', `${turnDeg.toFixed(2)}deg`);
  }

  function renderValue(val, rollOffsetPx = 0, rollOpacity = 1, activePop = 1) {
    output.value = String(val);
    output.style.transform = `translate3d(0, ${rollOffsetPx.toFixed(2)}px, 0)`;
    output.style.opacity = rollOpacity.toFixed(3);
    knob.setAttribute('aria-valuenow', String(val));
    tickList.forEach((tick, index) => {
      tick.toggleAttribute('data-on', index <= val);
      tick.toggleAttribute('data-current', index === val);
      tick.style.setProperty('--pop', index === val ? activePop.toFixed(3) : '1');
    });
  }

  const position = springValue([angleOf(value)], ([turn]) => paintAngle(turn), () => true, {
    damping: 15,
    freq: 17,
    duration: 0.52,
  });

  function setManualValue(next, pointerTurn) {
    const previous = value;
    value = normalize(next);
    const detent = angleOf(value);
    const turn = pointerTurn !== undefined ? detent + (pointerTurn - detent) * 0.34 : detent;
    if (pointerTurn === undefined) position.to([turn]);
    else position.set([turn]);

    if (previous === value) return;
    renderValue(value);
    popAnim?.cancel();
    popAnim = output.animate(
      [
        { transform: `translateY(${value > previous ? 12 : -12}px)`, opacity: 0.15 },
        { transform: 'translateY(0px)', opacity: 1 },
      ],
      { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1.2)' },
    );
    tickList[value].animate([{ scale: '1 1.55' }, { scale: '1 1' }], { duration: 280, easing: 'ease-out' });
    onChange?.(value);
  }

  // Deterministic stepped choreography for HyperFrames 60fps & autoDemo
  // Keyframe sequence of detent values over 4.4s (8 segments x 0.55s)
  const sequence = [2, 3, 5, 7, 9, 8, 5, 2];
  function renderAt(timeSec) {
    root.dataset.frameDriven = 'true';
    popAnim?.cancel();
    const T = meta.loopDuration;
    const t = ((timeSec % T) + T) % T;

    const segCount = sequence.length;
    const segDur = T / segCount;
    const idx = Math.floor(t / segDur);
    const localT = t - idx * segDur;
    const fromVal = sequence[idx];
    const toVal = sequence[(idx + 1) % segCount];
    const dir = toVal >= fromVal ? 1 : -1;

    const fromAngle = angleOf(fromVal);
    const toAngle = angleOf(toVal);

    // Phase 1 (0..0.24s): cursor rotates & pulls knob with magnetic detent snap at 0.14s
    // Phase 2 (0.24..0.55s): spring settle & crisp digit flip
    let turnDeg;
    let displayVal;
    let rollY = 0;
    let rollAlpha = 1;
    let tickPop = 1;
    let dragging = false;

    if (localT < 0.14) {
      const p = easeInOutCubic(localT / 0.14);
      turnDeg = lerp(fromAngle, fromAngle + (toAngle - fromAngle) * 0.24, p);
      displayVal = fromVal;
      dragging = true;
    } else {
      const dt = localT - 0.14;
      turnDeg = evalSpring(dt, fromAngle + (toAngle - fromAngle) * 0.24, toAngle, (toAngle - fromAngle) * 5.2, 14, 19);
      displayVal = toVal;
      dragging = localT < 0.26;
      const flipP = easeOutCubic(clamp(dt / 0.22, 0, 1));
      rollY = (1 - flipP) * (dir * 13);
      rollAlpha = 0.18 + 0.82 * flipP;
      tickPop = 1 + 0.5 * Math.exp(-16 * dt) * Math.sin(clamp(dt / 0.22, 0, 1) * Math.PI);
    }

    value = displayVal;
    if (dragging) dial.dataset.dragging = '';
    else delete dial.dataset.dragging;

    paintAngle(turnDeg);
    renderValue(displayVal, rollY, rollAlpha, tickPop);

    // Synthetic cursor rides cleanly along knob rim near indicator notch
    const rad = ((turnDeg - 90) * Math.PI) / 180;
    const r = 44;
    const cx = 82 + Math.cos(rad) * r;
    const cy = 82 + Math.sin(rad) * r;
    cursor.update({ x: cx, y: cy, pressed: dragging, opacity: 0.92 });
  }

  const loop = createAutoDemoLoop(renderAt, {
    onModeChange(active) {
      if (active) {
        position.stop();
        root.dataset.frameDriven = 'true';
      } else {
        delete root.dataset.frameDriven;
        delete dial.dataset.dragging;
        cursor.hide();
      }
    },
  });

  function pointerAngle(event) {
    const box = dial.getBoundingClientRect();
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    if (Math.hypot(dx, dy) < box.width * 0.07) return dragAngle;
    const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
    return Math.abs(angle) > sweep ? (dragAngle < 0 ? -sweep : sweep) : angle;
  }

  const unbindDrag = bindDrag(knob, {
    horizontal: true,
    start(event) {
      loop.stop();
      delete root.dataset.frameDriven;
      position.stop();
      dragAngle = position.value[0];
      offset = position.value[0] - pointerAngle(event);
      dial.dataset.dragging = '';
    },
    move(event) {
      const angle = pointerAngle(event);
      dragAngle = angle;
      const turn = rubberBand(angle + offset, -sweep, sweep, 22);
      setManualValue((turn + sweep) / step, turn);
    },
    end() {
      delete dial.dataset.dragging;
      position.to([angleOf(value)]);
    },
  });

  function onKeyDown(event) {
    const delta = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 2, PageDown: -2 }[event.key];
    let next = delta === undefined ? null : value + delta;
    if (event.key === 'Home') next = min;
    if (event.key === 'End') next = max;
    if (next === null) return;
    event.preventDefault();
    loop.stop();
    delete root.dataset.frameDriven;
    setManualValue(next);
  }
  knob.addEventListener('keydown', onKeyDown);

  paintAngle(angleOf(value));
  renderValue(value);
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
      popAnim?.cancel();
      unbindDrag();
      knob.removeEventListener('keydown', onKeyDown);
    },
  };
}
