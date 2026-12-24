/* ASK Kids Learning Studio — Built-in Background Music (BGM) Player
 * Plays royalty-free tracks from ../music/ (or user-uploaded local MP3/WAV/OGG)
 * during manual drawing, matching, and all interactive activities.
 * Automatically ducks volume while TTS speaks so phonics & counting stay clear.
 * Lives cleanly inside #studio-header (auto-hidden during Clean Export Mode).
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const BGM_STORAGE_KEY = 'ask_kids_bgm_prefs_v1';

  const BUILTIN_TRACKS = [
    { id: 'chicken', label: 'If I Had a Chicken', file: 'Kevin MacLeod - If I Had a Chicken.mp3' },
    { id: 'spring', label: 'Spring In My Step', file: 'Silent Partner - Spring In My Step.mp3' },
    { id: 'sugar', label: 'Sugar Zone', file: 'Silent Partner - Sugar Zone.mp3' },
    { id: 'summer', label: 'Summer Smile', file: 'Silent Partner - Summer Smile.mp3' },
    { id: 'invisible', label: 'Invisible', file: 'Vibe Tracks - Invisible.mp3' },
    { id: 'retro', label: 'Retro', file: 'Wayne Jones - Retro.mp3' }
  ];

  const tracks = [
    { id: 'synth-christmas', label: '🎄 Jingle Bells (Festive)', src: '', isCustom: false, isSynth: 'christmas' },
    ...BUILTIN_TRACKS.map((t) => ({
      id: t.id,
      label: t.label,
      src: `../music/${encodeURIComponent(t.file)}`,
      isCustom: false
    }))
  ];

  let synthCtx = null;
  let synthMasterGain = null;
  let synthTimer = null;
  let synthStep = 0;
  let synthPlaying = false;

  // Cheerful public-domain Jingle Bells chorus notes (freq Hz, duration beats)
  const JINGLE_BELLS_SEQ = [
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5],
    [659.25, 4],
    [698.46, 1], [698.46, 1], [698.46, 1.5], [698.46, 0.5],
    [698.46, 1], [659.25, 1], [659.25, 1], [659.25, 0.5], [659.25, 0.5],
    [659.25, 1], [587.33, 1], [587.33, 1], [659.25, 1],
    [587.33, 2], [783.99, 2],
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5],
    [659.25, 4],
    [698.46, 1], [698.46, 1], [698.46, 1.5], [698.46, 0.5],
    [698.46, 1], [659.25, 1], [659.25, 1], [659.25, 0.5], [659.25, 0.5],
    [783.99, 1], [783.99, 1], [698.46, 1], [587.33, 1],
    [523.25, 4]
  ];

  function ensureSynthAudio() {
    if (!synthCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return null;
      synthCtx = new Ctx();
      synthMasterGain = synthCtx.createGain();
      synthMasterGain.gain.value = targetVolume() * 0.45;
      synthMasterGain.connect(synthCtx.destination);
    }
    if (synthCtx.state === 'suspended') synthCtx.resume().catch(() => {});
    return synthCtx;
  }

  function updateSynthGain(durMs = 180) {
    if (!synthCtx || !synthMasterGain) return;
    const dest = targetVolume() * 0.45;
    const now = synthCtx.currentTime;
    try {
      synthMasterGain.gain.cancelScheduledValues(now);
      synthMasterGain.gain.setValueAtTime(Math.max(0.0001, synthMasterGain.gain.value), now);
      synthMasterGain.gain.linearRampToValueAtTime(Math.max(0.0001, dest), now + Math.max(0.04, durMs / 1000));
    } catch (_) {
      synthMasterGain.gain.value = dest;
    }
  }

  function scheduleSynthNote() {
    if (!synthPlaying) return;
    const ctx = ensureSynthAudio();
    if (!ctx || !synthMasterGain) return;
    const beatMs = 260;
    const [freq, beats] = JINGLE_BELLS_SEQ[synthStep % JINGLE_BELLS_SEQ.length];
    const durS = (beats * beatMs) / 1000;
    const now = ctx.currentTime;

    // Warm music-box melody tone
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.28, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.18, durS * 0.92));
    osc.connect(g);
    g.connect(synthMasterGain);
    osc.start(now);
    osc.stop(now + durS + 0.05);

    // Subtle harmonic bell sparkle an octave up
    const bell = ctx.createOscillator();
    const bg = ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 2, now);
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.14, durS * 0.6));
    bell.connect(bg);
    bg.connect(synthMasterGain);
    bell.start(now);
    bell.stop(now + durS + 0.04);

    // Soft bass root pulse on downbeats
    if (synthStep % 2 === 0) {
      const bass = ctx.createOscillator();
      const bsg = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(freq >= 690 ? 174.61 : freq >= 650 ? 130.81 : 196.0, now);
      bsg.gain.setValueAtTime(0.0001, now);
      bsg.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      bsg.gain.exponentialRampToValueAtTime(0.0001, now + durS * 1.1);
      bass.connect(bsg);
      bsg.connect(synthMasterGain);
      bass.start(now);
      bass.stop(now + durS * 1.15);
    }

    synthStep = (synthStep + 1) % JINGLE_BELLS_SEQ.length;
    synthTimer = setTimeout(scheduleSynthNote, Math.max(120, Math.round(beats * beatMs)));
  }

  function startSynthChristmas() {
    stopSynthChristmas();
    synthPlaying = true;
    synthStep = 0;
    ensureSynthAudio();
    updateSynthGain(120);
    scheduleSynthNote();
  }

  function stopSynthChristmas() {
    synthPlaying = false;
    if (synthTimer !== null) {
      clearTimeout(synthTimer);
      synthTimer = null;
    }
  }

  let prefs = {
    trackId: 'sugar',
    volume: 0.28,
    ducking: true
  };
  try {
    const raw = localStorage.getItem(BGM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.trackId) prefs.trackId = parsed.trackId;
      if (typeof parsed.volume === 'number') prefs.volume = Math.max(0, Math.min(1, parsed.volume));
      if (typeof parsed.ducking === 'boolean') prefs.ducking = parsed.ducking;
    }
  } catch (_) {}

  let audioEl = null;
  let isPlaying = false;
  let isDucked = false;
  let activeSpeechCount = 0;
  let fadeRaf = null;
  let customCounter = 0;

  function savePrefs() {
    try {
      const persistId = tracks.find((t) => t.id === prefs.trackId && !t.isCustom) ? prefs.trackId : BUILTIN_TRACKS[0].id;
      localStorage.setItem(BGM_STORAGE_KEY, JSON.stringify({
        trackId: persistId,
        volume: prefs.volume,
        ducking: prefs.ducking
      }));
    } catch (_) {}
  }

  function ensureAudio() {
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.id = 'studio-bgm-audio';
      audioEl.loop = true;
      audioEl.preload = 'metadata';
      audioEl.volume = prefs.volume;
      audioEl.addEventListener('error', () => {
        if (ASKKids.showToast) {
          ASKKids.showToast('Could not load music track — check music/ folder or upload an MP3.');
        }
        isPlaying = false;
        syncUI();
      });
      document.body.appendChild(audioEl);
    }
    return audioEl;
  }

  function getTrackById(id) {
    return tracks.find((t) => t.id === id) || tracks[0];
  }

  function targetVolume() {
    const base = Math.max(0, Math.min(1, prefs.volume));
    if (isDucked && prefs.ducking) return base * 0.32;
    return base;
  }

  function fadeVolumeTo(dest, durationMs = 240) {
    const el = ensureAudio();
    if (fadeRaf !== null) {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = null;
    }
    const startVol = el.volume;
    const clampedDest = Math.max(0, Math.min(1, dest));
    if (Math.abs(clampedDest - startVol) < 0.005 || durationMs <= 0) {
      el.volume = clampedDest;
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / durationMs);
      el.volume = Math.max(0, Math.min(1, startVol + (clampedDest - startVol) * p));
      if (p < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
      }
    };
    fadeRaf = requestAnimationFrame(step);
  }

  function loadTrack(trackId, autoPlayIfActive = true) {
    const track = getTrackById(trackId);
    if (!track) return;
    prefs.trackId = track.id;
    if (track.isSynth === 'christmas') {
      if (audioEl) audioEl.pause();
      savePrefs();
      syncUI();
      if (autoPlayIfActive && isPlaying) startSynthChristmas();
      return;
    }
    stopSynthChristmas();
    const el = ensureAudio();
    if (el.getAttribute('data-track-id') !== track.id) {
      el.src = track.src;
      el.setAttribute('data-track-id', track.id);
      el.load();
    }
    el.volume = targetVolume();
    savePrefs();
    syncUI();
    if (autoPlayIfActive && isPlaying) {
      el.play().catch(() => {
        isPlaying = false;
        syncUI();
      });
    }
  }

  function play(trackId = null) {
    if (trackId) loadTrack(trackId, false);
    const activeTrack = getTrackById(prefs.trackId);
    if (activeTrack && activeTrack.isSynth === 'christmas') {
      if (audioEl) audioEl.pause();
      isPlaying = true;
      startSynthChristmas();
      syncUI();
      return;
    }
    stopSynthChristmas();
    const el = ensureAudio();
    if (!el.src) loadTrack(prefs.trackId, false);
    el.volume = targetVolume();
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        isPlaying = true;
        syncUI();
      }).catch(() => {
        isPlaying = false;
        syncUI();
        if (ASKKids.showToast) ASKKids.showToast('Click Play again to start music.');
      });
    } else {
      isPlaying = true;
      syncUI();
    }
  }

  function pause() {
    stopSynthChristmas();
    if (audioEl) {
      audioEl.pause();
    }
    isPlaying = false;
    syncUI();
  }

  function toggle() {
    if (isPlaying) pause();
    else play();
  }

  function nextTrack(random = false) {
    if (!tracks.length) return;
    let nextIdx = 0;
    const curIdx = tracks.findIndex((t) => t.id === prefs.trackId);
    if (random && tracks.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * tracks.length);
      } while (nextIdx === curIdx);
    } else {
      nextIdx = (curIdx + 1) % tracks.length;
    }
    loadTrack(tracks[nextIdx].id, true);
    if (isPlaying && ASKKids.showToast) {
      ASKKids.showToast(`🎵 ${tracks[nextIdx].label}`);
    }
  }

  function setVolume(vol01) {
    prefs.volume = Math.max(0, Math.min(1, Number(vol01)));
    if (audioEl) fadeVolumeTo(targetVolume(), 90);
    updateSynthGain(90);
    savePrefs();
    syncUI();
  }

  function setDucking(enabled) {
    prefs.ducking = Boolean(enabled);
    if (audioEl) fadeVolumeTo(targetVolume(), 180);
    updateSynthGain(180);
    savePrefs();
    syncUI();
  }

  function onSpeechStart() {
    activeSpeechCount++;
    if (!isDucked) {
      isDucked = true;
      if (isPlaying && prefs.ducking) {
        if (audioEl) fadeVolumeTo(targetVolume(), 120);
        if (synthPlaying) updateSynthGain(120);
      }
    }
  }

  function onSpeechEnd() {
    activeSpeechCount = Math.max(0, activeSpeechCount - 1);
    if (activeSpeechCount === 0 && isDucked) {
      isDucked = false;
      if (isPlaying) {
        if (audioEl) fadeVolumeTo(targetVolume(), 380);
        if (synthPlaying) updateSynthGain(380);
      }
    }
  }

  function resetDuck() {
    activeSpeechCount = 0;
    if (isDucked) {
      isDucked = false;
      if (isPlaying) {
        if (audioEl) fadeVolumeTo(targetVolume(), 300);
        if (synthPlaying) updateSynthGain(300);
      }
    }
  }

  function addCustomFile(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const id = `custom-${++customCounter}`;
    const label = file.name.replace(/\.[^.]+$/, '').slice(0, 28);
    tracks.push({ id, label: `★ ${label}`, src: url, isCustom: true });
    populateTrackSelect();
    loadTrack(id, false);
    play(id);
    if (ASKKids.showToast) ASKKids.showToast(`🎵 Loaded: ${label}`);
  }

  function populateTrackSelect() {
    const sel = document.getElementById('bgm-track-select');
    if (!sel) return;
    sel.innerHTML = '';
    tracks.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.label;
      sel.appendChild(opt);
    });
    sel.value = prefs.trackId;
  }

  function syncUI() {
    const toggleBtn = document.getElementById('bgm-toggle-btn');
    const sel = document.getElementById('bgm-track-select');
    const volSlider = document.getElementById('bgm-volume-slider');
    const volLabel = document.getElementById('bgm-volume-val');
    if (toggleBtn) {
      toggleBtn.textContent = isPlaying ? '⏸ Music' : '🎵 Music';
      toggleBtn.className = isPlaying
        ? 'text-xs font-extrabold text-white bg-pink-500 hover:bg-pink-600 rounded-lg px-2 py-0.5 whitespace-nowrap transition active:scale-95'
        : 'text-xs font-extrabold text-pink-800 hover:bg-pink-100 rounded-lg px-1.5 py-0.5 whitespace-nowrap transition active:scale-95';
    }
    if (sel && sel.value !== prefs.trackId) sel.value = prefs.trackId;
    if (volSlider && document.activeElement !== volSlider) {
      volSlider.value = String(Math.round(prefs.volume * 100));
    }
    if (volLabel) volLabel.textContent = `${Math.round(prefs.volume * 100)}%`;
  }

  function bindControls() {
    populateTrackSelect();
    const toggleBtn = document.getElementById('bgm-toggle-btn');
    const sel = document.getElementById('bgm-track-select');
    const nextBtn = document.getElementById('bgm-next-btn');
    const volSlider = document.getElementById('bgm-volume-slider');
    const uploadInp = document.getElementById('bgm-upload-input');

    if (toggleBtn) toggleBtn.addEventListener('click', toggle);
    if (sel) {
      sel.addEventListener('change', (e) => {
        const wasPlaying = isPlaying;
        loadTrack(e.target.value, wasPlaying);
        if (!wasPlaying) play(e.target.value);
      });
    }
    if (nextBtn) nextBtn.addEventListener('click', () => nextTrack(true));
    if (volSlider) {
      volSlider.addEventListener('input', (e) => setVolume(Number(e.target.value) / 100));
    }
    if (uploadInp) {
      uploadInp.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) addCustomFile(f);
        e.target.value = '';
      });
    }
    syncUI();
  }

  function init() {
    ensureAudio();
    bindControls();
    // Pre-select saved track without auto-playing (avoids unexpected sound & keeps headless renders silent for FFmpeg BGM mix)
    loadTrack(prefs.trackId, false);
  }

  ASKKids.bgm = {
    BUILTIN_TRACKS,
    init,
    play,
    pause,
    toggle,
    nextTrack,
    loadTrack,
    setVolume,
    setDucking,
    onSpeechStart,
    onSpeechEnd,
    resetDuck,
    addCustomFile,
    getState: () => ({
      isPlaying,
      isDucked,
      trackId: prefs.trackId,
      volume: prefs.volume,
      ducking: prefs.ducking,
      trackCount: tracks.length
    })
  };
})(window);
