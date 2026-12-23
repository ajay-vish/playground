// Guard harmless ResizeObserver loop warnings
window.addEventListener('error', (e) => {
  if (e.message && e.message.includes('ResizeObserver loop')) {
    e.stopImmediatePropagation();
  }
});

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '1234567890';
const SETTINGS_STORAGE_KEY = 'abc_coloring_studio_mappings_v2';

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
      <!-- Back twigs rim -->
      <path d="M18 68 C22 44, 106 44, 110 68 C102 82, 26 82, 18 68 Z" fill="#78350F" stroke="#451A03" stroke-width="4"/>
      <ellipse cx="64" cy="66" rx="40" ry="16" fill="#B45309"/>
      <!-- Soft inner lining -->
      <ellipse cx="64" cy="66" rx="33" ry="12" fill="#D97706"/>
      <!-- 3 pastel robin eggs -->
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
      <!-- Front woven nest bowl -->
      <path d="M16 66 C20 100, 108 100, 112 66 C98 78, 30 78, 16 66 Z" fill="#92400E" stroke="#451A03" stroke-width="4" stroke-linejoin="round"/>
      <!-- Twig weave highlights -->
      <path d="M24 76 Q64 88 104 76" fill="none" stroke="#D97706" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M30 85 Q64 95 98 85" fill="none" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
      <path d="M22 70 Q42 78 62 73" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
      <path d="M68 78 Q88 78 106 70" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
      <line x1="12" y1="62" x2="32" y2="70" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
      <line x1="116" y1="60" x2="96" y2="69" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
      <!-- Fresh leaf sprig -->
      <path d="M104 60 C114 48, 124 44, 122 36 C112 36, 104 46, 104 60 Z" fill="#22C55E" stroke="#15803D" stroke-width="2.5" stroke-linejoin="round"/>
    </svg>`
  },
  xylophone: {
    id: 'svg:xylophone',
    label: 'Rainbow xylophone with mallets',
    svg: `<svg class="reward-svg" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Xylophone">
      <!-- Wooden base rails -->
      <path d="M12 52 L116 62" stroke="#92400E" stroke-width="8" stroke-linecap="round"/>
      <path d="M12 88 L116 78" stroke="#92400E" stroke-width="8" stroke-linecap="round"/>
      <!-- Rainbow tuned bars (longest left to shortest right) -->
      <rect x="14" y="34" width="14" height="70" rx="6" fill="#EF4444" stroke="#7F1D1D" stroke-width="3"/>
      <rect x="31" y="39" width="14" height="60" rx="6" fill="#F97316" stroke="#9A3412" stroke-width="3"/>
      <rect x="48" y="44" width="14" height="50" rx="6" fill="#FACC15" stroke="#854D0E" stroke-width="3"/>
      <rect x="65" y="49" width="14" height="40" rx="6" fill="#22C55E" stroke="#14532D" stroke-width="3"/>
      <rect x="82" y="54" width="14" height="30" rx="6" fill="#3B82F6" stroke="#1E3A8A" stroke-width="3"/>
      <rect x="99" y="58" width="14" height="22" rx="6" fill="#A855F7" stroke="#581C87" stroke-width="3"/>
      <!-- Peg dots on bars -->
      <circle cx="21" cy="52" r="2.6" fill="#FEF2F2"/>
      <circle cx="21" cy="87" r="2.6" fill="#FEF2F2"/>
      <circle cx="38" cy="54" r="2.6" fill="#FFF7ED"/>
      <circle cx="38" cy="85" r="2.6" fill="#FFF7ED"/>
      <circle cx="55" cy="56" r="2.6" fill="#FEFCE8"/>
      <circle cx="55" cy="83" r="2.6" fill="#FEFCE8"/>
      <circle cx="72" cy="58" r="2.6" fill="#F0FDF4"/>
      <circle cx="72" cy="81" r="2.6" fill="#F0FDF4"/>
      <circle cx="89" cy="60" r="2.6" fill="#EFF6FF"/>
      <circle cx="89" cy="79" r="2.6" fill="#EFF6FF"/>
      <circle cx="106" cy="62" r="2.4" fill="#FAF5FF"/>
      <circle cx="106" cy="76" r="2.4" fill="#FAF5FF"/>
      <!-- Two crossed mallets -->
      <line x1="28" y1="24" x2="72" y2="108" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="26" cy="21" r="7" fill="#38BDF8" stroke="#0C4A6E" stroke-width="2.5"/>
      <line x1="94" y1="28" x2="54" y2="108" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="96" cy="25" r="7" fill="#FB7185" stroke="#881337" stroke-width="2.5"/>
    </svg>`
  }
};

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

function sanitizeTtsText(text, token = '') {
  let clean = String(text || '').replace(/\s+/g, ' ').trim();
  const key = String(token || '').toUpperCase();
  // Remove accidental consecutive duplicate words (stuttered loops like "apple apple")
  clean = clean.replace(/\b([a-zA-Z]{2,})\s+\1\b/gi, '$1');
  // Explicit guardrails
  if (key === 'S' && /\bsunday\b/i.test(clean)) {
    clean = clean.replace(/S\s+for\s+Sunday/gi, 'S for Sun').replace(/\bsunday\b/gi, 'Sun');
  }
  if (key === 'A' && (/orange\s+color\s+f\s+for\s+apple/i.test(clean) || /\bf\s+for\s+apple\b/i.test(clean))) {
    clean = 'A for Apple';
  }
  // Standardize Teal so it is never mangled into "till"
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

function getDisplayLabel(token) {
  const key = String(token || '').toUpperCase();
  if (CHAR_PHRASES[key]) {
    if (/^\d+$/.test(key)) {
      const parts = CHAR_PHRASES[key].split(',').map((s) => s.trim()).filter(Boolean);
      return parts.length ? parts[parts.length - 1] : CHAR_PHRASES[key];
    }
    return CHAR_PHRASES[key];
  }
  if (/^\d+$/.test(key)) return numberToWords(Number(key));
  return key;
}

function resolveAssetSpec(token) {
  const key = String(token || '').toUpperCase();
  const raw = String(getItemEmoji(key) || '').trim();
  if (raw.startsWith('svg:')) {
    const svgKey = raw.slice(4).toLowerCase();
    const def = CUSTOM_SVG_ASSETS[svgKey];
    if (def) {
      return { id: def.id, type: 'svg', value: svgKey, label: def.label, svg: def.svg, raw };
    }
    return { id: `missing:${raw}`, type: 'missing', value: '', label: 'Missing SVG', svg: '', raw };
  }
  if (/^(data:image\/|https?:\/\/|\.\/|\.\.\/)/.test(raw)) {
    return { id: `img:${raw.slice(0, 64)}`, type: 'image', value: raw, label: `Image (${key})`, svg: '', raw };
  }
  if (!raw) {
    return { id: `missing:${key}`, type: 'missing', value: '', label: 'Missing icon', svg: '', raw: '' };
  }
  return { id: `emoji:${raw}`, type: 'emoji', value: raw, label: raw, svg: '', raw };
}

function renderAssetMarkup(tokenOrSpec) {
  const spec = typeof tokenOrSpec === 'object' && tokenOrSpec && tokenOrSpec.type
    ? tokenOrSpec
    : resolveAssetSpec(tokenOrSpec);
  if (spec.type === 'svg' && spec.svg) return spec.svg;
  if (spec.type === 'image' && spec.value) {
    return `<img class="reward-svg" src="${spec.value}" alt="${spec.label}" style="object-fit:contain;" />`;
  }
  return spec.value || '⚠️';
}

function fillRewardElement(el, token) {
  const spec = resolveAssetSpec(token);
  if (spec.type === 'svg' && spec.svg) {
    el.innerHTML = spec.svg;
    el.setAttribute('data-asset-id', spec.id);
    return spec;
  }
  if (spec.type === 'image' && spec.value) {
    const img = document.createElement('img');
    img.className = 'reward-svg';
    img.src = spec.value;
    img.alt = spec.label;
    img.style.objectFit = 'contain';
    el.innerHTML = '';
    el.appendChild(img);
    el.setAttribute('data-asset-id', spec.id);
    return spec;
  }
  el.textContent = spec.value || '';
  el.setAttribute('data-asset-id', spec.id);
  return spec;
}

const NUMBER_REWARD_EMOJIS = ['⭐', '🌟', '🎈', '🎉', '🏆', '✨'];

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

function getItemPhrase(token) {
  const key = String(token || '').toUpperCase();
  if (CHAR_PHRASES[key]) return CHAR_PHRASES[key];
  if (/^\d+$/.test(key)) {
    const word = numberToWords(Number(key));
    const letters = word.replace(/\s+/g, '').toUpperCase().split('').join(', ');
    return `${letters}, ${word}`;
  }
  return key;
}

function getItemEmoji(token) {
  const key = String(token || '').toUpperCase();
  if (CHAR_EMOJIS[key]) return CHAR_EMOJIS[key];
  if (/^\d+$/.test(key)) {
    return NUMBER_REWARD_EMOJIS[Number(key) % NUMBER_REWARD_EMOJIS.length];
  }
  return '⭐';
}

const WORD_PRESETS = [
  { phrases: { ...DEFAULT_CHAR_PHRASES }, emojis: { ...DEFAULT_CHAR_EMOJIS } },
  {
    phrases: { ...DEFAULT_CHAR_PHRASES, A: 'A for Ant', B: 'B for Bus', C: 'C for Car', D: 'D for Drum', E: 'E for Egg', F: 'F for Frog' },
    emojis: { ...DEFAULT_CHAR_EMOJIS, A: '🐜', B: '🚌', C: '🚗', D: '🥁', E: '🥚', F: '🐸' }
  },
  {
    phrases: { ...DEFAULT_CHAR_PHRASES, A: 'A for Airplane', B: 'B for Bear', C: 'C for Cake', D: 'D for Dolphin', E: 'E for Earth', F: 'F for Flower' },
    emojis: { ...DEFAULT_CHAR_EMOJIS, A: '✈️', B: '🐻', C: '🎂', D: '🐬', E: '🌍', F: '🌸' }
  },
  {
    phrases: { ...DEFAULT_CHAR_PHRASES, A: 'A for Arm', B: 'B for Banana', C: 'C for Crown', D: 'D for Donut', E: 'E for Eagle', F: 'F for Fire' },
    emojis: { ...DEFAULT_CHAR_EMOJIS, A: '💪', B: '🍌', C: '👑', D: '🍩', E: '🦅', F: '🔥' }
  },
  {
    phrases: { ...DEFAULT_CHAR_PHRASES, A: 'A for Arrow', B: 'B for Bee', C: 'C for Cookie', D: 'D for Duck', E: 'E for Eye', F: 'F for Feather' },
    emojis: { ...DEFAULT_CHAR_EMOJIS, A: '🏹', B: '🐝', C: '🍪', D: '🦆', E: '👁️', F: '🪶' }
  }
];

// 30 distinct colors across 5 sets of 6
const COLOR_SETS = [
  [{ name: 'Red', hex: '#EF4444' }, { name: 'Orange', hex: '#F97316' }, { name: 'Yellow', hex: '#FACC15' }, { name: 'Green', hex: '#22C55E' }, { name: 'Blue', hex: '#3B82F6' }, { name: 'Purple', hex: '#A855F7' }],
  [{ name: 'Hot Pink', hex: '#EC4899' }, { name: 'Sky Blue', hex: '#0EA5E9' }, { name: 'Lime', hex: '#84CC16' }, { name: 'Teal', hex: '#14B8A6' }, { name: 'Brown', hex: '#92400E' }, { name: 'Black', hex: '#1F2937' }],
  [{ name: 'Coral', hex: '#FB7185' }, { name: 'Lavender', hex: '#C084FC' }, { name: 'Mint', hex: '#34D399' }, { name: 'Peach', hex: '#FDBA74' }, { name: 'Gold', hex: '#EAB308' }, { name: 'Silver', hex: '#94A3B8' }],
  [{ name: 'Crimson', hex: '#DC2626' }, { name: 'Amber', hex: '#D97706' }, { name: 'Emerald', hex: '#059669' }, { name: 'Cyan', hex: '#06B6D4' }, { name: 'Indigo', hex: '#4F46E5' }, { name: 'Magenta', hex: '#D946EF' }],
  [{ name: 'Rose', hex: '#F43F5E' }, { name: 'Tangerine', hex: '#EA580C' }, { name: 'Olive', hex: '#65A30D' }, { name: 'Turquoise', hex: '#0D9488' }, { name: 'Royal Blue', hex: '#2563EB' }, { name: 'Plum', hex: '#9333EA' }]
];
const ALL_COLORS = COLOR_SETS.flat();

// DOM Elements
const studioHeader = document.getElementById('studio-header');
const canvasCard = document.getElementById('canvas-card');
const canvasStack = document.getElementById('canvas-stack');
const paintCanvas = document.getElementById('paint-canvas');
const outlineCanvas = document.getElementById('outline-canvas');
const spellingLayer = document.getElementById('spelling-layer');
const emojiLayer = document.getElementById('emoji-layer');
const paintCtx = paintCanvas.getContext('2d');
const outlineCtx = outlineCanvas.getContext('2d');

const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

const prevGroupBtn = document.getElementById('prev-group-btn');
const nextGroupBtn = document.getElementById('next-group-btn');
const modeAbcBtn = document.getElementById('mode-abc-btn');
const mode123Btn = document.getElementById('mode-123-btn');
const batchSizeSelect = document.getElementById('batch-size-select');
const customTopInput = document.getElementById('custom-top-input');
const customBottomInput = document.getElementById('custom-bottom-input');
const applyCustomBtn = document.getElementById('apply-custom-btn');
const fontSelect = document.getElementById('font-select');
const borderSelect = document.getElementById('border-select');
const uploadOutlineInput = document.getElementById('upload-outline-input');
const clearOutlineBtn = document.getElementById('clear-outline-btn');
const autoPlayBtn = document.getElementById('auto-play-btn');
const recordVideoBtn = document.getElementById('record-video-btn');
const preflightBtn = document.getElementById('preflight-btn');
const exportModeBtn = document.getElementById('export-mode-btn');
const showUiCaptureCheckbox = document.getElementById('show-ui-capture-checkbox');
const exportSidecarBtn = document.getElementById('export-sidecar-btn');
const exportExitHint = document.getElementById('export-exit-hint');
const preflightBanner = document.getElementById('preflight-banner');
const preflightBannerText = document.getElementById('preflight-banner-text');
const preflightBannerOpenBtn = document.getElementById('preflight-banner-open-btn');
const preflightBannerDismissBtn = document.getElementById('preflight-banner-dismiss-btn');
const preflightModal = document.getElementById('preflight-modal');
const closePreflightBtn = document.getElementById('close-preflight-btn');
const preflightDoneBtn = document.getElementById('preflight-done-btn');
const preflightSummary = document.getElementById('preflight-summary');
const preflightTableBody = document.getElementById('preflight-table-body');
const preflightPlayAllBtn = document.getElementById('preflight-play-all-btn');
const preflightStopAudioBtn = document.getElementById('preflight-stop-audio-btn');
const preflightAutofixBtn = document.getElementById('preflight-autofix-btn');
const preflightRecheckBtn = document.getElementById('preflight-recheck-btn');
const preflightExportSidecarBtn = document.getElementById('preflight-export-sidecar-btn');
const calloutHudDock = document.getElementById('callout-hud-dock');
const voiceToggleBtn = document.getElementById('voice-toggle-btn');
const voiceSelect = document.getElementById('voice-select');
const spellCheckbox = document.getElementById('spell-checkbox');
const brushSizeSlider = document.getElementById('brush-size-slider');
const lockLinesBtn = document.getElementById('lock-lines-btn');
const eraserBtn = document.getElementById('eraser-btn');
const clearBtn = document.getElementById('clear-btn');
const settingsBtn = document.getElementById('settings-btn');
const palettePrevBtn = document.getElementById('palette-prev-btn');
const paletteNextBtn = document.getElementById('palette-next-btn');
const paletteSwatches = document.getElementById('palette-swatches');
const activeColorLabel = document.getElementById('active-color-label');
const brushCursor = document.getElementById('brush-cursor');
const cursorBristleFill = document.getElementById('cursor-bristle-fill');
const toastMsg = document.getElementById('toast-msg');
const recStatusPill = document.getElementById('rec-status-pill');
const recStatusText = document.getElementById('rec-status-text');

const settingsModal = document.getElementById('settings-modal');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const cancelSettingsBtn = document.getElementById('cancel-settings-btn');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const resetSettingsBtn = document.getElementById('reset-settings-btn');
const wordPresetSelect = document.getElementById('word-preset-select');
const completionThresholdSlider = document.getElementById('completion-threshold-slider');
const completionThresholdValue = document.getElementById('completion-threshold-value');
const autoSpeedSlider = document.getElementById('auto-speed-slider');
const autoSpeedValue = document.getElementById('auto-speed-value');
const traceFirstCheckbox = document.getElementById('trace-first-checkbox');
const settingsFilterInput = document.getElementById('settings-filter-input');
const settingsTableBody = document.getElementById('settings-table-body');
const bgThemeSelect = document.getElementById('bg-theme-select');
const randomizeBtn = document.getElementById('randomize-btn');
const bgPatternSelect = document.getElementById('bg-pattern-select');
const shuffleColorsCheckbox = document.getElementById('shuffle-colors-checkbox');
const numStartInput = document.getElementById('num-start-input');
const numEndInput = document.getElementById('num-end-input');
const singleAfterInput = document.getElementById('single-after-input');

const BG_THEMES = {
  sunny: {
    label: 'Sunny',
    pageBg: 'linear-gradient(135deg, #fffbeb 0%, #eff6ff 50%, #fdf2f8 100%)',
    barBg: 'rgba(255, 255, 255, 0.95)',
    barBorder: '#fde68a',
    cardBorder: '#fde68a',
    canvasBg: '#ffffff'
  },
  sky: {
    label: 'Sky',
    pageBg: 'linear-gradient(135deg, #e0f2fe 0%, #ecfdf5 52%, #fef9c3 100%)',
    barBg: 'rgba(248, 252, 255, 0.95)',
    barBorder: '#bae6fd',
    cardBorder: '#7dd3fc',
    canvasBg: '#f9fcff'
  },
  berry: {
    label: 'Berry',
    pageBg: 'linear-gradient(135deg, #fdf2f8 0%, #faf5ff 50%, #fff1f2 100%)',
    barBg: 'rgba(255, 250, 253, 0.95)',
    barBorder: '#fbcfe8',
    cardBorder: '#f9a8d4',
    canvasBg: '#fffafd'
  },
  mint: {
    label: 'Mint',
    pageBg: 'linear-gradient(135deg, #ecfdf5 0%, #f0fdfa 50%, #eff6ff 100%)',
    barBg: 'rgba(248, 255, 252, 0.95)',
    barBorder: '#a7f3d0',
    cardBorder: '#6ee7b7',
    canvasBg: '#f7fefb'
  },
  peach: {
    label: 'Peach',
    pageBg: 'linear-gradient(135deg, #fff7ed 0%, #fef2f2 50%, #fefce8 100%)',
    barBg: 'rgba(255, 252, 248, 0.95)',
    barBorder: '#fed7aa',
    cardBorder: '#fdba74',
    canvasBg: '#fffcf7'
  },
  lavender: {
    label: 'Lavender',
    pageBg: 'linear-gradient(135deg, #f5f3ff 0%, #eef2ff 50%, #fdf4ff 100%)',
    barBg: 'rgba(252, 250, 255, 0.95)',
    barBorder: '#ddd6fe',
    cardBorder: '#c4b5fd',
    canvasBg: '#fbfaff'
  },
  ocean: {
    label: 'Ocean',
    pageBg: 'linear-gradient(135deg, #ecfeff 0%, #eff6ff 52%, #f0fdf4 100%)',
    barBg: 'rgba(247, 254, 255, 0.95)',
    barBorder: '#a5f3fc',
    cardBorder: '#67e8f9',
    canvasBg: '#f7feff'
  },
  buttercup: {
    label: 'Buttercup',
    pageBg: 'linear-gradient(135deg, #fefce8 0%, #fff7ed 50%, #f0fdf4 100%)',
    barBg: 'rgba(255, 254, 247, 0.95)',
    barBorder: '#fef08a',
    cardBorder: '#fde047',
    canvasBg: '#fffef8'
  }
};

const BG_PATTERNS = {
  none: { image: 'none', size: '48px 48px' },
  dots: {
    image: 'radial-gradient(rgba(148, 163, 184, 0.22) 2.2px, transparent 2.2px)',
    size: '34px 34px'
  },
  grid: {
    image: 'linear-gradient(to right, rgba(148, 163, 184, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
    size: '38px 38px'
  },
  stripes: {
    image: 'repeating-linear-gradient(135deg, rgba(148, 163, 184, 0.08) 0px, rgba(148, 163, 184, 0.08) 12px, transparent 12px, transparent 28px)',
    size: '40px 40px'
  },
  stars: {
    image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cpath d='M18 10l2.2 5.2 5.6.5-4.2 3.7 1.3 5.5-4.9-2.9-4.9 2.9 1.3-5.5-4.2-3.7 5.6-.5z' fill='rgba(245,158,11,0.16)'/%3E%3Ccircle cx='48' cy='46' r='3' fill='rgba(59,130,246,0.15)'/%3E%3C/svg%3E")`,
    size: '64px 64px'
  },
  waves: {
    image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='40' viewBox='0 0 80 40'%3E%3Cpath d='M0 20 Q20 8 40 20 T80 20' fill='none' stroke='rgba(56,189,248,0.18)' stroke-width='2.5'/%3E%3C/svg%3E")`,
    size: '80px 40px'
  },
  confetti: {
    image: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'%3E%3Ccircle cx='14' cy='16' r='3' fill='rgba(236,72,153,0.18)'/%3E%3Crect x='46' y='14' width='6' height='6' rx='1.5' transform='rotate(25 49 17)' fill='rgba(16,185,129,0.18)'/%3E%3Ccircle cx='54' cy='52' r='3.2' fill='rgba(245,158,11,0.18)'/%3E%3Crect x='18' y='48' width='6' height='6' rx='1.5' transform='rotate(-20 21 51)' fill='rgba(99,102,241,0.16)'/%3E%3C/svg%3E")`,
    size: '72px 72px'
  }
};

