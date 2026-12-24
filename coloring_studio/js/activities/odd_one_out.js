/* ASK Kids Learning Studio — Activity 3: Find the Odd One Out
 * 2x2 grid (3 matching items, 1 odd item).
 * Auto-play: Ask "Which one is different?" -> visual countdown bar (adjustable Think Time)
 * -> cursor draws a bold organic circle around the odd item -> announce why + confetti!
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
    return (ASKKids.QUESTION_BANKS && ASKKids.QUESTION_BANKS.ODD_ONE_OUT_BANK) || [];
  }

  function getCurrentRound() {
    const rounds = getRounds();
    if (!rounds.length) return null;
    roundIndex = ((roundIndex % rounds.length) + rounds.length) % rounds.length;
    return rounds[roundIndex];
  }

  function renderItemContent(it) {
    if (it.text) {
      return `<span class="ooo-text-glyph" style="color:${core.escapeHtml(it.color || '#0F172A')}">${core.escapeHtml(it.text)}</span>`;
    }
    const spec = core.resolveRawAssetSpec(it.asset, it.label);
    return `<div class="ooo-icon-wrap">${core.renderAssetMarkup(spec)}</div>`;
  }

  function buildMarkup() {
    const round = getCurrentRound();
    if (!round) return;
    solved = false;

    const tiles = round.items.map((it, idx) => `
      <button type="button" class="ooo-card" data-idx="${idx}" data-odd="${it.isOdd ? '1' : '0'}">
        ${renderItemContent(it)}
        <span class="ooo-label">${core.escapeHtml(it.label)}</span>
      </button>
    `).join('');

    rootEl.innerHTML = `
      <div class="activity-frame ooo-frame">
        <div class="activity-prompt-bar">
          <span class="activity-badge">Odd One Out • ${roundIndex + 1} / ${getRounds().length}</span>
          <h2 class="activity-prompt-text">${core.escapeHtml(round.prompt)}</h2>
        </div>
        <div class="think-bar-wrap" aria-hidden="true">
          <div class="think-bar-fill" id="ooo-think-bar"></div>
        </div>
        <div class="ooo-stage" id="ooo-stage">
          <svg class="activity-svg-overlay" id="ooo-svg-overlay" aria-hidden="true"></svg>
          <div class="ooo-grid">${tiles}</div>
          <div class="fx-layer" id="ooo-fx-layer"></div>
        </div>
        <div class="ooo-answer-banner" id="ooo-answer-banner"></div>
      </div>
    `;

    svgOverlay = rootEl.querySelector('#ooo-svg-overlay');
    fxLayer = rootEl.querySelector('#ooo-fx-layer');
    syncSvgSize();
    bindInteractions(round);
  }

  function syncSvgSize() {
    if (!svgOverlay) return;
    const stage = rootEl.querySelector('#ooo-stage');
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    svgOverlay.setAttribute('viewBox', `0 0 ${Math.max(1, r.width)} ${Math.max(1, r.height)}`);
    svgOverlay.setAttribute('width', String(Math.max(1, Math.round(r.width))));
    svgOverlay.setAttribute('height', String(Math.max(1, Math.round(r.height))));
  }

  async function revealOddItem(round) {
    if (!round) return;
    const oddIdx = round.items.findIndex((it) => it.isOdd);
    const oddCard = rootEl.querySelector(`.ooo-card[data-idx="${oddIdx}"]`);
    if (!oddCard) return;

    syncSvgSize();
    const stage = rootEl.querySelector('#ooo-stage');
    const sr = stage.getBoundingClientRect();
    const cr = oddCard.getBoundingClientRect();
    const cx = cr.left + cr.width / 2;
    const cy = cr.top + cr.height / 2;
    const rx = cr.width * 0.52;
    const ry = cr.height * 0.52;

    const accent = round.accent || '#EF4444';
    ASKKids.cursor.setColor(accent);
    if (ASKKids.selectColorHex) ASKKids.selectColorHex(accent, round.items[oddIdx].label);

    const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathEl.setAttribute('fill', 'none');
    pathEl.setAttribute('stroke', accent);
    pathEl.setAttribute('stroke-width', '12');
    pathEl.setAttribute('stroke-linecap', 'round');
    pathEl.setAttribute('stroke-linejoin', 'round');
    pathEl.style.filter = 'drop-shadow(0 6px 10px rgba(15,23,42,0.18))';
    svgOverlay.innerHTML = '';
    svgOverlay.appendChild(pathEl);

    let dStr = '';
    await ASKKids.cursor.animateCircle(cx, cy, rx, ry, 860, {
      sparkleAtEnd: true,
      colorHex: accent,
      onPoint(pt) {
        const lx = pt.x - sr.left;
        const ly = pt.y - sr.top;
        dStr += dStr ? ` L ${lx.toFixed(1)} ${ly.toFixed(1)}` : `M ${lx.toFixed(1)} ${ly.toFixed(1)}`;
        pathEl.setAttribute('d', dStr);
      }
    });

    solved = true;
    oddCard.classList.add('is-odd-revealed');
    rootEl.querySelectorAll('.ooo-card').forEach((c) => {
      if (c !== oddCard) c.classList.add('is-dimmed');
    });
    const banner = rootEl.querySelector('#ooo-answer-banner');
    if (banner) {
      banner.textContent = round.explanation;
      banner.style.setProperty('--ans-accent', accent);
      banner.classList.add('is-visible');
    }
    core.playChime('match');
    core.burstConfetti(cx - sr.left, cy - sr.top, fxLayer, accent, 22);
    ASKKids.cursor.burstMagicSparkles(cx, cy, accent, 18);
  }

  function bindInteractions(round) {
    const stage = rootEl.querySelector('#ooo-stage');
    if (stage) {
      stage.addEventListener('mousemove', (ev) => {
        if (!isRunningAuto) ASKKids.cursor.moveTo(ev.clientX, ev.clientY);
      });
      stage.addEventListener('mouseleave', () => {
        if (!isRunningAuto) ASKKids.cursor.hide();
      });
    }
    rootEl.querySelectorAll('.ooo-card').forEach((card) => {
      card.addEventListener('click', async () => {
        if (isRunningAuto || solved) return;
        const isOdd = card.getAttribute('data-odd') === '1';
        if (isOdd) {
          await revealOddItem(round);
          await core.speakAsync(round.explanation);
        } else {
          card.classList.add('is-wrong');
          core.playChime('wrong');
          setTimeout(() => card.classList.remove('is-wrong'), 450);
        }
      });
    });
  }

  async function runCountdownBar(ms) {
    const bar = rootEl.querySelector('#ooo-think-bar');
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
    // Default odd-one-out think time respects slider (when set to 1.5s default, give kids at least slider value)
    const thinkMs = Math.round(Math.max(0, Number(ASKKids.state.thinkTimeSec ?? 2.5)) * 1000);

    for (let r = roundIndex; r < rounds.length; r++) {
      if (autoCancelled || !ctx.isPlaying()) return;
      roundIndex = r;
      buildMarkup();
      const round = getCurrentRound();
      const oddItem = round.items.find((it) => it.isOdd) || round.items[0];
      const spec = oddItem.asset
        ? core.resolveRawAssetSpec(oddItem.asset, oddItem.label)
        : { id: `text:${oddItem.text}`, type: 'text', value: oddItem.text, label: oddItem.label, raw: oddItem.text };

      const entry = ASKKids.timeline.logEntry({
        activity: 'odd-one-out',
        token: oddItem.label.toUpperCase(),
        displayLabel: `${round.title} → ${oddItem.label}`,
        spokenScript: core.sanitizeTtsText(`${round.prompt} ${round.explanation}`, oddItem.label),
        colorHex: round.accent,
        assetId: spec.id,
        assetType: spec.type,
        assetVerified: spec.type !== 'missing'
      });

      await core.delay(200);
      await core.speakAsync(round.prompt);
      if (autoCancelled || !ctx.isPlaying()) return;

      await runCountdownBar(thinkMs);
      if (autoCancelled || !ctx.isPlaying()) return;

      await revealOddItem(round);
      if (autoCancelled || !ctx.isPlaying()) return;

      await core.speakAsync(round.explanation);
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
    id: 'odd-one-out',
    label: 'Odd One Out',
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
        if (round) revealOddItem(round);
      }
    },
    getPreflightItems() {
      const out = [];
      getRounds().forEach((r) => {
        const odd = r.items.find((it) => it.isOdd) || r.items[0];
        r.items.forEach((it) => {
          out.push({
            token: it.label.toUpperCase(),
            displayLabel: `${r.title}: ${it.label}${it.isOdd ? ' (ODD)' : ''}`,
            spokenScript: it.isOdd ? r.explanation : `${it.label}`,
            assetRaw: it.asset || '',
            requiresAsset: Boolean(it.asset)
          });
        });
      });
      return out;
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
