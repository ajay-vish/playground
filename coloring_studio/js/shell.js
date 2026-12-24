/* ASK Kids Learning Studio — Shared Shell Controller
 * Owns global state, Mode Selector (5 activities), Settings bar, Clean Export Mode,
 * Cursor Style/Size/Calibration bindings, Think Time slider, Preflight modal,
 * Video Recording, URL flags, and legacy globals for record_coloring_video.py.
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const core = ASKKids.core;

  // Guard harmless ResizeObserver loop warnings
  global.addEventListener('error', (e) => {
    if (e.message && e.message.includes('ResizeObserver loop')) e.stopImmediatePropagation();
  });

  // Activity registry (must be initialized before activity scripts register themselves)
  const activities = (ASKKids.activities = ASKKids.activities || {});
  ASKKids.registerActivity = function (act) {
    if (!act || !act.id) return;
    activities[act.id] = act;
  };
  ASKKids.getActiveActivity = function () {
    return activities[state.activity] || activities.coloring || null;
  };

  // Load persisted settings (falling back cleanly to legacy coloring studio mappings)
  let saved = {};
  try {
    const raw = localStorage.getItem(core.SETTINGS_STORAGE_KEY) || localStorage.getItem(core.LEGACY_SETTINGS_KEY);
    if (raw) saved = JSON.parse(raw) || {};
  } catch (_) {}

  const charPhrases = Object.assign({}, core.DEFAULT_CHAR_PHRASES, saved.phrases || {});
  const charEmojis = Object.assign({}, core.DEFAULT_CHAR_EMOJIS, saved.emojis || {});
  if (core.FORBIDDEN_ASSET_MAP.N.includes(charEmojis.N)) charEmojis.N = core.DEFAULT_CHAR_EMOJIS.N;
  if (core.FORBIDDEN_ASSET_MAP.X.includes(charEmojis.X)) charEmojis.X = core.DEFAULT_CHAR_EMOJIS.X;

  const state = (ASKKids.state = {
    activity: 'coloring', // coloring | match-pairs | odd-one-out | missing-token | count-match
    mode: 'ABC',          // ABC | 123 | FRUITS (used by Coloring activity)
    matchPreset: 'letter-emoji',
    groupIndex: 0,
    batchSize: 3,
    numStart: 1,
    numEnd: 10,
    singleAfter: 10,
    customTop: '',
    customBottom: '',
    font: 'Nunito',
    borderStyle: 'solid',
    bgTheme: saved.bgTheme && core.BG_THEMES[saved.bgTheme] ? saved.bgTheme : 'sunny',
    bgPattern: saved.bgPattern && core.BG_PATTERNS[saved.bgPattern] ? saved.bgPattern : 'none',
    colorSetIndex: 0,
    activeColor: '#EF4444',
    activeColorName: 'Red',
    brushSize: 52,
    lockInside: true,
    isEraser: false,
    voiceEnabled: true,
    soundFxEnabled: true,
    spellEnabled: true,
    announceColor: true,
    traceBorderFirst: typeof saved.traceBorderFirst === 'boolean' ? saved.traceBorderFirst : true,
    shuffleColorsEnabled: typeof saved.shuffleColorsEnabled === 'boolean' ? saved.shuffleColorsEnabled : false,
    completionThreshold: typeof saved.threshold === 'number' ? saved.threshold : 0.6,
    autoSpeed: typeof saved.autoSpeed === 'number' ? saved.autoSpeed : 3,
    thinkTimeSec: typeof saved.thinkTimeSec === 'number' ? saved.thinkTimeSec : 1.5,
    cursorStyle: saved.cursorStyle || 'hand-marker', // marker | marker-color | hand-marker | crayon | magic-wand | hide
    cursorSize: saved.cursorSize || 'medium',        // small | medium | large
    christmasStopAfter: saved.christmasStopAfter && /^[A-Z]$/.test(saved.christmasStopAfter) ? saved.christmasStopAfter : 'Z',
    christmasAutoEnd: typeof saved.christmasAutoEnd === 'boolean' ? saved.christmasAutoEnd : true,
    christmasHoldSec: typeof saved.christmasHoldSec === 'number' ? Math.max(0.5, Math.min(1.5, saved.christmasHoldSec)) : 1.0,
    christmasZoom: typeof saved.christmasZoom === 'boolean' ? saved.christmasZoom : true,
    christmasBgm: false,
    hotspotCalibration: false,
    exportMode: false,
    manualExportMode: false,
    showUIInCapture: false,
    showHand: true,
    isRecording: false,
    preRollMs: 250,
    uploadedImage: null,
    customSequence: null,
    charRegions: [],
    charPhrases,
    charEmojis
  });

  const WORD_PRESETS = [
    { phrases: { ...core.DEFAULT_CHAR_PHRASES }, emojis: { ...core.DEFAULT_CHAR_EMOJIS } },
    {
      phrases: { ...core.DEFAULT_CHAR_PHRASES, A: 'A for Ant', B: 'B for Bus', C: 'C for Car', D: 'D for Drum', E: 'E for Egg', F: 'F for Frog' },
      emojis: { ...core.DEFAULT_CHAR_EMOJIS, A: '🐜', B: '🚌', C: '🚗', D: '🥁', E: '🥚', F: '🐸' }
    },
    {
      phrases: { ...core.DEFAULT_CHAR_PHRASES, A: 'A for Airplane', B: 'B for Bear', C: 'C for Cake', D: 'D for Dolphin', E: 'E for Earth', F: 'F for Flower' },
      emojis: { ...core.DEFAULT_CHAR_EMOJIS, A: '✈️', B: '🐻', C: '🎂', D: '🐬', E: '🌍', F: '🌸' }
    },
    {
      phrases: { ...core.DEFAULT_CHAR_PHRASES, A: 'A for Arm', B: 'B for Banana', C: 'C for Crown', D: 'D for Donut', E: 'E for Eagle', F: 'F for Fire' },
      emojis: { ...core.DEFAULT_CHAR_EMOJIS, A: '💪', B: '🍌', C: '👑', D: '🍩', E: '🦅', F: '🔥' }
    },
    {
      phrases: { ...core.DEFAULT_CHAR_PHRASES, A: 'A for Arrow', B: 'B for Bee', C: 'C for Cookie', D: 'D for Duck', E: 'E for Eye', F: 'F for Feather' },
      emojis: { ...core.DEFAULT_CHAR_EMOJIS, A: '🏹', B: '🐝', C: '🍪', D: '🦆', E: '👁️', F: '🪶' }
    }
  ];

  let autoColorOrder = core.ALL_COLORS.map((_, i) => i);
  let currentActivityId = null;
  let isAutoPlaying = false;
  let toastTimer = null;
  let resizeTimer = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let activeStream = null;
  let recTimerInterval = null;
  let recStartTime = 0;
  let recEstimatedSec = 120;
  let isPreflightAuditioning = false;

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    if (ASKKids.timeline && ASKKids.timeline.isCleanCaptureActive()) {
      console.info('[export-mode suppressed toast]', msg);
      return;
    }
    const toastMsg = $('toast-msg');
    if (!toastMsg) return;
    toastMsg.textContent = msg;
    toastMsg.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastMsg.classList.remove('show'), 2200);
  }
  ASKKids.showToast = showToast;

  function persistSettings() {
    try {
      localStorage.setItem(core.SETTINGS_STORAGE_KEY, JSON.stringify({
        phrases: state.charPhrases,
        emojis: state.charEmojis,
        threshold: state.completionThreshold,
        autoSpeed: state.autoSpeed,
        traceBorderFirst: state.traceBorderFirst,
        shuffleColorsEnabled: state.shuffleColorsEnabled,
        bgTheme: state.bgTheme,
        bgPattern: state.bgPattern,
        thinkTimeSec: state.thinkTimeSec,
        cursorStyle: state.cursorStyle,
        cursorSize: state.cursorSize,
        christmasStopAfter: state.christmasStopAfter,
        christmasAutoEnd: state.christmasAutoEnd,
        christmasHoldSec: state.christmasHoldSec,
        christmasZoom: state.christmasZoom
      }));
    } catch (_) {}
  }

  function buildAutoColorOrder(shuffled) {
    const order = core.ALL_COLORS.map((_, i) => i);
    if (shuffled) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    autoColorOrder = order;
    global.autoColorOrder = order;
  }

  function applyVisualTheme(themeId, patternId) {
    const t = core.BG_THEMES[themeId] || core.BG_THEMES.sunny;
    const p = core.BG_PATTERNS[patternId] || core.BG_PATTERNS.none;
    state.bgTheme = core.BG_THEMES[themeId] ? themeId : 'sunny';
    state.bgPattern = core.BG_PATTERNS[patternId] ? patternId : 'none';
    const root = document.documentElement.style;
    root.setProperty('--page-bg', t.pageBg);
    root.setProperty('--bar-bg', t.barBg);
    root.setProperty('--bar-border', t.barBorder);
    root.setProperty('--card-border', t.cardBorder);
    root.setProperty('--canvas-bg', t.canvasBg);
    root.setProperty('--canvas-pattern', p.image);
    root.setProperty('--canvas-pattern-size', p.size);
    if ($('bg-theme-select')) $('bg-theme-select').value = state.bgTheme;
    if ($('bg-pattern-select')) $('bg-pattern-select').value = state.bgPattern;
  }

  function buildPalette() {
    const container = $('palette-swatches');
    if (!container) return;
    const colors = core.COLOR_SETS[state.colorSetIndex] || core.COLOR_SETS[0];
    container.innerHTML = '';
    colors.forEach((c) => {
      const btn = document.createElement('button');
      const active = !state.isEraser && state.activeColor.toLowerCase() === c.hex.toLowerCase();
      btn.title = c.name;
      btn.style.backgroundColor = c.hex;
      btn.className = `w-10 h-10 sm:w-12 sm:h-12 rounded-full border-4 transition active:scale-90 shadow-md ${active ? 'border-slate-900 scale-110 ring-2 ring-amber-300' : 'border-white hover:scale-105'}`;
      btn.addEventListener('click', () => {
        state.isEraser = false;
        state.activeColor = c.hex;
        state.activeColorName = c.name;
        if ($('active-color-label')) $('active-color-label').textContent = c.name;
        ASKKids.cursor.setColor(c.hex);
        const eb = $('eraser-btn');
        if (eb) eb.classList.remove('bg-amber-200', 'border-amber-400', 'text-amber-900');
        buildPalette();
        if (state.announceColor) core.speak(core.getSpokenColorPhrase(c.name));
      });
      container.appendChild(btn);
    });
  }

  function selectColorHex(hex, label = '') {
    state.isEraser = false;
    state.activeColor = hex;
    if (label) state.activeColorName = label;
    if ($('active-color-label') && label) $('active-color-label').textContent = label;
    ASKKids.cursor.setColor(hex);
    buildPalette();
  }
  ASKKids.selectColorHex = selectColorHex;

  function selectColorByGlobalIndex(idx) {
    const mappedIdx = autoColorOrder.length
      ? autoColorOrder[((idx % autoColorOrder.length) + autoColorOrder.length) % autoColorOrder.length]
      : idx;
    const safeIdx = ((mappedIdx % core.ALL_COLORS.length) + core.ALL_COLORS.length) % core.ALL_COLORS.length;
    state.colorSetIndex = Math.floor(safeIdx / 6);
    const c = core.ALL_COLORS[safeIdx];
    state.isEraser = false;
    state.activeColor = c.hex;
    state.activeColorName = c.name;
    if ($('active-color-label')) $('active-color-label').textContent = c.name;
    ASKKids.cursor.setColor(c.hex);
    buildPalette();
    const colorSpeech = core.getSpokenColorPhrase(c.name);
    return state.announceColor
      ? core.speakAsync(colorSpeech).then(() => core.delay(140))
      : Promise.resolve();
  }
  ASKKids.selectColorByGlobalIndex = selectColorByGlobalIndex;

  function syncModeButtons() {
    const isColoring = state.activity === 'coloring';
    const isMatch = state.activity === 'match-pairs';
    const isChristmas = state.activity === 'christmas-abcd';
    if ($('coloring-controls')) $('coloring-controls').classList.toggle('hidden', !isColoring);
    if ($('match-preset-wrap')) $('match-preset-wrap').classList.toggle('hidden', !isMatch);
    if ($('christmas-controls')) $('christmas-controls').classList.toggle('hidden', !isChristmas);
    if ($('activity-select')) $('activity-select').value = state.activity;
    if ($('match-preset-select')) $('match-preset-select').value = state.matchPreset;
    if ($('xmas-stop-select')) $('xmas-stop-select').value = state.christmasStopAfter || 'Z';
    if ($('xmas-auto-end-checkbox')) $('xmas-auto-end-checkbox').checked = Boolean(state.christmasAutoEnd !== false);
    if ($('xmas-zoom-checkbox')) $('xmas-zoom-checkbox').checked = Boolean(state.christmasZoom !== false);
    if ($('xmas-hold-slider')) $('xmas-hold-slider').value = String(state.christmasHoldSec != null ? state.christmasHoldSec : 1.0);
    if ($('xmas-hold-val')) $('xmas-hold-val').textContent = `${Number(state.christmasHoldSec != null ? state.christmasHoldSec : 1.0).toFixed(2).replace(/\.00$/, '.0')}s`;
    if ($('xmas-bgm-btn')) {
      const on = Boolean(ASKKids.bgm && ASKKids.bgm.getState().isPlaying && ASKKids.bgm.getState().trackId === 'synth-christmas');
      $('xmas-bgm-btn').textContent = on ? '🎄 BGM On' : '🎄 BGM';
      $('xmas-bgm-btn').className = on
        ? 'px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-emerald-600 text-white shadow-sm transition active:scale-95 whitespace-nowrap'
        : 'px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition active:scale-95 whitespace-nowrap';
    }

    const btnMap = { ABC: $('mode-abc-btn'), '123': $('mode-123-btn'), FRUITS: $('mode-fruits-btn') };
    Object.entries(btnMap).forEach(([k, btn]) => {
      if (!btn) return;
      const on = state.mode === k;
      btn.className = on
        ? 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-400 text-amber-950 shadow-sm transition'
        : 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-white hover:bg-amber-100 text-slate-700 transition';
    });
  }

  function applyCursorControlsUI() {
    if ($('cursor-style-select')) $('cursor-style-select').value = state.cursorStyle;
    if ($('cursor-size-select')) $('cursor-size-select').value = state.cursorSize;
    if ($('hotspot-cal-checkbox')) $('hotspot-cal-checkbox').checked = Boolean(state.hotspotCalibration);
    ASKKids.cursor.applyCursorBodyClasses();
    if (state.cursorStyle === 'hide') {
      ASKKids.cursor.hide();
    }
  }

  function applyExportModeUI() {
    document.body.classList.toggle('export-mode', Boolean(state.exportMode));
    document.body.classList.toggle('manual-export', Boolean(state.exportMode && state.manualExportMode));
    document.body.classList.toggle('show-ui-capture', Boolean(state.showUIInCapture));
    document.body.classList.toggle('is-recording', Boolean(state.isRecording));
    if ($('show-ui-capture-checkbox')) $('show-ui-capture-checkbox').checked = Boolean(state.showUIInCapture);
    if ($('export-mode-btn')) {
      $('export-mode-btn').textContent = state.exportMode ? '✓ Export Mode ON' : '📺 Export Mode';
    }
    if (ASKKids.timeline.isCleanCaptureActive()) {
      const toastMsg = $('toast-msg');
      if (toastMsg) toastMsg.classList.remove('show');
      clearTimeout(toastTimer);
      if ($('rec-status-pill')) $('rec-status-pill').classList.add('hidden');
      if ($('preflight-banner')) $('preflight-banner').classList.add('hidden');
      if (state.cursorStyle === 'hide') ASKKids.cursor.hide();
    }
    ASKKids.cursor.syncCalibrationUI();
    const act = ASKKids.getActiveActivity();
    if (act && typeof act.onResize === 'function') act.onResize();
  }

  function switchActivity(nextActivityId) {
    if (!activities[nextActivityId]) return;
    stopAutoPlay();
    if (currentActivityId && activities[currentActivityId] && typeof activities[currentActivityId].unmount === 'function') {
      activities[currentActivityId].unmount();
    }
    // Guarantee every inactive activity stage is cleanly hidden
    Object.values(activities).forEach((a) => {
      if (a.id !== nextActivityId && typeof a.unmount === 'function') a.unmount();
    });
    currentActivityId = nextActivityId;
    state.activity = nextActivityId;
    state.groupIndex = 0;
    syncModeButtons();
    const next = ASKKids.getActiveActivity();
    const stageEl = $('activity-stage');
    if (next && typeof next.mount === 'function') next.mount(stageEl);
    ASKKids.timeline.runPreflightValidation();
  }

  function stopAutoPlay() {
    if (isAutoPlaying) ASKKids.timeline.markRunEnd();
    isAutoPlaying = false;
    global.isAutoPlaying = false;
    const act = ASKKids.getActiveActivity();
    if (act && typeof act.stopAuto === 'function') act.stopAuto();
    core.cancelSpeech();
    ASKKids.cursor.cancelAnimation();
    ASKKids.cursor.hide();
    if ($('canvas-card')) $('canvas-card').classList.remove('brush-cursor-active');
    const ap = $('auto-play-btn');
    if (ap) {
      ap.textContent = '▶ Auto';
      ap.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-600 shadow-sm transition active:scale-95';
    }
    if (state.isRecording) stopVideoRecording();
  }

  function stopVideoRecording() {
    state.isRecording = false;
    document.body.classList.remove('is-recording');
    clearInterval(recTimerInterval);
    recTimerInterval = null;
    if ($('rec-status-pill')) $('rec-status-pill').classList.add('hidden');
    applyExportModeUI();
    const rv = $('record-video-btn');
    if (rv) {
      rv.textContent = '🎬 Record Video';
      rv.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-red-500 hover:bg-red-600 text-white border border-red-600 shadow-sm transition active:scale-95';
    }
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    if (activeStream) { activeStream.getTracks().forEach((t) => t.stop()); activeStream = null; }
  }

  async function beginAutoPlayback() {
    const act = ASKKids.getActiveActivity();
    if (!act) return;
    buildAutoColorOrder(state.shuffleColorsEnabled);
    ASKKids.timeline.resetTimeline();
    isAutoPlaying = true;
    global.isAutoPlaying = true;
    const ap = $('auto-play-btn');
    if (ap) {
      ap.textContent = '⏸ Stop';
      ap.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-rose-500 hover:bg-rose-600 text-white border border-rose-600 shadow-sm transition active:scale-95';
    }
    const settleMs = Math.max(150, Math.min(300, Number(state.preRollMs) || 250));
    await core.delay(settleMs);
    if (!isAutoPlaying) return;
    ASKKids.timeline.markRunStart();
    act.startAuto({
      isPlaying: () => isAutoPlaying,
      onComplete: () => {
        if (!ASKKids.timeline.isCleanCaptureActive()) showToast(`${act.label} complete!`);
        stopAutoPlay();
      }
    });
  }

  async function startVideoRecordingAndAuto() {
    if (state.isRecording) { stopAutoPlay(); return; }
    const pf = ASKKids.timeline.runPreflightValidation();
    if (!pf.ok) {
      openPreflightModal();
      showToast(`Preflight blocked export: ${pf.blockingCount} issue(s) found.`);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      showToast('Screen recording not supported in this browser');
      return;
    }
    try {
      activeStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
        preferCurrentTab: true
      });
      recordedChunks = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm';
      mediaRecorder = new MediaRecorder(activeStream, { mimeType });
      const fileStem = `ask-kids-${state.activity}-${state.mode.toLowerCase()}-${Date.now()}`;
      mediaRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data); };
      mediaRecorder.onstop = () => {
        if (!recordedChunks.length) return;
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `${fileStem}.webm`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        ASKKids.timeline.downloadSidecarJson(fileStem);
        showToast('Video + JSON sidecar downloaded!');
      };
      activeStream.getVideoTracks()[0].addEventListener('ended', () => { if (state.isRecording) stopAutoPlay(); });

      state.isRecording = true;
      state.exportMode = true;
      state.manualExportMode = false;
      applyExportModeUI();

      recEstimatedSec = Math.max(20, pf.queueLength * 5);
      recStartTime = Date.now();
      if (!ASKKids.timeline.isCleanCaptureActive() && $('rec-status-pill')) {
        $('rec-status-pill').classList.remove('hidden');
        recTimerInterval = setInterval(() => {
          const elapsed = (Date.now() - recStartTime) / 1000;
          if ($('rec-status-text')) {
            $('rec-status-text').textContent = `REC ${core.formatTimeMMSS(elapsed)} / ~${core.formatTimeMMSS(recEstimatedSec)} (${state.activity})`;
          }
        }, 1000);
      }

      const rv = $('record-video-btn');
      if (rv) {
        rv.textContent = '⏹ Stop Recording';
        rv.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-slate-900 text-white border border-slate-900 shadow-sm animate-pulse';
      }

      mediaRecorder.start(250);
      await beginAutoPlayback();
    } catch (_) {
      showToast('Recording cancelled');
    }
  }

  // Preflight Modal
  function renderPreflightModal(report) {
    const body = $('preflight-table-body');
    const summary = $('preflight-summary');
    if (!body || !summary) return;
    const statusColor = report.blockingCount > 0 ? 'text-rose-700' : report.warningCount > 0 ? 'text-amber-700' : 'text-emerald-700';
    summary.className = `text-xs font-extrabold ${statusColor}`;
    summary.textContent = report.blockingCount > 0
      ? `BLOCKED: ${report.blockingCount} blocking issue(s), ${report.warningCount} warning(s) across ${report.queueLength} queued items.`
      : report.warningCount > 0
        ? `READY WITH WARNINGS: ${report.warningCount} warning(s) across ${report.queueLength} queued items.`
        : `PASS: All ${report.queueLength} queued items verified (${report.activity} — assets + TTS).`;
    body.innerHTML = '';
    report.items.forEach((it) => {
      const badgeCls = it.severity === 'block'
        ? 'bg-rose-100 text-rose-800 border-rose-300'
        : it.severity === 'warn'
          ? 'bg-amber-100 text-amber-800 border-amber-300'
          : 'bg-emerald-100 text-emerald-800 border-emerald-300';
      const badgeText = it.severity === 'block' ? 'BLOCK' : it.severity === 'warn' ? 'WARN' : 'PASS';
      const issueHtml = it.issues.length ? `<div class="text-[10px] font-bold text-rose-600 mt-0.5">${it.issues.join(' • ')}</div>` : '';
      const assetHtml = it.assetType === 'text'
        ? `<span class="font-black text-slate-500 text-xs">TXT</span>`
        : `<div class="w-8 h-8 mx-auto flex items-center justify-center text-xl">${core.renderAssetMarkup(it.assetSpec)}</div>`;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="py-1.5 font-black text-slate-800">${core.escapeHtml(it.token)}</td>
        <td class="py-1.5 text-center">${assetHtml}</td>
        <td class="py-1.5 font-mono text-[11px] text-slate-600">${core.escapeHtml(it.assetId)}</td>
        <td class="py-1.5 font-bold text-slate-800">${core.escapeHtml(it.displayLabel)}${issueHtml}</td>
        <td class="py-1.5 text-slate-600">${core.escapeHtml(it.spokenScript)}</td>
        <td class="py-1.5 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-black border ${badgeCls}">${badgeText}</span></td>
        <td class="py-1.5 text-center"><button data-pf-hear="${core.escapeHtml(it.token)}" class="px-2 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold">🔊</button></td>
      `;
      body.appendChild(tr);
    });
    body.querySelectorAll('button[data-pf-hear]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tok = btn.getAttribute('data-pf-hear');
        const item = report.items.find((r) => r.token === tok);
        if (item) core.speakAsync(item.spokenScript, null, tok);
      });
    });
  }

  function openPreflightModal() {
    const report = ASKKids.timeline.runPreflightValidation();
    renderPreflightModal(report);
    if ($('preflight-modal')) $('preflight-modal').classList.remove('hidden');
  }

  function closePreflightModal() {
    isPreflightAuditioning = false;
    core.cancelSpeech();
    if ($('preflight-stop-audio-btn')) $('preflight-stop-audio-btn').classList.add('hidden');
    if ($('preflight-play-all-btn')) $('preflight-play-all-btn').classList.remove('hidden');
    if ($('preflight-modal')) $('preflight-modal').classList.add('hidden');
  }

  function renderSettingsTable(filter = '') {
    const body = $('settings-table-body');
    if (!body) return;
    const f = filter.trim().toLowerCase();
    body.innerHTML = '';
    (core.ALPHABET + core.DIGITS).split('').forEach((ch) => {
      const phrase = state.charPhrases[ch] || '';
      const emoji = state.charEmojis[ch] || '';
      if (f && !ch.toLowerCase().includes(f) && !phrase.toLowerCase().includes(f)) return;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="py-1.5 font-black text-slate-800">${ch}</td>
        <td class="py-1.5 pr-2"><input data-ch="${ch}" data-field="phrase" value="${core.escapeHtml(phrase)}" class="w-full px-2 py-1 rounded-lg border border-slate-200 font-bold text-slate-700" /></td>
        <td class="py-1.5 px-1 text-center"><input data-ch="${ch}" data-field="emoji" value="${core.escapeHtml(emoji)}" class="w-20 text-center px-1 py-1 rounded-lg border border-slate-200 text-sm" /></td>
        <td class="py-1.5 text-center"><button data-test-ch="${ch}" class="px-2 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold">🔊</button></td>
      `;
      body.appendChild(tr);
    });
    body.querySelectorAll('button[data-test-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = btn.getAttribute('data-test-ch');
        const inp = body.querySelector(`input[data-ch="${ch}"][data-field="phrase"]`);
        const helper = activities.coloring && activities.coloring.helpers;
        const txt = helper ? helper.formatPhraseWithSpelling(ch, inp ? inp.value : state.charPhrases[ch]) : (inp ? inp.value : ch);
        core.speak(txt, ch);
      });
    });
  }

  function randomizeStudio() {
    const themeKeys = Object.keys(core.BG_THEMES);
    const patternKeys = Object.keys(core.BG_PATTERNS);
    const borders = ['solid', 'dashed', 'dotted'];
    const nextTheme = themeKeys[Math.floor(Math.random() * themeKeys.length)];
    const nextPattern = patternKeys[Math.floor(Math.random() * patternKeys.length)];
    const nextBorder = borders[Math.floor(Math.random() * borders.length)];
    applyVisualTheme(nextTheme, nextPattern);
    state.borderStyle = nextBorder;
    if ($('border-select')) $('border-select').value = nextBorder;
    state.shuffleColorsEnabled = true;
    buildAutoColorOrder(true);
    const act = ASKKids.getActiveActivity();
    if (act && typeof act.render === 'function') act.render();
    showToast(`Mixed: ${core.BG_THEMES[nextTheme].label} + ${nextPattern}!`);
  }

  function configureStudio(props = {}) {
    if (!props || typeof props !== 'object') return;
    if (props.activity && activities[props.activity]) {
      state.activity = props.activity;
    }
    if (props.mode === 'ABC' || props.mode === '123' || props.mode === 'FRUITS') {
      state.mode = props.mode;
    }
    if (props.matchPreset && ASKKids.QUESTION_BANKS.MATCH_PAIRS_PRESETS[props.matchPreset]) {
      state.matchPreset = props.matchPreset;
    }
    if (props.batchSize != null) {
      state.batchSize = Math.max(1, Number(props.batchSize) || 3);
      if ($('batch-size-select')) $('batch-size-select').value = String(state.batchSize);
    }
    if (props.numStart != null) state.numStart = Math.max(0, Math.min(999, Number(props.numStart)));
    if (props.numEnd != null) state.numEnd = Math.max(state.numStart, Math.min(999, Number(props.numEnd)));
    if (props.singleAfter != null) state.singleAfter = Math.max(0, Math.min(999, Number(props.singleAfter)));
    if (props.font && core.FONT_WEIGHTS[props.font]) {
      state.font = props.font;
      if ($('font-select')) $('font-select').value = props.font;
    }
    if (props.borderStyle) {
      state.borderStyle = props.borderStyle;
      if ($('border-select')) $('border-select').value = props.borderStyle;
    }
    if (props.bgTheme || props.bgPattern) applyVisualTheme(props.bgTheme || state.bgTheme, props.bgPattern || state.bgPattern);
    if (props.speed != null) state.autoSpeed = Math.max(1, Math.min(5, Number(props.speed) || 3));
    if (props.thinkTime != null) {
      state.thinkTimeSec = Math.max(0, Math.min(3, Number(props.thinkTime)));
      if ($('think-time-slider')) $('think-time-slider').value = String(state.thinkTimeSec);
      if ($('think-time-val')) $('think-time-val').textContent = `${state.thinkTimeSec.toFixed(1)}s`;
    }
    if (props.cursorStyle && ASKKids.cursor.CURSOR_LABELS[props.cursorStyle]) {
      state.cursorStyle = props.cursorStyle;
    } else if (typeof props.showHand === 'boolean' && props.cursorStyle === undefined) {
      state.cursorStyle = props.showHand ? 'hand-marker' : 'hide';
      state.showHand = props.showHand;
    }
    if (props.cursorSize && ASKKids.cursor.SIZE_SCALES[props.cursorSize]) {
      state.cursorSize = props.cursorSize;
    }
    if (props.christmasStopAfter && /^[A-Za-z]$/.test(String(props.christmasStopAfter).trim())) {
      state.christmasStopAfter = String(props.christmasStopAfter).trim().toUpperCase();
    }
    if (typeof props.christmasAutoEnd === 'boolean') {
      state.christmasAutoEnd = props.christmasAutoEnd;
    }
    if (props.christmasHoldSec != null && !Number.isNaN(Number(props.christmasHoldSec))) {
      state.christmasHoldSec = Math.max(0.5, Math.min(1.5, Number(props.christmasHoldSec)));
    }
    if (typeof props.christmasZoom === 'boolean') {
      state.christmasZoom = props.christmasZoom;
    }
    if (typeof props.christmasBgm === 'boolean') {
      state.christmasBgm = props.christmasBgm;
      if (ASKKids.bgm && !state.exportMode) {
        if (props.christmasBgm) ASKKids.bgm.play('synth-christmas');
        else if (ASKKids.bgm.getState().trackId === 'synth-christmas') ASKKids.bgm.pause();
      }
    }
    if (typeof props.hotspotCalibration === 'boolean') {
      state.hotspotCalibration = props.hotspotCalibration;
    }
    if (props.preset != null && WORD_PRESETS[Number(props.preset)]) {
      const p = WORD_PRESETS[Number(props.preset)];
      state.charPhrases = { ...p.phrases };
      state.charEmojis = { ...p.emojis };
    }
    if (typeof props.shuffleColors === 'boolean') {
      state.shuffleColorsEnabled = props.shuffleColors;
      buildAutoColorOrder(state.shuffleColorsEnabled);
    }
    if (props.brushSize != null) {
      state.brushSize = Math.max(18, Math.min(90, Number(props.brushSize) || 52));
      if ($('brush-size-slider')) $('brush-size-slider').value = String(state.brushSize);
    }
    if (typeof props.spell === 'boolean') {
      state.spellEnabled = props.spell;
      if ($('spell-checkbox')) $('spell-checkbox').checked = props.spell;
    }
    if (typeof props.announceColor === 'boolean') state.announceColor = props.announceColor;
    if (props.items !== undefined) {
      if (Array.isArray(props.items)) {
        const cleaned = props.items.map((v) => String(v).trim().toUpperCase()).filter(Boolean);
        state.customSequence = cleaned.length ? cleaned : null;
      } else if (typeof props.items === 'string') {
        const cleaned = props.items.split(',').map((v) => v.trim().toUpperCase()).filter(Boolean);
        state.customSequence = cleaned.length ? cleaned : null;
      } else {
        state.customSequence = null;
      }
    }
    if (props.hideHeader && $('studio-header')) $('studio-header').classList.add('hidden');
    if (typeof props.showUIInCapture === 'boolean') state.showUIInCapture = props.showUIInCapture;
    if (typeof props.exportMode === 'boolean') {
      state.exportMode = props.exportMode;
      state.manualExportMode = false;
    }
    if (props.preRollMs != null) state.preRollMs = Math.max(150, Math.min(300, Number(props.preRollMs) || 250));

    state.groupIndex = 0;
    syncModeButtons();
    applyCursorControlsUI();
    applyExportModeUI();
    switchActivity(state.activity);
  }

  function applyUrlProps() {
    try {
      const qs = new URLSearchParams(global.location.search);
      if (!qs.toString()) return;
      const props = {};
      if (qs.has('activity')) props.activity = qs.get('activity').toLowerCase();
      if (qs.has('mode')) props.mode = qs.get('mode').toUpperCase();
      if (qs.has('matchPreset')) props.matchPreset = qs.get('matchPreset');
      if (qs.has('cursor')) props.cursorStyle = qs.get('cursor');
      if (qs.has('cursorSize')) props.cursorSize = qs.get('cursorSize');
      if (qs.has('thinkTime')) props.thinkTime = Number(qs.get('thinkTime'));
      if (qs.has('batch') || qs.has('batchSize') || qs.has('groupSize')) {
        props.batchSize = Number(qs.get('batch') || qs.get('batchSize') || qs.get('groupSize'));
      }
      if (qs.has('from') || qs.has('numStart')) props.numStart = Number(qs.get('from') || qs.get('numStart'));
      if (qs.has('to') || qs.has('numEnd')) props.numEnd = Number(qs.get('to') || qs.get('numEnd'));
      if (qs.has('singleAfter')) props.singleAfter = Number(qs.get('singleAfter'));
      if (qs.has('font')) props.font = qs.get('font');
      if (qs.has('border')) props.borderStyle = qs.get('border');
      if (qs.has('bg')) props.bgTheme = qs.get('bg');
      if (qs.has('pattern')) props.bgPattern = qs.get('pattern');
      if (qs.has('speed')) props.speed = Number(qs.get('speed'));
      if (qs.has('preset')) props.preset = Number(qs.get('preset'));
      if (qs.has('shuffle')) props.shuffleColors = qs.get('shuffle') === '1' || qs.get('shuffle') === 'true';
      if (qs.has('announceColor')) props.announceColor = qs.get('announceColor') !== '0' && qs.get('announceColor') !== 'false';
      if (qs.has('items')) props.items = qs.get('items');
      if (qs.has('hideHeader')) props.hideHeader = qs.get('hideHeader') === '1' || qs.get('hideHeader') === 'true';
      if (qs.has('export') || qs.has('capture')) {
        props.exportMode = (qs.get('export') || qs.get('capture')) === '1' || (qs.get('export') || qs.get('capture')) === 'true';
      }
      if (qs.has('showUI') || qs.has('showUi')) {
        props.showUIInCapture = (qs.get('showUI') || qs.get('showUi')) === '1' || (qs.get('showUI') || qs.get('showUi')) === 'true';
      }
      if (qs.has('hand')) {
        props.showHand = qs.get('hand') === '1' || qs.get('hand') === 'true';
      }
      if (qs.has('stopAfter')) props.christmasStopAfter = qs.get('stopAfter').toUpperCase();
      if (qs.has('autoEnd')) props.christmasAutoEnd = qs.get('autoEnd') !== '0' && qs.get('autoEnd') !== 'false';
      if (qs.has('holdSec')) props.christmasHoldSec = Number(qs.get('holdSec'));
      if (qs.has('xmasZoom')) props.christmasZoom = qs.get('xmasZoom') !== '0' && qs.get('xmasZoom') !== 'false';
      if (qs.has('xmasBgm')) props.christmasBgm = qs.get('xmasBgm') === '1' || qs.get('xmasBgm') === 'true';
      configureStudio(props);
    } catch (_) {}
  }

  function bindControls() {
    // Activity selector (5 modular activities)
    if ($('activity-select')) {
      $('activity-select').addEventListener('change', (e) => switchActivity(e.target.value));
    }
    if ($('match-preset-select')) {
      $('match-preset-select').addEventListener('change', (e) => {
        state.matchPreset = e.target.value;
        if (state.activity === 'match-pairs') {
          activities['match-pairs'].render();
          ASKKids.timeline.runPreflightValidation();
        }
      });
    }

    // Christmas Full-Sheet ABCD Controls
    if ($('xmas-stop-select')) {
      $('xmas-stop-select').addEventListener('change', (e) => {
        const val = String(e.target.value || 'Z').toUpperCase();
        state.christmasStopAfter = /^[A-Z]$/.test(val) ? val : 'Z';
        persistSettings();
        if (state.activity === 'christmas-abcd') {
          activities['christmas-abcd'].render();
          ASKKids.timeline.runPreflightValidation();
          showToast(state.christmasStopAfter === 'Z' ? 'Christmas Sheet: Full A–Z' : `Short Cut: Stop after ${state.christmasStopAfter}`);
        }
      });
    }
    if ($('xmas-auto-end-checkbox')) {
      $('xmas-auto-end-checkbox').addEventListener('change', (e) => {
        state.christmasAutoEnd = Boolean(e.target.checked);
        persistSettings();
      });
    }
    if ($('xmas-zoom-checkbox')) {
      $('xmas-zoom-checkbox').addEventListener('change', (e) => {
        state.christmasZoom = Boolean(e.target.checked);
        persistSettings();
      });
    }
    if ($('xmas-hold-slider')) {
      $('xmas-hold-slider').addEventListener('input', (e) => {
        state.christmasHoldSec = Math.max(0.5, Math.min(1.5, Number(e.target.value) || 1.0));
        if ($('xmas-hold-val')) $('xmas-hold-val').textContent = `${state.christmasHoldSec.toFixed(2).replace(/\.00$/, '.0')}s`;
        persistSettings();
      });
    }
    if ($('xmas-bgm-btn')) {
      $('xmas-bgm-btn').addEventListener('click', () => {
        if (!ASKKids.bgm) return;
        const stBgm = ASKKids.bgm.getState();
        if (stBgm.isPlaying && stBgm.trackId === 'synth-christmas') {
          ASKKids.bgm.pause();
          state.christmasBgm = false;
        } else {
          ASKKids.bgm.play('synth-christmas');
          state.christmasBgm = true;
          showToast('🎄 Festive Jingle Bells BGM On!');
        }
        syncModeButtons();
      });
    }

    // Navigation (< / >) works across ALL activities!
    if ($('prev-group-btn')) $('prev-group-btn').addEventListener('click', () => {
      const act = ASKKids.getActiveActivity();
      if (act && typeof act.step === 'function') act.step(-1);
    });
    if ($('next-group-btn')) $('next-group-btn').addEventListener('click', () => {
      const act = ASKKids.getActiveActivity();
      if (act && typeof act.step === 'function') act.step(1);
    });

    // Coloring sub-modes (ABC / 123 / Fruits)
    const setColoringMode = (m) => {
      state.mode = m; state.groupIndex = 0; state.uploadedImage = null;
      if ($('clear-outline-btn')) $('clear-outline-btn').classList.add('hidden');
      syncModeButtons();
      if (state.activity === 'coloring') {
        activities.coloring.clear();
        activities.coloring.render();
        ASKKids.timeline.runPreflightValidation();
      }
    };
    if ($('mode-abc-btn')) $('mode-abc-btn').addEventListener('click', () => setColoringMode('ABC'));
    if ($('mode-123-btn')) $('mode-123-btn').addEventListener('click', () => setColoringMode('123'));
    if ($('mode-fruits-btn')) $('mode-fruits-btn').addEventListener('click', () => setColoringMode('FRUITS'));

    if ($('batch-size-select')) {
      $('batch-size-select').addEventListener('change', (e) => {
        state.batchSize = Math.max(1, Number(e.target.value) || 3);
        state.groupIndex = 0;
        if (state.activity === 'coloring') { activities.coloring.clear(); activities.coloring.render(); }
      });
    }
    if ($('apply-custom-btn')) {
      $('apply-custom-btn').addEventListener('click', () => {
        state.customTop = ($('custom-top-input').value || '').trim().toUpperCase();
        state.customBottom = ($('custom-bottom-input').value || '').trim().toUpperCase();
        state.uploadedImage = null;
        if ($('clear-outline-btn')) $('clear-outline-btn').classList.add('hidden');
        if (state.activity !== 'coloring') switchActivity('coloring');
        else { activities.coloring.clear(); activities.coloring.render(); }
      });
    }

    // Cursor System controls
    if ($('cursor-style-select')) {
      $('cursor-style-select').addEventListener('change', (e) => {
        state.cursorStyle = e.target.value;
        applyCursorControlsUI();
        persistSettings();
        if (state.hotspotCalibration && state.cursorStyle !== 'hide') {
          ASKKids.cursor.previewAtCenter();
        }
        showToast(`Cursor: ${ASKKids.cursor.CURSOR_LABELS[state.cursorStyle] || state.cursorStyle}`);
      });
    }
    if ($('cursor-size-select')) {
      $('cursor-size-select').addEventListener('change', (e) => {
        state.cursorSize = e.target.value;
        persistSettings();
        if (state.hotspotCalibration) ASKKids.cursor.previewAtCenter();
      });
    }
    if ($('hotspot-cal-checkbox')) {
      $('hotspot-cal-checkbox').addEventListener('change', (e) => {
        state.hotspotCalibration = Boolean(e.target.checked);
        ASKKids.cursor.syncCalibrationUI();
        if (state.hotspotCalibration) {
          ASKKids.cursor.previewAtCenter();
          showToast('Hotspot Calibration ON — nudge tip offset below');
        }
      });
    }
    if ($('cal-offset-x')) {
      $('cal-offset-x').addEventListener('input', (e) => {
        const cal = ASKKids.cursor.getCalibration();
        ASKKids.cursor.setCalibration(Number(e.target.value), cal.y);
      });
    }
    if ($('cal-offset-y')) {
      $('cal-offset-y').addEventListener('input', (e) => {
        const cal = ASKKids.cursor.getCalibration();
        ASKKids.cursor.setCalibration(cal.x, Number(e.target.value));
      });
    }
    if ($('cal-reset-btn')) $('cal-reset-btn').addEventListener('click', () => ASKKids.cursor.resetCalibration());
    if ($('cal-close-btn')) $('cal-close-btn').addEventListener('click', () => {
      state.hotspotCalibration = false;
      if ($('hotspot-cal-checkbox')) $('hotspot-cal-checkbox').checked = false;
      ASKKids.cursor.syncCalibrationUI();
    });

    // Think Time Slider (0s - 3s)
    if ($('think-time-slider')) {
      $('think-time-slider').value = String(state.thinkTimeSec);
      if ($('think-time-val')) $('think-time-val').textContent = `${state.thinkTimeSec.toFixed(1)}s`;
      $('think-time-slider').addEventListener('input', (e) => {
        state.thinkTimeSec = Number(e.target.value);
        if ($('think-time-val')) $('think-time-val').textContent = `${state.thinkTimeSec.toFixed(1)}s`;
        persistSettings();
      });
    }

    // Visual theme, font, border, brush
    if ($('font-select')) $('font-select').addEventListener('change', async (e) => {
      state.font = e.target.value;
      const w = core.FONT_WEIGHTS[state.font] || '700';
      if (document.fonts && document.fonts.load) {
        try { await document.fonts.load(`${w} 120px "${state.font}"`); } catch (_) {}
      }
      if (state.activity === 'coloring') activities.coloring.helpers.renderLetterLayers();
    });
    if ($('border-select')) $('border-select').addEventListener('change', (e) => {
      state.borderStyle = e.target.value;
      if (state.activity === 'coloring') activities.coloring.helpers.renderLetterLayers();
    });
    if ($('bg-theme-select')) $('bg-theme-select').addEventListener('change', (e) => {
      applyVisualTheme(e.target.value, state.bgPattern);
      persistSettings();
    });
    if ($('randomize-btn')) $('randomize-btn').addEventListener('click', randomizeStudio);
    if ($('brush-size-slider')) $('brush-size-slider').addEventListener('input', (e) => { state.brushSize = Number(e.target.value); });
    if ($('lock-lines-btn')) $('lock-lines-btn').addEventListener('click', () => {
      state.lockInside = !state.lockInside;
      $('lock-lines-btn').textContent = state.lockInside ? '🔒 Inside' : '🔓 Free';
    });
    if ($('eraser-btn')) $('eraser-btn').addEventListener('click', () => {
      state.isEraser = !state.isEraser;
      $('eraser-btn').classList.toggle('bg-amber-200', state.isEraser);
      $('eraser-btn').classList.toggle('border-amber-400', state.isEraser);
      buildPalette();
    });
    if ($('clear-btn')) $('clear-btn').addEventListener('click', () => {
      const act = ASKKids.getActiveActivity();
      if (act && typeof act.clear === 'function') act.clear();
      showToast('Stage cleared!');
    });

    // Voice & Spell
    if ($('voice-toggle-btn')) $('voice-toggle-btn').addEventListener('click', () => {
      state.voiceEnabled = !state.voiceEnabled;
      $('voice-toggle-btn').textContent = state.voiceEnabled ? '🔊 Voice' : '🔇 Muted';
    });
    if ($('spell-checkbox')) $('spell-checkbox').addEventListener('change', (e) => { state.spellEnabled = e.target.checked; });

    // Palette sets
    if ($('palette-prev-btn')) $('palette-prev-btn').addEventListener('click', () => {
      state.colorSetIndex = (state.colorSetIndex - 1 + core.COLOR_SETS.length) % core.COLOR_SETS.length;
      buildPalette();
    });
    if ($('palette-next-btn')) $('palette-next-btn').addEventListener('click', () => {
      state.colorSetIndex = (state.colorSetIndex + 1) % core.COLOR_SETS.length;
      buildPalette();
    });

    // Outline SVG/PNG Upload
    if ($('upload-outline-input')) $('upload-outline-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const temp = document.createElement('canvas');
          temp.width = img.width; temp.height = img.height;
          const tctx = temp.getContext('2d');
          tctx.drawImage(img, 0, 0);
          const id = tctx.getImageData(0, 0, temp.width, temp.height);
          const d = id.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (d[i + 3] > 35 && lum < 235) { d[i] = 24; d[i + 1] = 24; d[i + 2] = 27; d[i + 3] = 255; }
            else d[i + 3] = 0;
          }
          tctx.putImageData(id, 0, 0);
          const processed = new Image();
          processed.onload = () => {
            state.uploadedImage = processed;
            if ($('clear-outline-btn')) $('clear-outline-btn').classList.remove('hidden');
            switchActivity('coloring');
            showToast('Outline loaded!');
          };
          processed.src = temp.toDataURL('image/png');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
    if ($('clear-outline-btn')) $('clear-outline-btn').addEventListener('click', () => {
      state.uploadedImage = null;
      if ($('upload-outline-input')) $('upload-outline-input').value = '';
      $('clear-outline-btn').classList.add('hidden');
      if (state.activity === 'coloring') { activities.coloring.clear(); activities.coloring.render(); }
    });

    // Auto Play, Export Mode, Preflight & Record
    if ($('auto-play-btn')) $('auto-play-btn').addEventListener('click', () => {
      if (isAutoPlaying) {
        stopAutoPlay();
        showToast('Auto mode stopped');
      } else {
        const pf = ASKKids.timeline.runPreflightValidation();
        if (!pf.ok && !state.exportMode) {
          openPreflightModal();
          showToast(`Preflight blocked playback: ${pf.blockingCount} issue(s) found.`);
          return;
        }
        showToast(`Auto ${ASKKids.getActiveActivity().label} started!`);
        beginAutoPlayback();
      }
    });
    if ($('record-video-btn')) $('record-video-btn').addEventListener('click', startVideoRecordingAndAuto);
    if ($('export-sidecar-btn')) $('export-sidecar-btn').addEventListener('click', () => ASKKids.timeline.downloadSidecarJson());
    if ($('preflight-export-sidecar-btn')) $('preflight-export-sidecar-btn').addEventListener('click', () => ASKKids.timeline.downloadSidecarJson());
    if ($('export-mode-btn')) $('export-mode-btn').addEventListener('click', () => {
      state.exportMode = !state.exportMode;
      state.manualExportMode = state.exportMode;
      applyExportModeUI();
    });
    if ($('export-exit-hint')) $('export-exit-hint').addEventListener('click', () => {
      state.exportMode = false;
      state.manualExportMode = false;
      applyExportModeUI();
    });
    if ($('show-ui-capture-checkbox')) $('show-ui-capture-checkbox').addEventListener('change', (e) => {
      state.showUIInCapture = Boolean(e.target.checked);
      applyExportModeUI();
    });

    // Preflight modal controls
    if ($('preflight-btn')) $('preflight-btn').addEventListener('click', openPreflightModal);
    if ($('preflight-banner-open-btn')) $('preflight-banner-open-btn').addEventListener('click', openPreflightModal);
    if ($('preflight-banner-dismiss-btn')) $('preflight-banner-dismiss-btn').addEventListener('click', () => $('preflight-banner').classList.add('hidden'));
    if ($('close-preflight-btn')) $('close-preflight-btn').addEventListener('click', closePreflightModal);
    if ($('preflight-done-btn')) $('preflight-done-btn').addEventListener('click', closePreflightModal);
    if ($('preflight-recheck-btn')) $('preflight-recheck-btn').addEventListener('click', () => renderPreflightModal(ASKKids.timeline.runPreflightValidation()));
    if ($('preflight-autofix-btn')) $('preflight-autofix-btn').addEventListener('click', () => {
      const act = ASKKids.getActiveActivity();
      const fixed = (act && typeof act.autoFix === 'function') ? act.autoFix() : 0;
      renderPreflightModal(ASKKids.timeline.runPreflightValidation());
      showToast(fixed ? `Fixed ${fixed} asset/TTS issue(s)!` : 'All assets & TTS phrases look clean!');
    });
    if ($('preflight-play-all-btn')) $('preflight-play-all-btn').addEventListener('click', async () => {
      const report = ASKKids.timeline.getLastPreflightReport() || ASKKids.timeline.runPreflightValidation();
      isPreflightAuditioning = true;
      $('preflight-play-all-btn').classList.add('hidden');
      $('preflight-stop-audio-btn').classList.remove('hidden');
      for (const item of report.items) {
        if (!isPreflightAuditioning) break;
        await core.speakAsync(item.spokenScript, null, item.token);
        await core.delay(180);
      }
      isPreflightAuditioning = false;
      $('preflight-stop-audio-btn').classList.add('hidden');
      $('preflight-play-all-btn').classList.remove('hidden');
    });
    if ($('preflight-stop-audio-btn')) $('preflight-stop-audio-btn').addEventListener('click', () => {
      isPreflightAuditioning = false;
      core.cancelSpeech();
      $('preflight-stop-audio-btn').classList.add('hidden');
      $('preflight-play-all-btn').classList.remove('hidden');
    });

    // Settings Modal
    if ($('settings-btn')) $('settings-btn').addEventListener('click', () => {
      $('completion-threshold-slider').value = String(Math.round(state.completionThreshold * 100));
      $('completion-threshold-value').textContent = `${Math.round(state.completionThreshold * 100)}%`;
      $('auto-speed-slider').value = String(state.autoSpeed);
      $('auto-speed-value').textContent = `${state.autoSpeed}x`;
      $('trace-first-checkbox').checked = state.traceBorderFirst;
      if ($('bg-pattern-select')) $('bg-pattern-select').value = state.bgPattern;
      if ($('shuffle-colors-checkbox')) $('shuffle-colors-checkbox').checked = state.shuffleColorsEnabled;
      if ($('num-start-input')) $('num-start-input').value = String(state.numStart);
      if ($('num-end-input')) $('num-end-input').value = String(state.numEnd);
      if ($('single-after-input')) $('single-after-input').value = String(state.singleAfter);
      if ($('settings-filter-input')) $('settings-filter-input').value = '';
      renderSettingsTable('');
      $('settings-modal').classList.remove('hidden');
    });
    const closeSettings = () => $('settings-modal').classList.add('hidden');
    if ($('close-settings-btn')) $('close-settings-btn').addEventListener('click', closeSettings);
    if ($('cancel-settings-btn')) $('cancel-settings-btn').addEventListener('click', closeSettings);
    if ($('completion-threshold-slider')) $('completion-threshold-slider').addEventListener('input', (e) => { $('completion-threshold-value').textContent = `${e.target.value}%`; });
    if ($('auto-speed-slider')) $('auto-speed-slider').addEventListener('input', (e) => { $('auto-speed-value').textContent = `${e.target.value}x`; });
    if ($('settings-filter-input')) $('settings-filter-input').addEventListener('input', (e) => renderSettingsTable(e.target.value));
    if ($('word-preset-select')) $('word-preset-select').addEventListener('change', (e) => {
      if (e.target.value === '') return;
      const p = WORD_PRESETS[Number(e.target.value)];
      if (p) {
        state.charPhrases = { ...p.phrases };
        state.charEmojis = { ...p.emojis };
        renderSettingsTable($('settings-filter-input').value);
      }
    });
    if ($('reset-settings-btn')) $('reset-settings-btn').addEventListener('click', () => {
      state.charPhrases = { ...core.DEFAULT_CHAR_PHRASES };
      state.charEmojis = { ...core.DEFAULT_CHAR_EMOJIS };
      state.completionThreshold = 0.6;
      state.autoSpeed = 3;
      state.traceBorderFirst = true;
      state.shuffleColorsEnabled = false;
      applyVisualTheme('sunny', 'none');
      buildAutoColorOrder(false);
      renderSettingsTable('');
    });
    if ($('save-settings-btn')) $('save-settings-btn').addEventListener('click', () => {
      $('settings-table-body').querySelectorAll('input[data-ch]').forEach((inp) => {
        const ch = inp.getAttribute('data-ch');
        if (inp.getAttribute('data-field') === 'phrase') state.charPhrases[ch] = inp.value;
        else state.charEmojis[ch] = inp.value;
      });
      state.completionThreshold = Number($('completion-threshold-slider').value) / 100;
      state.autoSpeed = Number($('auto-speed-slider').value) || 3;
      state.traceBorderFirst = $('trace-first-checkbox').checked;
      if ($('bg-pattern-select')) state.bgPattern = $('bg-pattern-select').value;
      if ($('shuffle-colors-checkbox')) state.shuffleColorsEnabled = $('shuffle-colors-checkbox').checked;
      if ($('num-start-input')) state.numStart = Math.max(0, Math.min(999, Number($('num-start-input').value) || 1));
      if ($('num-end-input')) state.numEnd = Math.max(state.numStart, Math.min(999, Number($('num-end-input').value) || 10));
      if ($('single-after-input')) state.singleAfter = Math.max(0, Math.min(999, Number($('single-after-input').value) ?? 10));
      state.groupIndex = 0;
      applyVisualTheme(state.bgTheme, state.bgPattern);
      buildAutoColorOrder(state.shuffleColorsEnabled);
      persistSettings();
      const act = ASKKids.getActiveActivity();
      if (act && typeof act.render === 'function') act.render();
      closeSettings();
      ASKKids.timeline.runPreflightValidation();
      showToast('Settings saved!');
    });

    global.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const act = ASKKids.getActiveActivity();
        if (act && typeof act.onResize === 'function') act.onResize();
      }, 120);
    });
    global.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const act = ASKKids.getActiveActivity();
      if (!act || typeof act.step !== 'function') return;
      if (e.key === 'ArrowRight') act.step(1);
      if (e.key === 'ArrowLeft') act.step(-1);
    });
  }

  // Expose automation & legacy record_coloring_video.py globals
  global.state = state;
  global.ALL_COLORS = core.ALL_COLORS;
  global.autoColorOrder = autoColorOrder;
  global.configureStudio = configureStudio;
  global.stopAutoPlay = stopAutoPlay;
  global.isAutoPlaying = false;
  global.runPreflightCheck = (tokens) => ASKKids.timeline.runPreflightValidation(tokens);
  global.getStudioExportManifest = () => ASKKids.timeline.buildExportSidecar();
  global.startAutoPlay = () => {
    if (isAutoPlaying) return;
    return beginAutoPlayback();
  };
  global.getSequenceGroups = () => activities.coloring ? activities.coloring.helpers.getSequenceGroups() : [];
  global.getItemPhrase = (tok) => activities.coloring ? activities.coloring.helpers.getItemPhrase(tok) : String(tok);
  global.formatPhraseWithSpelling = (tok, phrase) => activities.coloring ? activities.coloring.helpers.formatPhraseWithSpelling(tok, phrase) : phrase;

  // Boot once all activity scripts have registered
  ASKKids.boot = function () {
    core.populateVoices();
    if ('speechSynthesis' in global) {
      global.speechSynthesis.onvoiceschanged = core.populateVoices;
    }
    if (ASKKids.bgm && typeof ASKKids.bgm.init === 'function') {
      ASKKids.bgm.init();
    }
    ASKKids.cursor.init();
    applyVisualTheme(state.bgTheme, state.bgPattern);
    buildAutoColorOrder(state.shuffleColorsEnabled);
    buildPalette();
    bindControls();
    syncModeButtons();
    applyCursorControlsUI();
    switchActivity(state.activity);
    applyUrlProps();
    applyExportModeUI();
    ASKKids.timeline.runPreflightValidation();
  };
})(window);
