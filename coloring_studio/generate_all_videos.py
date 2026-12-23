#!/usr/bin/env python3
"""
Batch generator for all 25 Font x Word Preset combinations (A to Z, 1x speed, 16:9 1920x1080).
Automatically diversifies background theme, canvas pattern, letter border style, brush size,
paint color order, and Microsoft Edge Neural TTS voice across every video to avoid repetitive content.
"""

from __future__ import annotations

import argparse
import json
import random
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import imageio_ffmpeg

from record_coloring_video import (
    BG_PATTERN_IDS,
    BG_THEME_IDS,
    BORDER_STYLES,
    DEFAULT_HTML,
    EDGE_VOICES,
    record_coloring_video,
)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")


FONTS = [
    ("Nunito", "nunito"),
    ("Fredoka", "fredoka"),
    ("Bubblegum Sans", "bubblegum_sans"),
    ("Comfortaa", "comfortaa"),
    ("Varela Round", "varela_round"),
]

PRESETS = [
    (0, "set1_apple"),
    (1, "set2_ant"),
    (2, "set3_airplane"),
    (3, "set4_arm"),
    (4, "set5_arrow"),
]

DEFAULT_BATCH_DIR = Path(__file__).resolve().parent.parent / "videos" / "batch_1x"


def is_valid_mp4(mp4_path: Path) -> bool:
    if not mp4_path.exists() or mp4_path.stat().st_size < 500_000:
        return False
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    res = subprocess.run([ff, "-v", "error", "-i", str(mp4_path), "-f", "null", "-"], capture_output=True, text=True)
    probe = subprocess.run([ff, "-i", str(mp4_path)], capture_output=True, text=True)
    has_video = "Video: h264" in probe.stderr and "1920x1080" in probe.stderr
    has_audio = "Audio: aac" in probe.stderr
    return res.returncode == 0 and has_video and has_audio


