/* ASK Kids Learning Studio — Activity 2: Match the Pairs
 * Two uncluttered columns (3 pairs per screen for crisp 16:9 and 9:16 Shorts framing).
 * Presets: Letter->Emoji, Number->Stars, Animal->Shadow, Color->Splash, Baby->Parent.
 * Auto-play: Announce prompt -> highlight left -> Think Time ring -> cursor draws
 * smooth color-coded Bezier line -> chime + confetti pop!
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const core = ASKKids.core;

  let rootEl = null;
  let svgOverlay = null;
  let fxLayer = null;
  let roundIndex = 0;
  let rightOrder = [];
  let matchedIds = new Set();
  let selectedLeftId = null;
  let isRunningAuto = false;
  let autoCancelled = false;

  function getPreset() {
    const presets = ASKKids.QUESTION_BANKS.MATCH_PAIRS_PRESETS;
    const key = (ASKKids.state && ASKKids.state.matchPreset) || 'letter-emoji';
    return presets[key] || presets['letter-emoji'];
  }

  function getRounds() {
    return getPreset().rounds || [];
  }

  function getCurrentPairs() {
    const rounds = getRounds();
    if (!rounds.length) return [];
    roundIndex = ((roundIndex % rounds.length) + rounds.length) % rounds.length;
    return rounds[roundIndex];
  }

  // Deterministic friendly shuffle so right column isn't always identical row-for-row
  function computeRightOrder(pairs) {
    if (pairs.length <= 1) return pairs.slice();
    const arr = pairs.slice();
    const shift = (roundIndex % (arr.length - 1)) + 1;
    return arr.map((_, i) => arr[(i + shift) % arr.length]);
  }

  function renderTileContent(item, side) {
    if (side === 'left') {
      if (item.leftType === 'text') {
        return `<span class="mp-glyph-text" style="color:${core.escapeHtml(item.color || '#0F172A')}">${core.escapeHtml(item.left)}</span>`;
      }
      if (item.leftType === 'word') {
        return `<span class="mp-word-text" style="color:${core.escapeHtml(item.color || '#0F172A')}">${core.escapeHtml(item.left)}</span>`;
      }
      const spec = core.resolveRawAssetSpec(item.left, item.leftLabel);
      return `<div class="mp-icon-wrap">${core.renderAssetMarkup(spec)}</div>`;
    }

    // Right side
    if (item.rightCount) {
      const icons = Array.from({ length: item.rightCount }, () =>
        `<span class="mp-count-star">${core.escapeHtml(item.rightIcon || '⭐')}</span>`
      ).join('');
      return `<div class="mp-star-grid count-${Math.min(6, item.rightCount)}">${icons}</div>`;
    }
    const spec = core.resolveRawAssetSpec(item.right, item.rightLabel);
    const shadowClass = item.rightShadow ? 'is-shadow' : '';
    return `<div class="mp-icon-wrap ${shadowClass}">${core.renderAssetMarkup(spec)}</div>`;
  }

  function buildMarkup() {
    const preset = getPreset();
    const pairs = getCurrentPairs();
    rightOrder = computeRightOrder(pairs);
    matchedIds.clear();
    selectedLeftId = null;

    const leftCards = pairs.map((p) => `
      <button type="button" class="mp-card mp-left-card" data-pair-id="${core.escapeHtml(p.id)}" data-side="left" style="--pair-color:${core.escapeHtml(p.color || '#3B82F6')}">
        <span class="mp-think-ring" aria-hidden="true">
          <svg viewBox="0 0 64 64"><circle class="ring-track" cx="32" cy="32" r="27"/><circle class="ring-prog" cx="32" cy="32" r="27"/></svg>
        </span>
        ${renderTileContent(p, 'left')}
        <span class="mp-dot mp-dot-right" aria-hidden="true"></span>
      </button>
    `).join('');

    const rightCards = rightOrder.map((p) => `
      <button type="button" class="mp-card mp-right-card" data-pair-id="${core.escapeHtml(p.id)}" data-side="right" style="--pair-color:${core.escapeHtml(p.color || '#3B82F6')}">
        <span class="mp-dot mp-dot-left" aria-hidden="true"></span>
        ${renderTileContent(p, 'right')}
      </button>
    `).join('');

    rootEl.innerHTML = `
      <div class="activity-frame mp-frame">
        <div class="activity-prompt-bar">
          <span class="activity-badge">Match the Pairs • ${core.escapeHtml(preset.label)}</span>
          <h2 class="activity-prompt-text" id="mp-prompt-text">${core.escapeHtml(preset.prompt)}</h2>
        </div>
        <div class="mp-board" id="mp-board">
          <svg class="activity-svg-overlay" id="mp-svg-overlay" aria-hidden="true"></svg>
          <div class="mp-col mp-col-left">${leftCards}</div>
          <div class="mp-col mp-col-right">${rightCards}</div>
          <div class="fx-layer" id="mp-fx-layer"></div>
        </div>
      </div>
    `;

    svgOverlay = rootEl.querySelector('#mp-svg-overlay');
    fxLayer = rootEl.querySelector('#mp-fx-layer');
    syncSvgSize();
    bindCardInteractions();
  }

  function syncSvgSize() {
    if (!svgOverlay) return;
    const board = rootEl.querySelector('#mp-board');
    if (!board) return;
    const r = board.getBoundingClientRect();
    svgOverlay.setAttribute('viewBox', `0 0 ${Math.max(1, r.width)} ${Math.max(1, r.height)}`);
    svgOverlay.setAttribute('width', String(Math.max(1, Math.round(r.width))));
    svgOverlay.setAttribute('height', String(Math.max(1, Math.round(r.height))));
  }

  function getDotCenter(cardEl, dotSelector) {
    const board = rootEl.querySelector('#mp-board');
    const dot = cardEl.querySelector(dotSelector) || cardEl;
    const dr = dot.getBoundingClientRect();
    const br = board.getBoundingClientRect();
    return {
      x: dr.left - br.left + dr.width / 2,
      y: dr.top - br.top + dr.height / 2,
      clientX: dr.left + dr.width / 2,
      clientY: dr.top + dr.height / 2
    };
  }

  function createBezierPathEl(colorHex) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', colorHex || '#3B82F6');
    path.setAttribute('stroke-width', '10');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.style.filter = 'drop-shadow(0 4px 6px rgba(15,23,42,0.16))';
    svgOverlay.appendChild(path);
    return path;
  }

  function setPathCurve(pathEl, p0, p1, p2, p3) {
    pathEl.setAttribute('d', `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`);
  }

  function drawStaticMatchedLines() {
    if (!svgOverlay) return;
    svgOverlay.innerHTML = '';
    const pairs = getCurrentPairs();
    pairs.forEach((p) => {
      if (!matchedIds.has(p.id)) return;
      const leftCard = rootEl.querySelector(`.mp-left-card[data-pair-id="${p.id}"]`);
      const rightCard = rootEl.querySelector(`.mp-right-card[data-pair-id="${p.id}"]`);
      if (!leftCard || !rightCard) return;
      const a = getDotCenter(leftCard, '.mp-dot-right');
      const b = getDotCenter(rightCard, '.mp-dot-left');
      const curve = ASKKids.cursor.makeAutoCurvePoints(a, b, 34);
      const pathEl = createBezierPathEl(p.color);
      setPathCurve(pathEl, curve.p0, curve.p1, curve.p2, curve.p3);
    });
  }

  async function animateMatchConnection(pair) {
    const leftCard = rootEl.querySelector(`.mp-left-card[data-pair-id="${pair.id}"]`);
    const rightCard = rootEl.querySelector(`.mp-right-card[data-pair-id="${pair.id}"]`);
    if (!leftCard || !rightCard) return;

    syncSvgSize();
    const a = getDotCenter(leftCard, '.mp-dot-right');
    const b = getDotCenter(rightCard, '.mp-dot-left');
    const boardRect = rootEl.querySelector('#mp-board').getBoundingClientRect();

    // Update cursor color dynamically to match this pair's line color!
    ASKKids.cursor.setColor(pair.color || '#3B82F6');
    if (ASKKids.selectColorHex) ASKKids.selectColorHex(pair.color || '#3B82F6', pair.leftLabel);

    const curve = ASKKids.cursor.makeAutoCurvePoints(
      { x: a.clientX, y: a.clientY },
      { x: b.clientX, y: b.clientY },
      44
    );

    const pathEl = createBezierPathEl(pair.color || '#3B82F6');
    let dStr = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)}`;
    pathEl.setAttribute('d', dStr);

    const speedFactor = Math.max(0.65, Math.min(1.4, 3 / Math.max(1, ASKKids.state.autoSpeed || 3)));
    await ASKKids.cursor.animateAlongBezier(
      curve.p0, curve.p1, curve.p2, curve.p3,
      Math.round(820 * speedFactor),
      {
        sparkleAtEnd: true,
        colorHex: pair.color,
        onPoint(pt) {
          const lx = pt.x - boardRect.left;
          const ly = pt.y - boardRect.top;
          dStr += ` L ${lx.toFixed(1)} ${ly.toFixed(1)}`;
          pathEl.setAttribute('d', dStr);
        }
      }
    );

    matchedIds.add(pair.id);
    leftCard.classList.remove('is-active', 'is-thinking');
    leftCard.classList.add('is-matched');
    rightCard.classList.add('is-matched');
    core.playChime('match');
    core.burstConfetti(b.x, b.y, fxLayer, pair.color || '#FACC15', 20);
    ASKKids.cursor.burstMagicSparkles(b.clientX, b.clientY, pair.color || '#FACC15', 16);
  }

  function runThinkRing(leftCard, thinkMs) {
    if (thinkMs <= 40) return Promise.resolve();
    const ring = leftCard.querySelector('.ring-prog');
    if (ring) {
      const circ = 2 * Math.PI * 27;
      ring.style.transition = 'none';
      ring.style.strokeDasharray = `${circ}`;
      ring.style.strokeDashoffset = `${circ}`;
      void ring.getBoundingClientRect();
      ring.style.transition = `stroke-dashoffset ${thinkMs}ms linear`;
      ring.style.strokeDashoffset = '0';
    }
    leftCard.classList.add('is-thinking');
    return core.delay(thinkMs);
  }

  function bindCardInteractions() {
    rootEl.querySelectorAll('.mp-card').forEach((card) => {
      card.addEventListener('mouseenter', () => {
        if (!isRunningAuto && ASKKids.cursor.getStyle() !== 'hide') {
          card.classList.add('is-hover');
        }
      });
      card.addEventListener('mouseleave', () => card.classList.remove('is-hover'));
      card.addEventListener('click', async () => {
        if (isRunningAuto) return;
        const pairId = card.getAttribute('data-pair-id');
        const side = card.getAttribute('data-side');
        if (matchedIds.has(pairId)) return;

        if (side === 'left') {
          rootEl.querySelectorAll('.mp-left-card').forEach((c) => c.classList.remove('is-active'));
          selectedLeftId = pairId;
          card.classList.add('is-active');
          const pair = getCurrentPairs().find((p) => p.id === pairId);
          if (pair) {
            ASKKids.cursor.setColor(pair.color);
            core.playChime('pop');
            core.speak(pair.leftLabel);
          }
          return;
        }

        if (!selectedLeftId) return;
        if (selectedLeftId === pairId) {
          const pair = getCurrentPairs().find((p) => p.id === pairId);
          selectedLeftId = null;
          if (pair) {
            await animateMatchConnection(pair);
            await core.speakAsync(pair.speech);
            if (matchedIds.size === getCurrentPairs().length) {
              core.playChime('complete');
            }
          }
        } else {
          card.classList.add('is-wrong');
          core.playChime('wrong');
          setTimeout(() => card.classList.remove('is-wrong'), 450);
        }
      });
    });

    const board = rootEl.querySelector('#mp-board');
    if (board) {
      board.addEventListener('mousemove', (ev) => {
        if (!isRunningAuto) ASKKids.cursor.moveTo(ev.clientX, ev.clientY);
      });
      board.addEventListener('mouseleave', () => {
        if (!isRunningAuto) ASKKids.cursor.hide();
      });
    }
  }

  async function runAutoRounds(ctx) {
    const preset = getPreset();
    const rounds = getRounds();
    const thinkMs = Math.round(Math.max(0, Number(ASKKids.state.thinkTimeSec ?? 1.5)) * 1000);

    for (let r = roundIndex; r < rounds.length; r++) {
      if (autoCancelled || !ctx.isPlaying()) return;
      roundIndex = r;
      buildMarkup();
      await core.delay(220);

      if (r === 0 || rounds.length > 1) {
        await core.speakAsync(preset.prompt);
      }
      if (autoCancelled || !ctx.isPlaying()) return;

      const pairs = getCurrentPairs();
      for (let i = 0; i < pairs.length; i++) {
        if (autoCancelled || !ctx.isPlaying()) return;
        const pair = pairs[i];
        const leftCard = rootEl.querySelector(`.mp-left-card[data-pair-id="${pair.id}"]`);
        if (!leftCard) continue;

        const spec = pair.right
          ? core.resolveRawAssetSpec(pair.right, pair.rightLabel)
          : core.resolveRawAssetSpec(pair.rightIcon || '⭐', pair.rightLabel);

        const entry = ASKKids.timeline.logEntry({
          activity: 'match-pairs',
          preset: preset.id,
          token: String(pair.leftLabel || pair.id),
          displayLabel: `${pair.leftLabel} → ${pair.rightLabel}`,
          spokenScript: core.sanitizeTtsText(pair.speech, pair.leftLabel),
          colorName: pair.color,
          colorHex: pair.color,
          assetId: spec.id,
          assetType: spec.type,
          assetVerified: spec.type !== 'missing'
        });

        leftCard.classList.add('is-active');
        const lc = getDotCenter(leftCard, '.mp-dot-right');
        ASKKids.cursor.setColor(pair.color || '#3B82F6');
        ASKKids.cursor.moveTo(lc.clientX, lc.clientY, { silentFx: true });

        await runThinkRing(leftCard, thinkMs);
        if (autoCancelled || !ctx.isPlaying()) return;

        await animateMatchConnection(pair);
        if (autoCancelled || !ctx.isPlaying()) return;

        await core.speakAsync(pair.speech);
        ASKKids.timeline.finishEntry(entry);

        const isLastOverall = r >= rounds.length - 1 && i >= pairs.length - 1;
        await core.delay(isLastOverall ? 140 : 320);
      }

      if (r < rounds.length - 1) {
        core.playChime('complete');
        await core.delay(ASKKids.timeline.isCleanCaptureActive() ? 240 : 520);
      }
    }

    ASKKids.timeline.markRunEnd();
    ASKKids.cursor.hide();
    isRunningAuto = false;
    ctx.onComplete();
  }

  const activity = {
    id: 'match-pairs',
    label: 'Match the Pairs',
    mount(stageEl) {
      rootEl = stageEl;
      rootEl.classList.remove('hidden');
      buildMarkup();
    },
    unmount() {
      stopAuto();
      if (rootEl) { rootEl.innerHTML = ''; rootEl.classList.add('hidden'); }
    },
    render() {
      if (rootEl) buildMarkup();
    },
    clear() {
      if (rootEl) buildMarkup();
    },
    step(delta) {
      const rounds = getRounds();
      if (!rounds.length) return;
      roundIndex = (roundIndex + delta + rounds.length) % rounds.length;
      buildMarkup();
    },
    onResize() {
      syncSvgSize();
      drawStaticMatchedLines();
    },
    getPreflightItems() {
      const preset = getPreset();
      const all = [];
      (preset.rounds || []).forEach((pairs) => {
        pairs.forEach((p) => {
          const assetRaw = p.right || p.rightIcon || '⭐';
          all.push({
            token: String(p.leftLabel || p.id).toUpperCase(),
            displayLabel: `${p.leftLabel} → ${p.rightLabel}`,
            spokenScript: p.speech,
            assetSpec: core.resolveRawAssetSpec(assetRaw, p.rightLabel),
            requiresAsset: true
          });
        });
      });
      return all;
    },
    startAuto(ctx) {
      stopAuto();
      isRunningAuto = true;
      autoCancelled = false;
      roundIndex = 0;
      runAutoRounds(ctx);
    },
    stopAuto
  };

  function stopAuto() {
    autoCancelled = true;
    isRunningAuto = false;
    ASKKids.cursor.cancelAnimation();
  }

  ASKKids.registerActivity(activity);
})(window);
