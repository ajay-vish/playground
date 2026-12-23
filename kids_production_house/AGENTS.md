# Kids Production House — Agent Guide (`kids_production_house/AGENTS.md`)

Covers the **ASK Kids JSON/CSV Video Production House** web app, CLI renderer, and YouTube automation.

## Files
- `index.html` — Toolbar (`Preflight`, `Export Mode`, `Play Show`, `Record`, `JSON / CSV`, `Director`), `#preflight-banner`, `#preflight-modal`, stage HUD, Director modal (`Show UI in Capture Mode` checkbox).
- `styles.css` — Animated stage world themes, `body.clean-stage:not(.show-ui-capture)` chrome suppression (hides header, footer, toast, REC pill, slide counter, progress bar, preflight banner), `.preflight-banner` and `.pf-pill`.
- `app.js` — Pack manager, 6 show templates (`showcase`, `quiz`, `sort`, `spell`, `shorts`, `grid`), preflight checker (`runPackPreflight`), `executedTimeline` + `buildExportManifest()`, `downloadSidecar()`, Made-for-Kids branding auto-migration (`wonderkids` → `ASK Kids`, `Like & Subscribe` → `Keep Learning & Smiling with ASK Kids!`).
  - Primary automation API: `window.ASK_KIDS_STUDIO` (with `window.WONDERKIDS_STUDIO` kept as a backward-compat alias).
- `data/*.json` & `data/packs.js` — Content packs (`fruits`, `herbivores`, `carnivores`, `animals`, `omnivores`, `vegetables`). Run `python produce_videos.py --sync-js` after editing any JSON pack so `file://` mode stays updated.
- `produce_videos.py` — Automated HD renderer (`?export=1`, 250ms pre-roll, fail-fast preflight, 140ms post-finish flush). **Important:** Generates `*_seo.txt` and `*_meta.json` **after** recording finishes so duration, chapters, range, spoken script, and verified assets match the rendered MP4.
- `pick_random_job.py` — Picks a random pack/template/aspect/theme/voice for GitHub Actions.
- `upload_youtube.py` — YouTube Data API v3 uploader + smart 10:00 AM slot scheduler.

## Storage Migration
- New keys: `ask_kids_custom_packs_v1`, `ask_kids_pack_overrides_v1`, `ask_kids_settings_v1`.
- Legacy keys (`wonderkids_*`) are automatically read as fallback on load, and any stored `"WonderKids Studio"` channel name or `"Like & Subscribe"` outro CTA is sanitized to `ASK Kids` defaults.

## Known Notes
- All 6 built-in JSON packs (`animals`, `carnivores`, `fruits`, `herbivores`, `omnivores`, `vegetables`) have populated `image_url` (Fluent UI 3D Emoji GitHub CDN) and fallback `emoji`.
- Remember: in `produce_videos.py`, CDN images depend on internet access during render. Preflight flags missing/broken URLs visually in the browser UI.
- GitHub Actions workflow `.github/workflows/auto_youtube_kids.yml` runs daily and sets `working-directory: kids_production_house`.
