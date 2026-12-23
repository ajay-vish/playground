# ASK Kids Video Studio

Two browser-playable, Playwright-automatable kids educational video studios for **ASK Kids** (Made-for-Kids).

- **`coloring_studio/`** — ABC & 123 Coloring Studio (`abc_123_coloring_studio_v4.html`, `record_coloring_video.py`, `generate_shorts.py`, `generate_all_videos.py`)
- **`kids_production_house/`** — JSON / CSV Kids Video Production House (`index.html`, `produce_videos.py`, `data/`, `upload_youtube.py`)
- **`music/`** — Shared royalty-free BGM tracks
- **`videos/`** — Rendered coloring studio MP4s, manifests, and `.sidecar.json` files
- **`docs/`** — Architecture, TTS/asset registry, and worklog
- **`archive/previous_versions/`** — Legacy HTML snapshots

## Quick Commands
```powershell
# Coloring Studio (16:9 or 9:16 Short)
python coloring_studio/record_coloring_video.py --mode ABC --speed 2
python coloring_studio/record_coloring_video.py --mode 123 --num-start 1 --num-end 40 --short

# Kids Production House (16:9 or 9:16)
cd kids_production_house
python produce_videos.py --input data/fruits.json --template showcase --aspect 16:9
python produce_videos.py --sync-js
```

For clean capture in a browser, append `?export=1` to either HTML file (or add `&showUI=1` to keep overlays visible). See [AGENTS.md](./AGENTS.md) for full conventions and guardrails.
