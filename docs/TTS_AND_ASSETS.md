# TTS Pronunciation Dictionary & Asset Registry

## 1. Custom Inline SVG Assets (`coloring_studio/app.js`)
These replace risky or incorrect Unicode emojis so artwork renders identically across Windows, macOS, and headless Linux Chromium.

| Token | Asset ID | Artwork | Replaces / Fixes |
| --- | --- | --- | --- |
| `N` | `svg:nest` | Woven twig nest bowl with 3 pastel robin eggs and leaf sprig | Replaced `🪺` (Unicode 14 empty box `□` tofu fallback) |
| `X` | `svg:xylophone` | Rainbow tuned xylophone bars on wooden rails with two crossed mallets | Replaced `🎹` (wrong piano/keyboard icon) |

## 2. Forbidden Asset Mappings (`FORBIDDEN_ASSET_MAP`)
The fail-fast preflight validator blocks export if any of these appear:
- `N`: `🪺`, `□`, `?`, empty string
- `X`: `🎹`, `🎼`, `□`, `?`, empty string
- Any emoji glyph detected as blank/tofu by offscreen `<canvas>` alpha-pixel check (`detectGlyphBlank`).

## 3. Decoupled TTS Pronunciation Dictionary
Enforced in both `coloring_studio/app.js` (`TTS_PRONUNCIATION_DICT`, `COLOR_TTS_DICT`, `sanitizeTtsText`) and `coloring_studio/record_coloring_video.py` (`sanitize_tts_text`).

| Token / Color | Display Label | Spoken TTS String | Guardrail / Blocked Pattern |
| --- | --- | --- | --- |
| `A` | `A for Apple` | `A for Apple` | Blocks `"orange color f for apple"` / `"f for apple"` & stuttered loops |
| `S` | `S for Sun` | `S for Sun` | Blocks `"S for Sunday"` / `"sunday"` |
| `1` | `One` | `O, N, E, One` (or `One` if Spell off) | Exact number-to-word mapping |
| `9` | `Nine` | `Nine` (or `N, I, N, E, Nine`) | Exact number-to-word mapping |
| `10` | `Ten` | `Ten` (or `T, E, N, Ten`) | Exact number-to-word mapping |
| `11` | `Eleven` | `Eleven` (or spelled when Spell on) | Exact number-to-word mapping |
| `14` | `Fourteen` | `Fourteen` (or spelled when Spell on) | Exact number-to-word mapping |
| Color `Teal` | `Teal` | `Teal color` | Blocks `"till color"` ASR ambiguity |
| Any phrase | — | deduplicated | Collapses consecutive repeated words (`\b(\w{2,})\s+\1\b`) |

## 4. Remaining Manual / Optional Asset Upgrades
Most letters in `coloring_studio/app.js` still use standard system Unicode emojis. While they pass canvas glyph checks on Windows 11, upgrading these to custom inline SVGs or local PNGs guarantees 100% identical art across headless Linux CI and YouTube Shorts thumbnails:
- **Unicode 11–12 glyphs to consider upgrading to SVG:** `J` (`🧃` Juice), `K` (`🪁` Kite), `M` (`🥭` Mango), `P` (`🦜` Parrot).
- **Color-style consistency:** Optionally replace remaining emoji icons (`A`–`Z`) with a cohesive flat/3D SVG icon pack so `N` and `X` match the exact style of the rest of the alphabet.
- **Offline reliability for KPH:** `kids_production_house/data/*.json` currently links external `raw.githubusercontent.com/microsoft/fluentui-emoji` URLs. For zero-network reliability, consider downloading those PNGs into a local `kids_production_house/assets/` folder and updating `image_url`.
- **Legacy pre-rendered videos:** Existing MP4s inside `videos/` and `kids_production_house/output/` (e.g., `fruits_showcase_16x9.mp4` and its `_seo.txt`) were rendered *before* this patch and should be re-rendered to remove old UI leaks, WonderKids text, and dead holds.
