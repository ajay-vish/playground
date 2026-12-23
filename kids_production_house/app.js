(() => {
  'use strict';

  /* ==================== CONSTANTS & THEMES ==================== */
  const STORAGE_PACKS_KEY = 'ask_kids_custom_packs_v1';
  const STORAGE_OVERRIDES_KEY = 'ask_kids_pack_overrides_v1';
  const STORAGE_SETTINGS_KEY = 'ask_kids_settings_v1';
  const LEGACY_STORAGE_KEYS = {
    packs: 'wonderkids_custom_packs_v1',
    overrides: 'wonderkids_pack_overrides_v1',
    settings: 'wonderkids_settings_v1',
  };

  const BRAND_NAME = 'ASK Kids';
  const DEFAULT_OUTRO_SUB = 'Keep Learning & Smiling with ASK Kids!';

  const THEMES = [
    { id: 'orchard', name: 'Orchard', icon: '🍎', preview: 'linear-gradient(135deg,#bae6fd,#fef9c3,#86efac)' },
    { id: 'jungle', name: 'Jungle', icon: '🌿', preview: 'linear-gradient(135deg,#a7f3d0,#d9f99d,#10b981)' },
    { id: 'savanna', name: 'Savanna', icon: '🦁', preview: 'linear-gradient(135deg,#fdba74,#fde047,#f59e0b)' },
    { id: 'sky', name: 'Sky', icon: '☁️', preview: 'linear-gradient(135deg,#7dd3fc,#bae6fd,#22d3ee)' },
    { id: 'meadow', name: 'Meadow', icon: '🌸', preview: 'linear-gradient(135deg,#e9d5ff,#fbcfe8,#86efac)' },
    { id: 'ocean', name: 'Ocean', icon: '🌊', preview: 'linear-gradient(135deg,#38bdf8,#0284c7,#0369a1)' },
    { id: 'arctic', name: 'Arctic', icon: '❄️', preview: 'linear-gradient(135deg,#cffafe,#e0f2fe,#f8fafc)' },
    { id: 'night', name: 'Night', icon: '🌙', preview: 'linear-gradient(135deg,#1e1b4b,#312e81,#4c1d95)' },
  ];

  const DEFAULT_SETTINGS = {
    template: 'showcase',
    aspect: '16:9',
    themeOverride: '',
    channelName: BRAND_NAME,
    channelIcon: '⭐',
    outroTitle: 'Great Job, Superstar!',
    outroSub: DEFAULT_OUTRO_SUB,
    voiceURI: '',
    speed: 1,
    spell: true,
    facts: true,
    diet: true,
    sound: true,
    meta: true,
    intro: true,
    shuffle: false,
    captions: true,
    sfxOn: true,
    voiceOn: true,
    showUIInCapture: false,
    exportMode: false,
  };

  /* ==================== STATE ==================== */
  let packs = [];
  let activePackId = 'fruits';
  let settings = loadSettings();
  let slides = [];
  let currentSlideIdx = 0;
  let activeItems = [];
  let isPlaying = false;
  let isFinished = false;
  let runToken = 0;
  let audioCtx = null;
  let sortCounts = { herbivore: 0, carnivore: 0, omnivore: 0 };
  let mediaRecorder = null;
  let recordedChunks = [];
  let mediaStream = null;
  let isThumbnailMode = false;
  let executedTimeline = [];
  let runStartMs = 0;
  let runEndMs = 0;
  let lastPreflightReport = null;
  let isPreflightAuditioning = false;

  /* ==================== DOM REFS ==================== */
  const $ = (id) => document.getElementById(id);
  const stageFrame = $('stage-frame');
  const stageContent = $('stage-content');
  const fxLayer = $('fx-layer');
  const packSelect = $('pack-select');
  const templateSelect = $('template-select');
  const stageBadge = $('stage-badge');
  const slideCounter = $('slide-counter');
  const progressFill = $('stage-progress-fill');
  const timelineDots = $('timeline-dots');
  const statusLine = $('status-line');
  const channelNameEl = $('channel-name');
  const channelIconEl = $('channel-icon');
  const playShowBtn = $('play-show-btn');
  const pauseToggleBtn = $('pause-toggle-btn');
  const recordBtn = $('record-btn');
  const recPill = $('rec-pill');

  /* ==================== STORAGE HELPERS ==================== */
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }
  function loadSettings() {
    const raw = loadJSON(STORAGE_SETTINGS_KEY, null) || loadJSON(LEGACY_STORAGE_KEYS.settings, {}) || {};
    const merged = { ...DEFAULT_SETTINGS, ...raw };
    // Auto-migrate any leftover WonderKids brand strings or non-Made-for-Kids outro CTAs
    if (!merged.channelName || /wonderkids/i.test(merged.channelName)) {
      merged.channelName = BRAND_NAME;
    }
    if (!merged.outroSub || /like\s*&\s*subscribe/i.test(merged.outroSub)) {
      merged.outroSub = DEFAULT_OUTRO_SUB;
    }
    merged.exportMode = false;
    return merged;
  }
  function saveSettings() {
    saveJSON(STORAGE_SETTINGS_KEY, settings);
  }

  function initPacks() {
    const builtIn = (window.DEFAULT_PACKS || []).map((p) => JSON.parse(JSON.stringify(p)));
    const overrides = loadJSON(STORAGE_OVERRIDES_KEY, null) || loadJSON(LEGACY_STORAGE_KEYS.overrides, {}) || {};
    const custom = loadJSON(STORAGE_PACKS_KEY, null) || loadJSON(LEGACY_STORAGE_KEYS.packs, []) || [];
    packs = builtIn.map((p) => (overrides[p.id] ? { ...overrides[p.id], isBuiltIn: true } : { ...p, isBuiltIn: true }));
    for (const c of custom) {
      if (c && c.id && Array.isArray(c.items)) {
        packs.push({ ...c, isBuiltIn: false });
      }
    }
    if (!packs.length) {
      packs = [{
        id: 'starter',
        title: 'Starter Pack',
        subtitle: 'Add your items in JSON / CSV',
        badge: 'KIDS',
        theme: 'orchard',
        accentColor: '#f43f5e',
        isBuiltIn: false,
        items: [{ name: 'Apple', image_url: '', emoji: '🍎', category: 'fruit', sound: 'Crunch!', fact: 'Apples are sweet and crunchy!' }],
      }];
    }
    activePackId = packs[0].id;
  }

  function persistPack(pack) {
    if (pack.isBuiltIn) {
      const overrides = loadJSON(STORAGE_OVERRIDES_KEY, {});
      overrides[pack.id] = stripInternal(pack);
      saveJSON(STORAGE_OVERRIDES_KEY, overrides);
    } else {
      const custom = loadJSON(STORAGE_PACKS_KEY, []).filter((p) => p.id !== pack.id);
      custom.push(stripInternal(pack));
      saveJSON(STORAGE_PACKS_KEY, custom);
    }
  }

  function stripInternal(pack) {
    const { isBuiltIn, ...clean } = pack;
    return clean;
  }

  function getActivePack() {
    return packs.find((p) => p.id === activePackId) || packs[0];
  }

  /* ==================== WEB AUDIO SFX ENGINE ==================== */
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.14, type = 'sine', gainPeak = 0.11, delay = 0) {
    if (!settings.sfxOn) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  const sfx = {
    pop() { playTone(523.25, 0.1, 'triangle', 0.12); playTone(783.99, 0.14, 'sine', 0.09, 0.06); },
    tick() { playTone(880, 0.08, 'sine', 0.09); },
    reveal() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.2, 'triangle', 0.1, i * 0.065)); },
    sortOk() { playTone(587.33, 0.12, 'triangle', 0.11); playTone(880, 0.22, 'sine', 0.11, 0.08); },
    tile() { playTone(660 + Math.random() * 140, 0.07, 'sine', 0.06); },
    fanfare() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => playTone(f, 0.28, 'triangle', 0.11, i * 0.085)); },
  };

  /* ==================== SPEECH SYNTHESIS ==================== */
  function populateVoices() {
    const sel = $('dir-voice');
    if (!sel || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    const current = settings.voiceURI;
    sel.innerHTML = '<option value="">Auto Soft Kids Voice</option>';
    const eng = voices.filter((v) => /^en/i.test(v.lang));
    const list = eng.length ? eng : voices;
    for (const v of list) {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang})`;
      if (v.voiceURI === current) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (settings.voiceURI) {
      const found = voices.find((v) => v.voiceURI === settings.voiceURI);
      if (found) return found;
    }
    const preferred = ['Ana', 'Aria', 'Jenny', 'Samantha', 'Zira', 'Google US English', 'Natural'];
    for (const name of preferred) {
      const found = voices.find((v) => v.name.includes(name) && /^en/i.test(v.lang));
      if (found) return found;
    }
    return voices.find((v) => /^en/i.test(v.lang)) || voices[0] || null;
  }

  function cancelSpeech() {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {}
  }

  function speak(text, token, opts = {}) {
    if (!settings.voiceOn || !text || !('speechSynthesis' in window)) {
      return sleep(Math.max(550, Math.min(2600, (text || '').length * 42)) / settings.speed, token);
    }
    return new Promise((resolve) => {
      if (token !== runToken) return resolve(false);
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const v = pickVoice();
        try {
          if (v) u.voice = v;
        } catch {}
        u.rate = Math.max(0.7, Math.min(1.45, (opts.rate || 0.96) * settings.speed));
        u.pitch = opts.pitch || 1.08;
        u.volume = 1;
        let settled = false;
        const done = (ok) => {
          if (settled) return;
          settled = true;
          clearTimeout(guard);
          resolve(ok);
        };
        const maxWait = Math.max(8000, text.length * 220 / settings.speed + 5000);
        const guard = setTimeout(() => done(token === runToken), maxWait);
        u.onend = () => done(token === runToken);
        u.onerror = () => done(token === runToken);
        window.speechSynthesis.speak(u);
      } catch {
        sleep(900, token).then(resolve);
      }
    });
  }

  function sleep(ms, token) {
    return new Promise((resolve) => {
      const t = setTimeout(() => resolve(token === runToken), Math.max(16, ms));
      if (token !== runToken) {
        clearTimeout(t);
        resolve(false);
      }
    });
  }

  /* ==================== HELPERS ==================== */
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isCleanCaptureActive() {
    const isRec = Boolean(mediaRecorder && mediaRecorder.state === 'recording');
    return (Boolean(settings.exportMode) || document.body.classList.contains('clean-stage') || isRec) && !settings.showUIInCapture;
  }

  function applyExportModeUI() {
    document.body.classList.toggle('clean-stage', Boolean(settings.exportMode));
    document.body.classList.toggle('show-ui-capture', Boolean(settings.showUIInCapture));
    const btn = $('export-mode-btn');
    if (btn) btn.classList.toggle('active', Boolean(settings.exportMode));
    const cb = $('opt-show-ui-capture');
    if (cb) cb.checked = Boolean(settings.showUIInCapture);
    if (isCleanCaptureActive()) {
      const el = $('global-toast');
      if (el) el.classList.add('hidden');
      const pb = $('preflight-banner');
      if (pb) pb.classList.add('hidden');
      recPill.classList.add('hidden');
    }
  }

  function toast(msg, ms = 2600) {
    if (isCleanCaptureActive()) {
      console.info('[export-mode suppressed toast]', msg);
      return;
    }
    const el = $('global-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function getBadgeInfo(item) {
    const diet = String(item.diet || '').trim().toLowerCase();
    const cat = String(item.category || '').trim().toLowerCase();
    if (diet === 'herbivore' || cat === 'herbivore') return { cls: 'badge-herbivore', icon: '🌿', label: 'HERBIVORE • Plant Eater' };
    if (diet === 'carnivore' || cat === 'carnivore') return { cls: 'badge-carnivore', icon: '🥩', label: 'CARNIVORE • Meat Eater' };
    if (diet === 'omnivore' || cat === 'omnivore') return { cls: 'badge-omnivore', icon: '🍽️', label: 'OMNIVORE • Plants & Meat' };
    if (cat === 'fruit') return { cls: 'badge-fruit', icon: '🍎', label: 'YUMMY FRUIT' };
    if (cat === 'vegetable' || cat === 'veggie') return { cls: 'badge-vegetable', icon: '🥦', label: 'HEALTHY VEGGIE' };
    if (cat) return { cls: 'badge-default', icon: '⭐', label: cat.toUpperCase() };
    return null;
  }

  function artMarkup(item, cls = 'hero-art-img', emojiCls = 'hero-art-emoji') {
    const fb = esc(item.emoji || '✨');
    if (item.image_url) {
      return `<img class="${cls}" src="${esc(item.image_url)}" alt="${esc(item.name)}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='block';" /><span class="${emojiCls}" style="display:none">${fb}</span>`;
    }
    return `<span class="${emojiCls}">${fb}</span>`;
  }

  function burstConfetti(count = 36) {
    const colors = ['#f43f5e', '#facc15', '#10b981', '#38bdf8', '#a855f7', '#fb923c', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 160 + Math.random() * 320;
      p.style.left = '50%';
      p.style.top = '45%';
      p.style.background = colors[i % colors.length];
      p.style.borderRadius = i % 3 === 0 ? '50%' : '3px';
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist + 80}px`);
      p.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
      fxLayer.appendChild(p);
      setTimeout(() => p.remove(), 1700);
    }
  }

  function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildSpellingRow(word, big = false) {
    const letters = [...String(word || '').toUpperCase()];
    const cls = big ? 'spell-big-row' : 'spelling-row';
    const tiles = letters
      .map((ch, idx) =>
        ch === ' '
          ? `<span class="spell-tile space-tile" data-idx="${idx}"></span>`
          : `<span class="spell-tile" data-idx="${idx}" data-letter="${esc(ch)}">${esc(ch)}</span>`
      )
      .join('');
    return `<div class="${cls}" id="spelling-row">${tiles}</div>`;
  }

  /* ==================== STAGE STYLING & SLIDES ==================== */
  function applyStageAppearance() {
    const pack = getActivePack();
    const themeId = settings.themeOverride || pack.theme || 'orchard';
    stageFrame.classList.remove('ratio-16-9', 'ratio-9-16');
    stageFrame.classList.add(settings.aspect === '9:16' ? 'ratio-9-16' : 'ratio-16-9');
    THEMES.forEach((t) => stageFrame.classList.remove(`theme-${t.id}`));
    stageFrame.classList.add(`theme-${themeId}`);
    stageFrame.style.setProperty('--accent', pack.accentColor || '#f43f5e');
    channelNameEl.textContent = settings.channelName || BRAND_NAME;
    channelIconEl.textContent = settings.channelIcon || '⭐';
    stageBadge.textContent = pack.badge || pack.title.toUpperCase().slice(0, 12);
    $('aspect-16-btn').classList.toggle('active', settings.aspect === '16:9');
    $('aspect-9-btn').classList.toggle('active', settings.aspect === '9:16');
    updateCliCommand();
  }

  function rebuildSlides() {
    const pack = getActivePack();
    let items = (pack.items || []).filter((x) => x && (x.name || x.image_url));
    if (settings.shuffle) items = shuffleArr(items);
    activeItems = items;
    sortCounts = { herbivore: 0, carnivore: 0, omnivore: 0 };

    slides = [];
    if (settings.intro) slides.push({ type: 'intro' });

    if (settings.template === 'grid') {
      const perPage = 6;
      for (let i = 0; i < items.length; i += perPage) {
        slides.push({ type: 'grid', items: items.slice(i, i + perPage), startIdx: i });
      }
    } else {
      items.forEach((item, idx) => {
        slides.push({ type: settings.template, item, idx });
      });
    }

    if (settings.intro) slides.push({ type: 'outro' });
    if (!slides.length) slides.push({ type: 'intro' });

    if (currentSlideIdx >= slides.length) currentSlideIdx = 0;
    renderTimelineDots();
    updateProgressUI();
  }

  function renderTimelineDots() {
    timelineDots.innerHTML = '';
    const maxDots = Math.min(slides.length, 32);
    for (let i = 0; i < maxDots; i++) {
      const dot = document.createElement('button');
      dot.className = 'tl-dot' + (i === currentSlideIdx ? ' active' : '');
      dot.title = `Slide ${i + 1}`;
      dot.addEventListener('click', () => {
        stopPlayback();
        goToSlide(i, true);
      });
      timelineDots.appendChild(dot);
    }
  }

  function updateProgressUI() {
    const pct = slides.length > 1 ? (currentSlideIdx / (slides.length - 1)) * 100 : 100;
    progressFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    const s = slides[currentSlideIdx];
    if (!s) return;
    if (s.type === 'intro') slideCounter.textContent = 'INTRO';
    else if (s.type === 'outro') slideCounter.textContent = 'END';
    else if (s.type === 'grid') slideCounter.textContent = `PAGE ${currentSlideIdx}`;
    else slideCounter.textContent = `${(s.idx ?? 0) + 1} / ${activeItems.length}`;
    Array.from(timelineDots.children).forEach((dot, i) => dot.classList.toggle('active', i === currentSlideIdx));
  }

  function populatePackSelect() {
    packSelect.innerHTML = '';
    for (const p of packs) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.icon || '📦'} ${p.title} (${p.items.length})`;
      if (p.id === activePackId) opt.selected = true;
      packSelect.appendChild(opt);
    }
  }

  function updateCliCommand() {
    const pack = getActivePack();
    const input = pack.isBuiltIn ? `data/${pack.id}.json` : `data/${pack.id}.json`;
    const cmd = `python produce_videos.py --input ${input} --template ${settings.template} --aspect ${settings.aspect}`;
    const el = $('cli-command');
    if (el) el.textContent = cmd;
  }

  /* ==================== SCENE RENDERERS ==================== */
  function renderIntroHTML(pack) {
    const picks = activeItems.slice(0, 3);
    const stickers = picks
      .map((it) => `<div class="hero-sticker-card">${artMarkup(it, '', 'fallback-emoji')}</div>`)
      .join('');
    const formatNames = {
      showcase: 'FUN LEARNING SHOW',
      quiz: 'GUESS WHO? QUIZ!',
      sort: 'HERBIVORE vs CARNIVORE',
      spell: 'SPELL & LEARN!',
      shorts: 'QUICK KIDS SHORT',
      grid: 'SUPER PARADE!',
    };
    return `
      <div class="scene-hero">
        <span class="hero-pill">${esc(formatNames[settings.template] || pack.badge || 'KIDS SHOW')}</span>
        <h1 class="hero-title">${esc(pack.title)}</h1>
        <p class="hero-subtitle">${esc(pack.subtitle || 'Let’s learn together!')}</p>
        ${stickers ? `<div class="hero-stickers">${stickers}</div>` : ''}
      </div>
    `;
  }

  function renderOutroHTML(pack) {
    const picks = activeItems.slice(-3);
    const stickers = picks
      .map((it) => `<div class="hero-sticker-card">${artMarkup(it, '', 'fallback-emoji')}</div>`)
      .join('');
    return `
      <div class="scene-hero">
        <span class="hero-pill">🏆 YAY! YOU DID IT!</span>
        <h1 class="hero-title">${esc(settings.outroTitle || 'Great Job, Superstar!')}</h1>
        <p class="hero-subtitle">${esc(settings.outroSub || DEFAULT_OUTRO_SUB)}</p>
        ${stickers ? `<div class="hero-stickers">${stickers}</div>` : ''}
      </div>
    `;
  }

  function renderShowcaseHTML(item) {
    const badge = settings.diet ? getBadgeInfo(item) : null;
    const pills = [];
    if (settings.meta && item.food) pills.push(`<span class="meta-pill">🍴 ${esc(item.food)}</span>`);
    if (settings.meta && item.habitat) pills.push(`<span class="meta-pill">📍 ${esc(item.habitat)}</span>`);
    return `
      <div class="scene-showcase">
        <div class="art-pedestal">
          <div class="art-halo">${artMarkup(item)}</div>
          ${settings.sound && item.sound ? `<div class="sound-bubble">${esc(item.sound)}</div>` : ''}
        </div>
        <div class="info-panel">
          ${badge ? `<span class="diet-badge ${badge.cls}">${badge.icon} ${esc(badge.label)}</span>` : ''}
          <h2 class="item-title">${esc(item.name)}</h2>
          ${settings.spell ? buildSpellingRow(item.name) : ''}
          ${pills.length ? `<div class="meta-pills">${pills.join('')}</div>` : ''}
          ${settings.facts && settings.captions && item.fact ? `<div class="fact-card">💡 ${esc(item.fact)}</div>` : ''}
        </div>
      </div>
    `;
  }

  function renderQuizHTML(item, revealed = false) {
    const clueParts = [];
    if (item.diet) clueParts.push(`I am a ${item.diet}!`);
    if (item.food) clueParts.push(`I love ${item.food.toLowerCase()}!`);
    if (item.habitat) clueParts.push(`Home: ${item.habitat}`);
    const clue = clueParts.length ? clueParts.join(' • ') : `Hint: Starts with "${(item.name || '?')[0].toUpperCase()}"`;
    const badge = settings.diet ? getBadgeInfo(item) : null;
    return `
      <div class="scene-quiz">
        <div class="quiz-banner">${revealed ? '🎉 YES! IT IS...' : '❓ GUESS WHO I AM?'}</div>
        <div class="quiz-stage-box">
          <div class="quiz-halo ${revealed ? 'is-revealed' : 'is-hidden-silhouette'}" id="quiz-halo">
            ${artMarkup(item)}
          </div>
          ${revealed ? '' : '<div class="quiz-question-mark" id="quiz-qmark">?</div><div class="quiz-countdown" id="quiz-countdown">3</div>'}
        </div>
        ${revealed
          ? `<div class="quiz-answer">${esc(item.name)}!</div>${badge ? `<span class="diet-badge ${badge.cls}">${badge.icon} ${esc(badge.label)}</span>` : ''}${settings.facts && item.fact ? `<div class="fact-card" style="max-width:82%">💡 ${esc(item.fact)}</div>` : ''}`
          : `<div class="quiz-clue" id="quiz-clue">🔎 ${esc(clue)}</div>`}
      </div>
    `;
  }

  function renderSortHTML(item) {
    const hasOmni = activeItems.some((x) => String(x.diet || '').toLowerCase() === 'omnivore');
    return `
      <div class="scene-sort">
        <div class="sort-question" id="sort-question">Where does <strong>${esc(item.name)}</strong> belong?</div>
        <div class="sort-item-wrap" id="sort-card">
          ${artMarkup(item, '', 'hero-art-emoji')}
          <span class="sort-name">${esc(item.name)}</span>
        </div>
        <div class="sort-baskets ${hasOmni ? 'has-omni' : ''}">
          <div class="sort-basket basket-herb" id="basket-herbivore">
            <span class="basket-count" id="count-herbivore">${sortCounts.herbivore}</span>
            <span class="basket-icon">🌿</span>
            <span class="basket-title">HERBIVORE</span>
            <span class="basket-sub">Plant Eaters</span>
          </div>
          ${hasOmni ? `
          <div class="sort-basket basket-omni" id="basket-omnivore">
            <span class="basket-count" id="count-omnivore">${sortCounts.omnivore}</span>
            <span class="basket-icon">🍽️</span>
            <span class="basket-title">OMNIVORE</span>
            <span class="basket-sub">Plants &amp; Meat</span>
          </div>` : ''}
          <div class="sort-basket basket-carn" id="basket-carnivore">
            <span class="basket-count" id="count-carnivore">${sortCounts.carnivore}</span>
            <span class="basket-icon">🥩</span>
            <span class="basket-title">CARNIVORE</span>
            <span class="basket-sub">Meat Eaters</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderSpellHTML(item) {
    const badge = settings.diet ? getBadgeInfo(item) : null;
    return `
      <div class="scene-spell">
        ${badge ? `<span class="diet-badge ${badge.cls}">${badge.icon} ${esc(badge.label)}</span>` : ''}
        <div class="spell-card">${artMarkup(item)}</div>
        ${buildSpellingRow(item.name, true)}
        ${settings.sound && item.sound ? `<div class="hero-subtitle">“${esc(item.sound)}”</div>` : ''}
      </div>
    `;
  }

  function renderShortsHTML(item) {
    const badge = settings.diet ? getBadgeInfo(item) : null;
    return `
      <div class="scene-shorts">
        ${badge ? `<span class="diet-badge ${badge.cls}">${badge.icon} ${esc(badge.label)}</span>` : ''}
        <div class="shorts-art">${artMarkup(item)}</div>
        <h2 class="shorts-name">${esc(item.name)}</h2>
        ${settings.sound && item.sound ? `<div class="hero-subtitle">✨ ${esc(item.sound)}</div>` : ''}
      </div>
    `;
  }

  function renderGridHTML(slideItems) {
    const cards = slideItems
      .map(
        (it, i) => `
        <div class="grid-card" id="grid-card-${i}">
          ${artMarkup(it, '', 'fallback-emoji')}
          <span class="grid-label">${esc(it.name)}</span>
        </div>`
      )
      .join('');
    return `<div class="scene-grid">${cards}</div>`;
  }

  function renderCurrentSlideStatic() {
    const pack = getActivePack();
    const s = slides[currentSlideIdx];
    if (!s) return;
    updateProgressUI();
    if (s.type === 'intro') stageContent.innerHTML = renderIntroHTML(pack);
    else if (s.type === 'outro') stageContent.innerHTML = renderOutroHTML(pack);
    else if (s.type === 'showcase') stageContent.innerHTML = renderShowcaseHTML(s.item);
    else if (s.type === 'quiz') stageContent.innerHTML = renderQuizHTML(s.item, false);
    else if (s.type === 'sort') stageContent.innerHTML = renderSortHTML(s.item);
    else if (s.type === 'spell') stageContent.innerHTML = renderSpellHTML(s.item);
    else if (s.type === 'shorts') stageContent.innerHTML = renderShortsHTML(s.item);
    else if (s.type === 'grid') stageContent.innerHTML = renderGridHTML(s.items);
  }

  function renderThumbnailView() {
    isThumbnailMode = true;
    stopPlayback();
    applyStageAppearance();
    const pack = getActivePack();
    const picks = (pack.items || []).slice(0, 3);
    const stickers = picks
      .map((it) => `<div class="hero-sticker-card" style="width:24cqh;height:24cqh;border-width:6px;">${artMarkup(it, '', 'fallback-emoji')}</div>`)
      .join('');
    stageContent.innerHTML = `
      <div class="scene-hero" style="gap:3cqh;">
        <span class="hero-pill" style="font-size:3.8cqh;padding:1.1cqh 3.8cqh;">${esc(pack.badge || 'KIDS LEARNING')}</span>
        <h1 class="hero-title" style="font-size:clamp(42px,13cqh,150px);">${esc(pack.title)}</h1>
        <div class="hero-stickers" style="gap:3.6cqw;margin-top:0;">${stickers}</div>
      </div>
    `;
    slideCounter.textContent = 'KIDS HD';
    progressFill.style.width = '100%';
  }

  /* ==================== SPELLING KARAOKE ==================== */
  async function animateSpelling(word, token) {
    const row = $('spelling-row');
    if (!row) return true;
    const tiles = Array.from(row.querySelectorAll('.spell-tile'));
    for (const tile of tiles) {
      if (token !== runToken) return false;
      const letter = tile.getAttribute('data-letter');
      if (!letter) continue;
      tile.classList.add('is-lit');
      sfx.tile();
      const spokenLetter = letter === 'A' ? 'Ay' : letter;
      await speak(spokenLetter, token, { rate: 1.05, pitch: 1.14 });
      tile.classList.remove('is-lit');
      tile.classList.add('is-done');
      await sleep(80 / settings.speed, token);
    }
    return token === runToken;
  }

  /* ==================== PREFLIGHT & SIDECAR ==================== */
  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function sanitizeTtsPhrase(text) {
    return String(text || '')
      .replace(/\s+/g, ' ')
      .replace(/\b([a-zA-Z]{2,})\s+\1\b/gi, '$1')
      .replace(/\bwonderkids(\s+studio)?\b/gi, BRAND_NAME)
      .trim();
  }

  function runPackPreflight(checkNetwork = false) {
    const pack = getActivePack();
    const items = (pack.items || []).filter(Boolean);
    let blockingCount = 0;
    let warningCount = 0;
    const rows = items.map((it, idx) => {
      const issues = [];
      let severity = 'pass';
      const hasUrl = Boolean(it.image_url && /^https?:\/\//i.test(it.image_url));
      const hasEmoji = Boolean(it.emoji && it.emoji.trim());
      if (!it.name || !it.name.trim()) {
        issues.push('Missing item name');
        severity = 'block';
      }
      if (!hasUrl && !hasEmoji) {
        issues.push('Missing image URL and fallback icon');
        severity = 'block';
      } else if (!hasUrl && hasEmoji) {
        issues.push('No image_url (falling back to emoji)');
        if (severity === 'pass') severity = 'warn';
      }
      const spoken = sanitizeTtsPhrase(buildNarration(it));
      if (!spoken) {
        issues.push('Empty TTS script');
        severity = 'block';
      }
      if (/wonderkids/i.test(spoken)) {
        issues.push('Leftover WonderKids brand text');
        severity = 'block';
      }
      if (severity === 'block') blockingCount++;
      else if (severity === 'warn') warningCount++;
      return {
        index: idx + 1,
        name: it.name || '',
        imageUrl: it.image_url || '',
        emoji: it.emoji || '',
        assetId: hasUrl ? it.image_url : (hasEmoji ? `emoji:${it.emoji}` : 'missing'),
        spokenScript: spoken,
        severity,
        issues,
      };
    });

    if (/wonderkids/i.test(settings.channelName || '')) {
      blockingCount++;
    }

    const report = {
      checkedAt: new Date().toISOString(),
      brand: BRAND_NAME,
      packId: pack.id,
      packTitle: pack.title,
      itemCount: rows.length,
      blockingCount,
      warningCount,
      ok: blockingCount === 0,
      items: rows,
    };
    lastPreflightReport = report;
    const banner = $('preflight-banner');
    const bText = $('preflight-banner-text');
    if (banner && bText) {
      if (isCleanCaptureActive() || (blockingCount === 0 && warningCount === 0)) {
        banner.classList.add('hidden');
      } else {
        bText.textContent = `⚠️ Preflight: ${blockingCount} blocking, ${warningCount} warning(s) in "${pack.title}"`;
        banner.classList.remove('hidden');
      }
    }
    if (checkNetwork) {
      rows.forEach((r, idx) => {
        if (!r.imageUrl) return;
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => {
          r.issues.push('Image URL failed to load');
          r.severity = 'block';
          const pill = $(`pf-status-${idx}`);
          if (pill) { pill.className = 'pf-pill pf-block'; pill.textContent = 'BLOCK'; }
          const note = $(`pf-note-${idx}`);
          if (note) note.textContent = r.issues.join(' • ');
          lastPreflightReport.blockingCount++;
          lastPreflightReport.ok = false;
        };
        img.src = r.imageUrl;
      });
    }
    return report;
  }

  function renderPreflightModal(report) {
    const sum = $('preflight-summary');
    const tbody = $('preflight-tbody');
    if (!sum || !tbody) return;
    sum.textContent = report.blockingCount > 0
      ? `BLOCKED: ${report.blockingCount} blocking, ${report.warningCount} warning(s) across ${report.itemCount} items.`
      : report.warningCount > 0
        ? `READY WITH WARNINGS: ${report.warningCount} warning(s) across ${report.itemCount} items.`
        : `PASS: All ${report.itemCount} items verified (brand=${settings.channelName || BRAND_NAME}).`;
    tbody.innerHTML = report.items.map((r, idx) => `
      <tr>
        <td style="text-align:center;font-weight:800;color:#64748b">${r.index}</td>
        <td><div class="thumb-cell">${r.imageUrl ? `<img src="${esc(r.imageUrl)}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.parentElement.textContent='${esc(r.emoji || '⚠️')}';" />` : esc(r.emoji || '⚠️')}</div></td>
        <td style="font-weight:800">${esc(r.name)}</td>
        <td style="font-size:11px;color:#475569;word-break:break-all">${esc(r.assetId)}<div id="pf-note-${idx}" style="color:#be123c;font-weight:700">${esc(r.issues.join(' • '))}</div></td>
        <td style="font-size:11px;color:#334155">${esc(r.spokenScript)}</td>
        <td style="text-align:center"><span id="pf-status-${idx}" class="pf-pill pf-${r.severity}">${r.severity.toUpperCase()}</span></td>
        <td style="text-align:center"><button class="row-btn" data-pf-hear="${idx}">🔊</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('button[data-pf-hear]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = report.items[Number(btn.dataset.pfHear)];
        if (item) speak(item.spokenScript, runToken);
      });
    });
  }

  function buildExportManifest() {
    const pack = getActivePack();
    const entries = executedTimeline.slice();
    const durMs = runEndMs > runStartMs ? Math.round(runEndMs - runStartMs) : (entries.length ? entries[entries.length - 1].endMs : 0);
    const itemEntries = entries.filter((e) => e.type !== 'intro' && e.type !== 'outro');
    const firstItem = itemEntries.length ? itemEntries[0].label : '';
    const lastItem = itemEntries.length ? itemEntries[itemEntries.length - 1].label : '';
    return {
      brand: settings.channelName || BRAND_NAME,
      app: 'ASK Kids Video Production House',
      exportedAt: new Date().toISOString(),
      packId: pack.id,
      packTitle: pack.title,
      template: settings.template,
      aspect: settings.aspect,
      range: {
        start: firstItem,
        end: lastItem,
        itemCount: itemEntries.length || activeItems.length,
        executed: entries.length > 0,
      },
      durationMs: durMs,
      durationSec: Number((durMs / 1000).toFixed(2)),
      chapters: entries.map((e) => ({ timestamp: e.timestamp, startMs: e.startMs, label: e.label })),
      spokenScript: entries.map((e) => ({ timestamp: e.timestamp, label: e.label, spoken: e.spokenScript })),
      verifiedAssets: (pack.items || []).map((it) => ({
        name: it.name,
        assetId: it.image_url || (it.emoji ? `emoji:${it.emoji}` : 'missing'),
        verified: Boolean(it.image_url || it.emoji),
      })),
      timeline: entries,
    };
  }

  function downloadSidecar(stem = null) {
    const manifest = buildExportManifest();
    const name = stem || `${manifest.packId}_${manifest.template}_${manifest.aspect.replace(':', 'x')}.sidecar.json`;
    downloadFile(name.endsWith('.json') ? name : `${name}.sidecar.json`, JSON.stringify(manifest, null, 2), 'application/json');
    toast('Sidecar JSON exported!');
    return manifest;
  }

  /* ==================== SHOW RUNNER (AUTO-PLAY) ==================== */
  function buildNarration(item) {
    if (item.narration) return sanitizeTtsPhrase(item.narration);
    const parts = [item.name + '!'];
    const d = String(item.diet || '').toLowerCase();
    if (d === 'herbivore') parts.push(`${item.name} is a herbivore. It eats plants!`);
    else if (d === 'carnivore') parts.push(`${item.name} is a carnivore. It eats meat!`);
    else if (d === 'omnivore') parts.push(`${item.name} is an omnivore. It eats both plants and meat!`);
    if (item.sound) parts.push(item.sound);
    if (settings.facts && item.fact) parts.push(item.fact);
    return sanitizeTtsPhrase(parts.join(' '));
  }

  async function runSlide(idx, token) {
    const pack = getActivePack();
    const s = slides[idx];
    if (!s || token !== runToken) return false;
    currentSlideIdx = idx;
    updateProgressUI();

    if (s.type === 'intro') {
      stageContent.innerHTML = renderIntroHTML(pack);
      statusLine.textContent = `Intro: ${pack.title}`;
      sfx.fanfare();
      burstConfetti(28);
      const introLead = /[!?.]$/.test((pack.title || '').trim()) ? pack.title : `${pack.title}!`;
      await speak(`${introLead} ${pack.subtitle || 'Let us learn together!'}`, token);
      return sleep(650 / settings.speed, token);
    }

    if (s.type === 'outro') {
      stageContent.innerHTML = renderOutroHTML(pack);
      statusLine.textContent = 'Finale! Great job!';
      sfx.fanfare();
      burstConfetti(52);
      await speak(`${settings.outroTitle || 'Great job, superstar!'} ${settings.outroSub || DEFAULT_OUTRO_SUB}`, token);
      return sleep(isCleanCaptureActive() ? 140 : 650 / settings.speed, token);
    }

    if (s.type === 'showcase') {
      const it = s.item;
      stageContent.innerHTML = renderShowcaseHTML(it);
      statusLine.textContent = `Showing: ${it.name} (${idx}/${activeItems.length})`;
      sfx.pop();
      await speak(buildNarration(it), token);
      if (settings.spell && it.name && it.name.length <= 14) {
        if (!(await animateSpelling(it.name, token))) return false;
        await speak(it.name + '!', token, { pitch: 1.12 });
      }
      burstConfetti(16);
      return sleep(750 / settings.speed, token);
    }

    if (s.type === 'quiz') {
      const it = s.item;
      stageContent.innerHTML = renderQuizHTML(it, false);
      statusLine.textContent = `Guess Who? #${(s.idx ?? 0) + 1}`;
      sfx.pop();
      await speak('Guess who I am?', token);
      for (const n of [3, 2, 1]) {
        if (token !== runToken) return false;
        const cd = $('quiz-countdown');
        if (cd) cd.textContent = String(n);
        sfx.tick();
        await speak(String(n), token, { rate: 1.05 });
        await sleep(320 / settings.speed, token);
      }
      if (token !== runToken) return false;
      stageContent.innerHTML = renderQuizHTML(it, true);
      sfx.reveal();
      burstConfetti(34);
      const dietTxt = it.diet ? ` It is a ${it.diet}!` : '';
      await speak(`It's a ${it.name}!${dietTxt} ${settings.facts && it.fact ? it.fact : ''}`, token);
      return sleep(900 / settings.speed, token);
    }

    if (s.type === 'sort') {
      const it = s.item;
      stageContent.innerHTML = renderSortHTML(it);
      statusLine.textContent = `Sorting: ${it.name}`;
      sfx.pop();
      const targetDiet = String(it.diet || 'herbivore').toLowerCase();
      const valid = ['herbivore', 'carnivore', 'omnivore'].includes(targetDiet) ? targetDiet : 'herbivore';
      await speak(`Is ${it.name} a herbivore or a carnivore?`, token);
      await sleep(750 / settings.speed, token);
      if (token !== runToken) return false;
      const card = $('sort-card');
      const hasOmni = !!$('basket-omnivore');
      if (card) {
        if (valid === 'herbivore') card.classList.add('fly-left');
        else if (valid === 'carnivore') card.classList.add('fly-right');
        else card.classList.add(hasOmni ? 'fly-center' : 'fly-left');
      }
      const basket = $(`basket-${valid}`);
      if (basket) basket.classList.add('is-winner');
      sortCounts[valid] = (sortCounts[valid] || 0) + 1;
      const countEl = $(`count-${valid}`);
      if (countEl) countEl.textContent = String(sortCounts[valid]);
      const qEl = $('sort-question');
      const label = valid === 'herbivore' ? 'a HERBIVORE (plant eater)!' : valid === 'carnivore' ? 'a CARNIVORE (meat eater)!' : 'an OMNIVORE (eats both)!';
      if (qEl) qEl.innerHTML = `✅ <strong>${esc(it.name)}</strong> is ${label}`;
      sfx.sortOk();
      burstConfetti(24);
      await speak(`Yes! ${it.name} is ${label.replace(/[()]/g, '')}`, token);
      return sleep(850 / settings.speed, token);
    }

    if (s.type === 'spell') {
      const it = s.item;
      stageContent.innerHTML = renderSpellHTML(it);
      statusLine.textContent = `Spelling: ${it.name}`;
      sfx.pop();
      await speak(`${it.name}! Let's spell it together.`, token);
      if (!(await animateSpelling(it.name, token))) return false;
      sfx.reveal();
      burstConfetti(22);
      await speak(`${it.name}!`, token, { pitch: 1.14 });
      return sleep(750 / settings.speed, token);
    }

    if (s.type === 'shorts') {
      const it = s.item;
      stageContent.innerHTML = renderShortsHTML(it);
      statusLine.textContent = `Short: ${it.name}`;
      sfx.pop();
      const shortLine = it.diet ? `${it.name}! ${it.diet}!` : `${it.name}! ${it.sound || ''}`;
      await speak(shortLine, token, { rate: 1.08, pitch: 1.12 });
      burstConfetti(14);
      return sleep(450 / settings.speed, token);
    }

    if (s.type === 'grid') {
      stageContent.innerHTML = renderGridHTML(s.items);
      statusLine.textContent = `Grid Parade (${s.items.length} items)`;
      sfx.pop();
      await sleep(350 / settings.speed, token);
      for (let i = 0; i < s.items.length; i++) {
        if (token !== runToken) return false;
        s.items.forEach((_, j) => {
          const el = $(`grid-card-${j}`);
          if (el) el.classList.toggle('is-spotlight', j === i);
        });
        sfx.tile();
        await speak(s.items[i].name + '!', token, { rate: 1.05 });
        await sleep(300 / settings.speed, token);
      }
      return sleep(650 / settings.speed, token);
    }
    return true;
  }

  async function startPlayback(fromIdx = currentSlideIdx) {
    ensureAudio();
    runToken++;
    const token = runToken;
    isPlaying = true;
    isFinished = false;
    isThumbnailMode = false;
    executedTimeline = [];
    runStartMs = 0;
    runEndMs = 0;
    updatePlayButtons();

    // Pre-roll settle guard (250ms) before starting TTS/slide animations
    await sleep(250, token);
    if (token !== runToken) return;
    runStartMs = performance.now();

    for (let i = fromIdx; i < slides.length; i++) {
      const s = slides[i];
      const stMs = Math.max(0, Math.round(performance.now() - runStartMs));
      const label = s.type === 'intro' ? 'Intro' : s.type === 'outro' ? 'Outro' : s.type === 'grid' ? `Page ${i}` : (s.item?.name || `Slide ${i + 1}`);
      const spokenScript = s.type === 'intro'
        ? sanitizeTtsPhrase(`${getActivePack().title}! ${getActivePack().subtitle || ''}`)
        : s.type === 'outro'
          ? sanitizeTtsPhrase(`${settings.outroTitle || 'Great job, superstar!'} ${settings.outroSub || DEFAULT_OUTRO_SUB}`)
          : s.item ? buildNarration(s.item) : label;
      const entry = {
        index: i + 1,
        type: s.type,
        label,
        spokenScript,
        assetId: s.item ? (s.item.image_url || (s.item.emoji ? `emoji:${s.item.emoji}` : 'missing')) : '',
        startMs: stMs,
        endMs: stMs,
        timestamp: formatMMSS(stMs / 1000),
      };
      executedTimeline.push(entry);
      const ok = await runSlide(i, token);
      entry.endMs = Math.max(stMs, Math.round(performance.now() - runStartMs));
      if (!ok || token !== runToken) return;
    }

    runEndMs = performance.now();
    isPlaying = false;
    isFinished = true;
    statusLine.textContent = 'Show finished!';
    updatePlayButtons();
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      stopRecording();
    }
  }

  function stopPlayback() {
    runToken++;
    isPlaying = false;
    cancelSpeech();
    updatePlayButtons();
  }

  function goToSlide(idx, renderStatic = true) {
    currentSlideIdx = Math.max(0, Math.min(slides.length - 1, idx));
    if (renderStatic) renderCurrentSlideStatic();
    updateProgressUI();
  }

  function updatePlayButtons() {
    playShowBtn.innerHTML = isPlaying
      ? '<span class="btn-ic">⏸</span><span class="btn-tx">Pause</span>'
      : '<span class="btn-ic">▶</span><span class="btn-tx">Play Show</span>';
    pauseToggleBtn.textContent = isPlaying ? '⏸' : '▶';
  }

  /* ==================== LIVE IN-BROWSER RECORDING ==================== */
  async function toggleRecording() {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      stopRecording();
      return;
    }
    const pf = runPackPreflight(false);
    if (!pf.ok) {
      renderPreflightModal(pf);
      $('preflight-modal')?.classList.remove('hidden');
      toast(`Preflight blocked recording: ${pf.blockingCount} issue(s).`);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      toast('Screen recording unavailable. Use produce_videos.py for full HD MP4!');
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
        preferCurrentTab: true,
      });
      recordedChunks = [];
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';
      mediaRecorder = new MediaRecorder(mediaStream, { mimeType: mime, videoBitsPerSecond: 6000000 });
      mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) recordedChunks.push(e.data); };
      mediaRecorder.onstop = () => {
        const stem = `${getActivePack().id}_${settings.template}_${settings.aspect.replace(':', 'x')}`;
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${stem}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        recordBtn.classList.remove('is-recording');
        recordBtn.innerHTML = '<span class="btn-ic">●</span><span class="btn-tx">Record</span>';
        recPill.classList.add('hidden');
        settings.exportMode = false;
        applyExportModeUI();
        if (mediaStream) mediaStream.getTracks().forEach((t) => t.stop());
        downloadSidecar(stem);
        toast('Video + JSON sidecar downloaded!');
      };
      settings.exportMode = true;
      applyExportModeUI();
      mediaRecorder.start();
      recordBtn.classList.add('is-recording');
      recordBtn.innerHTML = '<span class="btn-ic">■</span><span class="btn-tx">Stop Rec</span>';
      if (!isCleanCaptureActive()) recPill.classList.remove('hidden');
      await sleep(250, runToken);
      startPlayback(0);
    } catch {
      toast('Recording cancelled.');
    }
  }

  function stopRecording() {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.stop();
    }
  }

  /* ==================== CSV & JSON PARSERS ==================== */
  function detectDelimiter(text) {
    const first = (text.split(/\r?\n/)[0] || '');
    const commas = (first.match(/,/g) || []).length;
    const tabs = (first.match(/\t/g) || []).length;
    const semis = (first.match(/;/g) || []).length;
    if (tabs > commas && tabs >= semis) return '\t';
    if (semis > commas) return ';';
    return ',';
  }

  function parseCSV(raw) {
    const text = String(raw || '').replace(/^\uFEFF/, '').trim();
    if (!text) return [];
    const delim = detectDelimiter(text);
    const rows = [];
    let cur = '';
    let row = [];
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') { cur += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cur += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === delim) { row.push(cur.trim()); cur = ''; }
        else if (ch === '\r' && next === '\n') { row.push(cur.trim()); rows.push(row); row = []; cur = ''; i++; }
        else if (ch === '\n' || ch === '\r') { row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
        else cur += ch;
      }
    }
    row.push(cur.trim());
    if (row.some((c) => c !== '')) rows.push(row);
    if (rows.length < 2) return [];

    const headerMap = {
      name: 'name', title: 'name', label: 'name', word: 'name', animal: 'name', fruit: 'name',
      image_url: 'image_url', image: 'image_url', img: 'image_url', url: 'image_url', photo: 'image_url', picture: 'image_url', src: 'image_url',
      emoji: 'emoji', icon: 'emoji',
      category: 'category', group: 'category', type: 'category',
      diet: 'diet', food_type: 'diet', eats_type: 'diet',
      sound: 'sound', sfx: 'sound', noise: 'sound',
      food: 'food', eats: 'food', taste: 'food',
      habitat: 'habitat', home: 'habitat', place: 'habitat',
      color: 'color', accent: 'color',
      fact: 'fact', fun_fact: 'fact', description: 'fact', note: 'fact',
      narration: 'narration', script: 'narration', voiceover: 'narration',
    };
    const headers = rows[0].map((h) => headerMap[h.toLowerCase().trim().replace(/\s+/g, '_')] || h.toLowerCase().trim());
    const out = [];
    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      if (!cells.some((c) => c !== '')) continue;
      const obj = {};
      headers.forEach((key, ci) => {
        if (cells[ci] !== undefined && cells[ci] !== '') obj[key] = cells[ci];
      });
      if (obj.name || obj.image_url) {
        if (!obj.name) obj.name = `Item ${r}`;
        out.push(normalizeItem(obj));
      }
    }
    return out;
  }

  function normalizeItem(raw) {
    return {
      name: String(raw.name || 'Untitled').trim(),
      image_url: String(raw.image_url || raw.image || raw.url || '').trim(),
      emoji: String(raw.emoji || raw.icon || '').trim(),
      category: String(raw.category || '').trim().toLowerCase(),
      diet: String(raw.diet || '').trim().toLowerCase(),
      sound: String(raw.sound || '').trim(),
      food: String(raw.food || '').trim(),
      habitat: String(raw.habitat || '').trim(),
      color: String(raw.color || '').trim(),
      fact: String(raw.fact || '').trim(),
      narration: String(raw.narration || '').trim(),
    };
  }

  function parseAnyText(text, fallbackTitle = 'Imported Pack') {
    const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!trimmed) throw new Error('Empty input');
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return {
          title: fallbackTitle,
          subtitle: 'Custom JSON Pack',
          badge: fallbackTitle.toUpperCase().slice(0, 12),
          theme: 'sky',
          accentColor: '#6366f1',
          icon: '📦',
          items: parsed.map(normalizeItem),
        };
      }
      if (parsed && Array.isArray(parsed.items)) {
        return {
          title: parsed.title || fallbackTitle,
          subtitle: parsed.subtitle || 'Custom JSON Pack',
          badge: parsed.badge || (parsed.title || fallbackTitle).toUpperCase().slice(0, 12),
          theme: parsed.theme || 'sky',
          accentColor: parsed.accentColor || '#6366f1',
          icon: parsed.icon || '📦',
          items: parsed.items.map(normalizeItem),
        };
      }
      throw new Error('JSON must be an array of items or an object with an "items" array.');
    }
    const items = parseCSV(trimmed);
    if (!items.length) throw new Error('No valid CSV rows found. Include a header row like: name,image_url');
    return {
      title: fallbackTitle,
      subtitle: 'Imported from CSV',
      badge: fallbackTitle.toUpperCase().slice(0, 12),
      theme: 'orchard',
      accentColor: '#10b981',
      icon: '📄',
      items,
    };
  }

  function toCSV(items) {
    const cols = ['name', 'image_url', 'emoji', 'category', 'diet', 'sound', 'food', 'habitat', 'color', 'fact'];
    const escCSV = (v) => {
      const s = String(v ?? '');
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(','), ...items.map((it) => cols.map((c) => escCSV(it[c] || '')).join(','))].join('\n');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  /* ==================== PACK MANAGER MODAL ==================== */
  function openPackModal() {
    stopPlayback();
    $('pack-modal').classList.remove('hidden');
    populateMetaThemeSelect();
    renderPackEditor();
  }

  function closePackModal() {
    $('pack-modal').classList.add('hidden');
    applyStageAppearance();
    rebuildSlides();
    goToSlide(0, true);
  }

  function populateMetaThemeSelect() {
    const sel = $('meta-theme');
    sel.innerHTML = THEMES.map((t) => `<option value="${t.id}">${t.icon} ${t.name}</option>`).join('');
  }

  function renderPackEditor() {
    const pack = getActivePack();
    $('meta-title').value = pack.title || '';
    $('meta-subtitle').value = pack.subtitle || '';
    $('meta-badge').value = pack.badge || '';
    $('meta-theme').value = pack.theme || 'orchard';
    $('meta-color').value = pack.accentColor || '#f43f5e';
    $('delete-pack-btn').classList.toggle('hidden', !!pack.isBuiltIn);
    $('table-count-label').textContent = `${pack.items.length} item${pack.items.length === 1 ? '' : 's'}${pack.isBuiltIn ? ' (built-in)' : ' (custom)'}`;

    const tbody = $('editor-tbody');
    tbody.innerHTML = '';
    pack.items.forEach((it, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:800;color:#64748b;text-align:center">${idx + 1}</td>
        <td>
          <div class="thumb-cell" id="thumb-${idx}">
            ${it.image_url ? `<img src="${esc(it.image_url)}" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('is-bad');this.style.display='none';" onload="this.parentElement.classList.add('is-ok');" />` : esc(it.emoji || '❔')}
          </div>
        </td>
        <td><input data-k="name" data-i="${idx}" value="${esc(it.name)}" /></td>
        <td><input data-k="image_url" data-i="${idx}" value="${esc(it.image_url)}" placeholder="https://... or ./assets/..." /></td>
        <td><input data-k="emoji" data-i="${idx}" value="${esc(it.emoji)}" placeholder="🦁" style="text-align:center" /></td>
        <td>
          <select data-k="diet" data-i="${idx}">
            <option value="" ${!it.diet ? 'selected' : ''}>—</option>
            <option value="herbivore" ${it.diet === 'herbivore' ? 'selected' : ''}>🌿 Herbivore</option>
            <option value="carnivore" ${it.diet === 'carnivore' ? 'selected' : ''}>🥩 Carnivore</option>
            <option value="omnivore" ${it.diet === 'omnivore' ? 'selected' : ''}>🍽️ Omnivore</option>
          </select>
        </td>
        <td><input data-k="sound" data-i="${idx}" value="${esc(it.sound)}" placeholder="Roar!" /></td>
        <td><input data-k="food" data-i="${idx}" value="${esc(it.food)}" placeholder="Leaves" /></td>
        <td><input data-k="habitat" data-i="${idx}" value="${esc(it.habitat)}" placeholder="Savanna" /></td>
        <td><input data-k="fact" data-i="${idx}" value="${esc(it.fact)}" placeholder="Short fun fact..." /></td>
        <td>
          <div class="row-btns">
            <button class="row-btn" data-act="up" data-i="${idx}" title="Move Up">↑</button>
            <button class="row-btn" data-act="down" data-i="${idx}" title="Move Down">↓</button>
            <button class="row-btn del" data-act="del" data-i="${idx}" title="Delete">✕</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('input, select').forEach((el) => {
      el.addEventListener('change', (e) => {
        const i = Number(e.target.dataset.i);
        const k = e.target.dataset.k;
        pack.items[i][k] = e.target.value.trim();
        persistPack(pack);
        if (k === 'image_url' || k === 'emoji') renderPackEditor();
        populatePackSelect();
      });
    });

    tbody.querySelectorAll('button[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.i);
        const act = btn.dataset.act;
        if (act === 'del') pack.items.splice(i, 1);
        else if (act === 'up' && i > 0) [pack.items[i - 1], pack.items[i]] = [pack.items[i], pack.items[i - 1]];
        else if (act === 'down' && i < pack.items.length - 1) [pack.items[i], pack.items[i + 1]] = [pack.items[i + 1], pack.items[i]];
        persistPack(pack);
        populatePackSelect();
        renderPackEditor();
      });
    });
  }

  function createCustomPack(data) {
    const slug = (data.title || 'custom').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'custom';
    const id = `${slug}_${Date.now().toString(36).slice(-4)}`;
    const pack = {
      id,
      title: data.title || 'My Custom Pack',
      subtitle: data.subtitle || 'Custom Kids Learning Pack',
      badge: (data.badge || data.title || 'CUSTOM').toUpperCase().slice(0, 14),
      theme: data.theme || 'orchard',
      accentColor: data.accentColor || '#6366f1',
      icon: data.icon || '✨',
      isBuiltIn: false,
      items: data.items || [],
    };
    packs.push(pack);
    activePackId = pack.id;
    persistPack(pack);
    populatePackSelect();
    renderPackEditor();
    applyStageAppearance();
    rebuildSlides();
    toast(`✅ Created pack "${pack.title}" (${pack.items.length} items)`);
  }

  function handleImportedFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const base = file.name.replace(/\.(json|csv)$/i, '').replace(/[_-]+/g, ' ');
        const niceTitle = base.replace(/\b\w/g, (c) => c.toUpperCase());
        const parsed = parseAnyText(String(reader.result || ''), niceTitle);
        createCustomPack(parsed);
      } catch (err) {
        toast(`Import error: ${err.message}`, 4000);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function checkImageURLs() {
    const pack = getActivePack();
    let ok = 0;
    let bad = 0;
    let pending = 0;
    pack.items.forEach((it, idx) => {
      const cell = $(`thumb-${idx}`);
      if (!it.image_url) { bad++; if (cell) cell.classList.add('is-bad'); return; }
      pending++;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        ok++; pending--;
        if (cell) { cell.classList.remove('is-bad'); cell.classList.add('is-ok'); }
        if (pending === 0) toast(`URL Check: ${ok} loaded OK, ${bad} missing/broken`);
      };
      img.onerror = () => {
        bad++; pending--;
        if (cell) { cell.classList.remove('is-ok'); cell.classList.add('is-bad'); }
        if (pending === 0) toast(`URL Check: ${ok} loaded OK, ${bad} missing/broken`);
      };
      img.src = it.image_url;
    });
    if (pending === 0) toast(`URL Check: ${ok} loaded OK, ${bad} missing/empty`);
  }

  /* ==================== DIRECTOR MODAL ==================== */
  function openDirectorModal() {
    populateVoices();
    const sw = $('theme-swatches');
    const pack = getActivePack();
    const activeTheme = settings.themeOverride || pack.theme;
    sw.innerHTML = THEMES.map(
      (t) => `<button class="theme-swatch ${t.id === activeTheme ? 'active' : ''}" data-theme="${t.id}" style="background:${t.preview}">${t.icon} ${t.name}</button>`
    ).join('');
    sw.querySelectorAll('.theme-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.themeOverride = btn.dataset.theme;
        saveSettings();
        sw.querySelectorAll('.theme-swatch').forEach((b) => b.classList.toggle('active', b === btn));
        applyStageAppearance();
      });
    });

    $('dir-channel').value = settings.channelName;
    $('dir-channel-icon').value = settings.channelIcon;
    $('dir-outro-title').value = settings.outroTitle;
    $('dir-outro-sub').value = settings.outroSub;
    $('dir-speed').value = String(settings.speed);
    $('opt-spell').checked = settings.spell;
    $('opt-facts').checked = settings.facts;
    $('opt-diet').checked = settings.diet;
    $('opt-sound').checked = settings.sound;
    $('opt-meta').checked = settings.meta;
    $('opt-intro').checked = settings.intro;
    $('opt-shuffle').checked = settings.shuffle;
    $('opt-captions').checked = settings.captions;
    const uic = $('opt-show-ui-capture');
    if (uic) uic.checked = Boolean(settings.showUIInCapture);
    updateCliCommand();
    $('director-modal').classList.remove('hidden');
  }

  function closeDirectorModal() {
    $('director-modal').classList.add('hidden');
  }

  /* ==================== EVENT WIRING ==================== */
  function bindEvents() {
    packSelect.addEventListener('change', () => {
      stopPlayback();
      activePackId = packSelect.value;
      settings.themeOverride = '';
      saveSettings();
      const pack = getActivePack();
      if (pack.defaultTemplate) {
        settings.template = pack.defaultTemplate;
        templateSelect.value = pack.defaultTemplate;
      }
      applyStageAppearance();
      rebuildSlides();
      goToSlide(0, true);
    });

    templateSelect.addEventListener('change', () => {
      stopPlayback();
      settings.template = templateSelect.value;
      saveSettings();
      applyStageAppearance();
      rebuildSlides();
      goToSlide(0, true);
    });

    ['aspect-16-btn', 'aspect-9-btn'].forEach((id) => {
      $(id).addEventListener('click', (e) => {
        settings.aspect = e.currentTarget.dataset.aspect;
        saveSettings();
        applyStageAppearance();
      });
    });

    playShowBtn.addEventListener('click', () => (isPlaying ? stopPlayback() : startPlayback(isFinished ? 0 : currentSlideIdx)));
    pauseToggleBtn.addEventListener('click', () => (isPlaying ? stopPlayback() : startPlayback(isFinished ? 0 : currentSlideIdx)));
    restartBtn().addEventListener('click', () => startPlayback(0));
    $('prev-slide-btn').addEventListener('click', () => { stopPlayback(); goToSlide(currentSlideIdx - 1, true); });
    $('next-slide-btn').addEventListener('click', () => { stopPlayback(); goToSlide(currentSlideIdx + 1, true); });
    recordBtn.addEventListener('click', toggleRecording);

    $('fullscreen-btn').addEventListener('click', () => {
      if (!document.fullscreenElement) stageFrame.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });

    $('sfx-toggle-btn').addEventListener('click', (e) => {
      settings.sfxOn = !settings.sfxOn;
      saveSettings();
      e.currentTarget.classList.toggle('active', settings.sfxOn);
    });
    $('voice-toggle-btn').addEventListener('click', (e) => {
      settings.voiceOn = !settings.voiceOn;
      saveSettings();
      e.currentTarget.classList.toggle('active', settings.voiceOn);
      if (!settings.voiceOn) cancelSpeech();
    });

    // Pack modal
    $('manage-pack-btn').addEventListener('click', openPackModal);
    $('close-pack-modal').addEventListener('click', closePackModal);
    $('save-close-pack-btn').addEventListener('click', closePackModal);
    $('file-import-input').addEventListener('change', (e) => {
      handleImportedFile(e.target.files?.[0]);
      e.target.value = '';
    });

    const dz = $('dropzone');
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('is-dragover');
      handleImportedFile(e.dataTransfer?.files?.[0]);
    });

    $('open-paste-btn').addEventListener('click', () => $('paste-box').classList.toggle('hidden'));
    $('paste-cancel-btn').addEventListener('click', () => $('paste-box').classList.add('hidden'));
    $('paste-create-btn').addEventListener('click', () => {
      try {
        const parsed = parseAnyText($('paste-textarea').value, 'Pasted Pack');
        createCustomPack(parsed);
        $('paste-box').classList.add('hidden');
        $('paste-textarea').value = '';
      } catch (err) { toast(err.message, 3500); }
    });
    $('paste-append-btn').addEventListener('click', () => {
      try {
        const parsed = parseAnyText($('paste-textarea').value, 'Appended');
        const pack = getActivePack();
        pack.items.push(...parsed.items);
        persistPack(pack);
        populatePackSelect();
        renderPackEditor();
        $('paste-box').classList.add('hidden');
        $('paste-textarea').value = '';
        toast(`✅ Appended ${parsed.items.length} items!`);
      } catch (err) { toast(err.message, 3500); }
    });

    $('new-pack-btn').addEventListener('click', () => {
      createCustomPack({
        title: `My Show ${packs.length + 1}`,
        subtitle: 'Add your own items below!',
        badge: 'CUSTOM',
        theme: 'sky',
        accentColor: '#6366f1',
        items: [{ name: 'Sample Item', image_url: '', emoji: '🌟', category: '', diet: '', sound: 'Yay!', food: '', habitat: '', fact: 'Edit this row in the table!' }],
      });
    });

    $('add-row-btn').addEventListener('click', () => {
      const pack = getActivePack();
      pack.items.push(normalizeItem({ name: 'New Item', emoji: '✨' }));
      persistPack(pack);
      populatePackSelect();
      renderPackEditor();
    });

    $('delete-pack-btn').addEventListener('click', () => {
      const pack = getActivePack();
      if (pack.isBuiltIn) return;
      packs = packs.filter((p) => p.id !== pack.id);
      const custom = loadJSON(STORAGE_PACKS_KEY, []).filter((p) => p.id !== pack.id);
      saveJSON(STORAGE_PACKS_KEY, custom);
      activePackId = packs[0].id;
      populatePackSelect();
      renderPackEditor();
      toast('Deleted custom pack.');
    });

    $('check-images-btn').addEventListener('click', checkImageURLs);
    $('export-json-btn').addEventListener('click', () => {
      const p = stripInternal(getActivePack());
      downloadFile(`${p.id}.json`, JSON.stringify(p, null, 2), 'application/json');
      toast('Downloaded JSON!');
    });
    $('export-csv-btn').addEventListener('click', () => {
      const p = getActivePack();
      downloadFile(`${p.id}.csv`, toCSV(p.items), 'text/csv;charset=utf-8');
      toast('Downloaded CSV!');
    });
    $('download-tpl-btn').addEventListener('click', () => {
      const sample = 'name,image_url,emoji,category,diet,sound,food,habitat,color,fact\nMango,https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Mango/3D/mango_3d.png,🥭,fruit,,Yummy!,Sweet Tropical,Mango Tree,#f97316,Mango is called the King of Fruits!\nElephant,https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Elephant/3D/elephant_3d.png,🐘,animal,herbivore,Trumpet!,Leaves & Fruit,Savanna,#10b981,Elephants love munching fresh leaves!\nLion,https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Lion/3D/lion_3d.png,🦁,animal,carnivore,ROAR!,Meat,Savanna,#ef4444,A lion roar can be heard miles away!\n';
      downloadFile('ask_kids_template.csv', sample, 'text/csv;charset=utf-8');
      toast('Downloaded CSV template!');
    });

    $('reset-defaults-btn').addEventListener('click', () => {
      localStorage.removeItem(STORAGE_OVERRIDES_KEY);
      initPacks();
      populatePackSelect();
      renderPackEditor();
      toast('Built-in packs restored!');
    });

    [['meta-title', 'title'], ['meta-subtitle', 'subtitle'], ['meta-badge', 'badge'], ['meta-theme', 'theme'], ['meta-color', 'accentColor']].forEach(([elId, key]) => {
      $(elId).addEventListener('input', (e) => {
        const pack = getActivePack();
        pack[key] = e.target.value;
        persistPack(pack);
        populatePackSelect();
        applyStageAppearance();
      });
    });

    // Preflight & Export Mode controls
    $('preflight-btn')?.addEventListener('click', () => {
      const rep = runPackPreflight(true);
      renderPreflightModal(rep);
      $('preflight-modal')?.classList.remove('hidden');
    });
    $('preflight-banner-open-btn')?.addEventListener('click', () => {
      const rep = runPackPreflight(true);
      renderPreflightModal(rep);
      $('preflight-modal')?.classList.remove('hidden');
    });
    $('preflight-banner-dismiss-btn')?.addEventListener('click', () => $('preflight-banner')?.classList.add('hidden'));
    $('close-preflight-modal')?.addEventListener('click', () => { isPreflightAuditioning = false; cancelSpeech(); $('preflight-modal')?.classList.add('hidden'); });
    $('done-preflight-btn')?.addEventListener('click', () => { isPreflightAuditioning = false; cancelSpeech(); $('preflight-modal')?.classList.add('hidden'); });
    $('preflight-recheck-btn')?.addEventListener('click', () => renderPreflightModal(runPackPreflight(true)));
    $('preflight-export-sidecar-btn')?.addEventListener('click', () => downloadSidecar());
    $('preflight-play-all-btn')?.addEventListener('click', async () => {
      const rep = lastPreflightReport || runPackPreflight(false);
      isPreflightAuditioning = true;
      $('preflight-play-all-btn')?.classList.add('hidden');
      $('preflight-stop-btn')?.classList.remove('hidden');
      for (const it of rep.items) {
        if (!isPreflightAuditioning) break;
        await speak(it.spokenScript, runToken);
        await sleep(160, runToken);
      }
      isPreflightAuditioning = false;
      $('preflight-stop-btn')?.classList.add('hidden');
      $('preflight-play-all-btn')?.classList.remove('hidden');
    });
    $('preflight-stop-btn')?.addEventListener('click', () => {
      isPreflightAuditioning = false;
      cancelSpeech();
      $('preflight-stop-btn')?.classList.add('hidden');
      $('preflight-play-all-btn')?.classList.remove('hidden');
    });
    $('export-mode-btn')?.addEventListener('click', () => {
      settings.exportMode = !settings.exportMode;
      applyExportModeUI();
    });
    $('opt-show-ui-capture')?.addEventListener('change', (e) => {
      settings.showUIInCapture = Boolean(e.target.checked);
      saveSettings();
      applyExportModeUI();
    });

    // Director modal
    $('director-btn').addEventListener('click', openDirectorModal);
    $('close-director-modal').addEventListener('click', closeDirectorModal);
    $('dir-channel').addEventListener('input', (e) => { settings.channelName = e.target.value; saveSettings(); applyStageAppearance(); });
    $('dir-channel-icon').addEventListener('input', (e) => { settings.channelIcon = e.target.value; saveSettings(); applyStageAppearance(); });
    $('dir-outro-title').addEventListener('input', (e) => { settings.outroTitle = e.target.value; saveSettings(); });
    $('dir-outro-sub').addEventListener('input', (e) => { settings.outroSub = e.target.value; saveSettings(); });
    $('dir-voice').addEventListener('change', (e) => { settings.voiceURI = e.target.value; saveSettings(); });
    $('dir-speed').addEventListener('change', (e) => { settings.speed = Number(e.target.value) || 1; saveSettings(); });

    [['opt-spell', 'spell'], ['opt-facts', 'facts'], ['opt-diet', 'diet'], ['opt-sound', 'sound'], ['opt-meta', 'meta'], ['opt-intro', 'intro'], ['opt-shuffle', 'shuffle'], ['opt-captions', 'captions']].forEach(([elId, key]) => {
      $(elId).addEventListener('change', (e) => {
        settings[key] = e.target.checked;
        saveSettings();
        rebuildSlides();
        renderCurrentSlideStatic();
      });
    });

    $('copy-cli-btn').addEventListener('click', () => {
      navigator.clipboard?.writeText($('cli-command').textContent).then(() => toast('Command copied!'));
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (e.code === 'Space') { e.preventDefault(); isPlaying ? stopPlayback() : startPlayback(isFinished ? 0 : currentSlideIdx); }
      else if (e.code === 'ArrowRight') { stopPlayback(); goToSlide(currentSlideIdx + 1, true); }
      else if (e.code === 'ArrowLeft') { stopPlayback(); goToSlide(currentSlideIdx - 1, true); }
      else if (e.key.toLowerCase() === 'r') startPlayback(0);
      else if (e.key.toLowerCase() === 'm') { settings.sfxOn = !settings.sfxOn; $('sfx-toggle-btn').classList.toggle('active', settings.sfxOn); }
      else if (e.key.toLowerCase() === 'f') {
        if (!document.fullscreenElement) stageFrame.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      }
    });

    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
    }
  }

  function restartBtn() { return $('restart-btn'); }

  /* ==================== AUTOMATION API (FOR produce_videos.py) ==================== */
  const STUDIO_API = {
    loadPack(packObj) {
      const clean = {
        id: packObj.id || 'injected',
        title: packObj.title || 'Kids Learning Show',
        subtitle: packObj.subtitle || '',
        badge: packObj.badge || 'KIDS',
        theme: packObj.theme || 'orchard',
        accentColor: packObj.accentColor || '#f43f5e',
        icon: packObj.icon || '⭐',
        isBuiltIn: false,
        items: (packObj.items || []).map(normalizeItem),
      };
      const existing = packs.findIndex((p) => p.id === clean.id);
      if (existing >= 0) packs[existing] = clean;
      else packs.push(clean);
      activePackId = clean.id;
      populatePackSelect();
      applyStageAppearance();
      rebuildSlides();
      goToSlide(0, true);
      runPackPreflight(false);
      return clean.items.length;
    },
    configure(opts = {}) {
      if (opts.template) settings.template = opts.template;
      if (opts.aspect) settings.aspect = opts.aspect;
      if (opts.theme !== undefined) settings.themeOverride = opts.theme;
      if (opts.speed !== undefined) settings.speed = Number(opts.speed) || 1;
      ['spell', 'facts', 'diet', 'sound', 'meta', 'intro', 'shuffle', 'captions', 'sfxOn', 'voiceOn'].forEach((k) => {
        if (opts[k] !== undefined) settings[k] = !!opts[k];
      });
      if (opts.channelName) settings.channelName = opts.channelName;
      if (opts.channelIcon) settings.channelIcon = opts.channelIcon;
      if (opts.outroTitle) settings.outroTitle = opts.outroTitle;
      if (opts.outroSub) settings.outroSub = opts.outroSub;
      if (typeof opts.showUIInCapture === 'boolean') settings.showUIInCapture = opts.showUIInCapture;
      if (opts.cleanStage || opts.exportMode) settings.exportMode = true;
      else if (opts.exportMode === false) settings.exportMode = false;
      templateSelect.value = settings.template;
      applyExportModeUI();
      applyStageAppearance();
      rebuildSlides();
      goToSlide(0, true);
      return true;
    },
    playShow() {
      startPlayback(0);
      return true;
    },
    pauseShow() {
      stopPlayback();
      return true;
    },
    renderThumbnail() {
      renderThumbnailView();
      return true;
    },
    runPreflight() {
      return runPackPreflight(false);
    },
    getExportManifest() {
      return buildExportManifest();
    },
    getState() {
      return {
        packId: activePackId,
        template: settings.template,
        aspect: settings.aspect,
        slideIndex: currentSlideIdx,
        slideCount: slides.length,
        itemCount: activeItems.length,
        isPlaying,
        isFinished,
        isThumbnailMode,
        channelName: settings.channelName,
      };
    },
    listPacks() {
      return packs.map((p) => ({ id: p.id, title: p.title, count: p.items.length }));
    },
  };
  window.ASK_KIDS_STUDIO = STUDIO_API;
  window.WONDERKIDS_STUDIO = STUDIO_API; // Backward-compatibility alias

  function applyUrlParams() {
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('export') === '1' || qs.get('export') === 'true' || qs.get('capture') === '1') {
        settings.exportMode = true;
      }
      if (qs.get('showUI') === '1' || qs.get('showUi') === '1') {
        settings.showUIInCapture = true;
      }
      if (qs.has('pack') && packs.some((p) => p.id === qs.get('pack'))) {
        activePackId = qs.get('pack');
        packSelect.value = activePackId;
      }
      if (qs.has('template')) {
        settings.template = qs.get('template');
        templateSelect.value = settings.template;
      }
      if (qs.has('aspect')) settings.aspect = qs.get('aspect');
    } catch {}
  }

  /* ==================== BOOT ==================== */
  initPacks();
  applyUrlParams();
  populatePackSelect();
  templateSelect.value = settings.template;
  $('sfx-toggle-btn').classList.toggle('active', settings.sfxOn);
  $('voice-toggle-btn').classList.toggle('active', settings.voiceOn);
  applyExportModeUI();
  applyStageAppearance();
  rebuildSlides();
  renderCurrentSlideStatic();
  bindEvents();
  populateVoices();
  runPackPreflight(false);
})();
