/* ASK Kids Learning Studio — Selectable Dynamic Cursor System
 * Supports 6 cursor modes:
 *   marker | marker-color | hand-marker | crayon | magic-wand | hide
 * Plus Small/Medium/Large sizing, per-cursor Hotspot Calibration (Preview Mode only),
 * velocity-vector tilting (crayon), sparkle particles (magic-wand), and smooth
 * cubic Bezier motion helpers shared across every activity.
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const CALIBRATION_KEY = 'ask_kids_cursor_calibration_v1';

  const CURSOR_LABELS = {
    'marker': 'Marker (Classic)',
    'marker-color': 'Color Marker',
    'hand-marker': 'Hand + Marker',
    'crayon': 'Wax Crayon (Tilt)',
    'magic-wand': 'Magic Wand (Sparkles)',
    'hide': 'Hide Cursor'
  };

  const SIZE_SCALES = {
    small: 0.72,
    medium: 1.0,
    large: 1.32
  };

  // Default visual hotspot offsets (tip sits at exact clientX, clientY)
  const DEFAULT_CALIBRATION = {
    'marker': { x: 0, y: 0 },
    'marker-color': { x: 0, y: 0 },
    'hand-marker': { x: 0, y: 0 },
    'crayon': { x: 0, y: 0 },
    'magic-wand': { x: 0, y: 0 }
  };

  let calibrationMap = JSON.parse(JSON.stringify(DEFAULT_CALIBRATION));
  try {
    const saved = localStorage.getItem(CALIBRATION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      Object.keys(DEFAULT_CALIBRATION).forEach((k) => {
        if (parsed[k] && typeof parsed[k].x === 'number' && typeof parsed[k].y === 'number') {
          calibrationMap[k] = { x: parsed[k].x, y: parsed[k].y };
        }
      });
    }
  } catch (_) {}

  let currentX = -999;
  let currentY = -999;
  let lastMoveTime = 0;
  let smoothedAngle = 0;
  let isVisible = false;
  let activeColorHex = '#EF4444';
  let fxCanvas = null;
  let fxCtx = null;
  let particles = [];
  let particleRaf = null;
  let activeAnimCancel = null;

  function ensureElements() {
    return {
      handEl: document.getElementById('hand-cursor'),
      handNib: document.getElementById('hand-nib-fill'),
      markerEl: document.getElementById('marker-cursor'),
      markerColorEl: document.getElementById('marker-color-cursor'),
      crayonEl: document.getElementById('crayon-cursor'),
      wandEl: document.getElementById('wand-cursor'),
      crosshairEl: document.getElementById('hotspot-crosshair'),
      calPanelEl: document.getElementById('calibration-panel'),
      fxCanvasEl: document.getElementById('cursor-fx-canvas')
    };
  }

  function resizeFxCanvas() {
    const { fxCanvasEl } = ensureElements();
    if (!fxCanvasEl) return;
    fxCanvas = fxCanvasEl;
    fxCanvas.width = global.innerWidth || 1280;
    fxCanvas.height = global.innerHeight || 720;
    fxCtx = fxCanvas.getContext('2d');
  }

  function getStyle() {
    return (ASKKids.state && ASKKids.state.cursorStyle) || 'hand-marker';
  }

  function getSizeKey() {
    const k = (ASKKids.state && ASKKids.state.cursorSize) || 'medium';
    return SIZE_SCALES[k] ? k : 'medium';
  }

  function getScale() {
    const isPortrait = (global.innerHeight || 720) > (global.innerWidth || 1280) * 1.15;
    const basePortraitFactor = isPortrait ? 1.0 : 1.0; // CSS already sets portrait base dimensions
    return SIZE_SCALES[getSizeKey()] * basePortraitFactor;
  }

  function isCalibrationActive() {
    const st = ASKKids.state;
    if (!st || !st.hotspotCalibration) return false;
    if (ASKKids.timeline && ASKKids.timeline.isCleanCaptureActive()) return false;
    return true;
  }

  function getCalibration(style = null) {
    const key = style || getStyle();
    return calibrationMap[key] || { x: 0, y: 0 };
  }

  function setCalibration(x, y, style = null) {
    const key = style || getStyle();
    if (!calibrationMap[key]) return;
    calibrationMap[key] = {
      x: Math.max(-60, Math.min(60, Math.round(Number(x) || 0))),
      y: Math.max(-60, Math.min(60, Math.round(Number(y) || 0)))
    };
    try {
      localStorage.setItem(CALIBRATION_KEY, JSON.stringify(calibrationMap));
    } catch (_) {}
    if (isVisible && currentX > -500) {
      moveTo(currentX, currentY, { silentFx: true });
    }
    syncCalibrationUI();
  }

  function resetCalibration(style = null) {
    const key = style || getStyle();
    if (!calibrationMap[key]) return;
    setCalibration(0, 0, key);
  }

  function syncCalibrationUI() {
    const { crosshairEl, calPanelEl } = ensureElements();
    const active = isCalibrationActive() && getStyle() !== 'hide';
    if (calPanelEl) calPanelEl.classList.toggle('hidden', !active);
    if (crosshairEl) {
      crosshairEl.classList.toggle('hidden', !active || !isVisible);
      if (active && isVisible) {
        crosshairEl.style.left = `${currentX}px`;
        crosshairEl.style.top = `${currentY}px`;
      }
    }
    const labelEl = document.getElementById('cal-cursor-label');
    const xInput = document.getElementById('cal-offset-x');
    const yInput = document.getElementById('cal-offset-y');
    const xVal = document.getElementById('cal-offset-x-val');
    const yVal = document.getElementById('cal-offset-y-val');
    const cal = getCalibration();
    if (labelEl) labelEl.textContent = CURSOR_LABELS[getStyle()] || getStyle();
    if (xInput && document.activeElement !== xInput) xInput.value = String(cal.x);
    if (yInput && document.activeElement !== yInput) yInput.value = String(cal.y);
    if (xVal) xVal.textContent = `${cal.x}px`;
    if (yVal) yVal.textContent = `${cal.y}px`;
  }

  function setColor(hex) {
    if (!hex) return;
    activeColorHex = hex;
    document.querySelectorAll('.cursor-color-accent').forEach((el) => {
      el.setAttribute('fill', hex);
    });
    const nib = document.getElementById('hand-nib-fill');
    if (nib) nib.setAttribute('fill', hex);
    const wandGlow = document.getElementById('wand-star-glow');
    if (wandGlow) wandGlow.setAttribute('stop-color', hex);
    const wandCore = document.getElementById('wand-star-fill');
    if (wandCore) wandCore.setAttribute('stroke', hex);
  }

  function hideAllDomCursors() {
    const els = ensureElements();
    [els.handEl, els.markerEl, els.markerColorEl, els.crayonEl, els.wandEl].forEach((el) => {
      if (el) el.style.display = 'none';
    });
  }

  function getActiveElement() {
    const els = ensureElements();
    switch (getStyle()) {
      case 'marker': return els.markerEl;
      case 'marker-color': return els.markerColorEl;
      case 'hand-marker': return els.handEl;
      case 'crayon': return els.crayonEl;
      case 'magic-wand': return els.wandEl;
      case 'hide':
      default:
        return null;
    }
  }

  function applyCursorBodyClasses() {
    const style = getStyle();
    document.body.dataset.cursorStyle = style;
    document.body.classList.toggle('cursor-hidden', style === 'hide');
    document.body.classList.toggle('show-hand', style === 'hand-marker');
    syncCalibrationUI();
  }

  function spawnSparkles(x, y, colorHex, count = 2, burst = false) {
    if (!fxCtx) resizeFxCanvas();
    if (!fxCtx) return;
    const palette = [colorHex || '#FACC15', '#FEF08A', '#FFFFFF', '#38BDF8', '#F472B6'];
    for (let i = 0; i < count; i++) {
      const angle = burst ? Math.random() * Math.PI * 2 : (Math.random() - 0.5) * Math.PI * 2;
      const speed = burst ? (1.4 + Math.random() * 3.8) : (0.3 + Math.random() * 1.1);
      particles.push({
        x: x + (Math.random() - 0.5) * (burst ? 8 : 6),
        y: y + (Math.random() - 0.5) * (burst ? 8 : 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (burst ? 0.8 : 0.25),
        size: burst ? (5 + Math.random() * 6) : (3 + Math.random() * 4.5),
        life: 1,
        decay: burst ? (0.018 + Math.random() * 0.014) : (0.028 + Math.random() * 0.02),
        color: palette[Math.floor(Math.random() * palette.length)],
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.14
      });
    }
    if (!particleRaf) {
      particleRaf = requestAnimationFrame(tickParticles);
    }
  }

  function drawStar(ctx, cx, cy, spikes, outerR, innerR, color, alpha, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = color;
    ctx.beginPath();
    let angle = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.moveTo(0, -outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(Math.cos(angle) * outerR, Math.sin(angle) * outerR);
      angle += step;
      ctx.lineTo(Math.cos(angle) * innerR, Math.sin(angle) * innerR);
      angle += step;
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function tickParticles() {
    if (!fxCtx || !fxCanvas) {
      particleRaf = null;
      return;
    }
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.03;
      p.rot += p.vrot;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      drawStar(fxCtx, p.x, p.y, 4, p.size * p.life, p.size * 0.42 * p.life, p.color, p.life, p.rot);
    }
    if (particles.length > 0) {
      particleRaf = requestAnimationFrame(tickParticles);
    } else {
      particleRaf = null;
    }
  }

  function burstMagicSparkles(clientX, clientY, colorHex = null, count = 18) {
    const col = colorHex || activeColorHex || '#FACC15';
    spawnSparkles(clientX, clientY, col, count, true);
  }

  function moveTo(clientX, clientY, opts = {}) {
    const style = getStyle();
    const cal = getCalibration(style);
    const scale = getScale();

    const now = performance.now();
    const prevX = currentX;
    const prevY = currentY;
    currentX = clientX;
    currentY = clientY;

    if (style === 'hide') {
      hideAllDomCursors();
      isVisible = false;
      syncCalibrationUI();
      return;
    }

    const activeEl = getActiveElement();
    if (!activeEl) {
      hideAllDomCursors();
      return;
    }

    // Smooth velocity-based tilt for crayon
    if (prevX > -500 && now - lastMoveTime < 140) {
      const dx = clientX - prevX;
      const dy = clientY - prevY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.6) {
        // Gentle tilt following horizontal + slight vertical velocity vector (-20deg to +20deg)
        const targetDeg = Math.max(-22, Math.min(22, dx * 1.15 - dy * 0.35));
        smoothedAngle = smoothedAngle * 0.78 + targetDeg * 0.22;
      }
    } else {
      smoothedAngle *= 0.85;
    }
    lastMoveTime = now;

    hideAllDomCursors();
    activeEl.style.display = 'block';
    activeEl.style.left = `${clientX + cal.x}px`;
    activeEl.style.top = `${clientY + cal.y}px`;

    // Tip-anchored transforms with uniform size scaling
    if (style === 'hand-marker') {
      activeEl.style.transformOrigin = '0.97% 6.97%';
      activeEl.style.transform = `translate(-0.97%, -6.97%) scale(${scale.toFixed(3)})`;
    } else if (style === 'marker' || style === 'marker-color') {
      // Tip sits at bottom-left SVG coordinate (8, 92) of 100x100
      activeEl.style.transformOrigin = '8% 92%';
      activeEl.style.transform = `translate(-8%, -92%) scale(${scale.toFixed(3)})`;
    } else if (style === 'crayon') {
      // Tip sits at bottom-left SVG coordinate (10, 90) of 100x100; tilts with velocity!
      activeEl.style.transformOrigin = '10% 90%';
      activeEl.style.transform = `translate(-10%, -90%) rotate(${smoothedAngle.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
    } else if (style === 'magic-wand') {
      // Star center hotspot sits at SVG coordinate (20, 20) of 100x100
      activeEl.style.transformOrigin = '20% 20%';
      activeEl.style.transform = `translate(-20%, -20%) scale(${scale.toFixed(3)})`;
      if (!opts.silentFx && prevX > -500 && Math.hypot(clientX - prevX, clientY - prevY) > 4) {
        spawnSparkles(clientX, clientY, activeColorHex, 2, false);
      }
    }

    isVisible = true;
    const { crosshairEl } = ensureElements();
    if (crosshairEl && isCalibrationActive()) {
      crosshairEl.classList.remove('hidden');
      crosshairEl.style.left = `${clientX}px`;
      crosshairEl.style.top = `${clientY}px`;
    } else if (crosshairEl) {
      crosshairEl.classList.add('hidden');
    }
  }

  function hide() {
    hideAllDomCursors();
    isVisible = false;
    const { crosshairEl } = ensureElements();
    if (crosshairEl) crosshairEl.classList.add('hidden');
  }

  function previewAtCenter() {
    const style = getStyle();
    if (style === 'hide') {
      hide();
      return;
    }
    const card = document.getElementById('canvas-card');
    if (card) {
      const r = card.getBoundingClientRect();
      moveTo(r.left + r.width * 0.5, r.top + r.height * 0.48, { silentFx: true });
    } else {
      moveTo((global.innerWidth || 1280) * 0.5, (global.innerHeight || 720) * 0.5, { silentFx: true });
    }
  }

  function cancelAnimation() {
    if (activeAnimCancel) {
      activeAnimCancel();
      activeAnimCancel = null;
    }
  }

  function cubicBezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // Smoothly animate cursor along a cubic Bezier curve in viewport coordinates
  function animateAlongBezier(p0, p1, p2, p3, durationMs = 750, opts = {}) {
    cancelAnimation();
    return new Promise((resolve) => {
      let cancelled = false;
      let rafId = null;
      const start = performance.now();
      let prevPt = p0;
      const easeFn = opts.ease === 'linear' ? (x) => x : easeInOutCubic;

      activeAnimCancel = () => {
        cancelled = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
      };

      const step = (now) => {
        if (cancelled) {
          resolve(false);
          return;
        }
        const rawT = Math.min(1, Math.max(0, (now - start) / Math.max(60, durationMs)));
        const t = easeFn(rawT);
        const pt = cubicBezier(p0, p1, p2, p3, t);
        if (!opts.keepHidden) {
          moveTo(pt.x, pt.y, { silentFx: false });
        }
        if (typeof opts.onPoint === 'function') {
          opts.onPoint(pt, rawT, prevPt);
        }
        prevPt = pt;
        if (rawT >= 1) {
          activeAnimCancel = null;
          if (opts.sparkleAtEnd && getStyle() === 'magic-wand') {
            burstMagicSparkles(pt.x, pt.y, opts.colorHex || activeColorHex, 16);
          }
          resolve(true);
          return;
        }
        rafId = requestAnimationFrame(step);
      };

      if (!opts.keepHidden) {
        moveTo(p0.x, p0.y, { silentFx: true });
      }
      rafId = requestAnimationFrame(step);
    });
  }

  // Organic loop/circle animation (used by Odd One Out to circle the odd item)
  function animateCircle(cx, cy, rx, ry, durationMs = 820, opts = {}) {
    cancelAnimation();
    return new Promise((resolve) => {
      let cancelled = false;
      let rafId = null;
      const start = performance.now();
      const startAngle = -Math.PI * 0.6;
      const totalAngle = Math.PI * 2.12; // slightly past 360deg for natural hand-drawn overlap
      let prevPt = null;

      activeAnimCancel = () => {
        cancelled = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
      };

      const step = (now) => {
        if (cancelled) {
          resolve(false);
          return;
        }
        const rawT = Math.min(1, Math.max(0, (now - start) / Math.max(80, durationMs)));
        const t = easeInOutCubic(rawT);
        const angle = startAngle + totalAngle * t;
        const wobble = 1 + Math.sin(angle * 3) * 0.03;
        const pt = {
          x: cx + Math.cos(angle) * rx * wobble,
          y: cy + Math.sin(angle) * ry * wobble
        };
        moveTo(pt.x, pt.y);
        if (typeof opts.onPoint === 'function' && prevPt) {
          opts.onPoint(pt, rawT, prevPt);
        }
        prevPt = pt;
        if (rawT >= 1) {
          activeAnimCancel = null;
          if (opts.sparkleAtEnd) {
            burstMagicSparkles(cx, cy, opts.colorHex || activeColorHex, 18);
          }
          resolve(true);
          return;
        }
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    });
  }

  function makeAutoCurvePoints(fromPt, toPt, arcLift = 48) {
    const midX = (fromPt.x + toPt.x) * 0.5;
    const midY = (fromPt.y + toPt.y) * 0.5;
    const dx = toPt.x - fromPt.x;
    const dy = toPt.y - fromPt.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    // Gentle perpendicular curve offset so lines look graceful & hand-drawn
    const nx = -dy / len;
    const ny = dx / len;
    const sign = dx >= 0 ? -1 : 1;
    const bend = Math.min(arcLift, len * 0.22) * sign;
    return {
      p0: fromPt,
      p1: { x: fromPt.x + dx * 0.32 + nx * bend * 0.85, y: fromPt.y + dy * 0.32 + ny * bend * 0.85 },
      p2: { x: fromPt.x + dx * 0.68 + nx * bend * 0.85, y: fromPt.y + dy * 0.68 + ny * bend * 0.85 },
      p3: toPt
    };
  }

  function init() {
    resizeFxCanvas();
    applyCursorBodyClasses();
    setColor((ASKKids.state && ASKKids.state.activeColor) || '#EF4444');
    global.addEventListener('resize', resizeFxCanvas);
  }

  ASKKids.cursor = {
    CURSOR_LABELS,
    SIZE_SCALES,
    init,
    getStyle,
    getSizeKey,
    getCalibration,
    setCalibration,
    resetCalibration,
    isCalibrationActive,
    syncCalibrationUI,
    applyCursorBodyClasses,
    setColor,
    moveTo,
    hide,
    previewAtCenter,
    spawnSparkles,
    burstMagicSparkles,
    animateAlongBezier,
    animateCircle,
    makeAutoCurvePoints,
    cancelAnimation,
    resizeFxCanvas
  };
})(window);
