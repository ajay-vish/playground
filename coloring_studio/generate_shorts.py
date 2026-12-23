#!/usr/bin/env python3
"""
Batch generator for 15-30 second vertical YouTube Shorts (9:16, 1080x1920)
from ABC & 123 Coloring Studio v4 with cozy loudness-normalized & ducked BGM
from the /music folder so the spelling voice always stays crystal clear.
"""

from __future__ import annotations

import argparse
import json
import random
import re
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
    DEFAULT_MUSIC_DIR,
    EDGE_VOICES,
    get_audio_duration_s,
    list_music_tracks,
    record_coloring_video,
)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

ALPHABET = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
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
DEFAULT_SHORTS_DIR = Path(__file__).resolve().parent.parent / "videos" / "shorts"


def probe_short(mp4_path: Path) -> tuple[bool, float]:
    if not mp4_path.exists() or mp4_path.stat().st_size < 150_000:
        return False, 0.0
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    res = subprocess.run([ff, "-v", "error", "-i", str(mp4_path), "-f", "null", "-"], capture_output=True, text=True)
    probe = subprocess.run([ff, "-i", str(mp4_path)], capture_output=True, text=True)
    has_video = "Video: h264" in probe.stderr and "1080x1920" in probe.stderr
    has_audio = "Audio: aac" in probe.stderr
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", probe.stderr)
    dur = (int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))) if m else 0.0
    return (res.returncode == 0 and has_video and has_audio), round(dur, 2)


def build_chunks(
    mode: str,
    chunk_size: int,
    num_start: int,
    num_end: int,
    items_override: str | None = None,
) -> list[tuple[str, list[str]]]:
    if items_override:
        tokens = [t.strip().upper() for t in items_override.split(",") if t.strip()]
        if not tokens:
            raise ValueError("--items produced an empty list.")
        return [("custom", tokens[i : i + chunk_size]) for i in range(0, len(tokens), chunk_size)]

    chunks: list[tuple[str, list[str]]] = []
    if mode in ("ABC", "both"):
        for i in range(0, len(ALPHABET), chunk_size):
            grp = ALPHABET[i : i + chunk_size]
            if grp:
                chunks.append(("ABC", grp))
    if mode in ("123", "both"):
        nums = [str(n) for n in range(num_start, num_end + 1)]
        for i in range(0, len(nums), chunk_size):
            grp = nums[i : i + chunk_size]
            if grp:
                chunks.append(("123", grp))
    return chunks


