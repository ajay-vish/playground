/* ASK Kids Learning Studio — Activity 1: Coloring & Spelling (ABC / 123 / Fruits)
 * Preserves 100% of the existing coloring canvas, outline mask, corner rewards,
 * spelling tile HUD dock, narration-paced hand/cursor motion, and export contract.
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const core = ASKKids.core;

  let paintCanvas, outlineCanvas, paintCtx, outlineCtx, maskCanvas, maskCtx;
  let emojiLayer, spellingLayer, calloutHudDock, canvasStack, canvasCard;
  let activeEmojiItems = [];
  let activeSpellingItems = new Map();
  let announcedKeys = new Set();
  let completedKeys = new Set();
  let isDrawing = false;
  let lastPoint = null;
  let autoColorIndex = 0;
  let autoTimer = null;
  let autoRafId = null;
  let isRunningAuto = false;
  let bound = false;

  function ensureRefs() {
    canvasCard = document.getElementById('canvas-card');
    canvasStack = document.getElementById('canvas-stack');
    paintCanvas = document.getElementById('paint-canvas');
    outlineCanvas = document.getElementById('outline-canvas');
    emojiLayer = document.getElementById('emoji-layer');
    spellingLayer = document.getElementById('spelling-layer');
    calloutHudDock = document.getElementById('callout-hud-dock');
    if (paintCanvas) paintCtx = paintCanvas.getContext('2d');
    if (outlineCanvas) outlineCtx = outlineCanvas.getContext('2d');
    if (!maskCanvas) {
      maskCanvas = document.createElement('canvas');
      maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    }
  }

  function getFruitDef(token) {
    const key = String(token || '').toUpperCase();
    const bank = (ASKKids.QUESTION_BANKS && ASKKids.QUESTION_BANKS.FRUITS_BANK) || [];
    return bank.find((f) => f.token.toUpperCase() === key) || null;
  }

  function getItemPhrase(token) {
    const key = String(token || '').toUpperCase();
    const st = ASKKids.state;
    if (st && st.mode === 'FRUITS') {
      const f = getFruitDef(key);
      if (f) {
        const letters = f.token.split('').join(', ');
        return st.spellEnabled ? `${f.phrase}. ${letters}, ${f.display}` : f.phrase;
      }
    }
    if (st && st.charPhrases && st.charPhrases[key]) return st.charPhrases[key];
    if (/^\d+$/.test(key)) {
      const word = core.numberToWords(Number(key));
      const letters = word.replace(/\s+/g, '').toUpperCase().split('').join(', ');
      return `${letters}, ${word}`;
    }
    return key;
  }

  function getItemEmoji(token) {
    const key = String(token || '').toUpperCase();
    const f = getFruitDef(key);
    if (f && f.asset && ASKKids.state && ASKKids.state.mode === 'FRUITS') return f.asset;
    if (ASKKids.state && ASKKids.state.charEmojis && ASKKids.state.charEmojis[key]) {
      return ASKKids.state.charEmojis[key];
    }
    if (f && f.asset) return f.asset;
    if (/^\d+$/.test(key)) {
      return core.NUMBER_REWARD_EMOJIS[Number(key) % core.NUMBER_REWARD_EMOJIS.length];
    }
    return '⭐';
  }

  function getDisplayLabel(token) {
    const key = String(token || '').toUpperCase();
    const st = ASKKids.state;
    if (st && st.mode === 'FRUITS') {
      const f = getFruitDef(key);
      if (f) return f.display;
    }
    if (st && st.charPhrases && st.charPhrases[key]) {
      if (/^\d+$/.test(key)) {
        const parts = st.charPhrases[key].split(',').map((s) => s.trim()).filter(Boolean);
        return parts.length ? parts[parts.length - 1] : st.charPhrases[key];
      }
      return st.charPhrases[key];
    }
    if (/^\d+$/.test(key)) return core.numberToWords(Number(key));
    return key;
  }

  function resolveAssetSpec(token) {
    const key = String(token || '').toUpperCase();
    const raw = String(getItemEmoji(key) || '').trim();
    const spec = core.resolveRawAssetSpec(raw, key);
    if (spec.type === 'missing') spec.id = `missing:${raw || key}`;
    return spec;
  }

  function formatPhraseWithSpelling(ch, basePhrase) {
    const key = String(ch || '').toUpperCase();
    const st = ASKKids.state;
    const spellEnabled = st ? st.spellEnabled : true;
    if (st && st.mode === 'FRUITS') {
      const f = getFruitDef(key);
      if (f) {
        const letters = f.token.split('').join(', ');
        return spellEnabled ? `${f.display}. ${letters}, ${f.display}` : f.display;
      }
    }
    if (/^\d+$/.test(key)) {
      if (!spellEnabled) {
        const parts = basePhrase.split(',').map((s) => s.trim()).filter(Boolean);
        return parts.length ? parts[parts.length - 1] : basePhrase;
      }
      return basePhrase;
    }
    if (!spellEnabled) return basePhrase;
    const match = basePhrase.match(/for\s+([A-Za-z\s]+)$/i);
    if (!match) return basePhrase;
    const word = match[1].trim();
    const letters = word.replace(/\s+/g, '').toUpperCase().split('').join(', ');
    return `${basePhrase}. ${letters}, ${word}`;
  }

  function parseSpellingInfo(ch, basePhrase) {
    const chUpper = String(ch || '').toUpperCase();
    const st = ASKKids.state;
    const spellEnabled = st ? st.spellEnabled : true;

    if (st && st.mode === 'FRUITS') {
      const f = getFruitDef(chUpper);
      const word = (f ? f.display : chUpper).toUpperCase();
      const displayChars = word.split('');
      const letters = displayChars.filter((c) => c !== ' ');
      const prefix = `${f ? f.display : chUpper}`;
      const fullText = spellEnabled ? `${prefix}. ${letters.join(', ')}, ${prefix}` : prefix;
      const tokenOffsets = [];
      if (spellEnabled) {
        const prefixLen = prefix.length + 2;
        for (let i = 0; i < letters.length; i++) {
          tokenOffsets.push({ start: prefixLen + i * 3, end: prefixLen + i * 3 + 1, letterIdx: i, isFinalWord: false });
        }
        tokenOffsets.push({ start: prefixLen + letters.length * 3, end: fullText.length, letterIdx: -1, isFinalWord: true });
      } else {
        tokenOffsets.push({ start: 0, end: fullText.length, letterIdx: -1, isFinalWord: true });
      }
      return { word, displayChars, letters, fullText, tokenOffsets };
    }

    if (/^\d+$/.test(chUpper)) {
      const parts = basePhrase.split(',').map((s) => s.trim()).filter(Boolean);
      const wordRaw = parts.length > 1 ? parts[parts.length - 1] : basePhrase;
      const word = wordRaw.toUpperCase();
      const displayChars = word.split('');
      const letters = displayChars.filter((c) => c !== ' ');
      const fullText = spellEnabled ? basePhrase : wordRaw;
      const tokenOffsets = [];
      if (spellEnabled) {
        for (let i = 0; i < letters.length; i++) {
          tokenOffsets.push({ start: i * 3, end: i * 3 + 1, letterIdx: i, isFinalWord: false });
        }
        tokenOffsets.push({ start: letters.length * 3, end: fullText.length, letterIdx: -1, isFinalWord: true });
      } else {
        tokenOffsets.push({ start: 0, end: fullText.length, letterIdx: -1, isFinalWord: true });
      }
      return { word, displayChars, letters, fullText, tokenOffsets };
    }

    const match = basePhrase.match(/for\s+([A-Za-z\s]+)$/i);
    if (!match) {
      const word = basePhrase.trim().toUpperCase();
      const displayChars = word.split('');
      return { word, displayChars, letters: displayChars.filter((c) => c !== ' '), fullText: basePhrase, tokenOffsets: [] };
    }

    const rawWord = match[1].trim();
    const word = rawWord.toUpperCase();
    const displayChars = word.split('');
    const letters = displayChars.filter((c) => c !== ' ');
    const fullText = spellEnabled ? `${basePhrase}. ${letters.join(', ')}, ${rawWord}` : basePhrase;
    const tokenOffsets = [];
    if (spellEnabled) {
      const prefixLen = basePhrase.length + 2;
      for (let i = 0; i < letters.length; i++) {
        tokenOffsets.push({ start: prefixLen + i * 3, end: prefixLen + i * 3 + 1, letterIdx: i, isFinalWord: false });
      }
      tokenOffsets.push({ start: prefixLen + letters.length * 3, end: fullText.length, letterIdx: -1, isFinalWord: true });
    } else {
      const wordStart = Math.max(0, fullText.toUpperCase().lastIndexOf(word));
      tokenOffsets.push({ start: wordStart, end: fullText.length, letterIdx: -1, isFinalWord: true });
    }
    return { word, displayChars, letters, fullText, tokenOffsets };
  }

  function getSequenceGroups() {
    const st = ASKKids.state;
    const batch = st.mode === 'FRUITS' ? 1 : Math.max(1, Number(st.batchSize) || 3);
    if (Array.isArray(st.customSequence) && st.customSequence.length > 0) {
      const groups = [];
      for (let i = 0; i < st.customSequence.length; i += batch) {
        groups.push(st.customSequence.slice(i, i + batch));
      }
      return groups;
    }
    if (st.mode === 'FRUITS') {
      const bank = (ASKKids.QUESTION_BANKS && ASKKids.QUESTION_BANKS.FRUITS_BANK) || [];
      return bank.length ? bank.map((f) => [f.token]) : [['APPLE']];
    }
    if (st.mode === 'ABC') {
      const chars = core.ALPHABET.split('');
      const groups = [];
      for (let i = 0; i < chars.length; i += batch) {
        groups.push(chars.slice(i, i + batch));
      }
      return groups;
    }
    const start = Math.max(0, Math.min(999, Number(st.numStart) || 1));
    const end = Math.max(start, Math.min(999, Number(st.numEnd) || 10));
    const singleAfter = Math.max(0, Number(st.singleAfter ?? 10));
    const groups = [];
    let bucket = [];
    for (let n = start; n <= end; n++) {
      const tok = String(n);
      if (n > singleAfter) {
        if (bucket.length) { groups.push(bucket); bucket = []; }
        groups.push([tok]);
      } else {
        bucket.push(tok);
        if (bucket.length >= batch) { groups.push(bucket); bucket = []; }
      }
    }
    if (bucket.length) groups.push(bucket);
    return groups.length ? groups : [['1']];
  }

  function getCurrentLines() {
    const st = ASKKids.state;
    if (st.customTop || st.customBottom) {
      return [st.customTop, st.customBottom].filter(Boolean).map((line) => line.split(''));
    }
    const groups = getSequenceGroups();
    const safeIdx = ((st.groupIndex % groups.length) + groups.length) % groups.length;
    st.groupIndex = safeIdx;
    return [groups[safeIdx]];
  }

  function getEffectiveBrushSize() {
    const minDim = Math.max(200, Math.min(paintCanvas.width || 800, paintCanvas.height || 600));
    const scale = Math.max(0.55, Math.min(1.45, minDim / 760));
    return Math.max(12, Math.round((ASKKids.state.brushSize || 52) * scale));
  }

  function resetCanvasState() {
    ensureRefs();
    if (paintCtx) paintCtx.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
    if (emojiLayer) emojiLayer.innerHTML = '';
    if (spellingLayer) spellingLayer.innerHTML = '';
    activeEmojiItems = [];
    activeSpellingItems.clear();
    core.clearSpeechHighlightTimers();
    announcedKeys.clear();
    completedKeys.clear();
  }

  function computeLineLayout(lines, w, h, weight) {
    const st = ASKKids.state;
    const maxItems = Math.max(...lines.map((l) => l.length));
    const isPortrait = h > w * 1.15;
    const isPortraitStacked = isPortrait && lines.length > 1 && maxItems === 1;
    const verticalBudget = h * (isPortraitStacked ? 0.74 : lines.length > 1 ? 0.72 : 0.64);
    const horizontalBudget = w * (isPortrait ? 0.82 : 0.86);
    const lineSpacingFactor = isPortraitStacked ? 1.44 : 1.2;
    const maxTokenChars = Math.max(...lines.flat().map((tok) => String(tok).length), 1);
    const estCols = Math.max(1.15, maxItems * Math.max(0.9, maxTokenChars * 0.62));
    let fontSize = Math.floor(Math.min(verticalBudget / (lines.length * lineSpacingFactor), horizontalBudget / estCols));
    fontSize = Math.max(36, fontSize);

    const measureWithSize = (sz) => {
      outlineCtx.font = `${weight} ${sz}px "${st.font}", sans-serif`;
      let widest = sz * 0.65;
      for (const line of lines) {
        for (const tok of line) {
          const m = outlineCtx.measureText(tok);
          if (m.width > widest) widest = m.width;
        }
      }
      const minSlotGap = widest * 1.14;
      const maxNiceGap = maxItems === 1 ? w * 0.8 : Math.min(w * 0.3, Math.max(minSlotGap, sz * 0.96));
      const charGap = Math.max(minSlotGap, maxNiceGap);
      const neededW = (maxItems - 1) * charGap + widest;
      const neededH = lines.length * sz * lineSpacingFactor;
      return { widest, charGap, neededW, neededH };
    };

    let metrics = measureWithSize(fontSize);
    if (metrics.neededW > horizontalBudget || metrics.neededH > verticalBudget) {
      const scaleW = horizontalBudget / Math.max(1, metrics.neededW);
      const scaleH = verticalBudget / Math.max(1, metrics.neededH);
      fontSize = Math.max(28, Math.floor(fontSize * Math.min(scaleW, scaleH)));
      metrics = measureWithSize(fontSize);
    }
    return { fontSize, ...metrics };
  }

  function renderLetterLayers() {
    ensureRefs();
    if (!outlineCanvas || !outlineCtx || !maskCanvas || !maskCtx) return;
    const st = ASKKids.state;
    const w = outlineCanvas.width;
    const h = outlineCanvas.height;
    outlineCtx.clearRect(0, 0, w, h);
    maskCtx.clearRect(0, 0, w, h);
    st.charRegions = [];

    if (st.uploadedImage) {
      const img = st.uploadedImage;
      const scale = Math.min((w * 0.85) / img.width, (h * 0.85) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;
      outlineCtx.drawImage(img, dx, dy, dw, dh);
      maskCtx.fillStyle = '#000000';
      maskCtx.fillRect(dx, dy, dw, dh);
      return;
    }

    let lines = getCurrentLines();
    if (!lines.length) return;
    const isPortrait = h > w * 1.15;
    if (isPortrait && lines.length === 1 && lines[0].length > 1 && lines[0].length <= 4) {
      lines = lines[0].map((tok) => [tok]);
    }
    const isPortraitStacked = isPortrait && lines.length > 1 && Math.max(...lines.map((l) => l.length)) === 1;
    const weight = core.FONT_WEIGHTS[st.font] || '700';
    const { fontSize, charGap } = computeLineLayout(lines, w, h, weight);
    const fontString = `${weight} ${fontSize}px "${st.font}", sans-serif`;

    outlineCtx.font = fontString;
    outlineCtx.textAlign = 'center';
    outlineCtx.textBaseline = 'middle';
    maskCtx.font = fontString;
    maskCtx.textAlign = 'center';
    maskCtx.textBaseline = 'middle';

    const lineHeight = fontSize * (isPortraitStacked ? 1.44 : lines.length > 1 ? 1.26 : 1.18);
    const verticalOffset = isPortrait
      ? (lines.length === 1 ? h * 0.04 : h * 0.01)
      : (lines.length === 1 ? -h * 0.02 : -fontSize * 0.02);
    const startY = h / 2 - ((lines.length - 1) * lineHeight) / 2 + verticalOffset;

    lines.forEach((line, lineIdx) => {
      const y = startY + lineIdx * lineHeight;
      const totalW = (line.length - 1) * charGap;
      const startX = w / 2 - totalW / 2;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const centerX = startX + i * charGap;
        const metrics = outlineCtx.measureText(ch);
        const halfW = Math.max(fontSize * 0.34, metrics.width * 0.54);
        const halfH = fontSize * 0.42;
        const key = `${lineIdx}-${i}-${ch}`;
        const bx1 = Math.max(0, centerX - halfW);
        const by1 = Math.max(0, y - halfH);
        const bx2 = Math.min(w, centerX + halfW);
        const by2 = Math.min(h, y + halfH);

        maskCtx.fillStyle = '#000000';
        maskCtx.fillText(ch, centerX, y);

        let topInkY = by1;
        let topRightX = bx2;
        try {
          const sx = Math.floor(bx1), sy = Math.floor(by1);
          const sw = Math.max(1, Math.ceil(bx2 - bx1)), sh = Math.max(1, Math.ceil(by2 - by1));
          const mPixels = maskCtx.getImageData(sx, sy, sw, sh).data;
          let foundTop = -1;
          for (let py = 0; py < sh && foundTop === -1; py += 2) {
            for (let px = 0; px < sw; px += 2) {
              if (mPixels[(py * sw + px) * 4 + 3] > 120) { foundTop = py; break; }
            }
          }
          if (foundTop !== -1) {
            topInkY = sy + foundTop;
            const bandEnd = Math.min(sh, foundTop + Math.max(18, Math.floor(sh * 0.22)));
            let maxRx = -1;
            for (let py = foundTop; py < bandEnd; py += 2) {
              for (let px = sw - 1; px >= 0; px -= 2) {
                if (mPixels[(py * sw + px) * 4 + 3] > 120) {
                  if (px > maxRx) maxRx = px;
                  break;
                }
              }
            }
            if (maxRx !== -1) topRightX = sx + maxRx;
          }
        } catch (_) {}

        st.charRegions.push({
          ch, key, lineIdx, charIdx: i, lineCount: lines.length, charGap,
          x1: bx1, y1: by1, x2: bx2, y2: by2, topInkY, topRightX,
          centerX, centerY: y, fontSize
        });

        outlineCtx.save();
        outlineCtx.strokeStyle = '#18181B';
        outlineCtx.lineJoin = 'round';
        outlineCtx.lineCap = 'round';
        outlineCtx.miterLimit = 2;
        if (st.borderStyle === 'dotted') {
          outlineCtx.lineWidth = Math.max(5, Math.floor(fontSize * 0.03));
          outlineCtx.setLineDash([0.5, Math.max(16, Math.round(fontSize * 0.085))]);
          outlineCtx.strokeText(ch, centerX, y);
        } else {
          outlineCtx.lineWidth = Math.max(6, Math.floor(fontSize * 0.048));
          if (st.borderStyle === 'dashed') {
            outlineCtx.setLineDash([Math.max(18, Math.round(fontSize * 0.095)), Math.max(14, Math.round(fontSize * 0.075))]);
          } else {
            outlineCtx.setLineDash([]);
          }
          outlineCtx.strokeText(ch, centerX, y);
          outlineCtx.globalCompositeOperation = 'destination-out';
          outlineCtx.fillStyle = '#000000';
          outlineCtx.fillText(ch, centerX, y);
        }
        outlineCtx.restore();
      }
    });
  }

  function resizeCanvases(preservePaint = true) {
    ensureRefs();
    if (!canvasStack || !paintCanvas || !outlineCanvas) return;
    const rect = canvasStack.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    let snapshot = null;
    if (preservePaint && paintCanvas.width > 0 && paintCanvas.height > 0) {
      snapshot = document.createElement('canvas');
      snapshot.width = paintCanvas.width;
      snapshot.height = paintCanvas.height;
      snapshot.getContext('2d').drawImage(paintCanvas, 0, 0);
    }
    paintCanvas.width = w; paintCanvas.height = h;
    outlineCanvas.width = w; outlineCanvas.height = h;
    maskCanvas.width = w; maskCanvas.height = h;
    renderLetterLayers();
    if (snapshot) paintCtx.drawImage(snapshot, 0, 0, w, h);
    repositionEmojiRewards();
    repositionSpellingBadges();
  }

  function getRewardBadgeSize(reg, w, h) {
    const isPortraitSingle = h > w * 1.15 && (reg.lineCount || 1) === 1;
    const cap = isPortraitSingle ? 128 : 88;
    return Math.round(Math.min(cap, Math.max(34, Math.min(reg.fontSize * 0.23, Math.min(w, h) * 0.13))));
  }

  function computeCornerEmojiPosition(reg, smallSize, placedCoords, w, h) {
    const pad = smallSize * 0.56;
    const clampX = (x) => Math.max(pad, Math.min(w - pad, x));
    const clampY = (y) => Math.max(pad, Math.min(h - pad, y));
    const strokeBuf = Math.max(14, reg.fontSize * 0.055);
    const anchorX = reg.topRightX != null ? reg.topRightX : reg.x2;
    const anchorY = reg.topInkY != null ? reg.topInkY : reg.y1;
    const cornerX = anchorX + smallSize * 0.18;
    const cornerY = anchorY - strokeBuf - smallSize * 0.52;
    const candidates = [
      { x: clampX(cornerX), y: clampY(cornerY) },
      { x: clampX(anchorX + smallSize * 0.28), y: clampY(anchorY - smallSize * 0.16) },
      { x: clampX(reg.centerX + (anchorX - reg.centerX) * 0.65), y: clampY(cornerY - smallSize * 0.08) },
      { x: clampX(reg.x1 + smallSize * 0.08), y: clampY(cornerY) },
      { x: clampX(cornerX), y: clampY(reg.y2 + strokeBuf + smallSize * 0.42) }
    ];
    const minEmojiDist = smallSize * 1.08;
    const halfBadge = smallSize * 0.42;
    const scoreCandidate = (pt, idx) => {
      let penalty = idx * 0.5;
      for (const p of placedCoords) {
        const dist = Math.hypot(pt.x - p.x, pt.y - p.y);
        if (dist < minEmojiDist) penalty += (minEmojiDist - dist) * 12 + 500;
      }
      for (const other of ASKKids.state.charRegions) {
        if (other.key === reg.key) continue;
        const ox = Math.max(0, Math.min(pt.x + halfBadge, other.x2 + strokeBuf) - Math.max(pt.x - halfBadge, other.x1 - strokeBuf));
        const oy = Math.max(0, Math.min(pt.y + halfBadge, other.y2 + strokeBuf) - Math.max(pt.y - halfBadge, other.y1 - strokeBuf));
        if (ox > 0 && oy > 0) penalty += (ox * oy) / Math.max(1, smallSize);
      }
      return penalty;
    };
    let best = candidates[0], bestScore = scoreCandidate(best, 0);
    for (let i = 1; i < candidates.length; i++) {
      const s = scoreCandidate(candidates[i], i);
      if (s < bestScore) { best = candidates[i]; bestScore = s; }
    }
    return best;
  }

  function repositionEmojiRewards() {
    if (!activeEmojiItems.length || !canvasStack) return;
    const w = canvasStack.clientWidth, h = canvasStack.clientHeight;
    const placedCoords = [];
    for (const item of activeEmojiItems) {
      if (!item.settled) continue;
      const reg = ASKKids.state.charRegions.find((r) => r.key === item.regKey);
      if (!reg) continue;
      const smallSize = getRewardBadgeSize(reg, w, h);
      const pos = computeCornerEmojiPosition(reg, smallSize, placedCoords, w, h);
      placedCoords.push(pos);
      item.el.style.transition = 'none';
      item.el.style.left = `${pos.x}px`;
      item.el.style.top = `${pos.y}px`;
      item.el.style.transform = `translate(-50%, -50%) scale(${smallSize / item.bigSize})`;
    }
  }

  function spawnEmojiReward(reg, opts = {}) {
    const spec = resolveAssetSpec(reg.ch);
    if (!spec || spec.type === 'missing') return;
    const w = canvasStack.clientWidth, h = canvasStack.clientHeight;
    const el = document.createElement('div');
    el.className = 'emoji-reward';
    if (spec.type === 'svg' && spec.svg) el.innerHTML = spec.svg;
    else if (spec.type === 'image' && spec.value) {
      const img = document.createElement('img');
      img.className = 'reward-svg'; img.src = spec.value; img.alt = spec.label; img.style.objectFit = 'contain';
      el.appendChild(img);
    } else el.textContent = spec.value || '';
    el.setAttribute('data-asset-id', spec.id);

    const smallSize = getRewardBadgeSize(reg, w, h);
    const placedCoords = activeEmojiItems.filter((o) => o.settled && o.pos).map((o) => o.pos);
    const pos = computeCornerEmojiPosition(reg, smallSize, placedCoords, w, h);
    const bigSize = Math.max(smallSize, Math.round(smallSize * 1.18));
    el.style.fontSize = `${bigSize}px`;
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
    el.style.transform = 'translate(-50%, -50%) scale(0.15)';
    el.style.opacity = '0';
    emojiLayer.appendChild(el);
    activeEmojiItems.push({ el, regKey: reg.key, assetId: spec.id, bigSize, settled: true, pos });

    const settleScale = smallSize / bigSize;
    requestAnimationFrame(() => {
      el.style.transition = 'transform 0.36s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease';
      el.style.transform = `translate(-50%, -50%) scale(${opts.gentle ? settleScale : 1})`;
      el.style.opacity = '1';
    });
    if (!opts.gentle) {
      setTimeout(() => {
        if (!el.isConnected) return;
        el.style.transition = 'transform 0.28s ease-out';
        el.style.transform = `translate(-50%, -50%) scale(${settleScale})`;
      }, 380);
    }
  }

  function positionSpellingBadge(item, reg, w, h) {
    const { el, displayChars } = item;
    const isPortrait = h > w * 1.15;
    const dockWidth = Math.max(240, (calloutHudDock ? calloutHudDock.clientWidth : w) - 36);
    const activeCount = Math.max(1, ASKKids.state.charRegions.length || 1);
    const slotWidth = Math.max(120, Math.floor((dockWidth - (activeCount - 1) * 12) / activeCount));
    const slotCount = Math.max(2, displayChars.length);
    const maxTile = isPortrait ? 64 : 44;
    let tileSize = Math.floor((slotWidth - 28) / (slotCount * 1.18));
    tileSize = Math.max(20, Math.min(maxTile, tileSize));
    el.style.setProperty('--tile-size', `${tileSize}px`);
    el.style.setProperty('--tile-gap', `${Math.max(3, Math.round(tileSize * 0.16))}px`);
    el.style.setProperty('--tile-font', `${Math.max(11, Math.round(tileSize * 0.56))}px`);
    el.style.setProperty('--row-pad-x', `${Math.max(8, Math.round(tileSize * 0.28))}px`);
    el.style.setProperty('--row-pad-y', `${Math.max(4, Math.round(tileSize * 0.16))}px`);
  }

  function repositionSpellingBadges() {
    if (!activeSpellingItems.size || !canvasStack) return;
    const w = canvasStack.clientWidth, h = canvasStack.clientHeight;
    for (const [key, item] of activeSpellingItems.entries()) {
      const reg = ASKKids.state.charRegions.find((r) => r.key === key);
      if (reg) positionSpellingBadge(item, reg, w, h);
    }
  }

  function createOrUpdateSpellingBadge(reg, info, accentHex) {
    const prev = activeSpellingItems.get(reg.key);
    if (prev && prev.el.isConnected) prev.el.remove();
    const el = document.createElement('div');
    el.className = 'spelling-badge';
    el.style.setProperty('--accent-color', accentHex || ASKKids.state.activeColor);
    el.style.fontFamily = `"${ASKKids.state.font}", 'Nunito', sans-serif`;
    const row = document.createElement('div');
    row.className = 'spelling-row';
    const tiles = [];
    for (const ch of info.displayChars) {
      if (ch === ' ') {
        const sp = document.createElement('span'); sp.className = 'spelling-space'; row.appendChild(sp);
      } else {
        const tile = document.createElement('span'); tile.className = 'spelling-tile'; tile.textContent = ch;
        row.appendChild(tile); tiles.push(tile);
      }
    }
    el.appendChild(row);
    spellingLayer.appendChild(el);
    const item = { el, tiles, displayChars: info.displayChars, info };
    activeSpellingItems.set(reg.key, item);
    positionSpellingBadge(item, reg, canvasStack.clientWidth, canvasStack.clientHeight);
    requestAnimationFrame(() => el.classList.add('is-visible'));
    return item;
  }

  function applySpellingHighlight(item, info, charIndex) {
    if (!item || !item.tiles.length || !info.tokenOffsets.length) return;
    let matched = null;
    for (const tok of info.tokenOffsets) { if (charIndex >= tok.start) matched = tok; }
    if (!matched) return;
    if (matched.isFinalWord) {
      item.tiles.forEach((tile) => { tile.classList.remove('is-active', 'is-done'); tile.classList.add('is-word-complete'); });
      return;
    }
    item.tiles.forEach((tile, idx) => {
      tile.classList.remove('is-word-complete');
      if (idx < matched.letterIdx) { tile.classList.remove('is-active'); tile.classList.add('is-done'); }
      else if (idx === matched.letterIdx) { tile.classList.remove('is-done'); tile.classList.add('is-active'); }
      else { tile.classList.remove('is-active', 'is-done'); }
    });
  }

  function speakCharacterDictation(reg, accentHex) {
    const chUpper = reg.ch.toUpperCase();
    const basePhrase = getItemPhrase(chUpper);
    const info = parseSpellingInfo(chUpper, basePhrase);
    const safeSpoken = core.sanitizeTtsText(info.fullText, chUpper);
    const badgeItem = createOrUpdateSpellingBadge(reg, info, accentHex);
    return core.speakAsync(safeSpoken, (charIndex) => {
      applySpellingHighlight(badgeItem, info, charIndex);
    }, chUpper).then(() => {
      if (badgeItem && badgeItem.el.isConnected) {
        badgeItem.tiles.forEach((tile) => { tile.classList.remove('is-active', 'is-done'); tile.classList.add('is-word-complete'); });
      }
      return safeSpoken;
    });
  }

  function drawSegment(p1, p2) {
    const st = ASKKids.state;
    const brushW = getEffectiveBrushSize();
    paintCtx.save();
    if (st.lockInside && !st.isEraser && paintCanvas.width > 0 && paintCanvas.height > 0) {
      const pad = Math.ceil(brushW * 0.7 + 4);
      const cx = Math.max(0, Math.floor(Math.min(p1.x, p2.x) - pad));
      const cy = Math.max(0, Math.floor(Math.min(p1.y, p2.y) - pad));
      const cw = Math.min(paintCanvas.width, Math.ceil(Math.max(p1.x, p2.x) + pad)) - cx;
      const ch = Math.min(paintCanvas.height, Math.ceil(Math.max(p1.y, p2.y) + pad)) - cy;
      if (cw > 0 && ch > 0) { paintCtx.beginPath(); paintCtx.rect(cx, cy, cw, ch); paintCtx.clip(); }
    }
    paintCtx.lineCap = 'round';
    paintCtx.lineJoin = 'round';
    paintCtx.lineWidth = brushW;
    if (st.isEraser) {
      paintCtx.globalCompositeOperation = 'destination-out';
      paintCtx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      paintCtx.globalCompositeOperation = 'source-over';
      paintCtx.strokeStyle = st.activeColor;
    }
    paintCtx.beginPath();
    paintCtx.moveTo(p1.x, p1.y);
    paintCtx.lineTo(p2.x, p2.y);
    paintCtx.stroke();
    if (st.lockInside && !st.isEraser && paintCanvas.width > 0 && paintCanvas.height > 0) {
      const pad = Math.ceil(brushW * 0.7 + 4);
      const cx = Math.max(0, Math.floor(Math.min(p1.x, p2.x) - pad));
      const cy = Math.max(0, Math.floor(Math.min(p1.y, p2.y) - pad));
      const cw = Math.min(paintCanvas.width, Math.ceil(Math.max(p1.x, p2.x) + pad)) - cx;
      const ch = Math.min(paintCanvas.height, Math.ceil(Math.max(p1.y, p2.y) + pad)) - cy;
      if (cw > 0 && ch > 0) {
        paintCtx.globalCompositeOperation = 'destination-in';
        paintCtx.drawImage(maskCanvas, cx, cy, cw, ch, cx, cy, cw, ch);
      }
    }
    paintCtx.restore();
  }

  function checkCompletionRewards(reg) {
    if (!reg || completedKeys.has(reg.key) || isRunningAuto) return;
    const sx = Math.max(0, Math.floor(reg.x1)), sy = Math.max(0, Math.floor(reg.y1));
    const sw = Math.min(maskCanvas.width - sx, Math.ceil(reg.x2 - reg.x1));
    const sh = Math.min(maskCanvas.height - sy, Math.ceil(reg.y2 - reg.y1));
    if (sw <= 0 || sh <= 0) return;
    const mData = maskCtx.getImageData(sx, sy, sw, sh).data;
    const pData = paintCtx.getImageData(sx, sy, sw, sh).data;
    let totalMask = 0, filled = 0;
    for (let i = 3; i < mData.length; i += 16) {
      if (mData[i] > 120) { totalMask++; if (pData[i] > 80) filled++; }
    }
    if (totalMask > 20 && filled / totalMask >= (ASKKids.state.completionThreshold || 0.6)) {
      completedKeys.add(reg.key);
      spawnEmojiReward(reg);
      core.playChime('pop');
    }
  }

  function announceIfInside(pt) {
    for (const reg of ASKKids.state.charRegions) {
      if (pt.x >= reg.x1 && pt.x <= reg.x2 && pt.y >= reg.y1 && pt.y <= reg.y2) {
        if (!announcedKeys.has(reg.key)) {
          announcedKeys.add(reg.key);
          speakCharacterDictation(reg, ASKKids.state.activeColor);
        }
        checkCompletionRewards(reg);
        break;
      }
    }
  }

  function getCanvasPoint(ev) {
    const rect = paintCanvas.getBoundingClientRect();
    const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
    const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * paintCanvas.width,
      y: ((clientY - rect.top) / rect.height) * paintCanvas.height,
      clientX, clientY
    };
  }

  function bindEvents() {
    if (bound) return;
    ensureRefs();
    if (!canvasStack) return;
    bound = true;

    const startDraw = (ev) => {
      if (isRunningAuto || ASKKids.state.activity !== 'coloring') return;
      ev.preventDefault();
      isDrawing = true;
      const pt = getCanvasPoint(ev);
      lastPoint = pt;
      drawSegment(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
      if (!ASKKids.state.isEraser) announceIfInside(pt);
    };
    const moveDraw = (ev) => {
      if (ASKKids.state.activity !== 'coloring') return;
      const pt = getCanvasPoint(ev);
      ASKKids.cursor.moveTo(pt.clientX, pt.clientY);
      if (!isDrawing || isRunningAuto) return;
      ev.preventDefault();
      drawSegment(lastPoint, pt);
      lastPoint = pt;
      if (!ASKKids.state.isEraser) announceIfInside(pt);
    };
    const endDraw = () => { isDrawing = false; lastPoint = null; };

    canvasStack.addEventListener('mousedown', startDraw);
    global.addEventListener('mousemove', moveDraw);
    global.addEventListener('mouseup', endDraw);
    canvasStack.addEventListener('mouseenter', () => {
      if (ASKKids.state.activity === 'coloring' && ASKKids.cursor.getStyle() !== 'hide') {
        canvasCard.classList.add('brush-cursor-active');
      }
    });
    canvasStack.addEventListener('mouseleave', () => {
      canvasCard.classList.remove('brush-cursor-active');
      if (!isRunningAuto) ASKKids.cursor.hide();
    });
    canvasStack.addEventListener('touchstart', startDraw, { passive: false });
    canvasStack.addEventListener('touchmove', moveDraw, { passive: false });
    global.addEventListener('touchend', endDraw);
  }

  function animateBorderTrace() {
    return new Promise((resolve) => {
      if (!ASKKids.state.traceBorderFirst || !isRunningAuto) { resolve(); return; }
      outlineCanvas.style.transition = 'clip-path 1.1s ease-in-out';
      outlineCanvas.style.clipPath = 'inset(0 100% 0 0)';
      requestAnimationFrame(() => { outlineCanvas.style.clipPath = 'inset(0 0% 0 0)'; });
      setTimeout(() => {
        outlineCanvas.style.clipPath = '';
        outlineCanvas.style.transition = '';
        resolve();
      }, 1150);
    });
  }

  async function runAutoStep(regionIdx, ctx) {
    if (!isRunningAuto || !ctx.isPlaying() || ASKKids.state.uploadedImage) {
      ctx.onComplete();
      return;
    }
    const st = ASKKids.state;
    if (regionIdx >= st.charRegions.length) {
      const groups = getSequenceGroups();
      if (st.groupIndex >= groups.length - 1) {
        ASKKids.timeline.markRunEnd();
        ctx.onComplete();
        return;
      }
      autoTimer = setTimeout(() => {
        if (!isRunningAuto || !ctx.isPlaying()) return;
        step(1);
        runAutoStep(0, ctx);
      }, ASKKids.timeline.isCleanCaptureActive() ? 220 : 500);
      return;
    }

    const reg = st.charRegions[regionIdx];
    if (regionIdx === 0 && st.traceBorderFirst) {
      await animateBorderTrace();
      if (!isRunningAuto || !ctx.isPlaying()) return;
    }

    const stepStartMs = ASKKids.timeline.elapsedMs();
    if (st.mode === 'FRUITS') {
      const f = getFruitDef(reg.ch);
      if (f && f.color && ASKKids.selectColorHex) {
        ASKKids.selectColorHex(f.color, f.display);
      } else {
        await ASKKids.selectColorByGlobalIndex(autoColorIndex);
      }
    } else {
      await ASKKids.selectColorByGlobalIndex(autoColorIndex);
    }
    if (!isRunningAuto || !ctx.isPlaying()) return;

    const assetSpec = resolveAssetSpec(reg.ch);
    const displayLabel = getDisplayLabel(reg.ch);
    const spokenPreview = core.sanitizeTtsText(formatPhraseWithSpelling(reg.ch, getItemPhrase(reg.ch)), reg.ch);
    const timelineEntry = ASKKids.timeline.logEntry({
      activity: 'coloring',
      mode: st.mode,
      token: String(reg.ch).toUpperCase(),
      displayLabel,
      spokenScript: spokenPreview,
      colorName: st.activeColorName,
      colorHex: st.activeColor,
      assetId: assetSpec.id,
      assetType: assetSpec.type,
      assetVerified: assetSpec.type !== 'missing',
      startMs: stepStartMs
    });

    const speechPromise = speakCharacterDictation(reg, st.activeColor);
    announcedKeys.add(reg.key);

    // Smooth horizontal sweep segments inside the glyph mask
    const sx = Math.max(0, Math.floor(reg.x1)), sy = Math.max(0, Math.floor(reg.y1));
    const sw = Math.min(maskCanvas.width - sx, Math.ceil(reg.x2 - reg.x1));
    const sh = Math.min(maskCanvas.height - sy, Math.ceil(reg.y2 - reg.y1));
    const mData = maskCtx.getImageData(sx, sy, sw, sh).data;
    const brushW = getEffectiveBrushSize();
    const rowStep = Math.max(8, Math.floor(brushW * 0.36));
    const maxSubStepPx = Math.max(12, Math.floor(brushW * 0.32));
    const segments = [];
    let reverse = false;

    for (let ry = 0; ry < sh; ry += rowStep) {
      const rowSpans = [];
      let spanStart = -1;
      for (let rx = 0; rx < sw; rx += 3) {
        const inside = mData[(ry * sw + rx) * 4 + 3] > 120;
        if (inside && spanStart === -1) spanStart = rx;
        else if (!inside && spanStart !== -1) { rowSpans.push([spanStart, rx - 3]); spanStart = -1; }
      }
      if (spanStart !== -1) rowSpans.push([spanStart, sw - 1]);
      if (!rowSpans.length) continue;
      const orderedSpans = reverse ? rowSpans.slice().reverse() : rowSpans;
      for (const [sp0, sp1] of orderedSpans) {
        const startX = sx + (reverse ? sp1 : sp0);
        const endX = sx + (reverse ? sp0 : sp1);
        const yPos = sy + ry;
        const subSteps = Math.max(1, Math.ceil(Math.abs(endX - startX) / maxSubStepPx));
        let prevPt = { x: startX, y: yPos };
        for (let k = 1; k <= subSteps; k++) {
          const nextPt = { x: startX + ((endX - startX) * k) / subSteps, y: yPos };
          segments.push({ p1: prevPt, p2: nextPt });
          prevPt = nextPt;
        }
      }
      reverse = !reverse;
    }

    if (ASKKids.cursor.getStyle() !== 'hide') {
      canvasCard.classList.add('brush-cursor-active');
    }
    const rect = paintCanvas.getBoundingClientRect();
    let segIdx = 0;
    const totalSegs = segments.length;
    const speedFactor = Math.max(0.65, Math.min(1.45, 3 / Math.max(1, st.autoSpeed || 3)));
    const spokenLen = (timelineEntry.spokenScript || '').length;
    const voicePacedMs = st.voiceEnabled && spokenLen > 0
      ? Math.max(3200, Math.min(9200, Math.round(spokenLen * 135)))
      : 4200;
    const fallbackBaseMs = Math.max(2600, Math.round(10500 / Math.max(1, st.autoSpeed || 3)));
    const targetBrushMs = Math.round((st.voiceEnabled ? voicePacedMs : fallbackBaseMs) * speedFactor);
    let accumBrushMs = 0;
    let lastRafTime = performance.now();

    const finishBrush = () => {
      autoRafId = null;
      if (!isRunningAuto || !ctx.isPlaying()) return;
      ASKKids.cursor.hide();
      if (!completedKeys.has(reg.key)) {
        completedKeys.add(reg.key);
        spawnEmojiReward(reg, { gentle: ASKKids.timeline.isCleanCaptureActive() });
        if (ASKKids.cursor.getStyle() === 'magic-wand') {
          const rcx = rect.left + (reg.centerX / paintCanvas.width) * rect.width;
          const rcy = rect.top + (reg.centerY / paintCanvas.height) * rect.height;
          ASKKids.cursor.burstMagicSparkles(rcx, rcy, st.activeColor, 16);
        }
      }
      Promise.resolve(speechPromise).then((spokenFinal) => {
        if (!isRunningAuto || !ctx.isPlaying()) return;
        ASKKids.timeline.finishEntry(timelineEntry,
          typeof spokenFinal === 'string' && spokenFinal ? { spokenScript: spokenFinal } : {}
        );
        autoColorIndex = (autoColorIndex + 1) % core.ALL_COLORS.length;
        const groups = getSequenceGroups();
        const isVeryLastItem = st.groupIndex >= groups.length - 1 && regionIdx >= st.charRegions.length - 1;
        const tailDelayMs = isVeryLastItem ? 140 : (ASKKids.timeline.isCleanCaptureActive() ? 220 : 420);
        autoTimer = setTimeout(() => runAutoStep(regionIdx + 1, ctx), tailDelayMs);
      });
    };

    if (!totalSegs) { finishBrush(); return; }

    const animateBrush = (now) => {
      if (!isRunningAuto || !ctx.isPlaying()) { autoRafId = null; return; }
      const dt = Math.min(40, Math.max(8, now - lastRafTime));
      lastRafTime = now;
      accumBrushMs += dt;
      const progress = Math.min(1, accumBrushMs / targetBrushMs);
      const targetIdx = Math.min(totalSegs, Math.max(segIdx + 1, Math.floor(progress * totalSegs)));
      while (segIdx < targetIdx) {
        const seg = segments[segIdx];
        drawSegment(seg.p1, seg.p2);
        const cx = rect.left + (seg.p2.x / paintCanvas.width) * rect.width;
        const cy = rect.top + (seg.p2.y / paintCanvas.height) * rect.height;
        ASKKids.cursor.moveTo(cx, cy);
        segIdx++;
      }
      if (segIdx >= totalSegs) { finishBrush(); return; }
      autoRafId = requestAnimationFrame(animateBrush);
    };
    autoRafId = requestAnimationFrame(animateBrush);
  }

  function step(delta) {
    const st = ASKKids.state;
    st.customTop = '';
    st.customBottom = '';
    const topInp = document.getElementById('custom-top-input');
    const botInp = document.getElementById('custom-bottom-input');
    if (topInp) topInp.value = '';
    if (botInp) botInp.value = '';
    const groups = getSequenceGroups();
    st.groupIndex = (st.groupIndex + delta + groups.length) % groups.length;
    resetCanvasState();
    renderLetterLayers();
  }

  function getPreflightItems(tokensOverride = null) {
    const queue = Array.isArray(tokensOverride) && tokensOverride.length
      ? tokensOverride
      : getSequenceGroups().flat();
    return queue.map((rawTok) => {
      const tok = String(rawTok || '').toUpperCase();
      const basePhrase = getItemPhrase(tok);
      return {
        token: tok,
        displayLabel: getDisplayLabel(tok),
        basePhrase,
        spokenScript: formatPhraseWithSpelling(tok, basePhrase),
        assetSpec: resolveAssetSpec(tok),
        requiresAsset: true
      };
    });
  }

  function autoFix() {
    let fixed = 0;
    const st = ASKKids.state;
    if (core.FORBIDDEN_ASSET_MAP.N.includes(st.charEmojis.N) || !st.charEmojis.N) {
      st.charEmojis.N = core.DEFAULT_CHAR_EMOJIS.N; fixed++;
    }
    if (core.FORBIDDEN_ASSET_MAP.X.includes(st.charEmojis.X) || !st.charEmojis.X) {
      st.charEmojis.X = core.DEFAULT_CHAR_EMOJIS.X; fixed++;
    }
    for (const [k, rule] of Object.entries(core.TTS_PRONUNCIATION_DICT)) {
      if (st.charPhrases[k] && rule.forbiddenPatterns) {
        if (rule.forbiddenPatterns.some((pat) => pat.test(st.charPhrases[k]))) {
          st.charPhrases[k] = core.DEFAULT_CHAR_PHRASES[k] || rule.spoken; fixed++;
        }
      }
    }
    Object.keys(st.charPhrases).forEach((k) => {
      const cleaned = core.sanitizeTtsText(st.charPhrases[k], k);
      if (cleaned !== st.charPhrases[k]) { st.charPhrases[k] = cleaned; fixed++; }
    });
    return fixed;
  }

  const activity = {
    id: 'coloring',
    label: 'Coloring & Spelling',
    mount() {
      ensureRefs();
      bindEvents();
      if (canvasStack) canvasStack.classList.remove('hidden');
      if (calloutHudDock) calloutHudDock.classList.remove('hidden');
      resizeCanvases(false);
    },
    unmount() {
      stopAuto();
      if (canvasStack) canvasStack.classList.add('hidden');
      if (calloutHudDock) calloutHudDock.classList.add('hidden');
    },
    render() {
      resizeCanvases(false);
    },
    clear() {
      resetCanvasState();
    },
    step,
    onResize() {
      resizeCanvases(true);
    },
    getPreflightItems,
    autoFix,
    startAuto(ctx) {
      stopAuto();
      isRunningAuto = true;
      autoColorIndex = 0;
      resetCanvasState();
      resizeCanvases(false);
      runAutoStep(0, ctx);
    },
    stopAuto,
    // Expose internal helpers for legacy record_coloring_video.py compatibility
    helpers: {
      getSequenceGroups,
      getItemPhrase,
      getItemEmoji,
      getDisplayLabel,
      resolveAssetSpec,
      formatPhraseWithSpelling,
      resetCanvasState,
      renderLetterLayers,
      resizeCanvases,
      repositionEmojiRewards,
      repositionSpellingBadges
    }
  };

  function stopAuto() {
    isRunningAuto = false;
    clearTimeout(autoTimer);
    if (autoRafId !== null) { cancelAnimationFrame(autoRafId); autoRafId = null; }
  }

  ASKKids.registerActivity(activity);
})(window);