def run_one_job(job: dict) -> dict:
    out_path = Path(job["output"])
    t0 = time.monotonic()

    if not job["force"] and is_valid_mp4(out_path):
        return {
            **job,
            "status": "skipped_existing",
            "elapsed_s": round(time.monotonic() - t0, 1),
            "size_mb": round(out_path.stat().st_size / (1024 * 1024), 2),
        }

    last_err = ""
    for attempt in (1, 2):
        try:
            record_coloring_video(
                html_path=DEFAULT_HTML,
                output_path=out_path,
                mode=job["mode"],
                speed=job["speed"],
                preset=job["preset"],
                font=job["font"],
                border=job["border"],
                bg_theme=job["bg_theme"],
                bg_pattern=job["bg_pattern"],
                shuffle_colors=job["shuffle_colors"],
                brush_size=job["brush_size"],
                tts_engine="auto",
                voice=job["voice"],
                edge_rate_pct=job["edge_rate_pct"],
                seed=job["seed"],
                batch_size=job["batch_size"],
                num_start=job["num_start"],
                num_end=job["num_end"],
                single_after=job["single_after"],
                width=1920,
                height=1080,
                fps=30,
                ffmpeg_threads=2,
            )
            if not is_valid_mp4(out_path):
                raise RuntimeError("Encoded MP4 failed FFmpeg stream validation.")
            sidecar_path = out_path.with_suffix(".sidecar.json")
            sidecar_meta = {}
            if sidecar_path.exists():
                try:
                    sc = json.loads(sidecar_path.read_text(encoding="utf-8"))
                    sidecar_meta = {
                        "sidecar_json": str(sidecar_path),
                        "actual_duration_s": sc.get("durationSec"),
                        "actual_range": (sc.get("range") or {}).get("label"),
                    }
                except Exception:
                    sidecar_meta = {"sidecar_json": str(sidecar_path)}
            return {
                **job,
                **sidecar_meta,
                "status": "ok",
                "attempt": attempt,
                "elapsed_s": round(time.monotonic() - t0, 1),
                "size_mb": round(out_path.stat().st_size / (1024 * 1024), 2),
            }
        except Exception as exc:
            last_err = str(exc)
            if out_path.exists():
                out_path.unlink(missing_ok=True)
            time.sleep(2)

    return {
        **job,
        "status": "failed",
        "error": last_err,
        "elapsed_s": round(time.monotonic() - t0, 1),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate 25 diversified Font x Word Preset 16:9 A-Z videos.")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_BATCH_DIR)
    parser.add_argument("--workers", type=int, default=5, help="Parallel worker processes (default: 5)")
    parser.add_argument("--speed", type=int, default=1, choices=[1, 2, 3, 4, 5])
    parser.add_argument("--mode", choices=["ABC", "123", "both"], default="ABC")
    parser.add_argument("--count", type=int, default=25, help="Number of videos to generate (1-25, default 25)")
    parser.add_argument("--batch-size", type=int, default=3, help="Items per screen (e.g. 1, 3, 5)")
    parser.add_argument("--num-start", type=int, default=1)
    parser.add_argument("--num-end", type=int, default=10)
    parser.add_argument("--single-after", type=int, default=10)
    parser.add_argument("--seed", type=int, default=20261218, help="Base seed for reproducible randomization")
    parser.add_argument("--no-randomize", action="store_true", help="Disable BG/voice/border/color randomization")
    parser.add_argument("--force", action="store_true", help="Re-render even if valid MP4 already exists")
    args = parser.parse_args()

    out_dir = args.output_dir.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    rng = random.Random(args.seed)
    themes_pool = BG_THEME_IDS[:]
    patterns_pool = [p for p in BG_PATTERN_IDS if p != "none"] + ["none"]
    voices_pool = EDGE_VOICES[:]
    borders_pool = BORDER_STYLES[:]
    rng.shuffle(themes_pool)
    rng.shuffle(patterns_pool)
    rng.shuffle(voices_pool)
    rng.shuffle(borders_pool)

    all_pairs = []
    for i in range(len(FONTS) * len(PRESETS)):
        f_idx = i % len(FONTS)
        p_idx = (i + i // len(FONTS)) % len(PRESETS)
        all_pairs.append((FONTS[f_idx], PRESETS[p_idx]))

    target_count = max(1, min(len(all_pairs), int(args.count)))
    selected_pairs = all_pairs[:target_count]

    jobs = []
    for idx, ((font_name, font_slug), (preset_idx, preset_slug)) in enumerate(selected_pairs):
        out_path = out_dir / f"{idx + 1:02d}_{font_slug}__{preset_slug}__{args.speed}x_{args.mode.lower()}_16x9.mp4"
        if args.no_randomize:
            cfg = {
                "bg_theme": "sunny",
                "bg_pattern": "none",
                "border": "solid",
                "voice": "en-US-AnaNeural",
                "edge_rate_pct": -14,
                "brush_size": 52,
                "shuffle_colors": False,
            }
        else:
            cfg = {
                "bg_theme": themes_pool[(idx + idx // len(themes_pool)) % len(themes_pool)],
                "bg_pattern": patterns_pool[(idx * 3 + 1) % len(patterns_pool)],
                "border": borders_pool[idx % len(borders_pool)],
                "voice": voices_pool[idx % len(voices_pool)],
                "edge_rate_pct": rng.randint(-18, -10),
                "brush_size": rng.randint(46, 60),
                "shuffle_colors": True,
            }
        jobs.append(
            {
                "idx": idx + 1,
                "font": font_name,
                "font_slug": font_slug,
                "preset": preset_idx,
                "preset_slug": preset_slug,
                "speed": args.speed,
                "mode": args.mode,
                "batch_size": args.batch_size,
                "num_start": args.num_start,
                "num_end": args.num_end,
                "single_after": args.single_after,
                "seed": args.seed + idx,
                "output": str(out_path),
                "force": args.force,
                **cfg,
            }
        )

    total = len(jobs)
    print(
        f"Starting diversified batch generation: {total} videos "
        f"({args.speed}x speed, A-Z, 1920x1080) using {args.workers} workers -> {out_dir}"
    )
    t_start = time.monotonic()
    results = []

    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(run_one_job, j): j for j in jobs}
        done_count = 0
        for fut in as_completed(futures):
            res = fut.result()
            results.append(res)
            done_count += 1
            if res["status"] == "failed":
                print(f"[{done_count}/{total}] FAILED {res['font']} x {res['preset_slug']}: {res.get('error')}", flush=True)
            else:
                print(
                    f"[{done_count}/{total}] {res['status'].upper()} {Path(res['output']).name} "
                    f"[{res['bg_theme']}/{res['bg_pattern']}, {res['border']}, {res['voice']}] "
                    f"({res['size_mb']} MB, {res['elapsed_s']}s)",
                    flush=True,
                )

    results.sort(key=lambda r: r["idx"])
    manifest_path = out_dir / "batch_manifest.json"
    manifest_path.write_text(json.dumps(results, indent=2), encoding="utf-8")

    failed = [r for r in results if r["status"] == "failed"]
    elapsed_min = (time.monotonic() - t_start) / 60.0
    print(f"\nBatch finished in {elapsed_min:.1f} min: {total - len(failed)}/{total} succeeded, {len(failed)} failed.")
    print(f"Manifest saved to: {manifest_path}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
