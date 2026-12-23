# Coloring Studio — Agent Guide (`coloring_studio/AGENTS.md`)

Covers the **ASK Kids ABC & 123 Coloring Studio** web app and its Playwright/FFmpeg recorders.

## Files
- `abc_123_coloring_studio_v4.html` — Main UI, toolbar controls, `#callout-hud-dock`, `#preflight-banner`, `#preflight-modal`, `#settings-modal`, `#export-exit-hint`.
- `styles.css` — Theme variables, `body.export-mode:not(.show-ui-capture)` chrome suppression, docked HUD tray (`.callout-hud-dock`), `.reward-svg` styling, portrait 9:16 Shorts layout.
- `app.js` — All studio logic:
  - `CUSTOM_SVG_ASSETS` (`nest`, `xylophone`), `DEFAULT_CHAR_EMOJIS`, `FORBIDDEN_ASSET_MAP`
  - `TTS_PRONUNCIATION_DICT`, `COLOR_TTS_DICT`, `sanitizeTtsText()`, `getSpokenColorPhrase()`
  - `resolveAssetSpec()`, `renderAssetMarkup()`, `fillRewardElement()`
  - `detectGlyphBlank()`, `runPreflightValidation()`, `autoFixPreflightIssues()`, `openPreflightModal()`, `playAllPreflightAudio()`
  - `applyExportModeUI()`, `isCleanCaptureActive()`, `showToast()` (auto-suppressed in clean capture)
  - `executedTimeline`, `buildExportSidecar()`, `downloadSidecarJson()`
  - Global automation hooks: `window.configureStudio`, `window.startAutoPlay`, `window.runPreflightCheck`, `window.getStudioExportManifest`, `window.isAutoPlaying`
- `record_coloring_video.py` — Headless Chromium CDP screencast + Edge Neural TTS (with SAPI fallback) + FFmpeg H.264/AAC mux + `<stem>.sidecar.json` export. Resolves `../videos` and `../music`.
- `generate_all_videos.py` — Parallel 16:9 batch generator; pulls `sidecar_json`, `actual_duration_s`, `actual_range` into `batch_manifest.json`.
- `generate_shorts.py` — Parallel 9:16 Shorts batch generator with ducked BGM; pulls sidecar metadata and `chapters` into `shorts_manifest.json`.

## URL Flags
| Flag | Values | Effect |
| --- | --- | --- |
| `export` / `capture` | `1` / `true` | Enables clean Export Mode (hides header, footer, brush cursor, toasts, REC pill, preflight banner) |
| `showUI` / `showUi` | `1` / `true` | Forces UI overlays visible inside Export Mode |
| `mode` | `ABC` / `123` | Active mode |
| `batch` / `batchSize` | int | Items per page (`1`, `3`, `5`) |
| `from` / `to` | int | 123 number range (e.g. `from=1&to=40`) |
| `singleAfter` | int | Switch to 1/pg after this number (default `10`) |
| `items` | `A,B,C` | Custom item queue override |
| `font`, `border`, `bg`, `pattern`, `speed`, `preset`, `shuffle`, `announceColor` | various | Visual & playback configuration |

## Critical Gotchas
- **Never** re-introduce raw emoji `🪺` for `N` (causes empty □ tofu box on Windows/Linux fonts) or `🎹` for `X` (piano instead of xylophone). Keep `svg:nest` and `svg:xylophone`.
- **Speech serialization:** `selectColorByGlobalIndex()` waits `140ms` after speaking `<Color> color` before dictation begins so browsers never collide/merge `"orange color"` into `"A for Apple"`.
- **Reward timing:** Never call `spawnEmojiReward()` mid-stroke during auto-play; it only fires in `finishBrush()` after the stroke completes, directly inside its corner slot.
- **Spelling callouts:** Always stay inside `#callout-hud-dock` (outside `#canvas-stack`) so they can never cover numbers `5`/`6` or letter strokes.
- **Sidecar sync:** `record_coloring_video.py` reads `window.getStudioExportManifest()` *before* closing Playwright and overrides `durationSec`/`durationMs` with the real encoded capture duration.