let CHAR_PHRASES = { ...DEFAULT_CHAR_PHRASES };
let CHAR_EMOJIS = { ...DEFAULT_CHAR_EMOJIS };
let completionThreshold = 0.6;
let autoSpeed = 3;
let traceBorderFirst = true;
let shuffleColorsEnabled = false;
let bgTheme = 'sunny';
let bgPattern = 'none';

try {
  const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    if (parsed.phrases) CHAR_PHRASES = { ...DEFAULT_CHAR_PHRASES, ...parsed.phrases };
    if (parsed.emojis) {
      CHAR_EMOJIS = { ...DEFAULT_CHAR_EMOJIS, ...parsed.emojis };
      // Upgrade stale broken/wrong defaults automatically (N blank nest glyph, X piano glyph)
      if (FORBIDDEN_ASSET_MAP.N.includes(CHAR_EMOJIS.N)) CHAR_EMOJIS.N = DEFAULT_CHAR_EMOJIS.N;
      if (FORBIDDEN_ASSET_MAP.X.includes(CHAR_EMOJIS.X)) CHAR_EMOJIS.X = DEFAULT_CHAR_EMOJIS.X;
    }
    if (typeof parsed.threshold === 'number') completionThreshold = parsed.threshold;
    if (typeof parsed.autoSpeed === 'number') autoSpeed = parsed.autoSpeed;
    if (typeof parsed.traceBorderFirst === 'boolean') traceBorderFirst = parsed.traceBorderFirst;
    if (typeof parsed.shuffleColorsEnabled === 'boolean') shuffleColorsEnabled = parsed.shuffleColorsEnabled;
    if (parsed.bgTheme && BG_THEMES[parsed.bgTheme]) bgTheme = parsed.bgTheme;
    if (parsed.bgPattern && BG_PATTERNS[parsed.bgPattern]) bgPattern = parsed.bgPattern;
  }
} catch (err) {
  // Ignore storage errors
}

const state = {
  mode: 'ABC',
  groupIndex: 0,
  batchSize: 3,
  numStart: 1,
  numEnd: 10,
  singleAfter: 10,
  customTop: '',
  customBottom: '',
  font: 'Nunito',
  borderStyle: 'solid',
  colorSetIndex: 0,
  activeColor: '#EF4444',
  activeColorName: 'Red',
  brushSize: 52,
  lockInside: true,
  isEraser: false,
  voiceEnabled: true,
  spellEnabled: true,
  announceColor: true,
  exportMode: false,
  manualExportMode: false,
  showUIInCapture: false,
  preRollMs: 250,
  uploadedImage: null,
  customSequence: null,
  charRegions: []
};

