/* ASK Kids Learning Studio — Activity 5: Count & Match
 * Cluster of 1-10 crisp icons on the left + 3 big number choices on the right.
 * Auto-play: Bounce & highlight each icon one by one while TTS counts aloud ("1, 2, 3..."),
 * optional Think Time pause, then cursor draws a smooth Bezier line to the correct number!
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const core = ASKKids.core;

  let rootEl = null;
  let svgOverlay = null;
  let fxLayer = null;
  let roundIndex = 0;
  let solved = false;
  let isRunningAuto = false;
  let autoCancelled = false;

  function getRounds() {
    return (ASKKids.QUESTION_BANKS && ASKKids.QUESTION_BANKS.COUNT_MATCH_BANK) || [];
  }

  function getCurrentRound() {
    const rounds = getRounds();
    if (!rounds.length) return null;
    roundIndex = ((roundIndex % rounds.length) + rounds.length) % rounds.length;
    return rounds[roundIndex];
  }

  function buildMarkup() {
    const round = getCurrentRound();
    if (!round) return;
    solved = false;
    const accent = round.accent || '#F59E0B';
    const spec = core.resolveRawAssetSpec(round.icon, round.itemName);

    const iconsHtml = Array.from({ length: round.count }, (_, idx) => `
      <div class="cnt-icon-item" data-count-idx="${idx}">
        <span class="cnt-icon-badge">${idx + 1}</span>
        <div class="cnt-icon-glyph">${core.renderAssetMarkup(spec)}</div>
      </div>
    `).join('');

    const choicesHtml = round.choices.map((n) => `
      <button type="button" class="cnt-choice-card" data-val="${n}" style="--cnt-accent:${core.escapeHtml(accent)}">
        <span class="mp-dot mp-dot-left" aria-hidden="true"></span>
        <span class="cnt-choice-num">${n}</span>
      </button>
    `).join('');

    const clusterCols = round.count <= 3 ? round.count : round.count <= 6 ? 3 : round.count <= 8 ? 4 : 5;

    rootEl.innerHTML = `
      <div class="activity-frame cnt-frame">
        <div class="activity-prompt-bar">
          <span class="activity-badge">Count &amp; Match • ${roundIndex + 1} / ${getRounds().length}</span>
          <h2 class="activity-prompt-text">How many ${core.escapeHtml(round.count === 1 ? round.itemSingular : round.itemName)}?</h2>
        </div>
        <div class="cnt-board" id="cnt-board">
          <svg class="activity-svg-overlay" id="cnt-svg-overlay" aria-hidden="true"></svg>
          <div class="cnt-cluster-panel" id="cnt-cluster-panel" style="--cnt-accent:${core.escapeHtml(accent)}">
            <div class="cnt-cluster-grid" style="--cnt-cols:${clusterCols}">${iconsHtml}</div>
            <span class="mp-dot mp-dot-right" id="cnt-anchor-dot" aria-hidden="true"></span>
          </div>
          <div class="cnt-choices-col">${choicesHtml}</div>
          <div class="fx-layer" id="cnt-fx-layer"></div>
        </div>
      </div>
    `;

    svgOverlay = rootEl.querySelector('#cnt-svg-overlay');
    fxLayer = rootEl.querySelector('#cnt-fx-layer');
    syncSvgSize();
    bindInteractions(round);
  }

  function syncSvgSize() {
    if (!svgOverlay) return;
    const board = rootEl.querySelector('#cnt-board');
    if (!board) return;
    const r = board.getBoundingClientRect();
    svgOverlay.setAttribute('viewBox', `0 0 ${Math.max(1, r.width)} ${Math.max(1, r.height)}`);
    svgOverlay.setAttribute('width', String(Math.max(1, Math.round(r.width))));
    svgOverlay.setAttribute('height', String(Math.max(1, Math.round(r.height))));
  }

  async function animateConnectToAnswer(round) {
    const board = rootEl.querySelector('#cnt-board');
    const anchorDot = rootEl.querySelector('#cnt-anchor-dot');
    const answerCard = rootEl.querySelector(`.cnt-choice-card[data-val="${round.count}"]`);
    if (!board || !anchorDot || !answerCard) return;

    syncSvgSize();
    const br = board.getBoundingClientRect();
    const ar = anchorDot.getBoundingClientRect();
    const cr = answerCard.querySelector('.mp-dot-left').getBoundingClientRect();
    const startPt = { x: ar.left + ar.width / 2, y: ar.top + ar.height / 2 };
    const endPt = { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2 };

    const accent = round.accent || '#F59E0B';
    ASKKids.cursor.setColor(accent);
    if (ASKKids.selectColorHex) ASKKids.selectColorHex(accent, String(round.count));

    const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathEl.setAttribute('fill', 'none');
    pathEl.setAttribute('stroke', accent);
    pathEl.setAttribute('stroke-width', '11');
    pathEl.setAttribute('stroke-linecap', 'round');
    pathEl.setAttribute('stroke-linejoin', 'round');
    pathEl.style.filter = 'drop-shadow(0 5px 8px rgba(15,23,42,0.18))';
    svgOverlay.innerHTML = '';
    svgOverlay.appendChild(pathEl);

    const curve = ASKKids.cursor.makeAutoCurvePoints(startPt, endPt, 42);
    let dStr = `M ${(startPt.x - br.left).toFixed(1)} ${(startPt.y - br.top).toFixed(1)}`;
    pathEl.setAttribute('d', dStr);

    await ASKKids.cursor.animateAlongBezier(curve.p0, curve.p1, curve.p2, curve.p3, 780, {
      sparkleAtEnd: true,
      colorHex: accent,
      onPoint(pt) {
        dStr += ` L ${(pt.x - br.left).toFixed(1)} ${(pt.y - br.top).toFixed(1)}`;
        pathEl.setAttribute('d', dStr);
      }
    });

    solved = true;
    answerCard.classList.add('is-matched');
    rootEl.querySelectorAll('.cnt-choice-card').forEach((c) => {
      if (c !== answerCard) c.classList.add('is-dimmed');
    });
    core.playChime('match');
    core.burstConfetti(endPt.x - br.left, endPt.y - br.top, fxLayer, accent, 22);
    ASKKids.cursor.burstMagicSparkles(endPt.x, endPt.y, accent, 18);
  }

  function bindInteractions(round) {
    const board = rootEl.querySelector('#cnt-board');
    if (board) {
      board.addEventListener('mousemove', (ev) => {
        if (!isRunningAuto) ASKKids.cursor.moveTo(ev.clientX, ev.clientY);
      });
      board.addEventListener('mouseleave', () => {
        if (!isRunningAuto) ASKKids.cursor.hide();
      });
    }
    rootEl.querySelectorAll('.cnt-choice-card').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (isRunningAuto || solved) return;
        const val = Number(btn.getAttribute('data-val'));
        if (val === round.count) {
          await animateConnectToAnswer(round);
          const noun = round.count === 1 ? round.itemSingular : round.itemName;
          await core.speakAsync(`${round.count} ${noun}!`, null, String(round.count));
        } else {
          btn.classList.add('is-wrong');
          core.playChime('wrong');
          setTimeout(() => btn.classList.remove('is-wrong'), 450);
        }
      });
    });
  }

  async function runAutoRounds(ctx) {
    const rounds = getRounds();
    const thinkMs = Math.round(Math.max(0, Number(ASKKids.state.thinkTimeSec ?? 1.5)) * 1000);

    for (let r = roundIndex; r < rounds.length; r++) {
      if (autoCancelled || !ctx.isPlaying()) return;
      roundIndex = r;
      buildMarkup();
      const round = getCurrentRound();
      const spec = core.resolveRawAssetSpec(round.icon, round.itemName);
      const noun = round.count === 1 ? round.itemSingular : round.itemName;
      const countSequence = Array.from({ length: round.count }, (_, i) => i + 1).join(', ');

      const entry = ASKKids.timeline.logEntry({
        activity: 'count-match',
        token: String(round.count),
        displayLabel: `${round.count} ${noun}`,
        spokenScript: core.sanitizeTtsText(`Let's count! ${countSequence}. ${round.count} ${noun}!`, String(round.count)),
        colorHex: round.accent,
        assetId: spec.id,
        assetType: spec.type,
        assetVerified: spec.type !== 'missing'
      });

      await core.delay(220);
      await core.speakAsync(`Let's count the ${noun}!`);
      if (autoCancelled || !ctx.isPlaying()) return;

      // Highlight & bounce each icon one by one while counting aloud
      const iconEls = Array.from(rootEl.querySelectorAll('.cnt-icon-item'));
      ASKKids.cursor.setColor(round.accent || '#F59E0B');
      for (let i = 0; i < iconEls.length; i++) {
        if (autoCancelled || !ctx.isPlaying()) return;
        const el = iconEls[i];
        const er = el.getBoundingClientRect();
        ASKKids.cursor.moveTo(er.left + er.width / 2, er.top + er.height / 2, { silentFx: false });
        el.classList.add('is-counted');
        core.playChime('count');
        await core.speakAsync(String(i + 1), null, String(i + 1), { rate: 0.92, maxWaitMs: 1400 });
        await core.delay(140);
      }

      if (autoCancelled || !ctx.isPlaying()) return;
      if (thinkMs > 60) {
        await core.delay(Math.min(thinkMs, 1800));
      }
      if (autoCancelled || !ctx.isPlaying()) return;

      await animateConnectToAnswer(round);
      if (autoCancelled || !ctx.isPlaying()) return;

      await core.speakAsync(`${round.count} ${noun}!`, null, String(round.count));
      ASKKids.timeline.finishEntry(entry);

      const isLast = r >= rounds.length - 1;
      await core.delay(isLast ? 140 : 480);
    }

    ASKKids.timeline.markRunEnd();
    ASKKids.cursor.hide();
    isRunningAuto = false;
    ctx.onComplete();
  }

  const activity = {
    id: 'count-match',
    label: 'Count & Match',
    mount(stageEl) {
      rootEl = stageEl;
      rootEl.classList.remove('hidden');
      buildMarkup();
    },
    unmount() {
      stopAuto();
      if (rootEl) { rootEl.innerHTML = ''; rootEl.classList.add('hidden'); }
    },
    render() { if (rootEl) buildMarkup(); },
    clear() { if (rootEl) buildMarkup(); },
    step(delta) {
      const rounds = getRounds();
      if (!rounds.length) return;
      roundIndex = (roundIndex + delta + rounds.length) % rounds.length;
      buildMarkup();
    },
    onResize() {
      syncSvgSize();
      if (solved) {
        const round = getCurrentRound();
        if (round) animateConnectToAnswer(round);
      }
    },
    getPreflightItems() {
      return getRounds().map((r) => {
        const noun = r.count === 1 ? r.itemSingular : r.itemName;
        return {
          token: String(r.count),
          displayLabel: `${r.count} ${noun}`,
          spokenScript: `${r.count} ${noun}!`,
          assetRaw: r.icon,
          requiresAsset: true
        };
      });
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
