import { useEffect, useRef } from 'react';

/**
 * VenomButton — a real button wrapped in a living, matte-black goo layer.
 * As the pointer approaches, tapered tendrils stretch out from behind the pill,
 * wobble, latch around the cursor and snap back into droplets when it leaves.
 * On touch devices a tap makes the goo pulse outward.
 */
const PAD = 108;
const SENSE = 150;
const TAU = Math.PI * 2;

function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)); }
function smooth(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }

function perimeterAnchors(w, h) {
  const pts = [];
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    pts.push({ x: w * t, y: 5, nx: 0, ny: -1 });
    pts.push({ x: w - 5, y: h * t, nx: 1, ny: 0 });
    pts.push({ x: w * (1 - t), y: h - 5, nx: 0, ny: 1 });
    pts.push({ x: 5, y: h * (1 - t), nx: -1, ny: 0 });
  }
  const corner = 0.7071;
  pts.push({ x: 12, y: 12, nx: -corner, ny: -corner });
  pts.push({ x: w - 12, y: 12, nx: corner, ny: -corner });
  pts.push({ x: w - 12, y: h - 12, nx: corner, ny: corner });
  pts.push({ x: 12, y: h - 12, nx: -corner, ny: corner });
  return pts;
}

export default function VenomButton({
  children, icon = null, href, onClick, type = 'button', className = '', size = 'md', ariaLabel, disabled = false, ...rest
}) {
  const btnRef = useRef(null);
  const canvasRef = useRef(null);
  const burstRef = useRef(null);
  const pulseRef = useRef(null);
  const stateRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const btn = btnRef.current;
    if (!canvas || !btn) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarse = window.matchMedia('(pointer: coarse)');
    if (reduce.matches) return undefined;

    const INK = '#11110f';
    const state = {
      w: 0, h: 0, dpr: 1,
      target: { x: 0, y: 0 },
      desired: 0, prevDesired: 0, strength: 0,
      anchors: [], source: null,
      pulse: null, drops: [],
      raf: 0, lastTs: 0, time: 0,
      coarse: coarse.matches,
      pulseSerial: 0,
    };
    stateRef.current = state;
    let lastClient = null;

    function startLoop() {
      if (state.raf) return;
      state.lastTs = 0;
      state.raf = requestAnimationFrame(frame);
    }

    pulseRef.current = () => {
      state.pulse = { start: performance.now(), duration: 780, id: ++state.pulseSerial };
      state.desired = 0;
      startLoop();
    };

    function resize() {
      const w = btn.offsetWidth;
      const h = btn.offsetHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const changed = w !== state.w || h !== state.h;
      state.w = w;
      state.h = h;
      state.dpr = dpr;
      canvas.style.width = `${w + PAD * 2}px`;
      canvas.style.height = `${h + PAD * 2}px`;
      canvas.width = Math.round((w + PAD * 2) * dpr);
      canvas.height = Math.round((h + PAD * 2) * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (changed && state.source === 'cursor') {
        state.anchors = [];
        state.source = null;
      }
    }

    function pickCursorAnchors(target) {
      const { w, h } = state;
      const pts = perimeterAnchors(w, h).map((p) => ({ ...p, x: p.x + PAD, y: p.y + PAD }));
      pts.sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y));
      const count = 8;
      return pts.slice(0, count).map((p, i) => {
        const ang = (TAU * i) / count + (Math.random() - 0.5) * 0.9;
        const offR = 6 + Math.random() * 9;
        return {
          ...p, ax: p.x, ay: p.y, x: p.x, y: p.y, tx: p.x, ty: p.y, vx: 0, vy: 0,
          ox: Math.cos(ang) * offR, oy: Math.sin(ang) * offR,
          wob: Math.random() * TAU, thick: 0.82 + Math.random() * 0.34,
        };
      });
    }

    function pickPulseAnchors() {
      const { w, h } = state;
      const pts = perimeterAnchors(w, h).map((p) => ({ ...p, x: p.x + PAD, y: p.y + PAD }));
      const chosen = [];
      const step = Math.floor(pts.length / 8);
      for (let i = 0; i < pts.length && chosen.length < 8; i += step) chosen.push(pts[i]);
      return chosen.map((p, i) => ({
        ...p, ax: p.x, ay: p.y, x: p.x, y: p.y, tx: p.x, ty: p.y, vx: 0, vy: 0,
        pulseLen: 16 + Math.random() * 24,
        jitter: (Math.random() - 0.5) * 26,
        wob: Math.random() * TAU, thick: 0.84 + Math.random() * 0.3,
        phase: i * 0.35,
      }));
    }

    function addBurstDrops() {
      const { w, h } = state;
      if (!w || !h) return;
      const pts = perimeterAnchors(w, h);
      const count = 7;
      for (let i = 0; i < count; i++) {
        const p = pts[Math.floor(Math.random() * pts.length)];
        const speed = 1.1 + Math.random() * 2.1;
        state.drops.push({
          x: p.x + PAD + p.nx * 7,
          y: p.y + PAD + p.ny * 7,
          vx: p.nx * speed + (Math.random() - 0.5) * 1.1,
          vy: p.ny * speed + (Math.random() - 0.5) * 1.1 - 0.35,
          r: 1.8 + Math.random() * 2.4,
          life: 0.8 + Math.random() * 0.25,
        });
      }
      startLoop();
    }
    burstRef.current = addBurstDrops;

    function addSnapDrops() {
      const active = state.anchors.filter((t) => Math.hypot(t.x - t.ax, t.y - t.ay) > 14);
      active.slice(0, 5).forEach((t) => {
        const dx = t.x - t.ax;
        const dy = t.y - t.ay;
        const len = Math.hypot(dx, dy) || 1;
        const sp = 0.7 + Math.random() * 1.4;
        state.drops.push({
          x: t.x, y: t.y,
          vx: (dx / len) * sp + (Math.random() - 0.5) * 0.8,
          vy: (dy / len) * sp + (Math.random() - 0.5) * 0.8 - 0.2,
          r: 1.8 + Math.random() * 2, life: 0.7 + Math.random() * 0.25,
        });
      });
    }

    function updateFromClient(clientX, clientY) {
      const r = btn.getBoundingClientRect();
      const x = clientX - r.left + PAD;
      const y = clientY - r.top + PAD;
      const left = PAD;
      const top = PAD;
      const right = PAD + r.width;
      const bottom = PAD + r.height;
      const dx = Math.max(left - x, 0, x - right);
      const dy = Math.max(top - y, 0, y - bottom);
      const dist = Math.hypot(dx, dy);
      state.target.x = x;
      state.target.y = y;
      state.desired = dist < SENSE ? clamp(1 - dist / SENSE) : 0;
      if (state.desired > 0) startLoop();
    }

    function onPointerMove(e) {
      if (state.coarse || e.pointerType === 'touch') return;
      lastClient = { x: e.clientX, y: e.clientY };
      updateFromClient(e.clientX, e.clientY);
    }
    function onPointerLeave() {
      lastClient = null;
      if (state.coarse) return;
      state.desired = 0;
      if (state.anchors.length || state.pulse) startLoop();
    }
    function onScroll() {
      if (state.coarse || !lastClient) return;
      updateFromClient(lastClient.x, lastClient.y);
    }

    function drawTendril(t, power, time) {
      const Ax = t.ax;
      const Ay = t.ay;
      const Tx = t.x;
      const Ty = t.y;
      const dx = Tx - Ax;
      const dy = Ty - Ay;
      const len = Math.hypot(dx, dy);
      if (len < 1.5) return;
      const nx = -dy / len;
      const ny = dx / len;
      const wob = Math.sin(time * 0.0032 + t.wob) * Math.min(15, len * 0.22) * power;
      const c1x = Ax + dx * 0.32 + nx * (wob + 7 * power);
      const c1y = Ay + dy * 0.32 + ny * (wob + 7 * power);
      const c2x = Ax + dx * 0.68 - nx * wob * 0.55;
      const c2y = Ay + dy * 0.68 - ny * wob * 0.55 + 4 * power;
      const r0 = (5.2 + 2.4 * power) * t.thick;
      const r1 = 2 + 1.05 * power;

      ctx.fillStyle = INK;
      ctx.beginPath();
      for (let j = 0; j <= 24; j++) {
        const u = j / 24;
        const iu = 1 - u;
        const x = iu * iu * iu * Ax + 3 * iu * iu * u * c1x + 3 * iu * u * u * c2x + u * u * u * Tx;
        const y = iu * iu * iu * Ay + 3 * iu * iu * u * c1y + 3 * iu * u * u * c2y + u * u * u * Ty;
        const bump = Math.sin(Math.PI * u);
        const r = (r1 + (r0 - r1) * (1 - u) ** 1.35) * (0.86 + 0.2 * bump);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();

      // Soft studio glint along the upper edge of the goo.
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.beginPath();
      for (let j = 2; j <= 9; j++) {
        const u = j / 17;
        const iu = 1 - u;
        const x = iu * iu * iu * Ax + 3 * iu * iu * u * c1x + 3 * iu * u * u * c2x + u * u * u * Tx;
        const y = iu * iu * iu * Ay + 3 * iu * iu * u * c1y + 3 * iu * u * u * c2y + u * u * u * Ty;
        const r = (r1 + (r0 - r1) * (1 - u) ** 1.35) * 0.19;
        ctx.moveTo(x - r * 0.5 + r, y - r * 1.25);
        ctx.arc(x - r * 0.5, y - r * 1.25, r, 0, TAU);
      }
      ctx.fill();
    }

    function frame(ts) {
      state.raf = 0;
      if (reduce.matches) return;
      const now = ts || performance.now();
      if (!state.lastTs) state.lastTs = now - 16.667;
      const dt = clamp((now - state.lastTs) / 16.667, 0.4, 2.4);
      state.lastTs = now;
      state.time = now;
      const { w, h } = state;
      if (!w || !h) { state.raf = requestAnimationFrame(frame); return; }

      let desired = state.desired;
      if (state.coarse && !state.pulse) desired = 0;
      let pulse = state.pulse;
      let pulseP = 0;
      if (pulse) {
        pulseP = (now - pulse.start) / pulse.duration;
        if (pulseP >= 1) {
          state.pulse = null;
          pulse = null;
          pulseP = 0;
          if (state.coarse) { state.desired = 0; desired = 0; }
        } else {
          const env = Math.sin(Math.PI * clamp(pulseP * 1.04));
          desired = state.coarse ? env : Math.max(desired, env * 0.9);
        }
      }

      if (!state.anchors.length && (desired > 0.02 || pulse)) {
        if (pulse || state.coarse) {
          state.anchors = pickPulseAnchors();
          state.source = 'pulse';
        } else {
          state.anchors = pickCursorAnchors(state.target);
          state.source = 'cursor';
        }
      }

      state.strength += (desired - state.strength) * Math.min(1, 0.15 * dt);
      if (state.prevDesired > 0.12 && desired <= 0.015 && state.source === 'cursor') addSnapDrops();
      state.prevDesired = desired;

      const power = smooth(0.015, 0.65, state.strength);
      const alpha = smooth(0.008, 0.28, state.strength);
      ctx.clearRect(0, 0, w + PAD * 2, h + PAD * 2);

      // Tendrils
      if (state.anchors.length && alpha > 0.01) {
        ctx.globalAlpha = alpha;
        for (const t of state.anchors) {
          let tx;
          let ty;
          if (state.source === 'pulse') {
            const env = pulse ? Math.sin(Math.PI * clamp(pulseP * 1.02)) : 0;
            const ext = 2 + t.pulseLen * env;
            tx = t.ax + t.nx * ext + -t.ny * t.jitter * env;
            ty = t.ay + t.ny * ext + t.nx * t.jitter * env;
          } else {
            tx = state.target.x + t.ox;
            ty = state.target.y + t.oy;
          }
          const k = (pulse ? 0.11 : 0.15) * dt;
          const damp = (pulse ? 0.82 : 0.77) ** dt;
          t.vx = (t.vx + (tx - t.x) * k) * damp;
          t.vy = (t.vy + (ty - t.y) * k) * damp;
          t.x += t.vx * dt;
          t.y += t.vy * dt;
          t.tx = tx;
          t.ty = ty;
        }
        for (let i = 0; i < state.anchors.length; i++) drawTendril(state.anchors[i], power, now);
        ctx.globalAlpha = 1;
      } else if (!state.drops.length) {
        ctx.clearRect(0, 0, w + PAD * 2, h + PAD * 2);
      }

      // Droplets
      if (state.drops.length) {
        ctx.fillStyle = INK;
        for (let i = state.drops.length - 1; i >= 0; i--) {
          const d = state.drops[i];
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 0.2 * dt;
          d.vx *= 0.988;
          d.life -= 0.024 * dt;
          if (d.life <= 0) { state.drops.splice(i, 1); continue; }
          ctx.globalAlpha = clamp(d.life * 1.3);
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * (0.65 + d.life * 0.35), 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const settled = desired <= 0.012 && state.strength < 0.012 && !state.pulse && !state.drops.length;
      if (settled) {
        state.strength = 0;
        state.anchors = [];
        state.source = null;
        ctx.clearRect(0, 0, w + PAD * 2, h + PAD * 2);
        return; // stop looping
      }
      state.raf = requestAnimationFrame(frame);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(btn);
    resize();
    startLoop();

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(state.raf);
      observer.disconnect();
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', resize);
      stateRef.current = null;
      burstRef.current = null;
      pulseRef.current = null;
    };
  }, []);

  function handlePointerDown(e) {
    if (disabled) return;
    const state = stateRef.current;
    if (!state) return;
    if (e.pointerType === 'touch' || state.coarse) {
      pulseRef.current?.();
    } else {
      burstRef.current?.();
    }
  }

  const Comp = href ? 'a' : 'button';
  const extra = href
    ? { href, ...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer noopener' } : {}) }
    : { type, disabled };
  return (
    <span
      className={`venom-wrap venom-wrap--${size} ${className}`}
      onPointerDown={handlePointerDown}
    >
      <canvas ref={canvasRef} className="venom-canvas" aria-hidden="true" />
      <Comp
        ref={btnRef}
        className="venom__btn"
        onClick={onClick}
        aria-label={ariaLabel}
        {...extra}
        {...rest}
      >
        <span className="venom__label">{children}</span>
        {icon ? <span className="venom__icon">{icon}</span> : null}
      </Comp>
    </span>
  );
}