let isDrawing = false;
let lastPoint = null;
let announcedKeys = new Set();
let completedKeys = new Set();
let activeEmojiItems = [];
let activeSpellingItems = new Map();
let activeSpeechTimers = [];
let toastTimer = null;
let availableVoices = [];
let isAutoPlaying = false;
let autoColorIndex = 0;
let autoColorOrder = ALL_COLORS.map((_, i) => i);
let autoTimer = null;
let autoRafId = null;
let resizeTimer = null;
let mediaRecorder = null;
let recordedChunks = [];
let activeStream = null;
let isRecording = false;
let recTimerInterval = null;
let recStartTime = 0;
let recEstimatedSec = 180;
let activeUtteranceId = 0;
let executedTimeline = [];
let timelineRunStartMs = 0;
let timelineRunEndMs = 0;
let lastPreflightReport = null;
let isPreflightAuditioning = false;

// Exact supported weights for each Google Font so canvas never falls back to a boxy font
const FONT_WEIGHTS = {
  'Nunito': '900',
  'Fredoka': '700',
  'Bubblegum Sans': '400',
  'Comfortaa': '700',
  'Varela Round': '400'
};

function formatTimeMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function isCleanCaptureActive() {
  return (state.exportMode || isRecording) && !state.showUIInCapture;
}

function applyExportModeUI() {
  document.body.classList.toggle('export-mode', Boolean(state.exportMode));
  document.body.classList.toggle('manual-export', Boolean(state.exportMode && state.manualExportMode));
  document.body.classList.toggle('show-ui-capture', Boolean(state.showUIInCapture));
  document.body.classList.toggle('is-recording', Boolean(isRecording));
  if (showUiCaptureCheckbox) showUiCaptureCheckbox.checked = Boolean(state.showUIInCapture);
  if (exportModeBtn) {
    exportModeBtn.textContent = state.exportMode ? '✓ Export Mode ON' : '📺 Export Mode';
  }
  if (isCleanCaptureActive()) {
    toastMsg.classList.remove('show');
    clearTimeout(toastTimer);
    recStatusPill.classList.add('hidden');
    brushCursor.style.display = 'none';
    if (preflightBanner) preflightBanner.classList.add('hidden');
  }
  resizeCanvases(true);
}

function showToast(msg) {
  // Always suppress toasts during clean export/capture mode so they never leak onto video frames
  if (isCleanCaptureActive()) {
    console.info('[export-mode suppressed toast]', msg);
    return;
  }
  toastMsg.textContent = msg;
  toastMsg.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastMsg.classList.remove('show'), 2200);
}

// Soft Natural Voice Picker
function populateVoices() {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang && v.lang.startsWith('en'));
  voices.sort((a, b) => {
    const score = (v) => {
      const n = v.name.toLowerCase();
      let s = 0;
      if (n.includes('natural') || n.includes('neural') || n.includes('online')) s += 50;
      if (n.includes('aria') || n.includes('jenny') || n.includes('ana') || n.includes('ava') || n.includes('samantha') || n.includes('google uk english female')) s += 30;
      if (n.includes('female') || n.includes('serena')) s += 15;
      if (n.includes('zira') || n.includes('david')) s -= 20;
      return s;
    };
    return score(b) - score(a);
  });
  availableVoices = voices;
  voiceSelect.innerHTML = '<option value="">Auto Soft</option><option value="__random__">🎲 Random Voice</option>';
  voices.forEach((v, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = v.name.replace('Microsoft ', '').replace(' Online (Natural)', '★');
    voiceSelect.appendChild(opt);
  });
}
if ('speechSynthesis' in window) {
  populateVoices();
  window.speechSynthesis.onvoiceschanged = populateVoices;
}

function formatPhraseWithSpelling(ch, basePhrase) {
  const key = String(ch || '').toUpperCase();
  if (/^\d+$/.test(key)) {
    if (!state.spellEnabled) {
      const parts = basePhrase.split(',').map((s) => s.trim()).filter(Boolean);
      return parts.length ? parts[parts.length - 1] : basePhrase;
    }
    return basePhrase;
  }
  if (!state.spellEnabled) return basePhrase;
  const match = basePhrase.match(/for\s+([A-Za-z\s]+)$/i);
  if (!match) return basePhrase;
  const word = match[1].trim();
  const letters = word.replace(/\s+/g, '').toUpperCase().split('').join(', ');
  return `${basePhrase}. ${letters}, ${word}`;
}

function parseSpellingInfo(ch, basePhrase) {
  const chUpper = String(ch || '').toUpperCase();
  if (/^\d+$/.test(chUpper)) {
    const parts = basePhrase.split(',').map((s) => s.trim()).filter(Boolean);
    const wordRaw = parts.length > 1 ? parts[parts.length - 1] : basePhrase;
    const word = wordRaw.toUpperCase();
    const displayChars = word.split('');
    const letters = displayChars.filter((c) => c !== ' ');
    const fullText = state.spellEnabled ? basePhrase : wordRaw;
    const tokenOffsets = [];
    if (state.spellEnabled) {
      for (let i = 0; i < letters.length; i++) {
        tokenOffsets.push({ start: i * 3, end: i * 3 + 1, letterIdx: i, isFinalWord: false });
      }
      const finalStart = letters.length * 3;
      tokenOffsets.push({ start: finalStart, end: fullText.length, letterIdx: -1, isFinalWord: true });
    } else {
      tokenOffsets.push({ start: 0, end: fullText.length, letterIdx: -1, isFinalWord: true });
    }
    return { word, displayChars, letters, fullText, tokenOffsets };
  }

  const match = basePhrase.match(/for\s+([A-Za-z\s]+)$/i);
  if (!match) {
    const word = basePhrase.trim().toUpperCase();
    const displayChars = word.split('');
    const letters = displayChars.filter((c) => c !== ' ');
    return { word, displayChars, letters, fullText: basePhrase, tokenOffsets: [] };
  }

  const rawWord = match[1].trim();
  const word = rawWord.toUpperCase();
  const displayChars = word.split('');
  const letters = displayChars.filter((c) => c !== ' ');
  const fullText = state.spellEnabled ? `${basePhrase}. ${letters.join(', ')}, ${rawWord}` : basePhrase;
  const tokenOffsets = [];

  if (state.spellEnabled) {
    const prefixLen = basePhrase.length + 2; // after ". "
    for (let i = 0; i < letters.length; i++) {
      const start = prefixLen + i * 3;
      tokenOffsets.push({ start, end: start + 1, letterIdx: i, isFinalWord: false });
    }
    const finalStart = prefixLen + letters.length * 3;
    tokenOffsets.push({ start: finalStart, end: fullText.length, letterIdx: -1, isFinalWord: true });
  } else {
    const wordStart = Math.max(0, fullText.toUpperCase().lastIndexOf(word));
    tokenOffsets.push({ start: wordStart, end: fullText.length, letterIdx: -1, isFinalWord: true });
  }
  return { word, displayChars, letters, fullText, tokenOffsets };
}

function clearSpeechHighlightTimers() {
  while (activeSpeechTimers.length) {
    clearTimeout(activeSpeechTimers.pop());
  }
}

function speakAsync(text, onProgress = null, token = '') {
  return new Promise((resolve) => {
    const cleanText = sanitizeTtsText(text, token);
    clearSpeechHighlightTimers();
    const myUtterId = ++activeUtteranceId;
    if (!state.voiceEnabled || !('speechSynthesis' in window) || !cleanText) {
      resolve();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = 'en-US';
      utter.rate = 0.84;
      utter.pitch = 0.96;
      utter.volume = 0.82;
      if (voiceSelect.value === '__random__' && availableVoices.length) {
        utter.voice = availableVoices[Math.floor(Math.random() * availableVoices.length)];
        utter.rate = 0.8 + Math.random() * 0.1;
        utter.pitch = 0.92 + Math.random() * 0.12;
      } else if (voiceSelect.value !== '' && availableVoices[Number(voiceSelect.value)]) {
        utter.voice = availableVoices[Number(voiceSelect.value)];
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

        // Fallback schedule if the active voice never emits onboundary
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
        resolve();
      };
      const safetyTimer = setTimeout(finish, Math.max(4500, cleanText.length * 260));
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch (err) {
      resolve();
    }
  });
}

function speak(text) {
  speakAsync(text);
}

function getSequenceGroups() {
  const batch = Math.max(1, Number(state.batchSize) || 3);
  if (Array.isArray(state.customSequence) && state.customSequence.length > 0) {
    const groups = [];
    for (let i = 0; i < state.customSequence.length; i += batch) {
      groups.push(state.customSequence.slice(i, i + batch));
    }
    return groups;
  }
  if (state.mode === 'ABC') {
    const chars = ALPHABET.split('');
    const groups = [];
    for (let i = 0; i < chars.length; i += batch) {
      groups.push(chars.slice(i, i + batch));
    }
    return groups;
  }

  const start = Math.max(0, Math.min(999, Number(state.numStart) || 1));
  const end = Math.max(start, Math.min(999, Number(state.numEnd) || 10));
  const singleAfter = Math.max(0, Number(state.singleAfter ?? 10));
  const groups = [];
  let bucket = [];
  for (let n = start; n <= end; n++) {
    const tok = String(n);
    if (n > singleAfter) {
      if (bucket.length) {
        groups.push(bucket);
        bucket = [];
      }
      groups.push([tok]);
    } else {
      bucket.push(tok);
      if (bucket.length >= batch) {
        groups.push(bucket);
        bucket = [];
      }
    }
  }
  if (bucket.length) groups.push(bucket);
  return groups.length ? groups : [['1']];
}

function getCurrentLines() {
  if (state.customTop || state.customBottom) {
    return [state.customTop, state.customBottom]
      .filter(Boolean)
      .map((line) => line.split(''));
  }
  const groups = getSequenceGroups();
  const safeIdx = ((state.groupIndex % groups.length) + groups.length) % groups.length;
  state.groupIndex = safeIdx;
  return [groups[safeIdx]];
}

function getEffectiveBrushSize() {
  const minDim = Math.max(200, Math.min(paintCanvas.width || 800, paintCanvas.height || 600));
  const scale = Math.max(0.55, Math.min(1.45, minDim / 760));
  return Math.max(12, Math.round(state.brushSize * scale));
}

function buildPalette() {
  const colors = COLOR_SETS[state.colorSetIndex] || COLOR_SETS[0];
  paletteSwatches.innerHTML = '';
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
      activeColorLabel.textContent = c.name;
      cursorBristleFill.setAttribute('fill', c.hex);
      eraserBtn.classList.remove('bg-amber-200', 'border-amber-400', 'text-amber-900');
      buildPalette();
      if (state.announceColor) speak(`${c.name} color`);
    });
    paletteSwatches.appendChild(btn);
  });
}

function resetCanvasState() {
  paintCtx.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
  emojiLayer.innerHTML = '';
  spellingLayer.innerHTML = '';
  activeEmojiItems = [];
  activeSpellingItems.clear();
  clearSpeechHighlightTimers();
  announcedKeys.clear();
  completedKeys.clear();
}

function resizeCanvases(preservePaint = true) {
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
  paintCanvas.width = w;
  paintCanvas.height = h;
  outlineCanvas.width = w;
  outlineCanvas.height = h;
  maskCanvas.width = w;
  maskCanvas.height = h;
  renderLetterLayers();
  if (snapshot) {
    paintCtx.drawImage(snapshot, 0, 0, w, h);
  }
  repositionEmojiRewards();
  repositionSpellingBadges();
}