def run_one_short(job: dict) -> dict:
    out_path = Path(job["output"])
    t0 = time.monotonic()

    if not job["force"]:
        ok, dur = probe_short(out_path)
        if ok:
            return {
                **job,
                "status": "skipped_existing",
                "duration_s": dur,
                "elapsed_s": round(time.monotonic() - t0, 1),
                "size_mb": round(out_path.stat().st_size / (1024 * 1024), 2),
            }

    last_err = ""
    for attempt in (1, 2):
        try:
            record_coloring_video(
                html_path=DEFAULT_HTML,
                output_path=out_path,
                mode="ABC" if job["mode"] == "custom" else job["mode"],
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
                items=job["items"],
                announce_color=job["announce_color"],
                bgm=job["bgm"],
                bgm_dir=Path(job["bgm_dir"]),
                bgm_volume_db=job["bgm_volume_db"],
                bgm_ducking=job["bgm_ducking"],
                bgm_offset_s=job["bgm_offset_s"],
                width=1080,
                height=1920,
                fps=30,
                ffmpeg_threads=2,
            )
            ok, dur = probe_short(out_path)
            if not ok:
                raise RuntimeError("Encoded Short MP4 failed FFmpeg stream validation.")
            sidecar_path = out_path.with_suffix(".sidecar.json")
            sidecar_meta = {}
            if sidecar_path.exists():
                try:
                    sc = json.loads(sidecar_path.read_text(encoding="utf-8"))
                    sidecar_meta = {
                        "sidecar_json": str(sidecar_path),
                        "actual_duration_s": sc.get("durationSec"),
                        "actual_range": (sc.get("range") or {}).get("label"),
                        "chapters": sc.get("chapters", []),
                    }
                except Exception:
                    sidecar_meta = {"sidecar_json": str(sidecar_path)}
            return {
                **job,
                **sidecar_meta,
                "status": "ok",
                "attempt": attempt,
                "duration_s": dur,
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
    parser = argparse.ArgumentParser(
        description="Generate 15-30s vertical YouTube Shorts (1080x1920) with cozy BGM from /music."
    )
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_SHORTS_DIR)
    parser.add_argument("--mode", choices=["ABC", "123", "both"], default="ABC")
    parser.add_argument("--items", default=None, help="Optional comma-separated items override (e.g. A,B,C,D,E,F)")
    parser.add_argument("--chunk-size", type=int, default=2, help="Items per Short (default: 2 -> ~20-26s, 15-30s YT Shorts sweet spot)")
    parser.add_argument("--batch-size", type=int, default=1, help="Items shown per screen (1=big single letter, 3=vertical stack)")
    parser.add_argument("--speed", type=int, default=3, choices=[1, 2, 3, 4, 5], help="Auto brush speed (default: 3)")
    parser.add_argument("--num-start", type=int, default=1)
    parser.add_argument("--num-end", type=int, default=10)
    parser.add_argument("--count", type=int, default=None, help="Optional max number of Shorts to generate")
    parser.add_argument("--shuffle", action="store_true", help="Shuffle chunk order before applying --count (random mix)")
    parser.add_argument("--workers", type=int, default=2, help="Parallel worker processes (default: 2)")
    parser.add_argument("--bgm-dir", type=Path, default=DEFAULT_MUSIC_DIR, help="Music folder (default: music/)")
    parser.add_argument("--bgm-volume-db", type=float, default=-19.0, help="BGM level relative to normalized voice in dB (default: -19.0)")
    parser.add_argument("--no-bgm-ducking", action="store_true", help="Disable gentle voice-triggered BGM ducking")
    parser.add_argument("--no-bgm", action="store_true", help="Disable background music")
    parser.add_argument(
        "--announce-color",
        choices=["mixed", "on", "off"],
        default="mixed",
        help="Speak '<Color> color' before each item: mixed (some on, some off), on, or off (default: mixed)",
    )
    parser.add_argument("--min-duration", type=float, default=None, help="Expected min duration in seconds for console check")
    parser.add_argument("--max-duration", type=float, default=None, help="Expected max duration in seconds for console check")
    parser.add_argument("--seed", type=int, default=20261219)
    parser.add_argument("--force", action="store_true", help="Re-render even if valid Short MP4 already exists")
    args = parser.parse_args()

    out_dir = args.output_dir.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    bgm_dir = args.bgm_dir.resolve()
    tracks = [] if args.no_bgm else list_music_tracks(bgm_dir)
    if not args.no_bgm and not tracks:
        print(f"[warn] No audio tracks found in {bgm_dir}; Shorts will render without BGM.", file=sys.stderr)

    ff = imageio_ffmpeg.get_ffmpeg_exe()
    track_durs = {t: get_audio_duration_s(ff, t) for t in tracks}

    chunks = build_chunks(
        mode=args.mode,
        chunk_size=max(1, args.chunk_size),
        num_start=args.num_start,
        num_end=args.num_end,
        items_override=args.items,
    )
    rng = random.Random(args.seed)
    if args.shuffle:
        rng.shuffle(chunks)
    if args.count is not None:
        chunks = chunks[: max(1, args.count)]

    themes_pool = BG_THEME_IDS[:]
    patterns_pool = [p for p in BG_PATTERN_IDS if p != "none"] + ["none"]
    voices_pool = EDGE_VOICES[:]
    borders_pool = BORDER_STYLES[:]
    fonts_pool = FONTS[:]
    presets_pool = PRESETS[:]
    tracks_pool = tracks[:]
    for pool in (themes_pool, patterns_pool, voices_pool, borders_pool, fonts_pool, presets_pool, tracks_pool):
        rng.shuffle(pool)

    color_flags = [True, False]
    rng.shuffle(color_flags)

    jobs: list[dict] = []
    for idx, (chunk_mode, grp) in enumerate(chunks):
        font_name, font_slug = fonts_pool[idx % len(fonts_pool)]
        preset_idx, preset_slug = presets_pool[idx % len(presets_pool)]
        label = f"{grp[0]}-{grp[-1]}" if len(grp) > 1 else grp[0]
        mode_slug = "custom" if chunk_mode == "custom" else chunk_mode.lower()
        out_path = out_dir / f"{idx + 1:02d}_{mode_slug}_{label}__{font_slug}__{preset_slug}_9x16.mp4"

        if args.announce_color == "on":
            announce_color = True
        elif args.announce_color == "off":
            announce_color = False
        else:
            announce_color = color_flags[idx % len(color_flags)]

        chosen_track = tracks_pool[idx % len(tracks_pool)] if tracks_pool else None
        bgm_offset_s = 0.0
        if chosen_track is not None:
            td = track_durs.get(chosen_track, 0.0)
            if td > 45.0:
                bgm_offset_s = round(rng.uniform(0.0, td - 38.0), 2)

        jobs.append(
            {
                "idx": idx + 1,
                "mode": chunk_mode,
                "items": grp,
                "batch_size": max(1, min(args.batch_size, len(grp))),
                "speed": args.speed,
                "font": font_name,
                "font_slug": font_slug,
                "preset": preset_idx,
                "preset_slug": preset_slug,
                "bg_theme": themes_pool[idx % len(themes_pool)],
                "bg_pattern": patterns_pool[idx % len(patterns_pool)],
                "border": borders_pool[idx % len(borders_pool)],
                "voice": voices_pool[idx % len(voices_pool)],
                "edge_rate_pct": rng.randint(-12, -6),
                "brush_size": rng.randint(48, 60),
                "shuffle_colors": True,
                "announce_color": announce_color,
                "bgm": str(chosen_track) if chosen_track else None,
                "bgm_name": chosen_track.name if chosen_track else None,
                "bgm_dir": str(bgm_dir),
                "bgm_volume_db": args.bgm_volume_db,
                "bgm_ducking": not args.no_bgm_ducking,
                "bgm_offset_s": bgm_offset_s,
                "seed": args.seed + idx,
                "output": str(out_path),
                "force": args.force,
            }
        )

    total = len(jobs)
    print(
        f"Starting YouTube Shorts batch: {total} videos "
        f"(1080x1920 9:16, chunk={args.chunk_size}, batch={args.batch_size}, speed={args.speed}x, "
        f"bgm={args.bgm_volume_db:+.1f}dB{' ducked' if not args.no_bgm_ducking else ''}) -> {out_dir}"
    )
    t_start = time.monotonic()
    results: list[dict] = []

    min_dur_check = args.min_duration if args.min_duration is not None else (45.0 if args.chunk_size >= 5 else 14.5)
    max_dur_check = args.max_duration if args.max_duration is not None else (62.0 if args.chunk_size >= 5 else 31.0)
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(run_one_short, j): j for j in jobs}
        done_count = 0
        for fut in as_completed(futures):
            res = fut.result()
            results.append(res)
            done_count += 1
            if res["status"] == "failed":
                print(f"[{done_count}/{total}] FAILED {res['items']}: {res.get('error')}", flush=True)
            else:
                dur = res.get("duration_s", 0.0)
                flag = "" if min_dur_check <= dur <= max_dur_check else " [check duration]"
                print(
                    f"[{done_count}/{total}] {res['status'].upper()} {Path(res['output']).name} "
                    f"({dur:.1f}s{flag}, {res['size_mb']} MB | color_voice={'on' if res['announce_color'] else 'off'}, "
                    f"bgm={res['bgm_name']}, voice={res['voice']})",
                    flush=True,
                )

    results.sort(key=lambda r: r["idx"])
    manifest_path = out_dir / "shorts_manifest.json"
    manifest_path.write_text(json.dumps(results, indent=2), encoding="utf-8")

    failed = [r for r in results if r["status"] == "failed"]
    elapsed_min = (time.monotonic() - t_start) / 60.0
    print(f"\nShorts batch finished in {elapsed_min:.1f} min: {total - len(failed)}/{total} succeeded, {len(failed)} failed.")
    print(f"Manifest saved to: {manifest_path}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
