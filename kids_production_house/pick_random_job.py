#!/usr/bin/env python3
"""
Picks a diversified random ASK Kids video job from data/*.json (or *.csv)
and outputs JSON + optional GitHub Actions outputs ($GITHUB_OUTPUT).
"""

from __future__ import annotations

import argparse
import json
import os
import random
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
OUTPUT_DIR = ROOT_DIR / "output"

THEMES = ["orchard", "jungle", "savanna", "sky", "meadow", "ocean", "arctic", "night"]
VOICES = [
    "en-US-AnaNeural",
    "en-US-AriaNeural",
    "en-US-JennyNeural",
    "en-US-AvaNeural",
    "en-GB-LibbyNeural",
    "en-GB-SoniaNeural",
]


def discover_packs() -> list[Path]:
    files = sorted(DATA_DIR.glob("*.json"))
    files.extend(sorted(DATA_DIR.glob("*.csv")))
    return [f for f in files if f.name != "packs.js"]


def choose_template(pack_path: Path, explicit: str | None, rng: random.Random) -> str:
    if explicit and explicit != "random":
        return explicit
    stem = pack_path.stem.lower()
    if stem == "animals":
        return rng.choice(["sort", "quiz", "showcase", "shorts", "grid"])
    if "herbivore" in stem or "carnivore" in stem or "omnivore" in stem:
        return rng.choice(["showcase", "quiz", "sort", "shorts", "spell"])
    return rng.choice(["showcase", "quiz", "spell", "shorts", "grid"])


def choose_aspect(template: str, explicit: str | None, rng: random.Random) -> str:
    if explicit and explicit != "random":
        return explicit
    if template == "shorts":
        return "9:16"
    # Mix of 16:9 YouTube videos and occasional 9:16 Shorts
    return "9:16" if rng.random() < 0.25 else "16:9"


def main() -> None:
    parser = argparse.ArgumentParser(description="Pick a random ASK Kids video job")
    parser.add_argument("--pack", type=str, default="random", help="Pack stem/filename or 'random'")
    parser.add_argument("--template", type=str, default="random", help="Template or 'random'")
    parser.add_argument("--aspect", type=str, default="random", help="16:9, 9:16, or 'random'")
    parser.add_argument("--theme", type=str, default="random", help="Theme id or 'random'")
    parser.add_argument("--voice", type=str, default="random", help="Edge TTS voice or 'random'")
    parser.add_argument("--seed", type=int, default=None, help="Optional RNG seed")
    parser.add_argument("--write-job", type=str, default=str(OUTPUT_DIR / "job.json"))
    args = parser.parse_args()

    rng = random.Random(args.seed)
    available = discover_packs()
    if not available:
        raise SystemExit(f"No .json or .csv packs found in {DATA_DIR}")

    if args.pack and args.pack != "random":
        target = args.pack.strip().lower()
        matches = [p for p in available if p.name.lower() == target or p.stem.lower() == target]
        if not matches:
            raise SystemExit(f"Pack '{args.pack}' not found. Available: {[p.name for p in available]}")
        pack_path = matches[0]
    else:
        pack_path = rng.choice(available)

    template = choose_template(pack_path, args.template, rng)
    aspect = choose_aspect(template, args.aspect, rng)
    theme = args.theme if (args.theme and args.theme != "random") else rng.choice(THEMES)
    voice = args.voice if (args.voice and args.voice != "random") else rng.choice(VOICES)
    safe_asp = aspect.replace(":", "x")
    stem = f"{pack_path.stem}_{template}_{safe_asp}"

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    job = {
        "input": str(pack_path.relative_to(ROOT_DIR)).replace("\\", "/"),
        "pack_id": pack_path.stem,
        "template": template,
        "aspect": aspect,
        "theme": theme,
        "voice": voice,
        "output_mp4": f"output/{stem}.mp4",
        "meta_json": f"output/{stem}_meta.json",
        "thumbnail_png": f"output/{stem}_thumb.png",
        "seo_txt": f"output/{stem}_seo.txt",
    }

    Path(args.write_job).parent.mkdir(parents=True, exist_ok=True)
    Path(args.write_job).write_text(json.dumps(job, indent=2), encoding="utf-8")

    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as fh:
            for k, v in job.items():
                fh.write(f"{k}={v}\n")

    print(json.dumps(job, indent=2))


if __name__ == "__main__":
    main()