function computeLineLayout(lines, w, h, weight) {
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
    outlineCtx.font = `${weight} ${sz}px "${state.font}", sans-serif`;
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
  const w = outlineCanvas.width;
  const h = outlineCanvas.height;
  outlineCtx.clearRect(0, 0, w, h);
  maskCtx.clearRect(0, 0, w, h);
  state.charRegions = [];

  if (state.uploadedImage) {
    const img = state.uploadedImage;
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

  const weight = FONT_WEIGHTS[state.font] || '700';
  const { fontSize, charGap } = computeLineLayout(lines, w, h, weight);
  const fontString = `${weight} ${fontSize}px "${state.font}", sans-serif`;

  outlineCtx.font = fontString;
  outlineCtx.textAlign = 'center';
  outlineCtx.textBaseline = 'middle';
  maskCtx.font = fontString;
  maskCtx.textAlign = 'center';
  maskCtx.textBaseline = 'middle';

  const lineHeight = fontSize * (isPortraitStacked ? 1.44 : lines.length > 1 ? 1.26 : 1.18);
  const verticalOffset = isPortrait
    ? (lines.length === 1 ? -h * 0.06 : -h * 0.04)
    : (lines.length === 1 ? -h * 0.04 : -fontSize * 0.02);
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

      // Fill the invisible mask canvas so coloring stays inside the letter/number
      maskCtx.fillStyle = '#000000';
      maskCtx.fillText(ch, centerX, y);

      // Find actual top-most and top-right-corner ink pixel for exact corner emoji anchoring
      let topInkY = by1;
      let topRightX = bx2;
      try {
        const sx = Math.floor(bx1);
        const sy = Math.floor(by1);
        const sw = Math.max(1, Math.ceil(bx2 - bx1));
        const sh = Math.max(1, Math.ceil(by2 - by1));
        const mPixels = maskCtx.getImageData(sx, sy, sw, sh).data;
        let foundTop = -1;
        for (let py = 0; py < sh && foundTop === -1; py += 2) {
          for (let px = 0; px < sw; px += 2) {
            if (mPixels[(py * sw + px) * 4 + 3] > 120) {
              foundTop = py;
              break;
            }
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

      state.charRegions.push({
        ch,
        key,
        lineIdx,
        charIdx: i,
        lineCount: lines.length,
        charGap,
        x1: bx1,
        y1: by1,
        x2: bx2,
        y2: by2,
        topInkY,
        topRightX,
        centerX,
        centerY: y,
        fontSize
      });

      // Crisp outer-only border for solid/dashed; full round circles for dotted
      outlineCtx.save();
      outlineCtx.strokeStyle = '#18181B';
      outlineCtx.lineJoin = 'round';
      outlineCtx.lineCap = 'round';
      outlineCtx.miterLimit = 2;
      if (state.borderStyle === 'dotted') {
        const dotSize = Math.max(5, Math.floor(fontSize * 0.03));
        const gap = Math.max(16, Math.round(fontSize * 0.085));
        outlineCtx.lineWidth = dotSize;
        outlineCtx.setLineDash([0.5, gap]);
        outlineCtx.strokeText(ch, centerX, y);
      } else {
        outlineCtx.lineWidth = Math.max(6, Math.floor(fontSize * 0.048));
        if (state.borderStyle === 'dashed') {
          const dash = Math.max(18, Math.round(fontSize * 0.095));
          const gap = Math.max(14, Math.round(fontSize * 0.075));
          outlineCtx.setLineDash([dash, gap]);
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

function getRewardBadgeSize(reg, w, h) {
  const isPortraitSingle = h > w * 1.15 && (reg.lineCount || 1) === 1;
  const cap = isPortraitSingle ? 128 : 88;
  return Math.round(Math.min(cap, Math.max(34, Math.min(reg.fontSize * 0.23, Math.min(w, h) * 0.13))));
}

function computeCornerEmojiPosition(reg, smallSize, placedCoords, w, h) {
  const pad = smallSize * 0.56;
  const clampX = (x) => Math.max(pad, Math.min(w - pad, x));
  const clampY = (y) => Math.max(pad, Math.min(h - pad, y));

  // Anchor directly onto the actual top-right ink corner of this specific character
  const strokeBuf = Math.max(6, reg.fontSize * 0.025);
  const anchorX = reg.topRightX != null ? reg.topRightX : reg.x2;
  const anchorY = reg.topInkY != null ? reg.topInkY : reg.y1;
  const cornerX = anchorX + smallSize * 0.04;
  const cornerY = anchorY - strokeBuf - smallSize * 0.42;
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
      if (dist < minEmojiDist) {
        penalty += (minEmojiDist - dist) * 12 + 500;
      }
    }
    for (const other of state.charRegions) {
      if (other.key === reg.key) continue;
      const ox = Math.max(0, Math.min(pt.x + halfBadge, other.x2 + strokeBuf) - Math.max(pt.x - halfBadge, other.x1 - strokeBuf));
      const oy = Math.max(0, Math.min(pt.y + halfBadge, other.y2 + strokeBuf) - Math.max(pt.y - halfBadge, other.y1 - strokeBuf));
      if (ox > 0 && oy > 0) {
        penalty += (ox * oy) / Math.max(1, smallSize);
      }
    }
    return penalty;
  };

  let best = candidates[0];
  let bestScore = scoreCandidate(best, 0);
  for (let i = 1; i < candidates.length; i++) {
    const s = scoreCandidate(candidates[i], i);
    if (s < bestScore) {
      best = candidates[i];
      bestScore = s;
    }
  }
  return best;
}

function repositionEmojiRewards() {
  if (!activeEmojiItems.length) return;
  const w = canvasStack.clientWidth;
  const h = canvasStack.clientHeight;
  const placedCoords = [];

  for (const item of activeEmojiItems) {
    if (!item.settled) continue;
    const reg = state.charRegions.find((r) => r.key === item.regKey);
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
  const w = canvasStack.clientWidth;
  const h = canvasStack.clientHeight;
  const el = document.createElement('div');
  el.className = 'emoji-reward';
  fillRewardElement(el, reg.ch);

  const smallSize = getRewardBadgeSize(reg, w, h);
  const placedCoords = activeEmojiItems
    .filter((other) => other.settled && other.pos)
    .map((other) => other.pos);
  const pos = computeCornerEmojiPosition(reg, smallSize, placedCoords, w, h);

  // Never flash a giant overlay dead-center over active strokes (e.g., 5 & 6).
  // Pop directly into its non-overlapping corner slot after the stroke finishes.
  const bigSize = Math.max(smallSize, Math.round(smallSize * 1.18));
  el.style.fontSize = `${bigSize}px`;
  el.style.left = `${pos.x}px`;
  el.style.top = `${pos.y}px`;
  el.style.transform = 'translate(-50%, -50%) scale(0.15)';
  el.style.opacity = '0';
  emojiLayer.appendChild(el);

  const item = { el, regKey: reg.key, assetId: spec.id, bigSize, settled: true, pos };
  activeEmojiItems.push(item);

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

function checkCompletionRewards(reg) {
  if (!reg || completedKeys.has(reg.key) || isAutoPlaying) return;
  const sx = Math.max(0, Math.floor(reg.x1));
  const sy = Math.max(0, Math.floor(reg.y1));
  const sw = Math.min(maskCanvas.width - sx, Math.ceil(reg.x2 - reg.x1));
  const sh = Math.min(maskCanvas.height - sy, Math.ceil(reg.y2 - reg.y1));
  if (sw <= 0 || sh <= 0) return;

  const mData = maskCtx.getImageData(sx, sy, sw, sh).data;
  const pData = paintCtx.getImageData(sx, sy, sw, sh).data;
  let totalMask = 0;
  let filled = 0;
  for (let i = 3; i < mData.length; i += 16) {
    if (mData[i] > 120) {
      totalMask++;
      if (pData[i] > 80) filled++;
    }
  }
  if (totalMask > 20 && filled / totalMask >= completionThreshold) {
    completedKeys.add(reg.key);
    spawnEmojiReward(reg);
  }
}

function drawSegment(p1, p2) {
  const brushW = getEffectiveBrushSize();
  paintCtx.save();
  if (state.lockInside && !state.isEraser && paintCanvas.width > 0 && paintCanvas.height > 0) {
    const pad = Math.ceil(brushW * 0.7 + 4);
    const cx = Math.max(0, Math.floor(Math.min(p1.x, p2.x) - pad));
    const cy = Math.max(0, Math.floor(Math.min(p1.y, p2.y) - pad));
    const cx2 = Math.min(paintCanvas.width, Math.ceil(Math.max(p1.x, p2.x) + pad));
    const cy2 = Math.min(paintCanvas.height, Math.ceil(Math.max(p1.y, p2.y) + pad));
    const cw = cx2 - cx;
    const ch = cy2 - cy;
    if (cw > 0 && ch > 0) {
      paintCtx.beginPath();
      paintCtx.rect(cx, cy, cw, ch);
      paintCtx.clip();
    }
  }
  paintCtx.lineCap = 'round';
  paintCtx.lineJoin = 'round';
  paintCtx.lineWidth = brushW;
  if (state.isEraser) {
    paintCtx.globalCompositeOperation = 'destination-out';
    paintCtx.strokeStyle = 'rgba(0,0,0,1)';
  } else {
    paintCtx.globalCompositeOperation = 'source-over';
    paintCtx.strokeStyle = state.activeColor;
  }
  paintCtx.beginPath();
  paintCtx.moveTo(p1.x, p1.y);
  paintCtx.lineTo(p2.x, p2.y);
  paintCtx.stroke();
  if (state.lockInside && !state.isEraser && paintCanvas.width > 0 && paintCanvas.height > 0) {
    const pad = Math.ceil(brushW * 0.7 + 4);
    const cx = Math.max(0, Math.floor(Math.min(p1.x, p2.x) - pad));
    const cy = Math.max(0, Math.floor(Math.min(p1.y, p2.y) - pad));
    const cx2 = Math.min(paintCanvas.width, Math.ceil(Math.max(p1.x, p2.x) + pad));
    const cy2 = Math.min(paintCanvas.height, Math.ceil(Math.max(p1.y, p2.y) + pad));
    const cw = cx2 - cx;
    const ch = cy2 - cy;
    if (cw > 0 && ch > 0) {
      paintCtx.globalCompositeOperation = 'destination-in';
      paintCtx.drawImage(maskCanvas, cx, cy, cw, ch, cx, cy, cw, ch);
    }
  }
  paintCtx.restore();
}

function getCanvasPoint(ev) {
  const rect = paintCanvas.getBoundingClientRect();
  const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
  const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
  return {
    x: ((clientX - rect.left) / rect.width) * paintCanvas.width,
    y: ((clientY - rect.top) / rect.height) * paintCanvas.height,
    clientX,
    clientY
  };
}

function positionSpellingBadge(item, reg, w, h) {
  // Callouts are docked cleanly inside #callout-hud-dock below the drawing canvas
  // so they NEVER occlude active brush strokes on any letter/number layout.
  const { el, displayChars } = item;
  const isPortrait = h > w * 1.15;
  const dockWidth = Math.max(240, (calloutHudDock ? calloutHudDock.clientWidth : w) - 36);
  const activeCount = Math.max(1, state.charRegions.length || 1);
  const slotWidth = Math.max(120, Math.floor((dockWidth - (activeCount - 1) * 12) / activeCount));
  const slotCount = Math.max(2, displayChars.length);
  const maxTile = isPortrait ? 64 : 44;
  const minTile = 20;

  let tileSize = Math.floor((slotWidth - 28) / (slotCount * 1.18));
  tileSize = Math.max(minTile, Math.min(maxTile, tileSize));
  const tileGap = Math.max(3, Math.round(tileSize * 0.16));
  const tileFont = Math.max(11, Math.round(tileSize * 0.56));
  const padX = Math.max(8, Math.round(tileSize * 0.28));
  const padY = Math.max(4, Math.round(tileSize * 0.16));

  el.style.setProperty('--tile-size', `${tileSize}px`);
  el.style.setProperty('--tile-gap', `${tileGap}px`);
  el.style.setProperty('--tile-font', `${tileFont}px`);
  el.style.setProperty('--row-pad-x', `${padX}px`);
  el.style.setProperty('--row-pad-y', `${padY}px`);
  el.style.left = '';
  el.style.top = '';
}

function repositionSpellingBadges() {
  if (!activeSpellingItems.size) return;
  const w = canvasStack.clientWidth;
  const h = canvasStack.clientHeight;
  for (const [key, item] of activeSpellingItems.entries()) {
    const reg = state.charRegions.find((r) => r.key === key);
    if (!reg) continue;
    positionSpellingBadge(item, reg, w, h);
  }
}

function createOrUpdateSpellingBadge(reg, info, accentHex) {
  let item = activeSpellingItems.get(reg.key);
  if (item && item.el.isConnected) {
    item.el.remove();
  }

  const el = document.createElement('div');
  el.className = 'spelling-badge';
  el.style.setProperty('--accent-color', accentHex || state.activeColor);
  el.style.fontFamily = `"${state.font}", 'Nunito', sans-serif`;

  const row = document.createElement('div');
  row.className = 'spelling-row';

  const tiles = [];
  for (const ch of info.displayChars) {
    if (ch === ' ') {
      const sp = document.createElement('span');
      sp.className = 'spelling-space';
      row.appendChild(sp);
    } else {
      const tile = document.createElement('span');
      tile.className = 'spelling-tile';
      tile.textContent = ch;
      row.appendChild(tile);
      tiles.push(tile);
    }
  }
  el.appendChild(row);
  spellingLayer.appendChild(el);

  item = { el, tiles, displayChars: info.displayChars, info };
  activeSpellingItems.set(reg.key, item);
  positionSpellingBadge(item, reg, canvasStack.clientWidth, canvasStack.clientHeight);
  requestAnimationFrame(() => el.classList.add('is-visible'));
  return item;
}

function applySpellingHighlight(item, info, charIndex) {
  if (!item || !item.tiles.length || !info.tokenOffsets.length) return;
  let matched = null;
  for (const tok of info.tokenOffsets) {
    if (charIndex >= tok.start) matched = tok;
  }
  if (!matched) return;

  if (matched.isFinalWord) {
    item.tiles.forEach((tile) => {
      tile.classList.remove('is-active', 'is-done');
      tile.classList.add('is-word-complete');
    });
    return;
  }

  item.tiles.forEach((tile, idx) => {
    tile.classList.remove('is-word-complete');
    if (idx < matched.letterIdx) {
      tile.classList.remove('is-active');
      tile.classList.add('is-done');
    } else if (idx === matched.letterIdx) {
      tile.classList.remove('is-done');
      tile.classList.add('is-active');
    } else {
      tile.classList.remove('is-active', 'is-done');
    }
  });
}

function speakCharacterDictation(reg, accentHex) {
  const chUpper = reg.ch.toUpperCase();
  const basePhrase = getItemPhrase(chUpper);
  const info = parseSpellingInfo(chUpper, basePhrase);
  const safeSpoken = sanitizeTtsText(info.fullText, chUpper);
  const badgeItem = createOrUpdateSpellingBadge(reg, info, accentHex);

  return speakAsync(safeSpoken, (charIndex) => {
    applySpellingHighlight(badgeItem, info, charIndex);
  }, chUpper).then(() => {
    if (badgeItem && badgeItem.el.isConnected) {
      badgeItem.tiles.forEach((tile) => {
        tile.classList.remove('is-active', 'is-done');
        tile.classList.add('is-word-complete');
      });
    }
    return safeSpoken;
  });
}

function announceIfInside(pt) {
  for (const reg of state.charRegions) {
    if (pt.x >= reg.x1 && pt.x <= reg.x2 && pt.y >= reg.y1 && pt.y <= reg.y2) {
      if (!announcedKeys.has(reg.key)) {
        announcedKeys.add(reg.key);
        speakCharacterDictation(reg, state.activeColor);
      }
      checkCompletionRewards(reg);
      break;
    }
  }
}

function startDraw(ev) {
  if (isAutoPlaying) return;
  ev.preventDefault();
  isDrawing = true;
  const pt = getCanvasPoint(ev);
  lastPoint = pt;
  drawSegment(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
  if (!state.isEraser) announceIfInside(pt);
}

function moveDraw(ev) {
  const pt = getCanvasPoint(ev);
  if (!isCleanCaptureActive()) {
    brushCursor.style.display = 'block';
    brushCursor.style.left = `${pt.clientX}px`;
    brushCursor.style.top = `${pt.clientY}px`;
  } else {
    brushCursor.style.display = 'none';
  }
  if (!isDrawing || isAutoPlaying) return;
  ev.preventDefault();
  drawSegment(lastPoint, pt);
  lastPoint = pt;
  if (!state.isEraser) announceIfInside(pt);
}

function endDraw() {
  isDrawing = false;
  lastPoint = null;
}

canvasStack.addEventListener('mousedown', startDraw);
window.addEventListener('mousemove', moveDraw);
window.addEventListener('mouseup', endDraw);
canvasStack.addEventListener('mouseenter', () => canvasCard.classList.add('brush-cursor-active'));
canvasStack.addEventListener('mouseleave', () => {
  canvasCard.classList.remove('brush-cursor-active');
  if (!isAutoPlaying) brushCursor.style.display = 'none';
});
canvasStack.addEventListener('touchstart', startDraw, { passive: false });
canvasStack.addEventListener('touchmove', moveDraw, { passive: false });
window.addEventListener('touchend', endDraw);

// Step ABC / 123 Groups
function stepGroup(delta) {
  state.customTop = '';
  state.customBottom = '';
  customTopInput.value = '';
  customBottomInput.value = '';
  const groups = getSequenceGroups();
  const maxGroups = groups.length;
  state.groupIndex = (state.groupIndex + delta + maxGroups) % maxGroups;
  resetCanvasState();
  renderLetterLayers();
}

if (batchSizeSelect) {
  batchSizeSelect.addEventListener('change', (e) => {
    state.batchSize = Math.max(1, Number(e.target.value) || 3);
    state.groupIndex = 0;
    resetCanvasState();
    renderLetterLayers();
  });
}

prevGroupBtn.addEventListener('click', () => stepGroup(-1));
nextGroupBtn.addEventListener('click', () => stepGroup(1));
modeAbcBtn.addEventListener('click', () => {
  state.mode = 'ABC'; state.groupIndex = 0; state.uploadedImage = null; clearOutlineBtn.classList.add('hidden');
  modeAbcBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-400 text-amber-950 shadow-sm transition';
  mode123Btn.className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-white hover:bg-amber-100 text-slate-700 transition';
  resetCanvasState(); renderLetterLayers(); runPreflightValidation();
});
mode123Btn.addEventListener('click', () => {
  state.mode = '123'; state.groupIndex = 0; state.uploadedImage = null; clearOutlineBtn.classList.add('hidden');
  mode123Btn.className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-400 text-amber-950 shadow-sm transition';
  modeAbcBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-white hover:bg-amber-100 text-slate-700 transition';
  resetCanvasState(); renderLetterLayers(); runPreflightValidation();
});
applyCustomBtn.addEventListener('click', () => {
  state.customTop = customTopInput.value.trim().toUpperCase();
  state.customBottom = customBottomInput.value.trim().toUpperCase();
  state.uploadedImage = null; clearOutlineBtn.classList.add('hidden');
  resetCanvasState(); renderLetterLayers();
});
fontSelect.addEventListener('change', async (e) => {
  state.font = e.target.value;
  const weight = FONT_WEIGHTS[state.font] || '700';
  if (document.fonts && document.fonts.load) {
    try {
      await document.fonts.load(`${weight} 120px "${state.font}"`);
    } catch (err) {
      // Ignore font load errors and fall through to render
    }
  }
  renderLetterLayers();
  repositionEmojiRewards();
  repositionSpellingBadges();
});
function applyVisualTheme(themeId, patternId) {
  const t = BG_THEMES[themeId] || BG_THEMES.sunny;
  const p = BG_PATTERNS[patternId] || BG_PATTERNS.none;
  bgTheme = BG_THEMES[themeId] ? themeId : 'sunny';
  bgPattern = BG_PATTERNS[patternId] ? patternId : 'none';

  const root = document.documentElement.style;
  root.setProperty('--page-bg', t.pageBg);
  root.setProperty('--bar-bg', t.barBg);
  root.setProperty('--bar-border', t.barBorder);
  root.setProperty('--card-border', t.cardBorder);
  root.setProperty('--canvas-bg', t.canvasBg);
  root.setProperty('--canvas-pattern', p.image);
  root.setProperty('--canvas-pattern-size', p.size);

  if (bgThemeSelect) bgThemeSelect.value = bgTheme;
  if (bgPatternSelect) bgPatternSelect.value = bgPattern;
}

function buildAutoColorOrder(shuffled) {
  const order = ALL_COLORS.map((_, i) => i);
  if (shuffled) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  autoColorOrder = order;
  autoColorIndex = 0;
}

function randomizeStudio(options = {}) {
  const themeKeys = Object.keys(BG_THEMES);
  const patternKeys = Object.keys(BG_PATTERNS);
  const borders = ['solid', 'dashed', 'dotted'];

  const nextTheme = options.bgTheme || themeKeys[Math.floor(Math.random() * themeKeys.length)];
  const nextPattern = options.bgPattern || patternKeys[Math.floor(Math.random() * patternKeys.length)];
  const nextBorder = options.borderStyle || borders[Math.floor(Math.random() * borders.length)];
  const nextBrush = options.brushSize || (44 + Math.floor(Math.random() * 19));

  applyVisualTheme(nextTheme, nextPattern);
  state.borderStyle = nextBorder;
  borderSelect.value = nextBorder;
  state.brushSize = nextBrush;
  brushSizeSlider.value = String(nextBrush);

  shuffleColorsEnabled = true;
  if (shuffleColorsCheckbox) shuffleColorsCheckbox.checked = true;
  buildAutoColorOrder(true);

  if (availableVoices.length > 1) {
    const vIdx = Math.floor(Math.random() * availableVoices.length);
    voiceSelect.value = String(vIdx);
  }
  renderLetterLayers();
  return { bgTheme: nextTheme, bgPattern: nextPattern, borderStyle: nextBorder, brushSize: nextBrush };
}

borderSelect.addEventListener('change', (e) => { state.borderStyle = e.target.value; renderLetterLayers(); });
if (bgThemeSelect) {
  bgThemeSelect.addEventListener('change', (e) => { applyVisualTheme(e.target.value, bgPattern); });
}
if (randomizeBtn) {
  randomizeBtn.addEventListener('click', () => {
    const res = randomizeStudio();
    showToast(`Mixed: ${BG_THEMES[res.bgTheme].label} + ${res.bgPattern} + ${res.borderStyle}!`);
  });
}
brushSizeSlider.addEventListener('input', (e) => { state.brushSize = Number(e.target.value); });
lockLinesBtn.addEventListener('click', () => {
  state.lockInside = !state.lockInside;
  lockLinesBtn.textContent = state.lockInside ? '🔒 Inside' : '🔓 Free';
  lockLinesBtn.className = state.lockInside
    ? 'px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-violet-100 text-violet-800 border border-violet-300 transition active:scale-95'
    : 'px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-white text-slate-600 border border-slate-300 transition active:scale-95';
});
eraserBtn.addEventListener('click', () => {
  state.isEraser = !state.isEraser;
  eraserBtn.classList.toggle('bg-amber-200', state.isEraser);
  eraserBtn.classList.toggle('border-amber-400', state.isEraser);
  buildPalette();
});
clearBtn.addEventListener('click', () => { resetCanvasState(); showToast('Canvas cleared!'); });
voiceToggleBtn.addEventListener('click', () => {
  state.voiceEnabled = !state.voiceEnabled;
  voiceToggleBtn.textContent = state.voiceEnabled ? '🔊 Voice' : '🔇 Muted';
});
spellCheckbox.addEventListener('change', (e) => { state.spellEnabled = e.target.checked; });
palettePrevBtn.addEventListener('click', () => {
  state.colorSetIndex = (state.colorSetIndex - 1 + COLOR_SETS.length) % COLOR_SETS.length;
  buildPalette();
});
paletteNextBtn.addEventListener('click', () => {
  state.colorSetIndex = (state.colorSetIndex + 1) % COLOR_SETS.length;
  buildPalette();
});

// SVG/PNG Upload with Solid Border Conversion
uploadOutlineInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const temp = document.createElement('canvas');
      temp.width = img.width;
      temp.height = img.height;
      const tctx = temp.getContext('2d');
      tctx.drawImage(img, 0, 0);
      const id = tctx.getImageData(0, 0, temp.width, temp.height);
      const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (a > 35 && lum < 235) {
          d[i] = 24; d[i + 1] = 24; d[i + 2] = 27; d[i + 3] = 255;
        } else {
          d[i + 3] = 0;
        }
      }
      tctx.putImageData(id, 0, 0);
      const processed = new Image();
      processed.onload = () => {
        state.uploadedImage = processed;
        clearOutlineBtn.classList.remove('hidden');
        resetCanvasState();
        renderLetterLayers();
        showToast('Outline loaded!');
      };
      processed.src = temp.toDataURL('image/png');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});
clearOutlineBtn.addEventListener('click', () => {
  state.uploadedImage = null;
  uploadOutlineInput.value = '';
  clearOutlineBtn.classList.add('hidden');
  resetCanvasState();
  renderLetterLayers();
});

// Auto Play & Video Recording
function selectColorByGlobalIndex(idx) {
  const mappedIdx = autoColorOrder.length
    ? autoColorOrder[((idx % autoColorOrder.length) + autoColorOrder.length) % autoColorOrder.length]
    : idx;
  const safeIdx = ((mappedIdx % ALL_COLORS.length) + ALL_COLORS.length) % ALL_COLORS.length;
  state.colorSetIndex = Math.floor(safeIdx / 6);
  const c = ALL_COLORS[safeIdx];
  state.isEraser = false;
  state.activeColor = c.hex;
  state.activeColorName = c.name;
  activeColorLabel.textContent = c.name;
  cursorBristleFill.setAttribute('fill', c.hex);
  buildPalette();
  const colorSpeech = getSpokenColorPhrase(c.name);
  return state.announceColor
    ? speakAsync(colorSpeech).then(() => new Promise((r) => setTimeout(r, 140)))
    : Promise.resolve();
}

function getActiveQueueTokens() {
  return getSequenceGroups().flat();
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
  } catch {
    return false;
  }
}

function runPreflightValidation(tokens = null) {
  const queue = Array.isArray(tokens) && tokens.length ? tokens : getActiveQueueTokens();
  const items = [];
  let blockingCount = 0;
  let warningCount = 0;

  for (const rawTok of queue) {
    const tok = String(rawTok || '').toUpperCase();
    const spec = resolveAssetSpec(tok);
    const basePhrase = getItemPhrase(tok);
    const displayLabel = getDisplayLabel(tok);
    const rawSpoken = formatPhraseWithSpelling(tok, basePhrase);
    const sanitizedSpoken = sanitizeTtsText(rawSpoken, tok);
    const issues = [];
    let severity = 'pass';

    // 1. Asset integrity check
    if (spec.type === 'missing' || !spec.value) {
      issues.push('Missing asset / placeholder fallback');
      severity = 'block';
    } else if (FORBIDDEN_ASSET_MAP[tok] && FORBIDDEN_ASSET_MAP[tok].includes(spec.raw)) {
      issues.push(`Forbidden/wrong icon "${spec.raw}" for ${tok}`);
      severity = 'block';
    } else if (spec.type === 'emoji' && detectGlyphBlank(spec.value)) {
      issues.push(`Emoji "${spec.value}" appears blank/tofu in this browser font`);
      severity = 'block';
    }

    // 2. TTS pronunciation guardrail check
    if (!sanitizedSpoken || !basePhrase.trim()) {
      issues.push('Empty TTS phrase');
      severity = 'block';
    } else {
      const rule = TTS_PRONUNCIATION_DICT[tok];
      if (rule && Array.isArray(rule.forbiddenPatterns)) {
        for (const pat of rule.forbiddenPatterns) {
          if (pat.test(basePhrase) || pat.test(rawSpoken)) {
            issues.push(`TTS mismatch (expected "${rule.spoken}")`);
            severity = 'block';
          }
        }
      }
      if (/\b([a-zA-Z]{2,})\s+\1\b/i.test(rawSpoken)) {
        issues.push('Duplicate/stuttered word detected in TTS script');
        if (severity === 'pass') severity = 'warn';
      }
      if (/\btill\s+color\b/i.test(rawSpoken)) {
        issues.push('ASR ambiguity: "till" detected (standardize to "Teal")');
        severity = 'block';
      }
    }

    if (severity === 'block') blockingCount++;
    else if (severity === 'warn') warningCount++;

    items.push({
      token: tok,
      assetId: spec.id,
      assetType: spec.type,
      assetSpec: spec,
      displayLabel,
      spokenScript: sanitizedSpoken,
      rawSpoken,
      severity,
      issues
    });
  }

  // Also check color TTS names for ASR ambiguity
  const colorIssues = [];
  for (const c of ALL_COLORS) {
    const rule = COLOR_TTS_DICT[c.name];
    if (rule && rule.forbiddenPatterns) {
      for (const pat of rule.forbiddenPatterns) {
        if (pat.test(getSpokenColorPhrase(c.name))) {
          colorIssues.push(`Color "${c.name}" triggers forbidden TTS pattern`);
          blockingCount++;
        }
      }
    }
  }

  const report = {
    checkedAt: new Date().toISOString(),
    mode: state.mode,
    queueLength: queue.length,
    blockingCount,
    warningCount,
    ok: blockingCount === 0,
    colorIssues,
    items
  };
  lastPreflightReport = report;
  updatePreflightBanner(report);
  return report;
}

function updatePreflightBanner(report) {
  if (!preflightBanner || !preflightBannerText) return;
  if (isCleanCaptureActive() || !report || (report.blockingCount === 0 && report.warningCount === 0)) {
    preflightBanner.classList.add('hidden');
    return;
  }
  const parts = [];
  if (report.blockingCount) parts.push(`${report.blockingCount} blocking`);
  if (report.warningCount) parts.push(`${report.warningCount} warning`);
  const firstProblem = report.items.find((it) => it.issues.length);
  const sample = firstProblem ? ` (e.g. ${firstProblem.token}: ${firstProblem.issues[0]})` : '';
  preflightBannerText.textContent = `⚠️ Preflight found ${parts.join(', ')} issue(s)${sample}`;
  preflightBanner.classList.remove('hidden');
}

function autoFixPreflightIssues() {
  let fixed = 0;
  if (FORBIDDEN_ASSET_MAP.N.includes(CHAR_EMOJIS.N) || !CHAR_EMOJIS.N) {
    CHAR_EMOJIS.N = DEFAULT_CHAR_EMOJIS.N;
    fixed++;
  }
  if (FORBIDDEN_ASSET_MAP.X.includes(CHAR_EMOJIS.X) || !CHAR_EMOJIS.X) {
    CHAR_EMOJIS.X = DEFAULT_CHAR_EMOJIS.X;
    fixed++;
  }
  for (const [k, rule] of Object.entries(TTS_PRONUNCIATION_DICT)) {
    if (CHAR_PHRASES[k] && rule.forbiddenPatterns) {
      const bad = rule.forbiddenPatterns.some((pat) => pat.test(CHAR_PHRASES[k]));
      if (bad) {
        CHAR_PHRASES[k] = DEFAULT_CHAR_PHRASES[k] || rule.spoken;
        fixed++;
      }
    }
  }
  Object.keys(CHAR_PHRASES).forEach((k) => {
    const cleaned = sanitizeTtsText(CHAR_PHRASES[k], k);
    if (cleaned !== CHAR_PHRASES[k]) {
      CHAR_PHRASES[k] = cleaned;
      fixed++;
    }
  });
  const report = runPreflightValidation();
  renderPreflightModal(report);
  showToast(fixed ? `Fixed ${fixed} asset/TTS issue(s)!` : 'All assets & TTS phrases look clean!');
}

function renderPreflightModal(report) {
  if (!preflightTableBody || !preflightSummary) return;
  const statusColor = report.blockingCount > 0 ? 'text-rose-700' : report.warningCount > 0 ? 'text-amber-700' : 'text-emerald-700';
  preflightSummary.className = `text-xs font-extrabold ${statusColor}`;
  preflightSummary.textContent = report.blockingCount > 0
    ? `BLOCKED: ${report.blockingCount} blocking issue(s), ${report.warningCount} warning(s) across ${report.queueLength} queued items.`
    : report.warningCount > 0
      ? `READY WITH WARNINGS: ${report.warningCount} warning(s) across ${report.queueLength} queued items.`
      : `PASS: All ${report.queueLength} queued items verified (assets + TTS).`;

  preflightTableBody.innerHTML = '';
  report.items.forEach((it) => {
    const badgeCls = it.severity === 'block'
      ? 'bg-rose-100 text-rose-800 border-rose-300'
      : it.severity === 'warn'
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : 'bg-emerald-100 text-emerald-800 border-emerald-300';
    const badgeText = it.severity === 'block' ? 'BLOCK' : it.severity === 'warn' ? 'WARN' : 'PASS';
    const issueHtml = it.issues.length
      ? `<div class="text-[10px] font-bold text-rose-600 mt-0.5">${it.issues.join(' • ')}</div>`
      : '';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="py-1.5 font-black text-slate-800">${it.token}</td>
      <td class="py-1.5 text-center"><div class="w-8 h-8 mx-auto flex items-center justify-center text-xl">${renderAssetMarkup(it.assetSpec)}</div></td>
      <td class="py-1.5 font-mono text-[11px] text-slate-600">${it.assetId}</td>
      <td class="py-1.5 font-bold text-slate-800">${it.displayLabel}${issueHtml}</td>
      <td class="py-1.5 text-slate-600">${it.spokenScript}</td>
      <td class="py-1.5 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-black border ${badgeCls}">${badgeText}</span></td>
      <td class="py-1.5 text-center"><button data-pf-hear="${it.token}" class="px-2 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold">🔊</button></td>
    `;
    preflightTableBody.appendChild(tr);
  });

  preflightTableBody.querySelectorAll('button[data-pf-hear]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tok = btn.getAttribute('data-pf-hear');
      const item = report.items.find((r) => r.token === tok);
      if (item) speakAsync(item.spokenScript, null, tok);
    });
  });
}

function openPreflightModal() {
  const report = runPreflightValidation();
  renderPreflightModal(report);
  if (preflightModal) preflightModal.classList.remove('hidden');
}

function closePreflightModal() {
  isPreflightAuditioning = false;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (preflightStopAudioBtn) preflightStopAudioBtn.classList.add('hidden');
  if (preflightPlayAllBtn) preflightPlayAllBtn.classList.remove('hidden');
  if (preflightModal) preflightModal.classList.add('hidden');
}

async function playAllPreflightAudio() {
  const report = lastPreflightReport || runPreflightValidation();
  isPreflightAuditioning = true;
  if (preflightPlayAllBtn) preflightPlayAllBtn.classList.add('hidden');
  if (preflightStopAudioBtn) preflightStopAudioBtn.classList.remove('hidden');
  for (const item of report.items) {
    if (!isPreflightAuditioning) break;
    await speakAsync(item.spokenScript, null, item.token);
    await new Promise((r) => setTimeout(r, 180));
  }
  isPreflightAuditioning = false;
  if (preflightStopAudioBtn) preflightStopAudioBtn.classList.add('hidden');
  if (preflightPlayAllBtn) preflightPlayAllBtn.classList.remove('hidden');
}

function buildExportSidecar() {
  const queue = getActiveQueueTokens();
  const executed = executedTimeline.slice();
  const sourceItems = executed.length ? executed : queue.map((tok, i) => {
    const spec = resolveAssetSpec(tok);
    const displayLabel = getDisplayLabel(tok);
    const spokenScript = sanitizeTtsText(formatPhraseWithSpelling(tok, getItemPhrase(tok)), tok);
    return {
      index: i + 1,
      token: String(tok),
      displayLabel,
      spokenScript,
      colorName: null,
      colorHex: null,
      assetId: spec.id,
      assetType: spec.type,
      assetVerified: spec.type !== 'missing',
      startMs: 0,
      endMs: 0,
      chapterTimestamp: '00:00'
    };
  });

  const firstTok = sourceItems.length ? sourceItems[0].token : '';
  const lastTok = sourceItems.length ? sourceItems[sourceItems.length - 1].token : '';
  const actualDurationMs = (timelineRunEndMs > timelineRunStartMs)
    ? Math.round(timelineRunEndMs - timelineRunStartMs)
    : (executed.length ? Math.round(executed[executed.length - 1].endMs || 0) : 0);

  const rangeLabel = firstTok && lastTok
    ? (firstTok === lastTok ? firstTok : `${firstTok}-${lastTok}`)
    : state.mode;

  const chapters = sourceItems.map((it) => ({
    timestamp: it.chapterTimestamp || formatTimeMMSS((it.startMs || 0) / 1000),
    startMs: it.startMs || 0,
    label: `${it.token} — ${it.displayLabel}`
  }));

  return {
    brand: 'ASK Kids',
    app: 'ABC & 123 Coloring Studio',
    exportedAt: new Date().toISOString(),
    mode: state.mode,
    range: {
      start: firstTok,
      end: lastTok,
      label: rangeLabel,
      itemCount: sourceItems.length,
      executed: executed.length > 0
    },
    durationMs: actualDurationMs,
    durationSec: Number((actualDurationMs / 1000).toFixed(2)),
    settings: {
      font: state.font,
      borderStyle: state.borderStyle,
      bgTheme,
      bgPattern,
      batchSize: state.batchSize,
      autoSpeed,
      spellEnabled: state.spellEnabled,
      announceColor: state.announceColor,
      exportMode: state.exportMode,
      showUIInCapture: state.showUIInCapture
    },
    chapters,
    spokenScript: sourceItems.map((it) => ({
      token: it.token,
      timestamp: it.chapterTimestamp || '00:00',
      displayLabel: it.displayLabel,
      spoken: it.spokenScript,
      color: it.colorName
    })),
    verifiedAssets: sourceItems.map((it) => ({
      token: it.token,
      assetId: it.assetId,
      assetType: it.assetType,
      verified: Boolean(it.assetVerified)
    })),
    timeline: sourceItems,
    preflightOk: lastPreflightReport ? Boolean(lastPreflightReport.ok) : true
  };
}

function downloadSidecarJson(filenameBase = null) {
  const sidecar = buildExportSidecar();
  const base = filenameBase || `ask-kids-${state.mode.toLowerCase()}-${sidecar.range.label || 'export'}-${Date.now()}`;
  const blob = new Blob([JSON.stringify(sidecar, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${base}.sidecar.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  if (!isCleanCaptureActive()) showToast('Sidecar JSON exported!');
  return sidecar;
}

window.getStudioExportManifest = buildExportSidecar;
window.runPreflightCheck = runPreflightValidation;

function stopAutoPlay() {
  if (isAutoPlaying && timelineRunStartMs > 0 && timelineRunEndMs <= timelineRunStartMs) {
    timelineRunEndMs = performance.now();
  }
  isAutoPlaying = false;
  window.isAutoPlaying = false;
  clearTimeout(autoTimer);
  if (autoRafId !== null) {
    cancelAnimationFrame(autoRafId);
    autoRafId = null;
  }
  clearSpeechHighlightTimers();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  autoPlayBtn.textContent = '▶ Auto';
  autoPlayBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-600 shadow-sm transition active:scale-95';
  brushCursor.style.display = 'none';
  canvasCard.classList.remove('brush-cursor-active');
  if (isRecording) stopVideoRecording();
}

function stopVideoRecording() {
  isRecording = false;
  document.body.classList.remove('is-recording');
  clearInterval(recTimerInterval);
  recTimerInterval = null;
  recStatusPill.classList.add('hidden');
  if (!state.exportMode && studioHeader && studioHeader.classList.contains('hidden')) {
    studioHeader.classList.remove('hidden');
  }
  applyExportModeUI();
  recordVideoBtn.textContent = '🎬 Record Video';
  recordVideoBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-red-500 hover:bg-red-600 text-white border border-red-600 shadow-sm transition active:scale-95';
  if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  if (activeStream) { activeStream.getTracks().forEach((t) => t.stop()); activeStream = null; }
}

async function startVideoRecordingAndAuto() {
  if (isRecording) { stopAutoPlay(); return; }
  // Fail-fast asset & TTS preflight before recording
  const pf = runPreflightValidation();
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
    const fileStem = `ask-kids-${state.mode.toLowerCase()}-${Date.now()}`;
    mediaRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data); };
    mediaRecorder.onstop = () => {
      if (!recordedChunks.length) return;
      const blob = new Blob(recordedChunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileStem}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      downloadSidecarJson(fileStem);
      showToast('Video + JSON sidecar downloaded!');
    };
    activeStream.getVideoTracks()[0].addEventListener('ended', () => { if (isRecording) stopAutoPlay(); });

    isRecording = true;
    state.exportMode = true;
    state.manualExportMode = false;
    applyExportModeUI();

    const queueTokens = getActiveQueueTokens();
    const totalItems = Math.max(1, queueTokens.length);
    const perItemSec = Math.max(5, Math.round(14 / autoSpeed) + (state.spellEnabled ? 5 : 2));
    recEstimatedSec = totalItems * perItemSec;
    recStartTime = Date.now();
    if (!isCleanCaptureActive()) {
      recStatusPill.classList.remove('hidden');
      recStatusText.textContent = `REC 00:00 / ~${formatTimeMMSS(recEstimatedSec)} (${state.mode})`;
      clearInterval(recTimerInterval);
      recTimerInterval = setInterval(() => {
        const elapsed = (Date.now() - recStartTime) / 1000;
        recStatusText.textContent = `REC ${formatTimeMMSS(elapsed)} / ~${formatTimeMMSS(recEstimatedSec)} (${state.mode})`;
      }, 1000);
    }

    recordVideoBtn.textContent = '⏹ Stop Recording';
    recordVideoBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-slate-900 text-white border border-slate-900 shadow-sm animate-pulse';

    isAutoPlaying = true;
    window.isAutoPlaying = true;
    autoColorIndex = 0;
    state.groupIndex = 0;
    executedTimeline = [];
    timelineRunStartMs = 0;
    timelineRunEndMs = 0;
    buildAutoColorOrder(shuffleColorsEnabled);
    resetCanvasState();
    resizeCanvases(false);
    autoPlayBtn.textContent = '⏸ Stop';
    autoPlayBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-rose-500 hover:bg-rose-600 text-white border border-rose-600 shadow-sm';

    mediaRecorder.start(250);
    // Pre-roll settle guard (250ms) before starting TTS/strokes
    const settleMs = Math.max(150, Math.min(300, Number(state.preRollMs) || 250));
    await new Promise((r) => setTimeout(r, settleMs));
    timelineRunStartMs = performance.now();
    runAutoStep(0);
  } catch (err) {
    showToast('Recording cancelled');
  }
}

function animateBorderTrace() {
  return new Promise((resolve) => {
    if (!traceBorderFirst || !isAutoPlaying) { resolve(); return; }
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

async function runAutoStep(regionIdx) {
  if (!isAutoPlaying || state.uploadedImage) { stopAutoPlay(); return; }
  if (regionIdx >= state.charRegions.length) {
    const groups = getSequenceGroups();
    if (state.groupIndex >= groups.length - 1) {
      timelineRunEndMs = performance.now();
      const firstTok = executedTimeline.length ? executedTimeline[0].token : '';
      const lastTok = executedTimeline.length ? executedTimeline[executedTimeline.length - 1].token : '';
      const doneMsg = firstTok && lastTok
        ? `Finished ${firstTok} to ${lastTok}!`
        : state.mode === 'ABC'
          ? 'Finished A to Z!'
          : `Finished ${state.numStart} to ${state.numEnd}!`;
      if (!isCleanCaptureActive()) showToast(doneMsg);
      stopAutoPlay();
      return;
    }
    autoTimer = setTimeout(() => {
      if (!isAutoPlaying) return;
      stepGroup(1);
      runAutoStep(0);
    }, isCleanCaptureActive() ? 220 : 500);
    return;
  }

  const reg = state.charRegions[regionIdx];
  if (regionIdx === 0 && traceBorderFirst) {
    await animateBorderTrace();
    if (!isAutoPlaying) return;
  }

  const stepStartMs = Math.max(0, Math.round(performance.now() - (timelineRunStartMs || performance.now())));
  await selectColorByGlobalIndex(autoColorIndex);
  if (!isAutoPlaying) return;

  const assetSpec = resolveAssetSpec(reg.ch);
  const displayLabel = getDisplayLabel(reg.ch);
  const spokenPreview = sanitizeTtsText(formatPhraseWithSpelling(reg.ch, getItemPhrase(reg.ch)), reg.ch);
  const timelineEntry = {
    index: executedTimeline.length + 1,
    token: String(reg.ch).toUpperCase(),
    displayLabel,
    spokenScript: spokenPreview,
    colorName: state.activeColorName,
    colorHex: state.activeColor,
    assetId: assetSpec.id,
    assetType: assetSpec.type,
    assetVerified: assetSpec.type !== 'missing',
    startMs: stepStartMs,
    endMs: stepStartMs,
    chapterTimestamp: formatTimeMMSS(stepStartMs / 1000)
  };
  executedTimeline.push(timelineEntry);

  const speechPromise = speakCharacterDictation(reg, state.activeColor);
  announcedKeys.add(reg.key);

  // Build contiguous horizontal sweep segments subdivided into smooth small steps
  const sx = Math.max(0, Math.floor(reg.x1));
  const sy = Math.max(0, Math.floor(reg.y1));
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
      if (inside && spanStart === -1) {
        spanStart = rx;
      } else if (!inside && spanStart !== -1) {
        rowSpans.push([spanStart, rx - 3]);
        spanStart = -1;
      }
    }
    if (spanStart !== -1) rowSpans.push([spanStart, sw - 1]);
    if (!rowSpans.length) continue;

    const orderedSpans = reverse ? rowSpans.slice().reverse() : rowSpans;
    for (const [sp0, sp1] of orderedSpans) {
      const startX = sx + (reverse ? sp1 : sp0);
      const endX = sx + (reverse ? sp0 : sp1);
      const yPos = sy + ry;
      const dist = Math.abs(endX - startX);
      const subSteps = Math.max(1, Math.ceil(dist / maxSubStepPx));
      let prevPt = { x: startX, y: yPos };
      for (let k = 1; k <= subSteps; k++) {
        const nextPt = {
          x: startX + ((endX - startX) * k) / subSteps,
          y: yPos
        };
        segments.push({ p1: prevPt, p2: nextPt });
        prevPt = nextPt;
      }
    }
    reverse = !reverse;
  }

  canvasCard.classList.add('brush-cursor-active');
  brushCursor.style.display = isCleanCaptureActive() ? 'none' : 'block';
  const rect = paintCanvas.getBoundingClientRect();

  let segIdx = 0;
  const totalSegs = segments.length;
  const targetBrushMs = Math.max(900, Math.round(4200 / autoSpeed));
  let accumBrushMs = 0;
  let lastRafTime = performance.now();

  const finishBrush = () => {
    autoRafId = null;
    if (!isAutoPlaying) return;
    // Defer reward pop-up until the brush stroke for this character is completely done
    if (!completedKeys.has(reg.key)) {
      completedKeys.add(reg.key);
      spawnEmojiReward(reg, { gentle: isCleanCaptureActive() });
    }
    Promise.resolve(speechPromise).then((spokenFinal) => {
      if (!isAutoPlaying) return;
      const stepEndMs = Math.max(timelineEntry.startMs, Math.round(performance.now() - (timelineRunStartMs || performance.now())));
      timelineEntry.endMs = stepEndMs;
      if (typeof spokenFinal === 'string' && spokenFinal) timelineEntry.spokenScript = spokenFinal;
      autoColorIndex = (autoColorIndex + 1) % ALL_COLORS.length;
      const groups = getSequenceGroups();
      const isVeryLastItem = state.groupIndex >= groups.length - 1 && regionIdx >= state.charRegions.length - 1;
      // Auto-stop promptly after final item completes (no 2-3s dead hold or post-finish reset)
      const tailDelayMs = isVeryLastItem ? 140 : (isCleanCaptureActive() ? 220 : 420);
      autoTimer = setTimeout(() => runAutoStep(regionIdx + 1), tailDelayMs);
    });
  };

  if (!totalSegs) {
    finishBrush();
    return;
  }

  const animateBrush = (now) => {
    if (!isAutoPlaying) { autoRafId = null; return; }
    // Clamp per-frame dt so background pauses never teleport the brush to 100%
    const dt = Math.min(40, Math.max(8, now - lastRafTime));
    lastRafTime = now;
    accumBrushMs += dt;
    const progress = Math.min(1, accumBrushMs / targetBrushMs);
    const targetIdx = Math.min(totalSegs, Math.max(segIdx + 1, Math.floor(progress * totalSegs)));

    while (segIdx < targetIdx) {
      const seg = segments[segIdx];
      drawSegment(seg.p1, seg.p2);
      if (!isCleanCaptureActive()) {
        const cx = rect.left + (seg.p2.x / paintCanvas.width) * rect.width;
        const cy = rect.top + (seg.p2.y / paintCanvas.height) * rect.height;
        brushCursor.style.left = `${cx}px`;
        brushCursor.style.top = `${cy}px`;
      }
      segIdx++;
    }

    if (segIdx >= totalSegs) {
      finishBrush();
      return;
    }
    autoRafId = requestAnimationFrame(animateBrush);
  };
  autoRafId = requestAnimationFrame(animateBrush);
}

autoPlayBtn.addEventListener('click', async () => {
  if (isAutoPlaying) {
    stopAutoPlay();
    showToast('Auto mode stopped');
  } else {
    const pf = runPreflightValidation();
    if (!pf.ok && !state.exportMode) {
      openPreflightModal();
      showToast(`Preflight blocked playback: ${pf.blockingCount} issue(s) found.`);
      return;
    }
    buildAutoColorOrder(shuffleColorsEnabled);
    executedTimeline = [];
    timelineRunStartMs = 0;
    timelineRunEndMs = 0;
    isAutoPlaying = true;
    window.isAutoPlaying = true;
    autoPlayBtn.textContent = '⏸ Stop';
    autoPlayBtn.className = 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-rose-500 hover:bg-rose-600 text-white border border-rose-600 shadow-sm transition active:scale-95';
    showToast('Auto coloring started!');
    const settleMs = Math.max(150, Math.min(300, Number(state.preRollMs) || 250));
    await new Promise((r) => setTimeout(r, settleMs));
    if (!isAutoPlaying) return;
    timelineRunStartMs = performance.now();
    runAutoStep(0);
  }
});
recordVideoBtn.addEventListener('click', startVideoRecordingAndAuto);
if (preflightBtn) preflightBtn.addEventListener('click', openPreflightModal);
if (preflightBannerOpenBtn) preflightBannerOpenBtn.addEventListener('click', openPreflightModal);
if (preflightBannerDismissBtn) preflightBannerDismissBtn.addEventListener('click', () => preflightBanner.classList.add('hidden'));
if (closePreflightBtn) closePreflightBtn.addEventListener('click', closePreflightModal);
if (preflightDoneBtn) preflightDoneBtn.addEventListener('click', closePreflightModal);
if (preflightPlayAllBtn) preflightPlayAllBtn.addEventListener('click', playAllPreflightAudio);
if (preflightStopAudioBtn) preflightStopAudioBtn.addEventListener('click', () => {
  isPreflightAuditioning = false;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  preflightStopAudioBtn.classList.add('hidden');
  preflightPlayAllBtn.classList.remove('hidden');
});
if (preflightAutofixBtn) preflightAutofixBtn.addEventListener('click', autoFixPreflightIssues);
if (preflightRecheckBtn) preflightRecheckBtn.addEventListener('click', () => renderPreflightModal(runPreflightValidation()));
if (exportSidecarBtn) exportSidecarBtn.addEventListener('click', () => downloadSidecarJson());
if (preflightExportSidecarBtn) preflightExportSidecarBtn.addEventListener('click', () => downloadSidecarJson());
if (exportModeBtn) {
  exportModeBtn.addEventListener('click', () => {
    state.exportMode = !state.exportMode;
    state.manualExportMode = state.exportMode;
    applyExportModeUI();
  });
}
if (exportExitHint) {
  exportExitHint.addEventListener('click', () => {
    state.exportMode = false;
    state.manualExportMode = false;
    applyExportModeUI();
  });
}
if (showUiCaptureCheckbox) {
  showUiCaptureCheckbox.addEventListener('change', (e) => {
    state.showUIInCapture = Boolean(e.target.checked);
    applyExportModeUI();
  });
}

// Settings Modal
function renderSettingsTable(filter = '') {
  const f = filter.trim().toLowerCase();
  settingsTableBody.innerHTML = '';
  (ALPHABET + DIGITS).split('').forEach((ch) => {
    const phrase = CHAR_PHRASES[ch] || '';
    const emoji = CHAR_EMOJIS[ch] || '';
    if (f && !ch.toLowerCase().includes(f) && !phrase.toLowerCase().includes(f)) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="py-1.5 font-black text-slate-800">${ch}</td>
      <td class="py-1.5 pr-2"><input data-ch="${ch}" data-field="phrase" value="${phrase.replace(/"/g, '&quot;')}" class="w-full px-2 py-1 rounded-lg border border-slate-200 font-bold text-slate-700" /></td>
      <td class="py-1.5 px-1 text-center"><input data-ch="${ch}" data-field="emoji" value="${emoji}" class="w-12 text-center px-1 py-1 rounded-lg border border-slate-200 text-base" /></td>
      <td class="py-1.5 text-center"><button data-test-ch="${ch}" class="px-2 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold">🔊</button></td>
    `;
    settingsTableBody.appendChild(tr);
  });
  settingsTableBody.querySelectorAll('button[data-test-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = btn.getAttribute('data-test-ch');
      const inp = settingsTableBody.querySelector(`input[data-ch="${ch}"][data-field="phrase"]`);
      speak(formatPhraseWithSpelling(ch, inp ? inp.value : CHAR_PHRASES[ch]));
    });
  });
}

settingsBtn.addEventListener('click', () => {
  completionThresholdSlider.value = String(Math.round(completionThreshold * 100));
  completionThresholdValue.textContent = `${Math.round(completionThreshold * 100)}%`;
  autoSpeedSlider.value = String(autoSpeed);
  autoSpeedValue.textContent = `${autoSpeed}x`;
  traceFirstCheckbox.checked = traceBorderFirst;
  if (bgPatternSelect) bgPatternSelect.value = bgPattern;
  if (shuffleColorsCheckbox) shuffleColorsCheckbox.checked = shuffleColorsEnabled;
  if (numStartInput) numStartInput.value = String(state.numStart);
  if (numEndInput) numEndInput.value = String(state.numEnd);
  if (singleAfterInput) singleAfterInput.value = String(state.singleAfter);
  settingsFilterInput.value = '';
  renderSettingsTable('');
  settingsModal.classList.remove('hidden');
});
const closeSettings = () => settingsModal.classList.add('hidden');
closeSettingsBtn.addEventListener('click', closeSettings);
cancelSettingsBtn.addEventListener('click', closeSettings);
completionThresholdSlider.addEventListener('input', (e) => { completionThresholdValue.textContent = `${e.target.value}%`; });
autoSpeedSlider.addEventListener('input', (e) => { autoSpeedValue.textContent = `${e.target.value}x`; });
settingsFilterInput.addEventListener('input', (e) => renderSettingsTable(e.target.value));
wordPresetSelect.addEventListener('change', (e) => {
  const idx = e.target.value;
  if (idx === '') return;
  const p = WORD_PRESETS[Number(idx)];
  if (p) {
    CHAR_PHRASES = { ...p.phrases };
    CHAR_EMOJIS = { ...p.emojis };
    renderSettingsTable(settingsFilterInput.value);
  }
});
resetSettingsBtn.addEventListener('click', () => {
  CHAR_PHRASES = { ...DEFAULT_CHAR_PHRASES };
  CHAR_EMOJIS = { ...DEFAULT_CHAR_EMOJIS };
  completionThreshold = 0.6;
  autoSpeed = 3;
  traceBorderFirst = true;
  shuffleColorsEnabled = false;
  bgTheme = 'sunny';
  bgPattern = 'none';
  completionThresholdSlider.value = '60';
  completionThresholdValue.textContent = '60%';
  autoSpeedSlider.value = '3';
  autoSpeedValue.textContent = '3x';
  traceFirstCheckbox.checked = true;
  if (bgPatternSelect) bgPatternSelect.value = 'none';
  if (shuffleColorsCheckbox) shuffleColorsCheckbox.checked = false;
  applyVisualTheme('sunny', 'none');
  buildAutoColorOrder(false);
  renderSettingsTable('');
});
saveSettingsBtn.addEventListener('click', () => {
  settingsTableBody.querySelectorAll('input[data-ch]').forEach((inp) => {
    const ch = inp.getAttribute('data-ch');
    if (inp.getAttribute('data-field') === 'phrase') CHAR_PHRASES[ch] = inp.value;
    else CHAR_EMOJIS[ch] = inp.value;
  });
  completionThreshold = Number(completionThresholdSlider.value) / 100;
  autoSpeed = Number(autoSpeedSlider.value) || 3;
  traceBorderFirst = traceFirstCheckbox.checked;
  if (bgPatternSelect) bgPattern = bgPatternSelect.value;
  if (shuffleColorsCheckbox) shuffleColorsEnabled = shuffleColorsCheckbox.checked;
  if (numStartInput) state.numStart = Math.max(0, Math.min(999, Number(numStartInput.value) || 1));
  if (numEndInput) state.numEnd = Math.max(state.numStart, Math.min(999, Number(numEndInput.value) || 10));
  if (singleAfterInput) state.singleAfter = Math.max(0, Math.min(999, Number(singleAfterInput.value) ?? 10));
  state.groupIndex = 0;
  applyVisualTheme(bgTheme, bgPattern);
  buildAutoColorOrder(shuffleColorsEnabled);
  resetCanvasState();
  renderLetterLayers();
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      phrases: CHAR_PHRASES,
      emojis: CHAR_EMOJIS,
      threshold: completionThreshold,
      autoSpeed,
      traceBorderFirst,
      shuffleColorsEnabled,
      bgTheme,
      bgPattern
    }));
  } catch (err) {
    // Ignore storage errors
  }
  closeSettings();
  runPreflightValidation();
  showToast('Settings saved!');
});

