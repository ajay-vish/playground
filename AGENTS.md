# ASK Kids — Repository Agent Guide (`AGENTS.md`)

Read this file first before scanning the repo. It captures the current folder layout, brand rules, export contracts, TTS/asset guardrails, and exact commands.

## Brand & Content Rules
- **Brand name:** Always **`ASK Kids`**. Never output or reintroduce `WonderKids Studio` / `wonderkids`.
- **Audience / Tone:** YouTube **Made for Kids** (`made_for_kids: true`, category `27` Education).
- **Outro copy:** Keep warm and kid-safe (e.g., `"Great Job, Superstar!"` / `"Keep Learning & Smiling with ASK Kids!"`). Do **not** use aggressive `"Like & Subscribe"` CTAs on end screens or descriptions.
- **No photorealistic AI assets:** Do **not** add photorealistic AI-generated human imagery/video assets or metadata labels that make videos look like realistic AI-generated footage. Prefer clean stylized/cartoon **inline SVGs**, standard graphics, or real user-provided photos/audio.

## Repository Map
```text
pkv/
├── AGENTS.md                        # You are here (root index & global rules)
├── README.md                        # Quick-start commands for both apps
├── docs/
│   ├── ARCHITECTURE.md              # Export Mode contract, timeline sync, sidecar JSON schema
│   ├── TTS_AND_ASSETS.md            # Verified SVG/emoji table, forbidden icons, pronunciation rules
│   └── WORKLOG.md                   # Chronological log of audits, fixes, and decisions
├── coloring_studio/                 # App 1: ABC & 123 Coloring Studio
│   ├── AGENTS.md                    # Coloring studio specific guide
│   ├── abc_123_coloring_studio_v4.html
│   ├── app.js
│   ├── styles.css
│   ├── record_coloring_video.py     # Playwright screencast + Edge/SAPI TTS + FFmpeg + sidecar JSON
│   ├── generate_all_videos.py       # Batch 16:9 generator
│   └── generate_shorts.py           # Batch 9:16 Shorts generator
├── kids_production_house/           # App 2: JSON/CSV Kids Video Production House
│   ├── AGENTS.md                    # KPH specific guide
│   ├── index.html
│   ├── app.js
│   ├── styles.css
│   ├── data/                        # Built-in JSON packs + synced packs.js
│   ├── output/                      # Rendered MP4s, thumbnails, _seo.txt, _meta.json
│   ├── produce_videos.py            # Automated HD renderer + post-render SEO/sidecar sync
│   ├── pick_random_job.py           # Random job picker for CI
│   └── upload_youtube.py            # YouTube Data API v3 uploader/scheduler
├── music/                           # Shared royalty-free BGM tracks
├── videos/                          # Shared coloring studio outputs (16:9, shorts, manifests)
├── archive/previous_versions/       # Legacy v1–v3 HTML snapshots (do not edit)
└── .github/workflows/
    └── auto_youtube_kids.yml        # Daily automated KPH video render & upload
```

## Non-Negotiable Engineering Invariants
1. **Clean Export / Capture Mode:** Both apps support `?export=1` (and `?showUI=1` override), toolbar **Export Mode**, and a **Show UI in Capture** toggle. During clean export, suppress **all** toasts, toolbars, color swatches, cursor/pencil overlays, debug/REC pills, and preflight banners.
2. **Timing Hygiene:** Apply a **150–300ms pre-roll settle** (default `250ms`) before TTS/strokes start. Stop promptly after the final item (`140ms` flush) with **no** 2–3s dead holds and **no** post-finish canvas resets.
3. **Fail-Fast Preflight:** Validate all queued assets and TTS scripts on load and before recording/export. Block export if any item is missing an asset, renders a blank tofu box, uses a forbidden icon (`N` ≠ `🪺`, `X` ≠ `🎹`), or triggers a TTS guardrail.
4. **Mid-Stroke Hygiene:** In `coloring_studio/`, spelling callouts stay docked in `#callout-hud-dock` below the canvas, and reward animations only pop into their corner slot **after** a character's brush stroke finishes (never centered over active strokes).
5. **Decoupled TTS Dictionary:** Always sanitize spoken TTS via `sanitizeTtsText()` (JS) / `sanitize_tts_text()` (Python). Never let `"S for Sunday"`, `"orange color f for apple"`, `"till color"`, or stuttered duplicate words slip through.
6. **Metadata & Scope Sync:** Derive durations, ranges (e.g. `1–40` vs `1–50`), chapters, spoken script, and verified asset IDs **after** execution from the real executed timeline array. Always emit a JSON sidecar alongside rendered videos.

## Quick Commands
```powershell
# Coloring Studio — single 16:9 or 9:16 Short (outputs to videos/ + .sidecar.json)
python coloring_studio/record_coloring_video.py --mode ABC --speed 2
python coloring_studio/record_coloring_video.py --mode 123 --num-start 1 --num-end 40 --short

# Coloring Studio — batch Shorts or 16:9
python coloring_studio/generate_shorts.py --mode ABC --count 2
python coloring_studio/generate_all_videos.py --mode ABC --count 5

# Kids Production House — render video + thumbnail + synced _seo.txt + _meta.json
cd kids_production_house
python produce_videos.py --input data/fruits.json --template showcase --aspect 16:9
python produce_videos.py --sync-js
```

## Updating This Knowledge Base
Whenever you finish a meaningful change or discover a bug/quirk:
1. Append a short dated entry to `docs/WORKLOG.md`.
2. Update `docs/TTS_AND_ASSETS.md` if assets, SVGs, or pronunciation rules changed.
3. Update the relevant app `AGENTS.md` if entry points, CLI flags, or invariants changed.
