# Coloring Studio — Agent Guide (`coloring_studio/AGENTS.md`)

Covers the **ASK Kids Learning Studio** web app (`abc_123_coloring_studio_v4.html`) and its Playwright/FFmpeg recorders.

## Modular File Structure
Classic `<script>` tags loaded in dependency order (zero build step, 100% `file://` & Playwright compatible):
- `abc_123_coloring_studio_v4.html` — Shared Learning Studio shell UI, Mode Selector, Cursor & Think Time controls, Preflight & Settings modals, 5 cursor overlays, `#cursor-fx-canvas`, Hotspot Calibration panel.
- `styles.css` — Theme variables, all 5 dynamic cursor styles, Export Mode suppression (`body.export-mode:not(.show-ui-capture)`), Hotspot Calibration visibility rules, 5 activity layouts, and 9:16 YouTube Shorts safe zones.
- `assets/drawing_hand.png` — Existing transparent right-hand holding marker PNG (`720x746`, tip anchored at `(7, 52)` = `0.97%, 6.97%`), paired with `#hand-nib-fill` SVG polygon.
- `data/question_banks.js` — Editable banks for `FRUITS_BANK`, `MATCH_PAIRS_PRESETS` (5 presets), `ODD_ONE_OUT_BANK`, `MISSING_TOKEN_BANK`, `COUNT_MATCH_BANK`.
- `js/core.js` — Brand constants, `CUSTOM_SVG_ASSETS` (`nest`, `xylophone`, splash SVG factory), `TTS_PRONUNCIATION_DICT`, `COLOR_TTS_DICT`, `sanitizeTtsText()`, `resolveRawAssetSpec()`, `detectGlyphBlank()`, Web Audio `playChime()`, `burstConfetti()`, shared TTS queue (with BGM ducking hooks).
- `js/bgm_player.js` — Built-in looping background music player pulling tracks from `../music/` (plus local MP3/WAV/OGG upload), volume slider, random next track, `localStorage` persistence, and automatic voice ducking (`32%` while TTS speaks). Lives inside `#studio-header` (auto-hidden in Clean Export Mode).
- `js/cursor_engine.js` — Selectable Dynamic Cursor System (`marker`, `marker-color`, `hand-marker`, `crayon`, `magic-wand`, `hide`), Small/Medium/Large scaling, per-cursor Hotspot Calibration (Preview Mode only), velocity-vector crayon tilt, magic-wand sparkle particles, and cubic Bezier / organic circle animation helpers.
- `js/timeline_export.js` — Clean Export Mode check, deterministic timeline logger (`cursorStyle`, `activity`, `assetId`, `assetVerified`, timestamps), multi-activity preflight validator, sidecar JSON export (`cursorUsed`, `cursorSize`, `thinkTimeSec`).
- `js/shell.js` — Shared state, `ASKKids.registerActivity`, Mode Selector, settings persistence, Export Mode/Recording, URL flags, and legacy globals for `record_coloring_video.py`.
- `js/activities/coloring.js` — Activity 1: Coloring & Spelling (`ABC` / `123` / `FRUITS`).
- `js/activities/christmas_sheet.js` — Activity 6: Christmas Full-Sheet ABCD (all 26 letters A–Z on ONE festive sheet with candy-cane border, pine garlands, snowflakes, camera pan/zoom, Short Cut stop letter, holiday palette, bell chimes, `"Merry Christmas!"` finale card & configurable `0.5s–1.5s` hold).
- `js/activities/match_pairs.js` — Activity 2: Match the Pairs (2 columns, 5 presets, countdown ring, Bezier line, chime + confetti).
- `js/activities/odd_one_out.js` — Activity 3: Find the Odd One Out (2x2 grid, countdown bar, animated circle, explanation TTS).
- `js/activities/missing_token.js` — Activity 4: Missing Letter / Number (sequence row, countdown bar, cursor flies in & writes token).
- `js/activities/count_match.js` — Activity 5: Count & Match (1–10 icon cluster, bounce & count aloud, Bezier line to answer).
- `app.js` — Legacy pointer notice (no longer loaded by the HTML shell).
- `record_coloring_video.py`, `generate_all_videos.py`, `generate_shorts.py` — Playwright/FFmpeg recorders (fully compatible via preserved global shims).

## URL Flags
| Flag | Values | Effect |
| --- | --- | --- |
| `activity` | `coloring`, `christmas-abcd`, `match-pairs`, `odd-one-out`, `missing-token`, `count-match` | Selects active learning module |
| `stopAfter` | `A`–`Z` | Christmas sheet stop letter (default `Z`; e.g., `H` for A–H Short Cut) |
| `autoEnd` | `1` / `0` | Christmas sheet auto-end after final letter (default `1`) |
| `holdSec` | `0.5`–`1.5` | Christmas `"Merry Christmas!"` sign-off hold duration |
| `xmasZoom` | `1` / `0` | Optional camera pan/zoom toward active letter (default `0` — steady full A–Z sheet, no scrolling) |
| `xmasBgm` | `1` / `0` | Toggle built-in offline Jingle Bells synth BGM in preview mode |
| `mode` | `ABC` / `123` / `FRUITS` | Coloring sub-mode |
| `matchPreset` | `letter-emoji`, `number-icons`, `animal-shadow`, `color-splash`, `baby-parent` | Match the Pairs preset |
| `cursor` | `marker`, `marker-color`, `hand-marker`, `crayon`, `magic-wand`, `hide` | Active cursor style |
| `cursorSize` | `small`, `medium`, `large` | Cursor scale |
| `thinkTime` | `0`–`3` (seconds) | Pause before revealing answers |
| `export` / `capture` | `1` / `true` | Clean Export Mode (hides UI chrome & calibration guides) |
| `showUI` / `showUi` | `1` / `true` | Forces UI overlays visible inside Export Mode |
| `hand` | `1` / `true` / `0` | Legacy shortcut (`1` → `hand-marker`, `0` → `hide`) |
| `batch`, `from`, `to`, `singleAfter`, `items`, `font`, `border`, `bg`, `pattern`, `speed`, `preset`, `shuffle`, `announceColor` | various | Coloring visual & playback config |

## Critical Gotchas
- **Never** use ES module `type="module"` imports in `abc_123_coloring_studio_v4.html`: `record_coloring_video.py` loads the page via `file://`, where Chromium blocks ES modules due to CORS. Keep classic `<script>` modules under `window.ASKKids`.
- **Stage hiding specificity:** Keep explicit `.canvas-stack.hidden, .callout-hud-dock.hidden, .activity-stage.hidden, #hotspot-crosshair.hidden, #calibration-panel.hidden { display: none !important; }` in `styles.css` so Tailwind load order can never leave inactive panels visible.
- **Activity switching:** `shell.js` tracks `currentActivityId` separately from `state.activity` so `configureStudio({ activity })` always unmounts the *previous* activity cleanly.
- **Hotspot Calibration:** Strictly hidden during Clean Export Mode; persists per-cursor `(x, y)` offsets to `localStorage` (`ask_kids_cursor_calibration_v1`).
- **Forbidden assets:** Keep `svg:nest` for `N` and `svg:xylophone` for `X`; never reintroduce `🪺` or `🎹`.
