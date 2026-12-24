/* ASK Kids Learning Studio — Shared Core Utilities, Assets & TTS Dictionary
 * Loaded as a classic script so the app runs cleanly from both file:// and http://
 * with zero build step and full Playwright/CDP export compatibility.
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});

  const BRAND_NAME = 'ASK Kids';
  const APP_NAME = 'ASK Kids Learning Studio';
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const DIGITS = '1234567890';
  const SETTINGS_STORAGE_KEY = 'ask_kids_learning_studio_v3';
  const LEGACY_SETTINGS_KEY = 'abc_coloring_studio_mappings_v2';

  const DEFAULT_CHAR_PHRASES = {
    A: 'A for Apple', B: 'B for Ball', C: 'C for Cat', D: 'D for Dog', E: 'E for Elephant',
    F: 'F for Fish', G: 'G for Grapes', H: 'H for Hat', I: 'I for Ice Cream', J: 'J for Juice',
    K: 'K for Kite', L: 'L for Lion', M: 'M for Mango', N: 'N for Nest', O: 'O for Orange',
    P: 'P for Parrot', Q: 'Q for Queen', R: 'R for Rabbit', S: 'S for Sun', T: 'T for Tiger',
    U: 'U for Umbrella', V: 'V for Van', W: 'W for Watch', X: 'X for Xylophone', Y: 'Y for Yak', Z: 'Z for Zebra',
    '1': 'O, N, E, One', '2': 'T, W, O, Two', '3': 'T, H, R, E, E, Three', '4': 'F, O, U, R, Four',
    '5': 'F, I, V, E, Five', '6': 'S, I, X, Six', '7': 'S, E, V, E, N, Seven', '8': 'E, I, G, H, T, Eight',
    '9': 'N, I, N, E, Nine', '10': 'T, E, N, Ten', '0': 'Z, E, R, O, Zero'
  };

  // Verified inline SVG artwork library (guaranteed crisp across Windows, macOS & headless Chromium)
  const CUSTOM_SVG_ASSETS = {
    nest: {
      id: 'svg:nest',
      label: 'Nest with eggs',
      svg: `<svg class="reward-svg" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bird Nest">
        <ellipse cx="64" cy="96" rx="46" ry="12" fill="#92400E" opacity="0.22"/>
        <path d="M18 68 C22 44, 106 44, 110 68 C102 82, 26 82, 18 68 Z" fill="#78350F" stroke="#451A03" stroke-width="4"/>
        <ellipse cx="64" cy="66" rx="40" ry="16" fill="#B45309"/>
        <ellipse cx="64" cy="66" rx="33" ry="12" fill="#D97706"/>
        <g transform="rotate(-14 48 56)">
          <ellipse cx="48" cy="56" rx="13" ry="17" fill="#7DD3FC" stroke="#0369A1" stroke-width="3"/>
          <ellipse cx="44" cy="50" rx="3.5" ry="6" fill="#E0F2FE" opacity="0.8"/>
        </g>
        <g transform="rotate(14 80 56)">
          <ellipse cx="80" cy="56" rx="13" ry="17" fill="#BAE6FD" stroke="#0369A1" stroke-width="3"/>
          <ellipse cx="76" cy="50" rx="3.5" ry="6" fill="#FFFFFF" opacity="0.75"/>
        </g>
        <ellipse cx="64" cy="52" rx="14" ry="18" fill="#A5F3FC" stroke="#0E7490" stroke-width="3"/>
        <ellipse cx="59" cy="45" rx="3.8" ry="6.5" fill="#FFFFFF" opacity="0.85"/>
        <path d="M16 66 C20 100, 108 100, 112 66 C98 78, 30 78, 16 66 Z" fill="#92400E" stroke="#451A03" stroke-width="4" stroke-linejoin="round"/>
        <path d="M24 76 Q64 88 104 76" fill="none" stroke="#D97706" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M30 85 Q64 95 98 85" fill="none" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
        <path d="M22 70 Q42 78 62 73" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
        <path d="M68 78 Q88 78 106 70" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
        <line x1="12" y1="62" x2="32" y2="70" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
        <line x1="116" y1="60" x2="96" y2="69" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
        <path d="M104 60 C114 48, 124 44, 122 36 C112 36, 104 46, 104 60 Z" fill="#22C55E" stroke="#15803D" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>`
    },
    xylophone: {
      id: 'svg:xylophone',
      label: 'Rainbow xylophone with mallets',
      svg: `<svg class="reward-svg" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Xylophone">
        <path d="M12 52 L116 62" stroke="#92400E" stroke-width="8" stroke-linecap="round"/>
        <path d="M12 88 L116 78" stroke="#92400E" stroke-width="8" stroke-linecap="round"/>
        <rect x="14" y="34" width="14" height="70" rx="6" fill="#EF4444" stroke="#7F1D1D" stroke-width="3"/>
        <rect x="31" y="39" width="14" height="60" rx="6" fill="#F97316" stroke="#9A3412" stroke-width="3"/>
        <rect x="48" y="44" width="14" height="50" rx="6" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
        <rect x="65" y="49" width="14" height="40" rx="6" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
        <rect x="82" y="54" width="14" height="30" rx="6" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3"/>
        <rect x="99" y="58" width="14" height="22" rx="6" fill="#A855F7" stroke="#581C87" stroke-width="3"/>
        <circle cx="21" cy="52" r="2.6" fill="#FEF2F2"/><circle cx="21" cy="87" r="2.6" fill="#FEF2F2"/>
        <circle cx="38" cy="54" r="2.6" fill="#FFF7ED"/><circle cx="38" cy="85" r="2.6" fill="#FFF7ED"/>
        <circle cx="55" cy="56" r="2.6" fill="#FEFCE8"/><circle cx="55" cy="83" r="2.6" fill="#FEFCE8"/>
        <circle cx="72" cy="58" r="2.6" fill="#F0FDF4"/><circle cx="72" cy="81" r="2.6" fill="#F0FDF4"/>
        <circle cx="89" cy="60" r="2.6" fill="#EFF6FF"/><circle cx="89" cy="79" r="2.6" fill="#EFF6FF"/>
        <circle cx="106" cy="62" r="2.4" fill="#FAF5FF"/><circle cx="106" cy="76" r="2.4" fill="#FAF5FF"/>
        <line x1="28" y1="24" x2="72" y2="108" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="26" cy="21" r="7" fill="#38BDF8" stroke="#0C4A6E" stroke-width="2.5"/>
        <line x1="94" y1="28" x2="54" y2="108" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="96" cy="25" r="7" fill="#FB7185" stroke="#881337" stroke-width="2.5"/>
      </svg>`
    }
  };

  function makeSplashSvg(hex, label) {
    return `<svg class="reward-svg" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(label)} paint splash">
      <path d="M58 14 C69 12, 74 26, 82 28 C93 30, 108 24, 108 38 C108 48, 96 52, 98 63 C101 76, 114 82, 102 92 C92 100, 82 88, 72 95 C63 101, 58 112, 46 108 C35 104, 38 90, 27 86 C15 82, 8 72, 16 60 C23 50, 14 38, 26 30 C36 23, 47 16, 58 14 Z" fill="${hex}" stroke="#0F172A" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="42" cy="40" r="8" fill="#FFFFFF" opacity="0.32"/>
      <circle cx="92" cy="18" r="6.5" fill="${hex}" stroke="#0F172A" stroke-width="3"/>
      <circle cx="18" cy="96" r="5.5" fill="${hex}" stroke="#0F172A" stroke-width="3"/>
    </svg>`;
  }

  // Default asset mapping: N uses real Nest SVG (never blank □ glyph); X uses real Xylophone SVG (never piano 🎹)
  const DEFAULT_CHAR_EMOJIS = {
    A: '🍎', B: '⚽', C: '🐱', D: '🐶', E: '🐘', F: '🐟', G: '🍇', H: '🎩', I: '🍦', J: '🧃',
    K: '🪁', L: '🦁', M: '🥭', N: 'svg:nest', O: '🍊', P: '🦜', Q: '👑', R: '🐰', S: '☀️', T: '🐯',
    U: '☂️', V: '🚐', W: '⌚', X: 'svg:xylophone', Y: '🐂', Z: '🦓',
    '1': '1️⃣', '2': '2️⃣', '3': '3️⃣', '4': '4️⃣', '5': '5️⃣', '6': '6️⃣', '7': '7️⃣', '8': '8️⃣', '9': '9️⃣', '10': '🔟', '0': '0️⃣'
  };

  // Forbidden / broken icon mappings caught by fail-fast validator
  const FORBIDDEN_ASSET_MAP = {
    N: ['🪺', '□', '?', ''],
    X: ['🎹', '🎼', '□', '?', '']
  };

  // Centralized Pronunciation & Guardrail Dictionary (decouples display labels from spoken TTS)
  const TTS_PRONUNCIATION_DICT = {
    A: { display: 'A for Apple', spoken: 'A for Apple', forbiddenPatterns: [/orange\s+color\s+f\s+for\s+apple/i, /\bf\s+for\s+apple\b/i] },
    S: { display: 'S for Sun', spoken: 'S for Sun', forbiddenPatterns: [/\bsunday\b/i] },
    '1': { display: 'One', spoken: 'One' },
    '9': { display: 'Nine', spoken: 'Nine' },
    '10': { display: 'Ten', spoken: 'Ten' },
    '11': { display: 'Eleven', spoken: 'Eleven' },
    '14': { display: 'Fourteen', spoken: 'Fourteen' }
  };

  const COLOR_TTS_DICT = {
    Teal: { display: 'Teal', spoken: 'Teal', forbiddenPatterns: [/\btill\b/i] }
  };

  // Festive holiday palette synced across letter fills & active cursor nibs
  const CHRISTMAS_PALETTE = [
    { name: 'Christmas Red', hex: '#DC2626' },
    { name: 'Pine Green', hex: '#16A34A' },
    { name: 'Holiday Gold', hex: '#EAB308' },
    { name: 'Icy Blue', hex: '#0EA5E9' },
    { name: 'Holly Crimson', hex: '#BE123C' },
    { name: 'Mint Frost', hex: '#059669' },
    { name: 'Candy Coral', hex: '#F43F5E' },
    { name: 'Evergreen', hex: '#15803D' },
    { name: 'Amber Star', hex: '#D97706' },
    { name: 'Royal Frost', hex: '#2563EB' },
    { name: 'Berry Plum', hex: '#9333EA' },
    { name: 'Spruce Teal', hex: '#0D9488' }
  ];

  const NUMBER_REWARD_EMOJIS = ['⭐', '🌟', '🎈', '🎉', '🏆', '✨'];

  // 30 distinct colors across 5 sets of 6
  const COLOR_SETS = [
    [{ name: 'Red', hex: '#EF4444' }, { name: 'Orange', hex: '#F97316' }, { name: 'Yellow', hex: '#FACC15' }, { name: 'Green', hex: '#22C55E' }, { name: 'Blue', hex: '#3B82F6' }, { name: 'Purple', hex: '#A855F7' }],
    [{ name: 'Hot Pink', hex: '#EC4899' }, { name: 'Sky Blue', hex: '#0EA5E9' }, { name: 'Lime', hex: '#84CC16' }, { name: 'Teal', hex: '#14B8A6' }, { name: 'Brown', hex: '#92400E' }, { name: 'Black', hex: '#1F2937' }],
    [{ name: 'Coral', hex: '#FB7185' }, { name: 'Lavender', hex: '#C084FC' }, { name: 'Mint', hex: '#34D399' }, { name: 'Peach', hex: '#FDBA74' }, { name: 'Gold', hex: '#EAB308' }, { name: 'Silver', hex: '#94A3B8' }],
    [{ name: 'Crimson', hex: '#DC2626' }, { name: 'Amber', hex: '#D97706' }, { name: 'Emerald', hex: '#059669' }, { name: 'Cyan', hex: '#06B6D4' }, { name: 'Indigo', hex: '#4F46E5' }, { name: 'Magenta', hex: '#D946EF' }],
    [{ name: 'Rose', hex: '#F43F5E' }, { name: 'Tangerine', hex: '#EA580C' }, { name: 'Olive', hex: '#65A30D' }, { name: 'Turquoise', hex: '#0D9488' }, { name: 'Royal Blue', hex: '#2563EB' }, { name: 'Plum', hex: '#9333EA' }]
  ];
  const ALL_COLORS = COLOR_SETS.flat();

  const BG_THEMES = {
    sunny: { label: 'Sunny', pageBg: 'linear-gradient(135deg, #fffbeb 0%, #eff6ff 50%, #fdf2f8 100%)', barBg: 'rgba(255, 255, 255, 0.95)', barBorder: '#fde68a', cardBorder: '#fde68a', canvasBg: '#ffffff' },
    sky: { label: 'Sky', pageBg: 'linear-gradient(135deg, #e0f2fe 0%, #ecfdf5 52%, #fef9c3 100%)', barBg: 'rgba(248, 252, 255, 0.95)', barBorder: '#bae6fd', cardBorder: '#7dd3fc', canvasBg: '#f9fcff' },
    berry: { label: 'Berry', pageBg: 'linear-gradient(135deg, #fdf2f8 0%, #faf5ff 50%, #fff1f2 100%)', barBg: 'rgba(255, 250, 253, 0.95)', barBorder: '#fbcfe8', cardBorder: '#f9a8d4', canvasBg: '#fffafd' },
    mint: { label: 'Mint', pageBg: 'linear-gradient(135deg, #ecfdf5 0%, #f0fdfa 50%, #eff6ff 100%)', barBg: 'rgba(248, 255, 252, 0.95)', barBorder: '#a7f3d0', cardBorder: '#6ee7b7', canvasBg: '#f7fefb' },
    peach: { label: 'Peach', pageBg: 'linear-gradient(135deg, #fff7ed 0%, #fef2f2 50%, #fefce8 100%)', barBg: 'rgba(255, 252, 248, 0.95)', barBorder: '#fed7aa', cardBorder: '#fdba74', canvasBg: '#fffcf7' },
    lavender: { label: 'Lavender', pageBg: 'linear-gradient(135deg, #f5f3ff 0%, #eef2ff 50%, #fdf4ff 100%)', barBg: 'rgba(252, 250, 255, 0.95)', barBorder: '#ddd6fe', cardBorder: '#c4b5fd', canvasBg: '#fbfaff' },
    ocean: { label: 'Ocean', pageBg: 'linear-gradient(135deg, #ecfeff 0%, #eff6ff 52%, #f0fdf4 100%)', barBg: 'rgba(247, 254, 255, 0.95)', barBorder: '#a5f3fc', cardBorder: '#67e8f9', canvasBg: '#f7feff' },
    buttercup: { label: 'Buttercup', pageBg: 'linear-gradient(135deg, #fefce8 0%, #fff7ed 50%, #f0fdf4 100%)', barBg: 'rgba(255, 254, 247, 0.95)', barBorder: '#fef08a', cardBorder: '#fde047', canvasBg: '#fffef8' }
  };

  const BG_PATTERNS = {
    none: { image: 'none', size: '48px 48px' },
    dots: { image: 'radial-gradient(rgba(148, 163, 184, 0.22) 2.2px, transparent 2.2px)', size: '34px 34px' },
    grid: { image: 'linear-gradient(to right, rgba(148, 163, 184, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.12) 1px, transparent 1px)', size: '38px 38px' },
    stripes: { image: 'repeating-linear-gradient(135deg, rgba(148, 163, 184, 0.08) 0px, rgba(148, 163, 184, 0.08) 12px, transparent 12px, transparent 28px)', size: '40px 40px' },
    stars: { image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cpath d='M18 10l2.2 5.2 5.6.5-4.2 3.7 1.3 5.5-4.9-2.9-4.9 2.9 1.3-5.5-4.2-3.7 5.6-.5z' fill='rgba(245,158,11,0.16)'/%3E%3Ccircle cx='48' cy='46' r='3' fill='rgba(59,130,246,0.15)'/%3E%3C/svg%3E")`, size: '64px 64px' },
    waves: { image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='40' viewBox='0 0 80 40'%3E%3Cpath d='M0 20 Q20 8 40 20 T80 20' fill='none' stroke='rgba(56,189,248,0.18)' stroke-width='2.5'/%3E%3C/svg%3E")`, size: '80px 40px' },
    confetti: { image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'%3E%3Ccircle cx='14' cy='16' r='3' fill='rgba(236,72,153,0.18)'/%3E%3Crect x='46' y='14' width='6' height='6' rx='1.5' transform='rotate(25 49 17)' fill='rgba(16,185,129,0.18)'/%3E%3Ccircle cx='54' cy='52' r='3.2' fill='rgba(245,158,11,0.18)'/%3E%3Crect x='18' y='48' width='6' height='6' rx='1.5' transform='rotate(-20 21 51)' fill='rgba(99,102,241,0.16)'/%3E%3C/svg%3E")`, size: '72px 72px' }
  };

  // Exact supported weights for each Google Font so canvas never falls back to a boxy font
  const FONT_WEIGHTS = {
    'Nunito': '900',
    'Fredoka': '700',
    'Bubblegum Sans': '400',
    'Comfortaa': '700',
    'Varela Round': '400'
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTimeMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms || 0)));
  }

  function numberToWords(n) {
    const num = Math.floor(Number(n));
    if (Number.isNaN(num) || num < 0) return String(n);
    const ones = [
      'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
    ];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    if (num < 20) return ones[num];
    if (num < 100) {
      const t = tens[Math.floor(num / 10)];
      const r = num % 10;
      return r ? `${t} ${ones[r]}` : t;
    }
    if (num < 1000) {
      const h = `${ones[Math.floor(num / 100)]} Hundred`;
      const r = num % 100;
      return r ? `${h} ${numberToWords(r)}` : h;
    }
    return String(num);
  }

  function sanitizeTtsText(text, token = '') {
    let clean = String(text || '').replace(/\s+/g, ' ').trim();
    const key = String(token || '').toUpperCase();
    clean = clean.replace(/\b([a-zA-Z]{2,})\s+\1\b/gi, '$1');
    if (key === 'S' && /\bsunday\b/i.test(clean)) {
      clean = clean.replace(/S\s+for\s+Sunday/gi, 'S for Sun').replace(/\bsunday\b/gi, 'Sun');
    }
    if (key === 'A' && (/orange\s+color\s+f\s+for\s+apple/i.test(clean) || /\bf\s+for\s+apple\b/i.test(clean))) {
      clean = 'A for Apple';
    }
    clean = clean.replace(/\btill\s+color\b/gi, 'Teal color');
    return clean;
  }

  function getSpokenColorPhrase(colorName) {
    const raw = String(colorName || '').trim();
    if (!raw) return '';
    const entry = COLOR_TTS_DICT[raw];
    const spokenName = entry ? entry.spoken : raw;
    return `${spokenName} color`;
  }

  function resolveRawAssetSpec(rawValue, label = '') {
    const raw = String(rawValue || '').trim();
    if (raw.startsWith('svg:')) {
      const svgKey = raw.slice(4).toLowerCase();
      const def = CUSTOM_SVG_ASSETS[svgKey];
      if (def) return { id: def.id, type: 'svg', value: svgKey, label: label || def.label, svg: def.svg, raw };
      return { id: `missing:${raw}`, type: 'missing', value: '', label: label || 'Missing SVG', svg: '', raw };
    }
    if (raw.startsWith('splash:')) {
      const hex = raw.slice(7);
      return { id: `svg:splash:${hex}`, type: 'svg', value: hex, label: label || hex, svg: makeSplashSvg(hex, label || hex), raw };
    }
    if (/^(data:image\/|https?:\/\/|\.\/|\.\.\/)/.test(raw)) {
      return { id: `img:${raw.slice(0, 64)}`, type: 'image', value: raw, label: label || 'Image', svg: '', raw };
    }
    if (!raw) {
      return { id: `missing:${label || 'unknown'}`, type: 'missing', value: '', label: label || 'Missing icon', svg: '', raw: '' };
    }
    return { id: `emoji:${raw}`, type: 'emoji', value: raw, label: label || raw, svg: '', raw };
  }

  function renderAssetMarkup(tokenOrSpec) {
    const spec = typeof tokenOrSpec === 'object' && tokenOrSpec && tokenOrSpec.type
      ? tokenOrSpec
      : resolveRawAssetSpec(tokenOrSpec);
    if (spec.type === 'svg' && spec.svg) return spec.svg;
    if (spec.type === 'image' && spec.value) {
      return `<img class="reward-svg" src="${escapeHtml(spec.value)}" alt="${escapeHtml(spec.label)}" style="object-fit:contain;" />`;
    }
    return spec.value || '⚠️';
  }

  function detectGlyphBlank(glyph) {
    try {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 48;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 48, 48);
      ctx.font = '34px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, 24, 26);
      const data = ctx.getImageData(0, 0, 48, 48).data;
      let nonEmpty = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 20) nonEmpty++;
      }
      return nonEmpty < 10;
    } catch (_) {
      return false;
    }
  }

  // Soft synthesized Web Audio chimes (zero external files, fails silently if blocked)
  let sharedAudioCtx = null;
  function getAudioCtx() {
    if (!sharedAudioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  }

  function playChime(type = 'match') {
    if (typeof global.__pyLogChime === 'function') {
      try { global.__pyLogChime(String(type), Date.now() / 1000.0); } catch (_) {}
    }
    if (ASKKids.state && !ASKKids.state.soundFxEnabled) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const playTone = (freq, startOffset, dur, gainPeak = 0.08, wave = 'sine') => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.03);
      };

      if (type === 'match' || type === 'success') {
        playTone(523.25, 0, 0.22, 0.085, 'triangle');
        playTone(659.25, 0.08, 0.24, 0.085, 'triangle');
        playTone(783.99, 0.16, 0.34, 0.09, 'sine');
      } else if (type === 'complete') {
        playTone(523.25, 0, 0.22, 0.08, 'triangle');
        playTone(659.25, 0.09, 0.22, 0.08, 'triangle');
        playTone(783.99, 0.18, 0.22, 0.08, 'triangle');
        playTone(1046.5, 0.27, 0.45, 0.095, 'sine');
      } else if (type === 'xmas-bell') {
        // Crisp sleigh-bell sparkle chime on each completed letter
        playTone(880.0, 0, 0.22, 0.075, 'sine');
        playTone(1318.51, 0.045, 0.28, 0.06, 'triangle');
        playTone(1760.0, 0.09, 0.32, 0.035, 'sine');
      } else if (type === 'xmas-finale') {
        // Festive sparkling C-major holiday music-box arpeggio
        playTone(523.25, 0.0, 0.34, 0.075, 'triangle');
        playTone(659.25, 0.08, 0.34, 0.075, 'triangle');
        playTone(783.99, 0.16, 0.36, 0.08, 'triangle');
        playTone(1046.5, 0.24, 0.65, 0.09, 'sine');
        playTone(1318.51, 0.34, 0.65, 0.065, 'sine');
        playTone(1567.98, 0.42, 0.72, 0.045, 'sine');
      } else if (type === 'pop') {
        playTone(440, 0, 0.09, 0.06, 'sine');
        playTone(660, 0.02, 0.08, 0.05, 'sine');
      } else if (type === 'count') {
        playTone(587.33, 0, 0.12, 0.06, 'sine');
      } else if (type === 'tick') {
        playTone(392, 0, 0.06, 0.03, 'sine');
      } else if (type === 'wrong') {
        playTone(260, 0, 0.16, 0.05, 'sawtooth');
        playTone(210, 0.09, 0.2, 0.045, 'sawtooth');
      }
    } catch (_) {}
  }

  // Confetti burst helper inside a container (uses Web Animations API or simple CSS keyframes)
  function burstConfetti(x, y, container, primaryHex = '#FACC15', count = 18) {
    if (!container) return;
    const palette = [primaryHex, '#FACC15', '#38BDF8', '#EC4899', '#22C55E', '#A855F7', '#F97316'];
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const dist = 54 + Math.random() * 96;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 28;
      const size = 8 + Math.random() * 8;
      piece.style.left = `${x}px`;
      piece.style.top = `${y}px`;
      piece.style.width = `${size}px`;
      piece.style.height = `${Math.random() > 0.4 ? size : size * 0.55}px`;
      piece.style.borderRadius = Math.random() > 0.5 ? '999px' : '3px';
      piece.style.backgroundColor = palette[i % palette.length];
      piece.style.setProperty('--cx', `${dx.toFixed(1)}px`);
      piece.style.setProperty('--cy', `${dy.toFixed(1)}px`);
      piece.style.setProperty('--crot', `${Math.round((Math.random() - 0.5) * 520)}deg`);
      container.appendChild(piece);
      setTimeout(() => {
        if (piece.isConnected) piece.remove();
      }, 950);
    }
  }

  // Centralized Speech / TTS Queue Manager
  let availableVoices = [];
  let activeSpeechTimers = [];
  let activeUtteranceId = 0;

  function populateVoices() {
    if (!('speechSynthesis' in global)) return;
    const voices = global.speechSynthesis.getVoices().filter((v) => v.lang && v.lang.startsWith('en'));
    voices.sort((a, b) => {
      const score = (v) => {
        const n = v.name.toLowerCase();
        let s = 0;
        if (n.includes('natural') || n.includes('neural') || n.includes('online')) s += 50;
        if (n.includes('emma') || n.includes('ava')) s += 45;
        if (n.includes('multilingual')) s += 12;
        if (n.includes('andrew') || n.includes('neerja') || n.includes('jenny') || n.includes('aria') || n.includes('samantha') || n.includes('google uk english female')) s += 30;
        if (n.includes('female') || n.includes('serena')) s += 10;
        if (n.includes('ana')) s -= 15;
        if (n.includes('zira') || n.includes('david')) s -= 20;
        return s;
      };
      return score(b) - score(a);
    });
    availableVoices = voices;
    const voiceSelect = document.getElementById('voice-select');
    if (voiceSelect) {
      const prev = voiceSelect.value;
      voiceSelect.innerHTML = '<option value="">Auto Soft</option><option value="__random__">🎲 Random Voice</option>';
      voices.forEach((v, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = v.name.replace('Microsoft ', '').replace(' Online (Natural)', '★');
        voiceSelect.appendChild(opt);
      });
      if (prev && Array.from(voiceSelect.options).some((o) => o.value === prev)) {
        voiceSelect.value = prev;
      }
    }
  }

  function clearSpeechHighlightTimers() {
    while (activeSpeechTimers.length) {
      clearTimeout(activeSpeechTimers.pop());
    }
  }

  function cancelSpeech() {
    activeUtteranceId++;
    clearSpeechHighlightTimers();
    if ('speechSynthesis' in global) {
      try { global.speechSynthesis.cancel(); } catch (_) {}
    }
    if (ASKKids.bgm && typeof ASKKids.bgm.resetDuck === 'function') {
      ASKKids.bgm.resetDuck();
    }
  }

  function speakAsync(text, onProgress = null, token = '', opts = {}) {
    return new Promise((resolve) => {
      const cleanText = sanitizeTtsText(text, token);
      clearSpeechHighlightTimers();
      const myUtterId = ++activeUtteranceId;
      const voiceEnabled = ASKKids.state ? ASKKids.state.voiceEnabled : true;
      if (!voiceEnabled || !('speechSynthesis' in global) || !cleanText) {
        if (typeof onProgress === 'function' && cleanText) {
          onProgress(cleanText.length);
        }
        resolve(cleanText);
        return;
      }
      if (ASKKids.bgm && typeof ASKKids.bgm.onSpeechStart === 'function') {
        ASKKids.bgm.onSpeechStart();
      }
      try {
        global.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.lang = 'en-US';
        utter.rate = opts.rate || 0.84;
        utter.pitch = opts.pitch || 0.96;
        utter.volume = opts.volume || 0.84;
        const voiceSelect = document.getElementById('voice-select');
        const vsVal = voiceSelect ? voiceSelect.value : '';
        if (vsVal === '__random__' && availableVoices.length) {
          utter.voice = availableVoices[Math.floor(Math.random() * availableVoices.length)];
          utter.rate = 0.8 + Math.random() * 0.1;
          utter.pitch = 0.92 + Math.random() * 0.12;
        } else if (vsVal !== '' && availableVoices[Number(vsVal)]) {
          utter.voice = availableVoices[Number(vsVal)];
        } else if (availableVoices[0]) {
          utter.voice = availableVoices[0];
        }

        let done = false;
        let sawNativeBoundary = false;
        if (typeof onProgress === 'function') {
          utter.onboundary = (ev) => {
            if (done || myUtterId !== activeUtteranceId) return;
            if (typeof ev.charIndex === 'number') {
              sawNativeBoundary = true;
              clearSpeechHighlightTimers();
              onProgress(ev.charIndex);
            }
          };
          let tMs = 150;
          let idx = 0;
          while (idx < cleanText.length) {
            const ch = cleanText[idx];
            if (ch === ',' || ch === '.') {
              tMs += 320;
              idx++;
            } else if (ch === ' ') {
              tMs += 55;
              idx++;
            } else {
              const wordStart = idx;
              while (idx < cleanText.length && cleanText[idx] !== ' ' && cleanText[idx] !== ',' && cleanText[idx] !== '.') idx++;
              const tokLen = idx - wordStart;
              const fireAt = tMs;
              activeSpeechTimers.push(setTimeout(() => {
                if (!done && !sawNativeBoundary && myUtterId === activeUtteranceId) onProgress(wordStart);
              }, fireAt));
              tMs += Math.max(220, tokLen * 95);
            }
          }
        }

        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(safetyTimer);
          if (myUtterId === activeUtteranceId) clearSpeechHighlightTimers();
          if (ASKKids.bgm && typeof ASKKids.bgm.onSpeechEnd === 'function') {
            ASKKids.bgm.onSpeechEnd();
          }
          resolve(cleanText);
        };
        const safetyMs = opts.maxWaitMs || Math.max(3800, cleanText.length * 240);
        const safetyTimer = setTimeout(finish, safetyMs);
        utter.onend = finish;
        utter.onerror = finish;
        global.speechSynthesis.speak(utter);
      } catch (_) {
        if (ASKKids.bgm && typeof ASKKids.bgm.onSpeechEnd === 'function') {
          ASKKids.bgm.onSpeechEnd();
        }
        resolve(cleanText);
      }
    });
  }

  function speak(text, token = '') {
    return speakAsync(text, null, token);
  }

  function getVoices() {
    return availableVoices;
  }

  ASKKids.core = {
    BRAND_NAME,
    APP_NAME,
    ALPHABET,
    DIGITS,
    SETTINGS_STORAGE_KEY,
    LEGACY_SETTINGS_KEY,
    DEFAULT_CHAR_PHRASES,
    CUSTOM_SVG_ASSETS,
    DEFAULT_CHAR_EMOJIS,
    FORBIDDEN_ASSET_MAP,
    TTS_PRONUNCIATION_DICT,
    COLOR_TTS_DICT,
    CHRISTMAS_PALETTE,
    NUMBER_REWARD_EMOJIS,
    COLOR_SETS,
    ALL_COLORS,
    BG_THEMES,
    BG_PATTERNS,
    FONT_WEIGHTS,
    escapeHtml,
    formatTimeMMSS,
    delay,
    numberToWords,
    sanitizeTtsText,
    getSpokenColorPhrase,
    makeSplashSvg,
    resolveRawAssetSpec,
    renderAssetMarkup,
    detectGlyphBlank,
    playChime,
    burstConfetti,
    populateVoices,
    clearSpeechHighlightTimers,
    cancelSpeech,
    speakAsync,
    speak,
    getVoices
  };
})(window);
