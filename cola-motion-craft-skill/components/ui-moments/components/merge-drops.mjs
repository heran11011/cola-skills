/**
 * Component: merge-drops (融合水滴 · Merge Drops)
 * Adapted & upgraded from guanmo-ai/ui-moments (MIT License).
 * Glacier cyan (#38BDF8) luminous metaball liquid drops with viscosity bridging, swelling & deterministic renderAt(timeSec).
 */

import {
  bindDrag,
  clamp,
  createAutoDemoLoop,
  easeInOutCubic,
  evalSpring,
  lerp,
  rubberBand,
  smoothstep,
  springValue,
  vibrateOnTouch,
} from '../shared/interaction.mjs';
import { createDemoCursor } from '../shared/demo-cursor.mjs';

export const meta = {
  id: 'merge-drops',
  name: 'Merge Drops',
  zhName: '融合水滴',
  hint: 'Drag droplet to fuse',
  zhHint: '液态融合',
  defaultAccent: '#38BDF8',
  monoAccent: '#FAFAFA',
  loopDuration: 4.2,
  heroTime: 0.85,
};

let uidCounter = 0;

export function mount(container, options = {}) {
  const {
    autoDemo = false,
    showCursor = true,
    accent = null,
  } = options;

  const filterId = `uim-goo-${++uidCounter}`;

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'uim-drops-wrap';
  if (accent) root.style.setProperty('--accent', accent);

  root.innerHTML = `
    <div class="uim-widget">
      <div class="uim-drops" tabindex="0" role="img" aria-label="Merge drops: drag the small drop into the big one to fuse">
        <span class="uim-drops-glow" aria-hidden="true"></span>
        <svg viewBox="0 0 224 150" aria-hidden="true">
          <defs>
            <filter id="${filterId}" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="8.5" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="
                1 0 0 0 0
                0 1 0 0 0
                0 0 1 0 0
                0 0 0 24 -10
              " result="goo" />
            </filter>
          </defs>
          <g class="uim-goo-group">
            <g filter="url(#${filterId})">
              <circle class="uim-drop-big" cx="80" cy="75" r="30" />
              <circle class="uim-drop-small" cx="156" cy="75" r="18" />
            </g>
          </g>
          <!-- Specular liquid glass highlights above goo threshold -->
          <ellipse class="uim-drop-spec" cx="69" cy="61" rx="8.5" ry="4.2" transform="rotate(-32 69 61)" />
          <ellipse class="uim-drop-spec-sm" cx="150" cy="67" rx="5.0" ry="2.6" transform="rotate(-32 150 67)" />
        </svg>
      </div>
    </div>
  `;
  container.appendChild(root);

  const pad = root.querySelector('.uim-drops');
  const glow = root.querySelector('.uim-drops-glow');
  const svg = root.querySelector('svg');
  const big = root.querySelector('.uim-drop-big');
  const small = root.querySelector('.uim-drop-small');
  const specBig = root.querySelector('.uim-drop-spec');
  const specSmall = root.querySelector('.uim-drop-spec-sm');
  const cursor = createDemoCursor(pad, { show: showCursor });

  const bigHome = [80, 75];
  const smallHome = [156, 75];
  let origin = [0, 0];
  let units = 1;
  let keyTimer = 0;
  let merged = false;

  function paintDrops(sx, sy) {
    const dx = sx - bigHome[0];
    const dy = sy - bigHome[1];
    const dist = Math.hypot(dx, dy);

    // Big drop subtly leans toward approaching small drop and swells on full merge
    const pullFactor = smoothstep(78, 34, dist) * (1 - smoothstep(26, 6, dist));
    const bx = bigHome[0] + (dx / (dist || 1)) * pullFactor * 4.5;
    const by = bigHome[1] + (dy / (dist || 1)) * pullFactor * 3.5;

    const fuseFactor = smoothstep(42, 8, dist);
    const bigR = 30 + fuseFactor * 5.2;
    const smallR = 18 - fuseFactor * 2.5;

    big.setAttribute('cx', bx.toFixed(2));
    big.setAttribute('cy', by.toFixed(2));
    big.setAttribute('r', bigR.toFixed(2));

    small.setAttribute('cx', sx.toFixed(2));
    small.setAttribute('cy', sy.toFixed(2));
    small.setAttribute('r', smallR.toFixed(2));

    // Specular highlights track droplets; small spec dissolves smoothly when absorbed
    const sbx = bx - bigR * 0.35;
    const sby = by - bigR * 0.42;
    specBig.setAttribute('cx', sbx.toFixed(2));
    specBig.setAttribute('cy', sby.toFixed(2));
    specBig.setAttribute('transform', `rotate(-32 ${sbx.toFixed(1)} ${sby.toFixed(1)})`);

    const ssx = sx - smallR * 0.32;
    const ssy = sy - smallR * 0.40;
    specSmall.setAttribute('cx', ssx.toFixed(2));
    specSmall.setAttribute('cy', ssy.toFixed(2));
    specSmall.setAttribute('transform', `rotate(-32 ${ssx.toFixed(1)} ${ssy.toFixed(1)})`);
    specSmall.setAttribute('opacity', (1 - smoothstep(44, 24, dist)).toFixed(3));

    // Dynamic ambient glow intensifies during liquid neck & fusion
    const glowLevel = 0.48 + smoothstep(78, 12, dist) * 0.46;
    const midX = (bx + sx) / 2 - 112;
    const midY = (by + sy) / 2 - 75;
    glow.style.setProperty('--merge-glow', glowLevel.toFixed(3));
    glow.style.transform = `translate3d(${(midX * 0.5).toFixed(2)}px, ${(midY * 0.5).toFixed(2)}px, 0) scale(${(1 + fuseFactor * 0.14).toFixed(3)})`;
  }

  const position = springValue(
    smallHome,
    ([x, y]) => paintDrops(x, y),
    () => true,
    { damping: 11, freq: 15, duration: 0.78 },
  );

  function renderAt(timeSec) {
    root.dataset.frameDriven = 'true';
    const T = meta.loopDuration;
    const t = ((timeSec % T) + T) % T;

    let sx = smallHome[0];
    let sy = smallHome[1];
    let cx = smallHome[0] + 22;
    let cy = smallHome[1] + 20;
    let pressed = false;
    let cursorOpacity = 0;

    if (t < 0.34) {
      // Approach small drop
      const p = easeInOutCubic(t / 0.34);
      cx = lerp(smallHome[0] + 24, smallHome[0], p);
      cy = lerp(smallHome[1] + 22, smallHome[1], p);
      cursorOpacity = clamp(t / 0.16, 0, 1);
    } else if (t < 1.50) {
      // Drag small drop into big drop: passes right through liquid bridge zone (x ~ 122..132) around t = 0.85..1.05s!
      const p = easeInOutCubic((t - 0.34) / 1.16);
      sx = lerp(smallHome[0], bigHome[0] + 4, p);
      sy = bigHome[1] - Math.sin(p * Math.PI) * 8;
      cx = sx;
      cy = sy;
      pressed = true;
      cursorOpacity = 1;
    } else if (t < 2.02) {
      // Merged luminous pulse
      const dt = t - 1.50;
      sx = bigHome[0] + 4 + Math.sin(dt * 8) * 2.5;
      sy = bigHome[1] + Math.cos(dt * 6) * 2;
      cx = sx;
      cy = sy;
      pressed = true;
      cursorOpacity = 1;
    } else if (t < 3.12) {
      // Pull apart — stretches glowing glacier filament before snapping clean!
      const p = easeInOutCubic((t - 2.02) / 1.10);
      sx = lerp(bigHome[0] + 4, 168, p);
      sy = lerp(bigHome[1], 68, p) + Math.sin(p * Math.PI) * 7;
      cx = sx;
      cy = sy;
      pressed = true;
      cursorOpacity = 1;
    } else {
      // Release & elastic spring return to home
      const dt = t - 3.12;
      sx = evalSpring(dt, 168, smallHome[0], 60, 10, 16);
      sy = evalSpring(dt, 68, smallHome[1], -30, 10, 16);
      const drift = easeInOutCubic(clamp(dt / 0.55, 0, 1));
      cx = lerp(168, smallHome[0] + 24, drift);
      cy = lerp(68, smallHome[1] + 22, drift);
      cursorOpacity = 1 - clamp((dt - 0.35) / 0.45, 0, 1);
    }

    paintDrops(sx, sy);
    cursor.update({ x: cx, y: cy, pressed, opacity: cursorOpacity });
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

  function toSvg(event) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return smallHome;
    const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    return [pt.x, pt.y];
  }

  const unbindDrag = bindDrag(pad, {
    horizontal: true,
    start(event) {
      loop.stop();
      delete root.dataset.frameDriven;
      clearTimeout(keyTimer);
      position.stop();
      const ctm = svg.getScreenCTM();
      units = ctm ? 1 / Math.abs(ctm.a) : 1;
      const point = toSvg(event);
      origin = point.map((val, axis) => val - position.value[axis]);
      merged = false;
    },
    move(event) {
      const [x, y] = toSvg(event).map((val, axis) => val - origin[axis]);
      position.set([rubberBand(x, 22, 202, 16), rubberBand(y, 22, 128, 12)]);
      const touching = Math.hypot(x - bigHome[0], y - bigHome[1]) < 26;
      if (touching && !merged) vibrateOnTouch(event);
      merged = touching;
    },
    end(_event, { vx, vy }) {
      position.to(smallHome, [vx * units * 0.3, vy * units * 0.3]);
    },
  });

  function onKeyDown(event) {
    const move = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[event.key];
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      loop.stop();
      delete root.dataset.frameDriven;
      position.to(smallHome);
      return;
    }
    if (!move) return;
    event.preventDefault();
    loop.stop();
    delete root.dataset.frameDriven;
    clearTimeout(keyTimer);
    const [x, y] = position.value;
    position.set([clamp(x + move[0], 22, 202), clamp(y + move[1], 22, 128)]);
    keyTimer = setTimeout(() => position.to(smallHome), 900);
  }
  pad.addEventListener('keydown', onKeyDown);

  paintDrops(smallHome[0], smallHome[1]);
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
      clearTimeout(keyTimer);
      unbindDrag();
      pad.removeEventListener('keydown', onKeyDown);
    },
  };
}
