# Architecture & Export Contract

## Two Apps, Shared Assets
Both apps are standalone HTML/JS/CSS studios operable directly in a browser (`file://`) or automated via headless Playwright + CDP screencast + FFmpeg.

```mermaid
flowchart LR
  subgraph CS["coloring_studio/"]
    A1["abc_123_coloring_studio_v4.html\napp.js + styles.css"]
    A2["record_coloring_video.py"]
    A1 <-->|"Playwright + ?export=1\nrunPreflightCheck()\ngetStudioExportManifest()"| A2
  end
  subgraph KPH["kids_production_house/"]
    B1["index.html\napp.js + styles.css"]
    B2["produce_videos.py"]
    B3["data/*.json + packs.js"]
    B3 --> B1
    B1 <-->|"Playwright + ?export=1\nASK_KIDS_STUDIO API"| B2
  end
  M["music/ (shared BGM)"] --> A2
  M --> B2
  A2 --> V["videos/ (*.mp4 + *.sidecar.json)"]
  B2 --> O["kids_production_house/output/\n(*_thumb.png, *_seo.txt, *_meta.json)"]
```

## Export / Capture Mode Contract
| Behavior | Interactive Mode | Export Mode (`?export=1`) | Export + `?showUI=1` |
| --- | --- | --- | --- |
| Toolbars & Footer Swatches | Visible | Hidden | Visible |
| Brush / Pencil Cursor Overlay | Visible | Hidden | Visible |
| Toasts (`showToast` / `toast`) | Visible | Suppressed (console.info) | Visible |
| REC Pill / Slide Counter / Progress Bar | Visible when active | Hidden | Visible |
| Preflight Warning Banner | Visible on issues | Hidden (blocks pre-start) | Visible |
| Pre-roll Settle Guard | 250ms | 250ms (150–300ms range) | 250ms |
| Post-finish Flush | 420ms / 650ms | 140ms (no dead hold / reset) | 140ms |

## Sidecar JSON Schema (`.sidecar.json` / `_meta.json`)
```json
{
  "brand": "ASK Kids",
  "mode": "123",
  "range": { "start": "1", "end": "40", "label": "1-40", "itemCount": 40, "executed": true },
  "durationMs": 123450,
  "durationSec": 123.45,
  "chapters": [{ "timestamp": "00:00", "startMs": 0, "label": "1 — One" }],
  "spokenScript": [{ "token": "1", "timestamp": "00:00", "displayLabel": "One", "spoken": "O, N, E, One", "color": "Red" }],
  "verifiedAssets": [{ "token": "1", "assetId": "emoji:1️⃣", "assetType": "emoji", "verified": true }],
  "timeline": [ ... ],
  "preflightOk": true
}
```
In `coloring_studio/`, `record_coloring_video.py` writes `<video_stem>.sidecar.json` next to the `.mp4`.
In `kids_production_house/`, `produce_videos.py` writes `<stem>_meta.json` and `<stem>_seo.txt` **after** recording finishes so chapters and duration reflect the exact captured timeline.
