# WonderKids Studio — JSON / CSV Kids Video Production House

Create colorful, voiced, broadcast-ready **kids educational videos** for **Fruits, Vegetables, Herbivorous Animals, Carnivorous Animals, Omnivores**, or *any* topic simply by editing a **JSON** or **CSV** file!

## 1. Open the Website

Just open `index.html` in Chrome/Edge — no build step or server required!

Inside the studio you get:
- **6 Built-In Starter Packs**: Fruits, Herbivores, Carnivores, Animal Kingdom (mixed!), Omnivores, and Healthy Veggies.
- **6 Show Templates**:
  - `Showcase` — Spotlight card, sound bubble, diet badge, karaoke spelling, food/habitat pills & fun fact
  - `Guess Who Quiz` — Silhouette reveal with 3-2-1 countdown & confetti
  - `Herbivore vs Carnivore` — Animated sorting game with live baskets & score counters
  - `Spell & Learn` — Giant letter-by-letter karaoke flashcards
  - `Rapid Shorts` — Energetic vertical pacing for YouTube Shorts / Reels / TikTok
  - `Grid Parade` — 6-card group showcase with spotlight hops
- **8 Animated World Themes**: Orchard, Jungle, Savanna, Sky, Meadow, Ocean, Arctic, Night
- **16:9 YouTube** and **9:16 Shorts** aspect toggle
- **JSON / CSV Pack Manager**: Drag-and-drop upload, paste straight from Excel/Google Sheets, edit rows live, check broken image URLs, and export JSON or CSV!
- **Director Settings**: Customize channel watermark, outro headline, voice, speed, toggles, and copy the exact CLI render command.

## 2. Minimal CSV Format (Only 2 Columns Needed!)

```csv
name,image_url
Apple,https://example.com/apple.png
Lion,https://example.com/lion.png
```

Optional bonus columns unlock richer animations & voiceovers:
`emoji`, `category`, `diet` (`herbivore` / `carnivore` / `omnivore`), `sound`, `food`, `habitat`, `color`, `fact`, `narration`

See `data/sample_pack.csv` for a full ready-to-edit example!

## 3. Produce Full HD MP4 Videos Automatically (+ Thumbnail + SEO Text!)

Run from inside `kids_production_house/`:

```powershell
# Fruits 16:9 Showcase video
python produce_videos.py --input data/fruits.json --template showcase --aspect 16:9

# Herbivorous Animals video
python produce_videos.py --input data/herbivores.json --template showcase --aspect 16:9

# Carnivorous Animals Guess Who? Quiz
python produce_videos.py --input data/carnivores.json --template quiz --aspect 16:9

# Herbivore vs Carnivore Sorting Game
python produce_videos.py --input data/animals.json --template sort --aspect 16:9

# Vertical 9:16 YouTube Short
python produce_videos.py --input data/fruits.json --template shorts --aspect 9:16

# Make a video directly from a CSV file!
python produce_videos.py --input data/sample_pack.csv --title "Bonus Friends"

# Produce a full curated season of 8 videos (varied voices, themes & music)
python produce_videos.py --batch

# After editing JSON files in data/, sync them into the offline website manifest
python produce_videos.py --sync-js
```

Every run automatically saves **3 files** in `output/`:
1. `<pack>_<template>_<aspect>.mp4` — H.264/AAC MP4 with **Edge Neural TTS** voiceover + gently mixed background music from `../music/`
2. `<pack>_<template>_<aspect>_thumb.png` — Ready-to-upload YouTube thumbnail
3. `<pack>_<template>_<aspect>_seo.txt` — Ready-to-upload Title, Description, Item List, Tags & Hashtags

## Keyboard Shortcuts in the Studio
- `Space` — Play / Pause show
- `←` / `→` — Previous / Next slide
- `R` — Restart from intro
- `F` — Fullscreen stage
- `M` — Mute / Unmute sound effects