window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => resizeCanvases(true), 120);
});
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === 'ArrowRight') stepGroup(1);
  if (e.key === 'ArrowLeft') stepGroup(-1);
});

function configureStudio(props = {}) {
  if (!props || typeof props !== 'object') return;
  if (props.mode === 'ABC' || props.mode === '123') {
    state.mode = props.mode;
    modeAbcBtn.className = props.mode === 'ABC'
      ? 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-400 text-amber-950 shadow-sm transition'
      : 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-white hover:bg-amber-100 text-slate-700 transition';
    mode123Btn.className = props.mode === '123'
      ? 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-400 text-amber-950 shadow-sm transition'
      : 'px-2.5 py-1 rounded-lg text-xs font-extrabold bg-white hover:bg-amber-100 text-slate-700 transition';
  }
  if (props.batchSize != null) {
    state.batchSize = Math.max(1, Number(props.batchSize) || 3);
    if (batchSizeSelect) batchSizeSelect.value = String(state.batchSize);
  }
  if (props.numStart != null) state.numStart = Math.max(0, Math.min(999, Number(props.numStart)));
  if (props.numEnd != null) state.numEnd = Math.max(state.numStart, Math.min(999, Number(props.numEnd)));
  if (props.singleAfter != null) state.singleAfter = Math.max(0, Math.min(999, Number(props.singleAfter)));
  if (props.font && FONT_WEIGHTS[props.font]) {
    state.font = props.font;
    fontSelect.value = props.font;
  }
  if (props.borderStyle) {
    state.borderStyle = props.borderStyle;
    borderSelect.value = props.borderStyle;
  }
  if (props.bgTheme || props.bgPattern) {
    applyVisualTheme(props.bgTheme || bgTheme, props.bgPattern || bgPattern);
  }
  if (props.speed != null) {
    autoSpeed = Math.max(1, Math.min(5, Number(props.speed) || 3));
  }
  if (props.preset != null && WORD_PRESETS[Number(props.preset)]) {
    const p = WORD_PRESETS[Number(props.preset)];
    CHAR_PHRASES = { ...p.phrases };
    CHAR_EMOJIS = { ...p.emojis };
  }
  if (typeof props.shuffleColors === 'boolean') {
    shuffleColorsEnabled = props.shuffleColors;
    buildAutoColorOrder(shuffleColorsEnabled);
  }
  if (props.brushSize != null) {
    state.brushSize = Math.max(18, Math.min(90, Number(props.brushSize) || 52));
    brushSizeSlider.value = String(state.brushSize);
  }
  if (typeof props.spell === 'boolean') {
    state.spellEnabled = props.spell;
    spellCheckbox.checked = props.spell;
  }
  if (typeof props.announceColor === 'boolean') {
    state.announceColor = props.announceColor;
  }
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
  if (props.hideHeader && studioHeader) {
    studioHeader.classList.add('hidden');
  }
  if (typeof props.showUIInCapture === 'boolean') {
    state.showUIInCapture = props.showUIInCapture;
  }
  if (typeof props.exportMode === 'boolean') {
    state.exportMode = props.exportMode;
    state.manualExportMode = false;
  }
  if (props.preRollMs != null) {
    state.preRollMs = Math.max(150, Math.min(300, Number(props.preRollMs) || 250));
  }
  state.groupIndex = 0;
  resetCanvasState();
  applyExportModeUI();
  runPreflightValidation();
}
window.configureStudio = configureStudio;
window.startAutoPlay = async () => {
  if (isAutoPlaying) return;
  buildAutoColorOrder(shuffleColorsEnabled);
  executedTimeline = [];
  timelineRunStartMs = 0;
  timelineRunEndMs = 0;
  isAutoPlaying = true;
  window.isAutoPlaying = true;
  const settleMs = Math.max(150, Math.min(300, Number(state.preRollMs) || 250));
  await new Promise((r) => setTimeout(r, settleMs));
  if (!isAutoPlaying) return;
  timelineRunStartMs = performance.now();
  runAutoStep(0);
};

function applyUrlProps() {
  try {
    const qs = new URLSearchParams(window.location.search);
    if (!qs.toString()) return;
    const props = {};
    if (qs.has('mode')) props.mode = qs.get('mode').toUpperCase();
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
    configureStudio(props);
  } catch (_) {}
}

// Init
applyVisualTheme(bgTheme, bgPattern);
buildAutoColorOrder(shuffleColorsEnabled);
buildPalette();
resizeCanvases(false);
applyUrlProps();
applyExportModeUI();
runPreflightValidation();
