/* ASK Kids Learning Studio — Activity 4: Missing Letter / Number
 * Displays a bold sequence row (e.g. A, B, __, D or 1, 2, __, 4).
 * Auto-play: Prompt TTS -> Think Time countdown bar -> cursor flies in along a
 * curved Bezier path and writes/fills the missing token with TTS announcement + confetti!
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const core = ASKKids.core;

  let rootEl = null;
  let fxLayer = null;
  let roundIndex = 0;
  let solved = false;
  let isRunningAuto = false;
  let autoCancelled = false;

  function getRounds() {
    return (ASKKids.QUESTION_BANKS && ASKKids.QUESTION_BANKS.MISSING_TOKEN_BANK) || [];
  }

  function getCurrentRound() {
    const rounds = getRounds();
    if (!rounds.length) return null;
    roundIndex = ((roundIndex % rounds.length) + rounds.length) % rounds.length;
    return rounds[roundIndex];
  }

  function buildChoices(round) {
    const ans = round.answer;
    if (/^\d+$/.test(ans)) {
      const n = Number(ans);
      const set = new Set([n]);
      if (n > 1) set.add(n - 1);
      set.add(n + 1);
      set.add(n + 2);
      return Array.from(set).slice(0, 3).sort((a, b) => a - b).map(String);
    }
    const code = ans.charCodeAt(0);
    const pool = [ans];
    if (code > 65) pool.push(String.fromCharCode(code - 1));
    if (code < 90) pool.push(String.fromCharCode(code + 1));
    if (pool.length < 3) pool.push(String.fromCharCode(code + 2));
    return Array.from(new Set(pool)).slice(0, 3).sort();
  }

  function buildMarkup() {
    const round = getCurrentRound();
    if (!round) return;
    solved = false;
    const accent = round.accent || '#3B82F6';
    const isABC = round.category === 'ABC';

    const slotsHtml = round.sequence.map((tok, idx) => {
      const isBlank = idx === round.missingIndex;
      if (isBlank) {
        return `
          <div class="miss-slot is-blank" id="miss-blank-slot" style="--miss-accent:${core.escapeHtml(accent)}">
            <span class="miss-qmark">?</span>
            <span class="miss-filled-text" id="miss-filled-text"></span>
          </div>`;
      }
      return `<div class="miss-slot is-given">${core.escapeHtml(tok)}</div>`;
    }).join('<span class="miss-comma" aria-hidden="true">,</span>');

    const choices = buildChoices(round);
    const choicesHtml = choices.map((ch) => `
      <button type="button" class="miss-choice-btn" data-choice="${core.escapeHtml(ch)}" style="--miss-accent:${core.escapeHtml(accent)}">
        ${core.escapeHtml(ch)}
      </button>
    `).join('');

    rootEl.innerHTML = `
      <div class="activity-frame miss-frame">
        <div class="activity-prompt-bar">
          <span class="activity-badge">Missing ${isABC ? 'Letter' : 'Number'} • ${roundIndex + 1} / ${getRounds().length}</span>
          <h2 class="activity-prompt-text">What ${isABC ? 'letter' : 'number'} is missing?</h2>
        </div>
        <div class="think-bar-wrap" aria-hidden="true">
          <div class="think-bar-fill" id="miss-think-bar"></div>
        </div>
        <div class="miss-stage" id="miss-stage">
          <div class="miss-row">${slotsHtml}</div>
          <div class="miss-choices">${choicesHtml}</div>
          <div class="fx-layer" id="miss-fx-layer"></div>
        </div>
      </div>
    `;

    fxLayer = rootEl.querySelector('#miss-fx-layer');
    bindInteractions(round);
  }

  async function animateFillAnswer(round) {
    const slot = rootEl.querySelector('#miss-blank-slot');
    const filled = rootEl.querySelector('#miss-filled-text');
    const choiceBtn = rootEl.querySelector(`.miss-choice-btn[data-choice="${round.answer}"]`);
    if (!slot || !filled) return;

    const accent = round.accent || '#3B82F6';
    ASKKids.cursor.setColor(accent);
    if (ASKKids.selectColorHex) ASKKids.selectColorHex(accent, round.answer);

    const sr = slot.getBoundingClientRect();
    const stageRect = rootEl.querySelector('#miss-stage').getBoundingClientRect();
    const targetPt = { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 };

    // Fly cursor in from the matching choice chip (or lower-right if not present) along a smooth Bezier curve
    let startPt = { x: targetPt.x + 180, y: targetPt.y + 180 };
    if (choiceBtn) {
      const cr = choiceBtn.getBoundingClientRect();
      startPt = { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2 };
      choiceBtn.classList.add('is-flying');
    }
    const curve = ASKKids.cursor.makeAutoCurvePoints(startPt, targetPt, 52);
    await ASKKids.cursor.animateAlongBezier(curve.p0, curve.p1, curve.p2, curve.p3, 680, {
      sparkleAtEnd: true,
      colorHex: accent
    });

    // Little writing wiggle gesture right inside the blank slot
    const penStart = { x: targetPt.x - 18, y: targetPt.y - 12 };
    const penEnd = { x: targetPt.x + 16, y: targetPt.y + 12 };
    await ASKKids.cursor.animateAlongBezier(
      penStart,
      { x: targetPt.x + 14, y: targetPt.y - 18 },
      { x: targetPt.x - 16, y: targetPt.y + 14 },
      penEnd,
      360,
      { sparkleAtEnd: true, colorHex: accent }
    );

    solved = true;
    slot.classList.remove('is-blank');
    slot.classList.add('is-solved');
    filled.textContent = round.answer;
    if (choiceBtn) {
      choiceBtn.classList.remove('is-flying');
      choiceBtn.classList.add('is-correct');
    }
    rootEl.querySelectorAll('.miss-choice-btn').forEach((b) => {
      if (b !== choiceBtn) b.classList.add('is-dimmed');
    });

    core.playChime('match');
    core.burstConfetti(targetPt.x - stageRect.left, targetPt.y - stageRect.top, fxLayer, accent, 20);
    ASKKids.cursor.burstMagicSparkles(targetPt.x, targetPt.y, accent, 16);
  }

  function bindInteractions(round) {
    const stage = rootEl.querySelector('#miss-stage');
    if (stage) {
      stage.addEventListener('mousemove', (ev) => {
        if (!isRunningAuto) ASKKids.cursor.moveTo(ev.clientX, ev.clientY);
      });
      stage.addEventListener('mouseleave', () => {
        if (!isRunningAuto) ASKKids.cursor.hide();
      });
    }
    rootEl.querySelectorAll('.miss-choice-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (isRunningAuto || solved) return;
        const val = btn.getAttribute('data-choice');
        if (val === round.answer) {
          await animateFillAnswer(round);
          await core.speakAsync(round.spokenAnswer, null, round.answer);
        } else {
          btn.classList.add('is-wrong');
          core.playChime('wrong');
          setTimeout(() => btn.classList.remove('is-wrong'), 450);
        }
      });
    });
  }

  async function runCountdownBar(ms) {
    const bar = rootEl.querySelector('#miss-think-bar');
    if (!bar) return;
    if (ms <= 40) { bar.style.width = '0%'; return; }
    bar.style.transition = 'none';
    bar.style.width = '100%';
    void bar.getBoundingClientRect();
    bar.style.transition = `width ${ms}ms linear`;
    bar.style.width = '0%';
    await core.delay(ms);
  }

  async function runAutoRounds(ctx) {
    const rounds = getRounds();
    const thinkMs = Math.round(Math.max(0, Number(ASKKids.state.thinkTimeSec ?? 2.0)) * 1000);

    for (let r = roundIndex; r < rounds.length; r++) {
      if (autoCancelled || !ctx.isPlaying()) return;
      roundIndex = r;
      buildMarkup();
      const round = getCurrentRound();

      const entry = ASKKids.timeline.logEntry({
        activity: 'missing-token',
        token: round.answer,
        displayLabel: round.sequence.map((t, i) => (i === round.missingIndex ? '__' : t)).join(', ') + ` → ${round.answer}`,
        spokenScript: core.sanitizeTtsText(`${round.spokenPrompt} ${round.spokenAnswer}`, round.answer),
        colorHex: round.accent,
        assetId: `text:${round.answer}`,
        assetType: 'text',
        assetVerified: true
      });

      await core.delay(200);
      await core.speakAsync(round.spokenPrompt, null, round.answer);
      if (autoCancelled || !ctx.isPlaying()) return;

      await runCountdownBar(thinkMs);
      if (autoCancelled || !ctx.isPlaying()) return;

      await animateFillAnswer(round);
      if (autoCancelled || !ctx.isPlaying()) return;

      await core.speakAsync(round.spokenAnswer, null, round.answer);
      ASKKids.timeline.finishEntry(entry);

      const isLast = r >= rounds.length - 1;
      await core.delay(isLast ? 140 : 460);
    }

    ASKKids.timeline.markRunEnd();
    ASKKids.cursor.hide();
    isRunningAuto = false;
    ctx.onComplete();
  }

  const activity = {
    id: 'missing-token',
    label: 'Missing Letter / Number',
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
    getPreflightItems() {
      return getRounds().map((r) => ({
        token: r.answer,
        displayLabel: r.sequence.map((t, i) => (i === r.missingIndex ? '__' : t)).join(', ') + ` → ${r.answer}`,
        spokenScript: `${r.spokenPrompt} ${r.spokenAnswer}`,
        requiresAsset: false
      }));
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
