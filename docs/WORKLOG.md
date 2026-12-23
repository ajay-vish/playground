# Project Worklog (`docs/WORKLOG.md`)

Chronological log of audits, patches, architectural decisions, and verifications. Append new entries at the top.

## 2026-12-23 — Full Audit, Export Hygiene Patch, Rebrand & Folder Cleanup
### Issues Fixed
1. **Clean Export / Capture Mode (Both Apps)**
   - Added `?export=1` / `?showUI=1` URL flags, toolbar **Export Mode** buttons, and **Show UI in Capture** toggles.
   - Suppressed all toasts, toolbars, color swatches, brush/pencil overlays, REC/debug pills, and preflight banners during clean capture (`body.export-mode:not(.show-ui-capture)` / `body.clean-stage:not(.show-ui-capture)`).
   - Added `250ms` pre-roll settle guard before starting TTS/strokes.
   - Removed post-finish dead holds (`1600ms` → `140ms` in `record_coloring_video.py`, `900ms` → `140ms` in `produce_videos.py`, `1100ms` → `140ms` outro sleep in KPH) and prevented post-finish canvas resets.
2. **Asset & Icon Integrity Checks**
   - Replaced `N: '🪺'` (renders blank `□` box on many fonts) with custom inline SVG `svg:nest` (woven nest with 3 robin eggs + leaf).
   - Replaced `X: '🎹'` (piano/keyboard bug) with custom inline SVG `svg:xylophone` (rainbow tuned bars + mallets).
   - Added fail-fast `runPreflightValidation()` (with offscreen `<canvas>` blank-glyph detection + `FORBIDDEN_ASSET_MAP`) on load and before export, blocking bad renders with an inspectable modal + banner.
   - Added `autoFixPreflightIssues()` button inside the Preflight modal.
   - Removed leftover `WonderKids Studio` branding across `kids_production_house/` and `.github/workflows/auto_youtube_kids.yml`; standardized on **`ASK Kids`**. Added localStorage migration so old saved settings auto-upgrade.
   - Replaced `"Like & Subscribe"` outro CTAs with Made-for-Kids copy (`"Keep Learning & Smiling with ASK Kids!"`).
3. **Mid-Stroke & Overlay Hygiene**
   - Moved spelling callout boxes into dedicated non-overlapping `#callout-hud-dock` below `#canvas-stack` so they never flash over numbers `5`/`6` or active strokes.
   - Stopped `spawnEmojiReward()` from flashing a giant `42%` overlay dead center mid-stroke; rewards now animate directly in their corner slot only after the character stroke completes.
4. **TTS & Speech Script Guardrails**
   - Added centralized `TTS_PRONUNCIATION_DICT`, `COLOR_TTS_DICT`, and `sanitizeTtsText()` (JS) / `sanitize_tts_text()` (Python).
   - Fixed `"orange color f for apple"` overlap bug by waiting `140ms` after color speech and tagging utterances with `activeUtteranceId`.
   - Enforced `S → "S for Sun"`, `A → "A for Apple"`, `1/9/10/11/14 → One/Nine/Ten/Eleven/Fourteen`, `Teal` (blocks `"till color"`), and duplicate-word stutter collapse.
   - Added **Audio/Asset Preflight** button & modal in both apps with per-item and **Play All** audio auditioning.
5. **Metadata & Scope Sync**
   - Fixed KPH `produce_videos.py` ordering bug (previously wrote `_seo.txt` and `_meta.json` *before* rendering started).
   - Added `executedTimeline` tracking and `buildExportSidecar()` / `getExportManifest()` to both apps.
   - Wrote `.sidecar.json` next to every coloring studio MP4 (and updated `generate_all_videos.py` & `generate_shorts.py` manifests).
   - Fixed `recEstimatedSec` bug in coloring studio (used `DIGITS.length` = 10 instead of actual active queue length like `1–40`).
6. **Folder Structure & Agent Knowledge Base**
   - Moved Coloring Studio app & Python recorders into `coloring_studio/` and updated relative paths to `../videos` and `../music`.
   - Moved `previous_versions/` into `archive/previous_versions/`.
   - Created `AGENTS.md`, `coloring_studio/AGENTS.md`, `kids_production_house/AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/TTS_AND_ASSETS.md`, `docs/WORKLOG.md`, and root `README.md`.
