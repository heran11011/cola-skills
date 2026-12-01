/**
 * Shared Interaction & Deterministic Physics Helpers
 * Interactive primitives adapted from guanmo-ai/ui-moments (MIT License).
 * Added analytical spring evaluation & timeline helpers for deterministic 60fps renderAt(timeSec).
 */

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOutCubic = (t) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOutExpo = (t) => {
  const x = clamp(t, 0, 1);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
};

/**
 * Closed-form underdamped spring response at elapsed time `t` (seconds).
 * Exact and stateless — ideal for HyperFrames deterministic frame rendering.
 */
export function evalSpring(t, from, to, velocity = 0, damping = 14, freq = 14) {
  if (t <= 0) return from;
  if (t > 1.4) return to;
  const dist = from - to;
  const decay = Math.exp(-damping * t);
  const cos = Math.cos(freq * t);
  const sin = Math.sin(freq * t);
  const v = clamp(velocity, -1400, 1400);
  return to + decay * (dist * cos + ((v + damping * dist) / freq) * sin);
}

export function rubberBand(value, min, max, limit = 28) {
  const edge = clamp(value, min, max);
  const excess = (value - edge) * 0.35;
  return edge + excess / (1 + Math.abs(excess) / limit);
}

export function springValue(initial, paint, motionEnabled = () => true, opts = {}) {
  const damping = opts.damping ?? 14;
  const freq = opts.freq ?? 14;
  const duration = opts.duration ?? 0.65;
  let value = initial;
  let frame = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function set(next) {
    stop();
    value = next;
    paint(value);
  }
  function to(target, velocity = []) {
    stop();
    if (!motionEnabled()) return set(target);
    const from = value.slice();
    const start = performance.now();
    function tick(now) {
      const time = Math.max(0, now - start) / 1000;
      if (!motionEnabled() || time >= duration) return set(target);
      const decay = Math.exp(-damping * time);
      const cos = Math.cos(freq * time);
      const sin = Math.sin(freq * time);
      value = target.map((end, index) => {
        const distance = from[index] - end;
        const speed = clamp(velocity[index] ?? 0, -1200, 1200);
        return end + decay * (distance * cos + ((speed + damping * distance) / freq) * sin);
      });
      paint(value);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  return {
    get value() { return value; },
    set,
    to,
    stop,
  };
}

export function vibrateOnTouch(event) {
  if (event?.pointerType === 'touch') navigator.vibrate?.(10);
}

export function bindDrag(handle, { start, move, end, horizontal = false, native = false }) {
  const view = handle.ownerDocument.defaultView;
  const doc = handle.ownerDocument;
  let active;
  const outer = new AbortController();

  handle.addEventListener('pointerdown', (event) => {
    if (active || event.button !== 0 || !event.isPrimary || event.ctrlKey) return;
    const listeners = new AbortController();
    const options = { signal: listeners.signal, capture: true };
    const origin = event;
    const pendingTouch = horizontal && event.pointerType === 'touch' && !native;
    let started = false;
    let samples = [{ x: event.clientX, y: event.clientY, time: event.timeStamp }];
    active = listeners;

    function begin() {
      if (start?.(origin) === false) return false;
      started = true;
      handle.dataset.pointerActive = '';
      if (!native) {
        handle.focus?.({ preventScroll: true });
        try { handle.setPointerCapture(origin.pointerId); } catch {}
      }
      return true;
    }

    function finish(ev, released = false) {
      if (active !== listeners) return;
      active = undefined;
      listeners.abort();
      if (!started) return;
      delete handle.dataset.pointerActive;
      if (!native) {
        try {
          if (handle.hasPointerCapture(origin.pointerId)) handle.releasePointerCapture(origin.pointerId);
        } catch {}
      }
      const last = samples.at(-1);
      const first = samples[0];
      const age = released ? ev.timeStamp - last.time : Infinity;
      const seconds = Math.max(0.008, (last.time - first.time) / 1000);
      const weight = Math.max(0, 1 - age / 100);
      end?.(ev, {
        released,
        vx: ((last.x - first.x) * weight) / seconds,
        vy: ((last.y - first.y) * weight) / seconds,
      });
    }

    if (!pendingTouch && !begin()) return finish(event);
    if (!native && event.pointerType === 'mouse') event.preventDefault();

    view.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== origin.pointerId) return;
      if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) return finish(ev);
      if (!started) {
        const x = Math.abs(ev.clientX - origin.clientX);
        const y = Math.abs(ev.clientY - origin.clientY);
        if (y >= 7 && y >= x) return finish(ev);
        if (x < 7 || x <= y) return;
        if (!begin()) return finish(ev);
      }
      const point = { x: ev.clientX, y: ev.clientY, time: ev.timeStamp };
      samples.push(point);
      while (samples.length > 2 && point.time - samples[1].time >= 100) samples.shift();
      move?.(ev);
    }, options);

    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      view.addEventListener(type, (ev) => {
        if (ev.pointerId !== origin.pointerId) return;
        if (type === 'lostpointercapture' && ev.composedPath()[0] !== handle) return;
        finish(ev, type === 'pointerup');
      }, options);
    }
    for (const type of ['contextmenu', 'blur', 'pagehide']) {
      view.addEventListener(type, (ev) => finish(ev), { signal: listeners.signal, capture: type === 'contextmenu' });
    }
    doc.addEventListener('visibilitychange', (ev) => finish(ev), options);
  }, { signal: outer.signal });

  return () => {
    active?.abort();
    outer.abort();
  };
}

/**
 * Helper to create a rAF loop controller that drives a component's renderAt(timeSec).
 * Also cleanly yields when the user directly interacts with the widget.
 */
export function createAutoDemoLoop(renderAt, { onModeChange } = {}) {
  let running = false;
  let rafId = 0;
  let startTime = 0;
  let elapsed = 0;

  function tick(now) {
    if (!running) return;
    elapsed = (now - startTime) / 1000;
    renderAt(elapsed);
    rafId = requestAnimationFrame(tick);
  }

  return {
    get active() { return running; },
    start(initialOffset = 0) {
      if (running) return;
      running = true;
      elapsed = initialOffset;
      startTime = performance.now() - initialOffset * 1000;
      onModeChange?.(true);
      renderAt(elapsed);
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
      rafId = 0;
      onModeChange?.(false);
    },
    destroy() {
      running = false;
      cancelAnimationFrame(rafId);
      rafId = 0;
    },
  };
}
