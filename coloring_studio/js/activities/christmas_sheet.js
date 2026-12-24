/* ASK Kids Learning Studio — Activity 6: Christmas Full-Sheet ABCD
 * Renders all 26 letters (A–Z) on ONE festive holiday worksheet (candy-cane border,
 * pine garlands, holly berries, snowflakes, high-contrast letter cells) with:
 *   - Strict top-to-bottom, left-to-right sequential coloring (A -> B -> ... -> stopAfter)
 *   - Smooth camera pan/zoom toward the active cell while keeping sheet context visible
 *   - Selectable cursor sync (hand-marker, marker-color, marker, crayon, magic-wand, hide)
 *   - Festive holiday color palette synced with the active cursor nib/crayon/wand
 *   - Non-overlapping mini callout dock (never covers adjacent cells or leaks UI toasts)
 *   - Centralized TTS dictionary guardrails (A for Apple, S for Sun, X for Xylophone)
 *   - Verified inline SVG assets (svg:nest for N, svg:xylophone for X)
 *   - Clean bell chime on each completed letter + "Merry Christmas!" finale card & hold
 *   - Deterministic auto-end & rich sidecar JSON export (16:9 and 9:16 Shorts)
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const core = ASKKids.core;

  const ALPHABET_CHARS = core.ALPHABET.split('');
  const CANVAS_RES_SCALE = 2; // Crisp 2x internal resolution when camera zooms in

  let rootEl = null;
  let viewportEl = null;
  let cameraEl = null;
  let sheetFrameEl = null;
  let gridEl = null;
  let calloutDockEl = null;
  let calloutIconEl = null;
  let calloutLetterEl = null;
  let calloutWordEl = null;
  let calloutDotEl = null;
  let calloutCountEl = null;
  let calloutPillEl = null;
  let fxLayerEl = null;
  let signOffEl = null;

  let cells = [];
  let isRunningAuto = false;
  let autoCancelled = false;
  let autoTimer = null;
  let autoRafId = null;
  let currentCols = 7;
  let activeCellIdx = -1;
  let manualDrawingCell = null;
  let manualLastPt = null;
  let boundWindow = false;
  let lastSignOffMeta = null;
  let lastChimeLog = [];

  // Inline festive SVG ornaments (zero photorealistic AI imagery)
  const PINE_GARLAND_SVG = `
    <svg class="xmas-garland-svg" viewBox="0 0 220 66" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M4 18 Q56 44 110 20 Q164 44 216 18" stroke="#166534" stroke-width="8" stroke-linecap="round"/>
      <g fill="#15803D">
        <path d="M22 22 L12 8 L28 16 Z"/><path d="M36 28 L24 44 L40 34 Z"/>
        <path d="M54 30 L46 14 L60 24 Z"/><path d="M72 30 L64 48 L78 36 Z"/>
        <path d="M90 26 L84 10 L96 22 Z"/><path d="M110 20 L110 42 L118 26 Z"/>
        <path d="M130 26 L136 10 L124 22 Z"/><path d="M148 30 L156 48 L142 36 Z"/>
        <path d="M166 30 L174 14 L160 24 Z"/><path d="M184 28 L196 44 L180 34 Z"/>
        <path d="M198 22 L208 8 L192 16 Z"/>
      </g>
      <g fill="#22C55E" opacity="0.85">
        <path d="M30 24 L24 12 L34 20 Z"/><path d="M62 30 L58 16 L68 26 Z"/>
        <path d="M100 22 L96 10 L106 18 Z"/><path d="M120 22 L124 10 L114 18 Z"/>
        <path d="M158 30 L162 16 L152 26 Z"/><path d="M190 24 L196 12 L186 20 Z"/>
      </g>
      <!-- Ornaments & holly berries -->
      <circle cx="44" cy="34" r="7" fill="#DC2626" stroke="#FFFFFF" stroke-width="2"/>
      <circle cx="110" cy="28" r="8" fill="#EAB308" stroke="#FFFFFF" stroke-width="2"/>
      <circle cx="176" cy="34" r="7" fill="#DC2626" stroke="#FFFFFF" stroke-width="2"/>
      <circle cx="76" cy="24" r="4.5" fill="#EF4444"/><circle cx="83" cy="27" r="4" fill="#DC2626"/>
      <circle cx="137" cy="27" r="4" fill="#DC2626"/><circle cx="144" cy="24" r="4.5" fill="#EF4444"/>
      <circle cx="24" cy="18" r="3" fill="#FEF08A"/><circle cx="196" cy="18" r="3" fill="#FEF08A"/>
    </svg>`;

  const SNOWFLAKE_SVG = `
    <svg class="xmas-snowflake-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g stroke="currentColor" stroke-width="3.2" stroke-linecap="round">
        <line x1="32" y1="6" x2="32" y2="58"/>
        <line x1="9.5" y1="19" x2="54.5" y2="45"/>
        <line x1="54.5" y1="19" x2="9.5" y2="45"/>
        <path d="M25 14 L32 21 L39 14"/><path d="M25 50 L32 43 L39 50"/>
        <path d="M13 28 L22 26 L18 18"/><path d="M51 36 L42 38 L46 46"/>
        <path d="M46 18 L42 26 L51 28"/><path d="M18 46 L22 38 L13 36"/>
      </g>
      <circle cx="32" cy="32" r="4" fill="currentColor"/>
    </svg>`;

  const CANDY_CANE_SVG = `
    <svg class="xmas-candycane-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M20 26 C20 12, 44 12, 44 26 L44 54" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/>
      <path d="M20 26 C20 12, 44 12, 44 26 L44 54" stroke="#DC2626" stroke-width="11" stroke-linecap="round" stroke-dasharray="7 8"/>
      <path d="M20 26 C20 12, 44 12, 44 26 L44 54" stroke="#991B1B" stroke-width="1.5" stroke-linecap="round" opacity="0.25"/>
      <g transform="translate(36 28)">
        <ellipse cx="-6" cy="0" rx="6" ry="3.5" transform="rotate(-22 -6 0)" fill="#16A34A"/>
        <ellipse cx="6" cy="0" rx="6" ry="3.5" transform="rotate(22 6 0)" fill="#16A34A"/>
        <circle cx="0" cy="0" r="2.6" fill="#EAB308"/>
      </g>
    </svg>`;

  const CHRISTMAS_TREE_BADGE_SVG = `
    <svg viewBox="0 0 48 48" width="1em" height="1em" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M24 6 L26.5 11.5 L32 12 L28 16 L29 21.5 L24 18.5 L19 21.5 L20 16 L16 12 L21.5 11.5 Z" fill="#FACC15" stroke="#CA8A04" stroke-width="1.2"/>
      <path d="M24 14 L36 30 H12 Z" fill="#16A34A"/>
      <path d="M24 22 L40 39 H8 Z" fill="#15803D"/>
      <rect x="20.5" y="39" width="7" height="6" rx="1.5" fill="#92400E"/>
      <circle cx="20" cy="27" r="2.2" fill="#EF4444"/>
      <circle cx="29" cy="33" r="2.2" fill="#FACC15"/>
      <circle cx="17" cy="35" r="2.2" fill="#38BDF8"/>
    </svg>`;

  function getPalette() {
    return (core.CHRISTMAS_PALETTE && core.CHRISTMAS_PALETTE.length)
      ? core.CHRISTMAS_PALETTE
      : core.ALL_COLORS;
  }

  function getStopLetter() {
    const raw = String((ASKKids.state && ASKKids.state.christmasStopAfter) || 'Z').toUpperCase().trim();
    return /^[A-Z]$/.test(raw) ? raw : 'Z';
  }

  function getActiveQueueChars() {
    const stopChar = getStopLetter();
    const stopIdx = ALPHABET_CHARS.indexOf(stopChar);
    return stopIdx >= 0 ? ALPHABET_CHARS.slice(0, stopIdx + 1) : ALPHABET_CHARS.slice();
  }

  function getHoldSec() {
    const val = Number(ASKKids.state && ASKKids.state.christmasHoldSec);
    if (Number.isNaN(val)) return 1.0;
    return Math.max(0.5, Math.min(1.5, val));
  }

  function isAutoEndEnabled() {
    return !ASKKids.state || ASKKids.state.christmasAutoEnd !== false;
  }

  function isZoomEnabled() {
    return Boolean(ASKKids.state && ASKKids.state.christmasZoom === true);
  }

  function isPortraitLayout() {
    const w = (viewportEl && viewportEl.clientWidth) || global.innerWidth || 1280;
    const h = (viewportEl && viewportEl.clientHeight) || global.innerHeight || 720;
    return h > w * 1.1;
  }

  function getLetterPhrase(ch) {
    const key = String(ch || '').toUpperCase();
    const st = ASKKids.state;
    const dictRule = core.TTS_PRONUNCIATION_DICT[key];
    let raw = (st && st.charPhrases && st.charPhrases[key]) || core.DEFAULT_CHAR_PHRASES[key] || `${key}`;
    if (dictRule && Array.isArray(dictRule.forbiddenPatterns)) {
      if (dictRule.forbiddenPatterns.some((p) => p.test(raw))) {
        raw = dictRule.spoken;
      }
    }
    return core.sanitizeTtsText(raw, key);
  }

  function getShortWord(ch) {
    const phrase = getLetterPhrase(ch);
    const m = phrase.match(/for\s+([A-Za-z\s]+)$/i);
    if (m) return m[1].trim();
    return phrase;
  }

  function getLetterAssetSpec(ch) {
    const key = String(ch || '').toUpperCase();
    const st = ASKKids.state;
    let raw = (st && st.charEmojis && st.charEmojis[key]) || core.DEFAULT_CHAR_EMOJIS[key] || '';
    if (core.FORBIDDEN_ASSET_MAP[key] && core.FORBIDDEN_ASSET_MAP[key].includes(raw)) {
      raw = core.DEFAULT_CHAR_EMOJIS[key] || '';
    }
    return core.resolveRawAssetSpec(raw, getShortWord(key));
  }

  function getGridCols(isPortrait) {
    return isPortrait ? 4 : 7;
  }

  function buildMarkup() {
    if (!rootEl) return;
    const stopLetter = getStopLetter();
    const queue = getActiveQueueChars();
    const isPortrait = isPortraitLayout();
    currentCols = getGridCols(isPortrait);

    const cellsHtml = ALPHABET_CHARS.map((ch, idx) => {
      const row = Math.floor(idx / currentCols);
      const col = idx % currentCols;
      const inQueue = idx < queue.length;
      const isCutBoundary = ch === stopLetter && stopLetter !== 'Z';
      return `
        <div class="xmas-cell ${inQueue ? 'is-queued' : 'is-after-cut'} ${isCutBoundary ? 'is-stop-marker' : ''}"
             data-letter="${ch}" data-index="${idx}" data-row="${row}" data-col="${col}"
             role="button" aria-label="Color letter ${ch} for ${core.escapeHtml(getShortWord(ch))}">
          <span class="xmas-cell-order">${ch}</span>
          <canvas class="xmas-paint-canvas"></canvas>
          <canvas class="xmas-outline-canvas"></canvas>
          <div class="xmas-cell-icon" aria-hidden="true"></div>
          <span class="xmas-cell-done-star" aria-hidden="true">★</span>
        </div>`;
    }).join('');

    const titleRange = stopLetter === 'Z' ? 'A–Z' : `A–${stopLetter} (of A–Z)`;

    rootEl.innerHTML = `
      <div class="xmas-viewport ${isPortrait ? 'is-portrait' : 'is-landscape'}" id="xmas-viewport">
        <!-- Ambient low-opacity festive corner snowflakes -->
        <div class="xmas-bg-snow snow-tl">${SNOWFLAKE_SVG}</div>
        <div class="xmas-bg-snow snow-tr">${SNOWFLAKE_SVG}</div>
        <div class="xmas-bg-snow snow-bl">${SNOWFLAKE_SVG}</div>
        <div class="xmas-bg-snow snow-br">${SNOWFLAKE_SVG}</div>

        <!-- Camera Pan/Zoom Container (clipped so zoomed sheet never overlaps callout dock) -->
        <div class="xmas-camera-clip">
          <div class="xmas-camera-stage" id="xmas-camera-stage">
            <div class="xmas-sheet-frame" id="xmas-sheet-frame">
              <div class="xmas-sheet-inner">
                <!-- Festive Corner Decorations (strictly outside the letter grid) -->
                <div class="xmas-garland-left">${PINE_GARLAND_SVG}</div>
                <div class="xmas-garland-right">${PINE_GARLAND_SVG}</div>
                <div class="xmas-corner-cane cane-left">${CANDY_CANE_SVG}</div>
                <div class="xmas-corner-cane cane-right">${CANDY_CANE_SVG}</div>

                <div class="xmas-sheet-header">
                  <span class="xmas-header-icon">${CHRISTMAS_TREE_BADGE_SVG}</span>
                  <h2 class="xmas-sheet-title">Christmas Alphabet ${core.escapeHtml(titleRange)}</h2>
                  <span class="xmas-header-icon">${CHRISTMAS_TREE_BADGE_SVG}</span>
                </div>

                <div class="xmas-grid ${isPortrait ? 'cols-4' : 'cols-7'}" id="xmas-grid">
                  ${cellsHtml}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Dedicated Non-Overlapping Mini Callout Dock (never covers adjacent cells) -->
        <div class="xmas-callout-dock" id="xmas-callout-dock" aria-live="polite">
          <div class="xmas-callout-pill" id="xmas-callout-pill">
            <span class="xmas-callout-dot" id="xmas-callout-dot"></span>
            <span class="xmas-callout-icon" id="xmas-callout-icon">${CHRISTMAS_TREE_BADGE_SVG}</span>
            <span class="xmas-callout-letter" id="xmas-callout-letter">A–${core.escapeHtml(stopLetter)}</span>
            <span class="xmas-callout-sep">—</span>
            <span class="xmas-callout-word" id="xmas-callout-word">Ready to Color!</span>
            <span class="xmas-callout-count" id="xmas-callout-count">0 / ${queue.length}</span>
          </div>
        </div>

        <!-- Confetti / Sparkle Celebration Layer -->
        <div class="fx-layer" id="xmas-fx-layer"></div>

        <!-- Brief Deterministic Finale Card ("Merry Christmas!") -->
        <div class="xmas-signoff-overlay hidden" id="xmas-signoff-overlay" role="status">
          <div class="xmas-signoff-card">
            <div class="xmas-signoff-ornaments">
              <span>${SNOWFLAKE_SVG}</span>
              <span class="xmas-signoff-tree">${CHRISTMAS_TREE_BADGE_SVG}</span>
              <span>${SNOWFLAKE_SVG}</span>
            </div>
            <h3 class="xmas-signoff-title">Merry Christmas!</h3>
            <p class="xmas-signoff-sub">Great Job, Superstar! • ASK Kids</p>
          </div>
        </div>
      </div>
    `;

    viewportEl = rootEl.querySelector('#xmas-viewport');
    cameraEl = rootEl.querySelector('#xmas-camera-stage');
    sheetFrameEl = rootEl.querySelector('#xmas-sheet-frame');
    gridEl = rootEl.querySelector('#xmas-grid');
    calloutDockEl = rootEl.querySelector('#xmas-callout-dock');
    calloutPillEl = rootEl.querySelector('#xmas-callout-pill');
    calloutIconEl = rootEl.querySelector('#xmas-callout-icon');
    calloutLetterEl = rootEl.querySelector('#xmas-callout-letter');
    calloutWordEl = rootEl.querySelector('#xmas-callout-word');
    calloutDotEl = rootEl.querySelector('#xmas-callout-dot');
    calloutCountEl = rootEl.querySelector('#xmas-callout-count');
    fxLayerEl = rootEl.querySelector('#xmas-fx-layer');
    signOffEl = rootEl.querySelector('#xmas-signoff-overlay');

    // Center the last partial row nicely using explicit grid alignment helper
    cells = Array.from(gridEl.querySelectorAll('.xmas-cell')).map((el, idx) => {
      const paintCanvas = el.querySelector('.xmas-paint-canvas');
      const outlineCanvas = el.querySelector('.xmas-outline-canvas');
      const iconEl = el.querySelector('.xmas-cell-icon');
      const maskCanvas = document.createElement('canvas');
      return {
        ch: ALPHABET_CHARS[idx],
        idx,
        row: Math.floor(idx / currentCols),
        col: idx % currentCols,
        el,
        paintCanvas,
        paintCtx: paintCanvas.getContext('2d'),
        outlineCanvas,
        outlineCtx: outlineCanvas.getContext('2d'),
        maskCanvas,
        maskCtx: maskCanvas.getContext('2d', { willReadFrequently: true }),
        iconEl,
        completed: false,
        announced: false,
        fontSize: 64
      };
    });

    alignLastRowCentered();
    renderAllCellCanvases(false);
    bindCellInteractions();
    resetCamera(false);
  }

  function alignLastRowCentered() {
    if (!gridEl || !cells.length) return;
    // With CSS flex-wrap centered rows, the last row centers automatically and crisply in both 16:9 and 9:16
    const cols = currentCols;
    const isPortrait = cols === 4;
    gridEl.style.setProperty('--xmas-cols', String(cols));
    gridEl.classList.toggle('cols-4', isPortrait);
    gridEl.classList.toggle('cols-7', !isPortrait);
  }

  function renderCellOutline(cell, preservePaint = false) {
    if (!cell || !cell.el || !cell.paintCanvas || !cell.outlineCanvas) return;
    const rect = cell.el.getBoundingClientRect();
    // Measure un-zoomed layout size via offsetWidth/offsetHeight so camera transform never distorts resolution
    const cw = Math.max(48, Math.round(cell.el.clientWidth || rect.width || 110));
    const ch = Math.max(48, Math.round(cell.el.clientHeight || rect.height || 110));
    const iw = Math.round(cw * CANVAS_RES_SCALE);
    const ih = Math.round(ch * CANVAS_RES_SCALE);

    let snapshot = null;
    if (preservePaint && cell.paintCanvas.width > 0 && cell.paintCanvas.height > 0) {
      snapshot = document.createElement('canvas');
      snapshot.width = cell.paintCanvas.width;
      snapshot.height = cell.paintCanvas.height;
      snapshot.getContext('2d').drawImage(cell.paintCanvas, 0, 0);
    }

    cell.paintCanvas.width = iw;
    cell.paintCanvas.height = ih;
    cell.outlineCanvas.width = iw;
    cell.outlineCanvas.height = ih;
    cell.maskCanvas.width = iw;
    cell.maskCanvas.height = ih;

    const st = ASKKids.state || {};
    const fontName = (st.font && core.FONT_WEIGHTS[st.font]) ? st.font : 'Fredoka';
    const weight = core.FONT_WEIGHTS[fontName] || '700';
    // Generous bold bubble letter inside cell, leaving clean padding & top-right corner clear
    const fontSize = Math.floor(Math.min(iw * 0.72, ih * 0.76));
    cell.fontSize = fontSize;
    const fontStr = `${weight} ${fontSize}px "${fontName}", "Fredoka", "Nunito", sans-serif`;
    const cx = iw * 0.49;
    const cy = ih * 0.54;

    // 1. Solid interior mask
    const mCtx = cell.maskCtx;
    mCtx.clearRect(0, 0, iw, ih);
    mCtx.font = fontStr;
    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';
    mCtx.fillStyle = '#000000';
    mCtx.fillText(cell.ch, cx, cy);

    // 2. High-contrast dark hollow letter outline
    const oCtx = cell.outlineCtx;
    oCtx.clearRect(0, 0, iw, ih);
    oCtx.save();
    oCtx.font = fontStr;
    oCtx.textAlign = 'center';
    oCtx.textBaseline = 'middle';
    oCtx.lineJoin = 'round';
    oCtx.lineCap = 'round';
    oCtx.miterLimit = 2;
    oCtx.strokeStyle = '#1E293B';
    oCtx.lineWidth = Math.max(8, Math.floor(fontSize * 0.095));
    oCtx.strokeText(cell.ch, cx, cy);
    // Keep inner fill crisp white so hollow interior reads cleanly before coloring
    oCtx.globalCompositeOperation = 'destination-out';
    oCtx.fillStyle = '#000000';
    oCtx.fillText(cell.ch, cx, cy);
    oCtx.restore();

    if (snapshot) {
      cell.paintCtx.drawImage(snapshot, 0, 0, iw, ih);
    }
  }

  function renderAllCellCanvases(preservePaint = false) {
    cells.forEach((c) => renderCellOutline(c, preservePaint));
  }

  function drawCellSegment(cell, p1, p2, colorHex, brushW) {
    const ctx = cell.paintCtx;
    const w = cell.paintCanvas.width;
    const h = cell.paintCanvas.height;
    ctx.save();
    const pad = Math.ceil(brushW * 0.7 + 4);
    const cx = Math.max(0, Math.floor(Math.min(p1.x, p2.x) - pad));
    const cy = Math.max(0, Math.floor(Math.min(p1.y, p2.y) - pad));
    const cw = Math.min(w, Math.ceil(Math.max(p1.x, p2.x) + pad)) - cx;
    const ch = Math.min(h, Math.ceil(Math.max(p1.y, p2.y) + pad)) - cy;
    if (cw > 0 && ch > 0) {
      ctx.beginPath();
      ctx.rect(cx, cy, cw, ch);
      ctx.clip();
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushW;
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    if (cw > 0 && ch > 0) {
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(cell.maskCanvas, cx, cy, cw, ch, cx, cy, cw, ch);
    }
    ctx.restore();
  }

  function updateCallout(cell, colorObj, completedCount, totalCount) {
    if (!calloutPillEl || !cell) return;
    const spec = getLetterAssetSpec(cell.ch);
    const word = getShortWord(cell.ch);
    if (calloutIconEl) calloutIconEl.innerHTML = core.renderAssetMarkup(spec);
    if (calloutLetterEl) calloutLetterEl.textContent = cell.ch;
    if (calloutWordEl) calloutWordEl.textContent = word;
    if (calloutDotEl) calloutDotEl.style.backgroundColor = (colorObj && colorObj.hex) || '#DC2626';
    if (calloutCountEl) calloutCountEl.textContent = `${completedCount} / ${totalCount}`;
    calloutPillEl.style.setProperty('--xmas-pill-accent', (colorObj && colorObj.hex) || '#DC2626');
    calloutPillEl.classList.add('is-active');
  }

  function resetCallout() {
    const stopLetter = getStopLetter();
    const queue = getActiveQueueChars();
    if (calloutIconEl) calloutIconEl.innerHTML = CHRISTMAS_TREE_BADGE_SVG;
    if (calloutLetterEl) calloutLetterEl.textContent = `A–${stopLetter}`;
    if (calloutWordEl) calloutWordEl.textContent = 'Ready to Color!';
    if (calloutDotEl) calloutDotEl.style.backgroundColor = '#DC2626';
    if (calloutCountEl) calloutCountEl.textContent = `0 / ${queue.length}`;
    if (calloutPillEl) {
      calloutPillEl.style.setProperty('--xmas-pill-accent', '#16A34A');
      calloutPillEl.classList.remove('is-active');
    }
  }

  function showCellRewardIcon(cell) {
    if (!cell || !cell.iconEl) return;
    const spec = getLetterAssetSpec(cell.ch);
    cell.iconEl.innerHTML = core.renderAssetMarkup(spec);
    cell.iconEl.setAttribute('data-asset-id', spec.id);
    cell.el.classList.add('is-completed');
  }

  // Smooth clamped camera pan/zoom (opt-in only; default keeps full A–Z sheet stationary with zero scrolling)
  function focusCameraOnCell(cell, instant = false) {
    if (!cameraEl || !viewportEl || !cell || !cell.el || !isZoomEnabled()) {
      resetCamera(true);
      return Promise.resolve();
    }
    const isPortrait = isPortraitLayout();
    const zoom = isPortrait ? 1.18 : 1.24;

    // Measure cell center relative to cameraEl BEFORE transform (use offset chain for stability)
    const camW = cameraEl.offsetWidth || viewportEl.clientWidth || 1280;
    const camH = cameraEl.offsetHeight || viewportEl.clientHeight || 720;

    let ox = 0;
    let oy = 0;
    let node = cell.el;
    while (node && node !== cameraEl) {
      ox += node.offsetLeft || 0;
      oy += node.offsetTop || 0;
      node = node.offsetParent;
    }
    const cellCX = ox + cell.el.offsetWidth / 2;
    const cellCY = oy + cell.el.offsetHeight / 2;
    const centerX = camW / 2;
    const centerY = camH / 2;

    // Desired shift brings cell closer to viewport center, clamped so sheet edges never leave ugly gaps
    const rawTx = (centerX - cellCX) * (zoom - 0.15);
    const rawTy = (centerY - cellCY) * (zoom - 0.15);
    const maxTx = Math.max(0, (camW * (zoom - 1)) / 2 + 12);
    const maxTy = Math.max(0, (camH * (zoom - 1)) / 2 + 10);
    const tx = Math.max(-maxTx, Math.min(maxTx, rawTx));
    const ty = Math.max(-maxTy, Math.min(maxTy, rawTy));

    cameraEl.style.transition = instant ? 'none' : 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1)';
    cameraEl.style.transformOrigin = '50% 50%';
    cameraEl.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${zoom.toFixed(3)})`;

    if (instant) return Promise.resolve();
    const speedFactor = Math.max(0.55, Math.min(1.2, 3 / Math.max(1, (ASKKids.state && ASKKids.state.autoSpeed) || 3)));
    return core.delay(Math.round(370 * speedFactor));
  }

  function resetCamera(instant = false) {
    if (!cameraEl) return Promise.resolve();
    cameraEl.style.transition = instant ? 'none' : 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
    cameraEl.style.transformOrigin = '50% 50%';
    cameraEl.style.transform = 'translate(0px, 0px) scale(1)';
    return instant ? Promise.resolve() : core.delay(430);
  }

  function buildCellBrushSegments(cell) {
    const iw = cell.maskCanvas.width;
    const ih = cell.maskCanvas.height;
    const mData = cell.maskCtx.getImageData(0, 0, iw, ih).data;
    const brushW = Math.max(20, Math.round(cell.fontSize * 0.24));
    const rowStep = Math.max(8, Math.floor(brushW * 0.42));
    const maxSubStep = Math.max(12, Math.floor(brushW * 0.36));
    const segments = [];
    let reverse = false;

    for (let ry = 0; ry < ih; ry += rowStep) {
      const spans = [];
      let start = -1;
      for (let rx = 0; rx < iw; rx += 3) {
        const inside = mData[(ry * iw + rx) * 4 + 3] > 120;
        if (inside && start === -1) start = rx;
        else if (!inside && start !== -1) { spans.push([start, rx - 3]); start = -1; }
      }
      if (start !== -1) spans.push([start, iw - 1]);
      if (!spans.length) continue;
      const ordered = reverse ? spans.slice().reverse() : spans;
      for (const [sp0, sp1] of ordered) {
        const sx = reverse ? sp1 : sp0;
        const ex = reverse ? sp0 : sp1;
        const sub = Math.max(1, Math.ceil(Math.abs(ex - sx) / maxSubStep));
        let prev = { x: sx, y: ry };
        for (let k = 1; k <= sub; k++) {
          const next = { x: sx + ((ex - sx) * k) / sub, y: ry };
          segments.push({ p1: prev, p2: next });
          prev = next;
        }
      }
      reverse = !reverse;
    }
    return { segments, brushW };
  }

  function bindCellInteractions() {
    cells.forEach((cell) => {
      const getLocalPt = (ev) => {
        const r = cell.paintCanvas.getBoundingClientRect();
        const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
        const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
        return {
          x: ((clientX - r.left) / Math.max(1, r.width)) * cell.paintCanvas.width,
          y: ((clientY - r.top) / Math.max(1, r.height)) * cell.paintCanvas.height,
          clientX,
          clientY
        };
      };

      const startManual = (ev) => {
        if (isRunningAuto || !ASKKids.state || ASKKids.state.activity !== 'christmas-abcd') return;
        ev.preventDefault();
        manualDrawingCell = cell;
        const pt = getLocalPt(ev);
        manualLastPt = pt;
        const palette = getPalette();
        const cObj = palette[cell.idx % palette.length];
        const hex = (ASKKids.state && ASKKids.state.activeColor) || cObj.hex;
        const brushW = Math.max(18, Math.round(cell.fontSize * 0.22));
        drawCellSegment(cell, pt, { x: pt.x + 0.5, y: pt.y + 0.5 }, hex, brushW);
        if (!cell.announced) {
          cell.announced = true;
          updateCallout(cell, { hex, name: ASKKids.state.activeColorName || cObj.name }, countCompleted(), getActiveQueueChars().length);
          core.speakAsync(getLetterPhrase(cell.ch), null, cell.ch);
        }
        checkManualCellComplete(cell);
      };

      cell.el.addEventListener('mousedown', startManual);
      cell.el.addEventListener('touchstart', startManual, { passive: false });
      cell.el.addEventListener('mouseenter', () => {
        if (ASKKids.state && ASKKids.state.activity === 'christmas-abcd' && ASKKids.cursor.getStyle() !== 'hide') {
          const card = document.getElementById('canvas-card');
          if (card) card.classList.add('brush-cursor-active');
        }
      });
    });

    if (!boundWindow) {
      boundWindow = true;
      const moveManual = (ev) => {
        if (!ASKKids.state || ASKKids.state.activity !== 'christmas-abcd') return;
        const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
        const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
        if (!isRunningAuto && manualDrawingCell) {
          ev.preventDefault();
          const r = manualDrawingCell.paintCanvas.getBoundingClientRect();
          const pt = {
            x: ((clientX - r.left) / Math.max(1, r.width)) * manualDrawingCell.paintCanvas.width,
            y: ((clientY - r.top) / Math.max(1, r.height)) * manualDrawingCell.paintCanvas.height
          };
          const hex = (ASKKids.state && ASKKids.state.activeColor) || '#DC2626';
          const brushW = Math.max(18, Math.round(manualDrawingCell.fontSize * 0.22));
          drawCellSegment(manualDrawingCell, manualLastPt, pt, hex, brushW);
          manualLastPt = pt;
          ASKKids.cursor.moveTo(clientX, clientY);
          checkManualCellComplete(manualDrawingCell);
        }
      };
      const endManual = () => {
        manualDrawingCell = null;
        manualLastPt = null;
      };
      global.addEventListener('mousemove', moveManual);
      global.addEventListener('mouseup', endManual);
      global.addEventListener('touchmove', moveManual, { passive: false });
      global.addEventListener('touchend', endManual);
    }
  }

  function countCompleted() {
    return cells.filter((c) => c.completed).length;
  }

  function checkManualCellComplete(cell) {
    if (!cell || cell.completed) return;
    const iw = cell.maskCanvas.width;
    const ih = cell.maskCanvas.height;
    const mData = cell.maskCtx.getImageData(0, 0, iw, ih).data;
    const pData = cell.paintCtx.getImageData(0, 0, iw, ih).data;
    let total = 0;
    let filled = 0;
    for (let i = 3; i < mData.length; i += 24) {
      if (mData[i] > 120) {
        total++;
        if (pData[i] > 80) filled++;
      }
    }
    if (total > 20 && filled / total >= 0.55) {
      cell.completed = true;
      showCellRewardIcon(cell);
      core.playChime('xmas-bell');
      if (fxLayerEl) {
        const vr = viewportEl.getBoundingClientRect();
        const cr = cell.el.getBoundingClientRect();
        core.burstConfetti(cr.left - vr.left + cr.width / 2, cr.top - vr.top + cr.height / 2, fxLayerEl, ASKKids.state.activeColor || '#EAB308', 12);
      }
      updateCallout(cell, { hex: ASKKids.state.activeColor }, countCompleted(), getActiveQueueChars().length);
    }
  }

  function clearSheet() {
    cells.forEach((c) => {
      c.completed = false;
      c.announced = false;
      c.paintCtx.clearRect(0, 0, c.paintCanvas.width, c.paintCanvas.height);
      c.iconEl.innerHTML = '';
      c.el.classList.remove('is-active', 'is-completed');
    });
    if (signOffEl) signOffEl.classList.add('hidden');
    activeCellIdx = -1;
    lastSignOffMeta = null;
    lastChimeLog = [];
    resetCamera(true);
    resetCallout();
  }

  async function runSequence(ctx) {
    const queueChars = getActiveQueueChars();
    const palette = getPalette();
    const st = ASKKids.state || {};
    const totalCount = queueChars.length;
    const speed = Math.max(1, Math.min(5, Number(st.autoSpeed) || 3));
    // Snappy Shorts-friendly pacing per letter (A–Z ~48–60s at speed 3, faster at 4–5)
    const perLetterBaseMs = { 1: 2600, 2: 2050, 3: 1550, 4: 1180, 5: 880 }[speed] || 1550;

    if (ASKKids.cursor.getStyle() !== 'hide') {
      const card = document.getElementById('canvas-card');
      if (card) card.classList.add('brush-cursor-active');
    }

    for (let i = 0; i < totalCount; i++) {
      if (!isRunningAuto || autoCancelled || !ctx.isPlaying()) return;
      const cell = cells[i];
      if (!cell) continue;

      const colorObj = palette[i % palette.length];
      if (ASKKids.selectColorHex) {
        ASKKids.selectColorHex(colorObj.hex, colorObj.name);
      } else {
        ASKKids.cursor.setColor(colorObj.hex);
      }

      // Highlight active cell border before zooming/filling
      if (activeCellIdx >= 0 && cells[activeCellIdx]) {
        cells[activeCellIdx].el.classList.remove('is-active');
      }
      activeCellIdx = i;
      cell.el.classList.add('is-active');
      cell.el.style.setProperty('--xmas-cell-accent', colorObj.hex);

      const assetSpec = getLetterAssetSpec(cell.ch);
      const word = getShortWord(cell.ch);
      const displayLabel = `${cell.ch} for ${word}`;
      const spokenScript = getLetterPhrase(cell.ch);

      updateCallout(cell, colorObj, i, totalCount);

      // Smoothly pan/zoom slightly toward active cell (keeps sheet context visible)
      await focusCameraOnCell(cell, false);
      if (!isRunningAuto || autoCancelled || !ctx.isPlaying()) return;

      const stepStartMs = ASKKids.timeline.elapsedMs();
      const entry = ASKKids.timeline.logEntry({
        activity: 'christmas-abcd',
        mode: 'christmas-abcd',
        token: cell.ch,
        cellIndex: i,
        row: cell.row,
        col: cell.col,
        displayLabel: `${word}`,
        spokenScript,
        colorName: colorObj.name,
        colorHex: colorObj.hex,
        assetId: assetSpec.id,
        assetType: assetSpec.type,
        assetVerified: assetSpec.type !== 'missing',
        startMs: stepStartMs
      });

      // Speak sanitized dictionary phrase while animating the selected cursor inside the letter
      const speechPromise = core.speakAsync(spokenScript, null, cell.ch, {
        rate: speed >= 4 ? 0.96 : 0.9,
        maxWaitMs: Math.max(2600, spokenScript.length * 220)
      });

      const { segments, brushW } = buildCellBrushSegments(cell);
      const cellRect = cell.paintCanvas.getBoundingClientRect();
      const iw = Math.max(1, cell.paintCanvas.width);
      const ih = Math.max(1, cell.paintCanvas.height);

      await animateCellBrush(cell, segments, colorObj.hex, brushW, cellRect, iw, ih, perLetterBaseMs, ctx);
      if (!isRunningAuto || autoCancelled || !ctx.isPlaying()) return;

      // Mark completed, pop verified mini icon in cell corner & ring holiday chime
      cell.completed = true;
      cell.el.classList.remove('is-active');
      showCellRewardIcon(cell);
      updateCallout(cell, colorObj, i + 1, totalCount);

      const chimeMs = ASKKids.timeline.elapsedMs();
      lastChimeLog.push({ type: 'xmas-bell', token: cell.ch, ms: chimeMs });
      core.playChime('xmas-bell');

      if (ASKKids.cursor.getStyle() === 'magic-wand') {
        ASKKids.cursor.burstMagicSparkles(cellRect.left + cellRect.width / 2, cellRect.top + cellRect.height / 2, colorObj.hex, 12);
      }

      const spokenFinal = await speechPromise;
      if (!isRunningAuto || autoCancelled || !ctx.isPlaying()) return;

      ASKKids.timeline.finishEntry(entry, {
        spokenScript: (typeof spokenFinal === 'string' && spokenFinal) ? spokenFinal : spokenScript,
        chimeMs
      });

      // Crisp brief transition between cells (avoid dead pauses)
      const isLast = i === totalCount - 1;
      if (!isLast) {
        await core.delay(speed >= 4 ? 80 : 120);
      }
    }

    // Finale: Zoom back out to full rainbow A–Z sheet + celebratory "Merry Christmas!" card + voice + hold
    ASKKids.cursor.hide();
    await resetCamera(false);
    if (!isRunningAuto || autoCancelled || !ctx.isPlaying()) return;

    const signOffStartMs = ASKKids.timeline.elapsedMs();
    const holdSec = getHoldSec();
    const signOffSpeech = core.sanitizeTtsText('Merry Christmas!', 'FINALE');

    lastChimeLog.push({ type: 'xmas-finale', token: 'FINALE', ms: signOffStartMs });
    core.playChime('xmas-finale');

    if (signOffEl) signOffEl.classList.remove('hidden');
    if (fxLayerEl && viewportEl) {
      const vw = viewportEl.clientWidth || 1280;
      const vh = viewportEl.clientHeight || 720;
      core.burstConfetti(vw * 0.25, vh * 0.35, fxLayerEl, '#DC2626', 18);
      core.burstConfetti(vw * 0.75, vh * 0.35, fxLayerEl, '#16A34A', 18);
      core.burstConfetti(vw * 0.5, vh * 0.45, fxLayerEl, '#EAB308', 24);
    }

    const signOffSpeakDone = core.speakAsync(signOffSpeech, null, 'FINALE', { rate: 0.92, maxWaitMs: 2600 });
    await Promise.all([signOffSpeakDone, core.delay(Math.round(holdSec * 1000))]);
    if (!isRunningAuto || autoCancelled || !ctx.isPlaying()) return;

    // Extra brief settle only if hold hasn't already passed (keeps deterministic 0.5s-1.5s hold after speech)
    const signOffEndMs = ASKKids.timeline.elapsedMs();
    lastSignOffMeta = {
      text: 'Merry Christmas!',
      subText: 'Great Job, Superstar! • ASK Kids',
      spoken: signOffSpeech,
      holdSec,
      startMs: signOffStartMs,
      endMs: signOffEndMs,
      timestamp: core.formatTimeMMSS(signOffStartMs / 1000)
    };

    if (isAutoEndEnabled()) {
      ASKKids.timeline.markRunEnd();
      ctx.onComplete();
    } else {
      isRunningAuto = false;
      const ap = document.getElementById('auto-play-btn');
      if (ap) {
        ap.textContent = '▶ Auto';
        ap.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-600 shadow-sm transition active:scale-95';
      }
      global.isAutoPlaying = false;
    }
  }

  function animateCellBrush(cell, segments, colorHex, brushW, cellRect, iw, ih, durationMs, ctx) {
    return new Promise((resolve) => {
      if (!segments.length) { resolve(); return; }
      let segIdx = 0;
      const total = segments.length;
      let accum = 0;
      let lastNow = performance.now();

      const stepFrame = (now) => {
        if (!isRunningAuto || autoCancelled || !ctx.isPlaying()) {
          autoRafId = null;
          resolve();
          return;
        }
        const dt = Math.min(40, Math.max(8, now - lastNow));
        lastNow = now;
        accum += dt;
        const prog = Math.min(1, accum / Math.max(250, durationMs));
        const target = Math.min(total, Math.max(segIdx + 1, Math.floor(prog * total)));
        while (segIdx < target) {
          const seg = segments[segIdx];
          drawCellSegment(cell, seg.p1, seg.p2, colorHex, brushW);
          const vx = cellRect.left + (seg.p2.x / iw) * cellRect.width;
          const vy = cellRect.top + (seg.p2.y / ih) * cellRect.height;
          ASKKids.cursor.moveTo(vx, vy);
          segIdx++;
        }
        if (segIdx >= total) {
          autoRafId = null;
          resolve();
          return;
        }
        autoRafId = requestAnimationFrame(stepFrame);
      };
      autoRafId = requestAnimationFrame(stepFrame);
    });
  }

  function stopAuto() {
    isRunningAuto = false;
    autoCancelled = true;
    clearTimeout(autoTimer);
    if (autoRafId !== null) {
      cancelAnimationFrame(autoRafId);
      autoRafId = null;
    }
  }

  function getPreflightItems(tokensOverride = null) {
    const queue = Array.isArray(tokensOverride) && tokensOverride.length
      ? tokensOverride
      : getActiveQueueChars();
    return queue.map((raw) => {
      const ch = String(raw || '').toUpperCase();
      const word = getShortWord(ch);
      return {
        token: ch,
        displayLabel: `${ch} — ${word}`,
        basePhrase: getLetterPhrase(ch),
        spokenScript: getLetterPhrase(ch),
        assetSpec: getLetterAssetSpec(ch),
        requiresAsset: true
      };
    });
  }

  function autoFix() {
    let fixed = 0;
    const st = ASKKids.state;
    if (core.FORBIDDEN_ASSET_MAP.N.includes(st.charEmojis.N) || !st.charEmojis.N) {
      st.charEmojis.N = core.DEFAULT_CHAR_EMOJIS.N;
      fixed++;
    }
    if (core.FORBIDDEN_ASSET_MAP.X.includes(st.charEmojis.X) || !st.charEmojis.X) {
      st.charEmojis.X = core.DEFAULT_CHAR_EMOJIS.X;
      fixed++;
    }
    for (const [k, rule] of Object.entries(core.TTS_PRONUNCIATION_DICT)) {
      if (st.charPhrases[k] && rule.forbiddenPatterns) {
        if (rule.forbiddenPatterns.some((p) => p.test(st.charPhrases[k]))) {
          st.charPhrases[k] = core.DEFAULT_CHAR_PHRASES[k] || rule.spoken;
          fixed++;
        }
      }
    }
    return fixed;
  }

  function getActivityMeta() {
    const stopAfter = getStopLetter();
    const queue = getActiveQueueChars();
    const meta = {
      christmasConfig: {
        stopAfter,
        preset: stopAfter === 'Z' ? 'full-a-z' : `cut-a-${stopAfter.toLowerCase()}`,
        letterCount: queue.length,
        autoEnd: isAutoEndEnabled(),
        signOffHoldSec: getHoldSec(),
        zoomEnabled: isZoomEnabled(),
        festiveBgmEnabled: Boolean(ASKKids.state && ASKKids.state.christmasBgm),
        palette: getPalette().map((c) => c.name)
      },
      chimes: lastChimeLog.slice()
    };
    if (lastSignOffMeta) {
      meta.signOff = Object.assign({}, lastSignOffMeta);
    } else {
      meta.signOff = {
        text: 'Merry Christmas!',
        spoken: 'Merry Christmas!',
        holdSec: getHoldSec()
      };
    }
    return meta;
  }

  const PRESET_STOPS = ['H', 'M', 'P', 'Z'];

  const activity = {
    id: 'christmas-abcd',
    label: 'Christmas Full-Sheet ABCD',
    mount(stageEl) {
      rootEl = stageEl;
      if (rootEl) rootEl.classList.remove('hidden');
      const stack = document.getElementById('canvas-stack');
      const dock = document.getElementById('callout-hud-dock');
      if (stack) stack.classList.add('hidden');
      if (dock) dock.classList.add('hidden');
      buildMarkup();
    },
    unmount() {
      stopAuto();
      if (rootEl) {
        rootEl.innerHTML = '';
        rootEl.classList.add('hidden');
      }
      cells = [];
      activeCellIdx = -1;
    },
    render() {
      if (!rootEl) return;
      buildMarkup();
    },
    clear() {
      clearSheet();
    },
    step(delta) {
      const idx = PRESET_STOPS.indexOf(getStopLetter());
      const next = PRESET_STOPS[((idx === -1 ? PRESET_STOPS.length - 1 : idx) + delta + PRESET_STOPS.length) % PRESET_STOPS.length];
      ASKKids.state.christmasStopAfter = next;
      const sel = document.getElementById('xmas-stop-select');
      if (sel) sel.value = next;
      buildMarkup();
      ASKKids.timeline.runPreflightValidation();
    },
    onResize() {
      if (!rootEl || !viewportEl) return;
      const wantCols = getGridCols(isPortraitLayout());
      if (wantCols !== currentCols) {
        buildMarkup();
      } else {
        viewportEl.classList.toggle('is-portrait', wantCols === 4);
        viewportEl.classList.toggle('is-landscape', wantCols !== 4);
        renderAllCellCanvases(true);
        resetCamera(true);
      }
    },
    getPreflightItems,
    autoFix,
    getActivityMeta,
    startAuto(ctx) {
      stopAuto();
      autoCancelled = false;
      isRunningAuto = true;
      clearSheet();
      // Ensure canvases match exact viewport before starting strokes
      renderAllCellCanvases(false);
      runSequence(ctx);
    },
    stopAuto
  };

  ASKKids.registerActivity(activity);
})(window);
