#!/usr/bin/env python3
"""
WonderKids Studio — Automated HD Video Production House CLI

Generates broadcast-ready H.264/AAC MP4 videos (16:9 1920x1080 or 9:16 1080x1920),
companion YouTube thumbnails (*_thumb.png), and SEO upload packs (*_seo.txt)
directly from ANY .json or .csv file!

Examples:
  python produce_videos.py --input data/fruits.json --template showcase --aspect 16:9
  python produce_videos.py --input data/herbivores.json --template quiz --aspect 16:9
  python produce_videos.py --input data/animals.json --template sort --aspect 16:9
  python produce_videos.py --input data/carnivores.json --template shorts --aspect 9:16
  python produce_videos.py --input data/sample_pack.csv --title "Bonus Friends" --limit 4
  python produce_videos.py --sync-js
  python produce_videos.py --batch
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import csv
import json
import random
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import wave
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
OUTPUT_DIR = ROOT_DIR / "output"
HTML_FILE = ROOT_DIR / "index.html"
MUSIC_DIR = ROOT_DIR.parent / "music"
AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"}

EDGE_VOICES = [
    "en-US-AnaNeural",
    "en-US-AriaNeural",
    "en-US-JennyNeural",
    "en-US-AvaNeural",
    "en-GB-LibbyNeural",
    "en-GB-SoniaNeural",
]

THEMES = ["orchard", "jungle", "savanna", "sky", "meadow", "ocean", "arctic", "night"]

HEADER_MAP = {
    "name": "name", "title": "name", "label": "name", "word": "name", "animal": "name", "fruit": "name",
    "image_url": "image_url", "image": "image_url", "img": "image_url", "url": "image_url", "photo": "image_url", "picture": "image_url", "src": "image_url",
    "emoji": "emoji", "icon": "emoji",
    "category": "category", "group": "category", "type": "category",
    "diet": "diet", "food_type": "diet", "eats_type": "diet",
    "sound": "sound", "sfx": "sound", "noise": "sound",
    "food": "food", "eats": "food", "taste": "food",
    "habitat": "habitat", "home": "habitat", "place": "habitat",
    "color": "color", "accent": "color",
    "fact": "fact", "fun_fact": "fact", "description": "fact", "note": "fact",
    "narration": "narration", "script": "narration", "voiceover": "narration",
}


def sync_packs_js() -> Path:
    """Rebuild data/packs.js from data/*.json so the web app works offline via file://."""
    preferred = ["fruits", "herbivores", "carnivores", "animals", "omnivores", "vegetables"]
    json_files = {p.stem: p for p in DATA_DIR.glob("*.json")}
    ordered = [json_files.pop(k) for k in preferred if k in json_files]
    ordered.extend(sorted(json_files.values(), key=lambda p: p.name))
    packs = [json.loads(p.read_text(encoding="utf-8")) for p in ordered]
    out_path = DATA_DIR / "packs.js"
    js = "// Auto-generated from data/*.json by produce_videos.py --sync-js\n"
    js += "window.DEFAULT_PACKS = " + json.dumps(packs, ensure_ascii=False, indent=2) + ";\n"
    out_path.write_text(js, encoding="utf-8")
    print(f"Synced {out_path.name} with {len(packs)} packs.")
    return out_path


def load_pack_file(path: Path, title_override: str | None = None, limit: int | None = None) -> dict:
    if not path.exists():
        raise FileNotFoundError(f"Pack file not found: {path}")

    suffix = path.suffix.lower()
    if suffix == ".json":
        raw = json.loads(path.read_text(encoding="utf-8-sig"))
        if isinstance(raw, list):
            pack = {
                "id": path.stem,
                "title": path.stem.replace("_", " ").replace("-", " ").title(),
                "subtitle": "Kids Learning Show",
                "badge": path.stem.upper()[:14],
                "theme": "orchard",
                "accentColor": "#f43f5e",
                "items": raw,
            }
        elif isinstance(raw, dict) and isinstance(raw.get("items"), list):
            pack = dict(raw)
            pack.setdefault("id", path.stem)
            pack.setdefault("title", path.stem.replace("_", " ").title())
        else:
            raise ValueError("JSON must be an array of items or an object containing an 'items' list.")
    elif suffix == ".csv":
        text = path.read_text(encoding="utf-8-sig")
        sample = text.splitlines()[0] if text.splitlines() else ""
        delim = "\t" if sample.count("\t") > sample.count(",") else (";" if sample.count(";") > sample.count(",") else ",")
        reader = csv.DictReader(text.splitlines(), delimiter=delim)
        items = []
        for row in reader:
            item = {}
            for k, v in row.items():
                if not k:
                    continue
                mapped = HEADER_MAP.get(k.strip().lower().replace(" ", "_"), k.strip().lower())
                val = (v or "").strip()
                if val:
                    item[mapped] = val
            if item.get("name") or item.get("image_url"):
                item.setdefault("name", f"Item {len(items) + 1}")
                items.append(item)
        nice_title = path.stem.replace("_", " ").replace("-", " ").title()
        pack = {
            "id": path.stem,
            "title": nice_title,
            "subtitle": "Learn & Explore Together!",
            "badge": nice_title.upper()[:14],
            "theme": "orchard",
            "accentColor": "#10b981",
            "items": items,
        }
    else:
        raise ValueError(f"Unsupported input format '{suffix}'. Use .json or .csv")

    if title_override:
        pack["title"] = title_override
        pack["badge"] = title_override.upper()[:14]

    if limit and limit > 0:
        pack["items"] = pack["items"][:limit]

    if not pack["items"]:
        raise ValueError(f"No items found in {path}")

    return pack


def generate_seo_file(pack: dict, template: str, aspect: str, out_txt: Path) -> None:
    names = [str(it.get("name", "")).strip() for it in pack["items"] if it.get("name")]
    tpl_label = {
        "showcase": "Learn & Spell",
        "quiz": "Guess Who Quiz Game",
        "sort": "Herbivore vs Carnivore Game",
        "spell": "Spelling Flashcards",
        "shorts": "Quick Kids Short",
        "grid": "Fun Parade",
    }.get(template, "Learning Video")

    shorts_tag = " #Shorts" if aspect == "9:16" else ""
    title = f"{pack['title']} | {tpl_label} for Kids{shorts_tag}"
    lines = [
        f"TITLE:\n{title}\n",
        "DESCRIPTION:",
        f"Welcome to WonderKids Studio! In this fun {tpl_label.lower()} video, kids learn all about {pack['title']}:",
        ", ".join(names) + ".",
        "",
        "Perfect for toddlers, preschoolers, kindergarten, and curious young learners!",
        "Subscribe for more colorful learning videos featuring fruits, vegetables, herbivorous animals, and carnivorous animals.",
        "",
        "ITEMS FEATURED:",
    ]
    for i, it in enumerate(pack["items"], 1):
        extra = []
        if it.get("diet"):
            extra.append(it["diet"].title())
        if it.get("fact"):
            extra.append(it["fact"])
        suffix = f" — {' | '.join(extra)}" if extra else ""
        lines.append(f"{i}. {it.get('name', 'Item')}{suffix}")

    tags = [
        "kids learning", "educational video for kids", "toddler learning",
        "preschool", "wonderkids studio", pack["title"].lower(),
        template, "fruits for kids", "animals for kids",
        "herbivorous animals", "carnivorous animals",
    ]
    lines.extend(["", "TAGS:", ", ".join(dict.fromkeys(tags)), "", "HASHTAGS:", "#KidsLearning #EducationalVideos #ToddlerLearning #Preschool" + (" #Shorts" if aspect == "9:16" else "")])
    out_txt.write_text("\n".join(lines), encoding="utf-8")


@dataclass
class SpeechClip:
    seq: int
    text: str
    wav_path: Path
    duration_s: float
    start_ts: float


def synth_edge_tts_to_wav(text: str, voice: str, rate_pct: int, wav_path: Path, ffmpeg_exe: str) -> float:
    import edge_tts

    mp3_path = wav_path.with_suffix(".mp3")
    rate_str = f"+{rate_pct}%" if rate_pct >= 0 else f"{rate_pct}%"

    async def _run() -> None:
        comm = edge_tts.Communicate(text=text, voice=voice, rate=rate_str)
        await comm.save(str(mp3_path))

    asyncio.run(_run())
    subprocess.run(
        [
            ffmpeg_exe, "-y", "-v", "error", "-i", str(mp3_path),
            "-af", "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.08,areverse",
            "-ac", "1", "-ar", "24000", "-sample_fmt", "s16", str(wav_path),
        ],
        check=True,
    )
    mp3_path.unlink(missing_ok=True)
    with wave.open(str(wav_path), "rb") as wf:
        return wf.getnframes() / float(wf.getframerate())


def synth_sapi_to_wav(text: str, wav_path: Path, ffmpeg_exe: str) -> float:
    raw_wav = wav_path.with_suffix(".raw.wav")
    safe_txt = text.replace('"', ' ').replace("'", "’")
    ps = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        f"$s.SetOutputToWaveFile('{str(raw_wav)}'); "
        f"$s.Speak('{safe_txt}'); "
        "$s.SetOutputToNull()"
    )
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True, capture_output=True)
    subprocess.run(
        [ffmpeg_exe, "-y", "-v", "error", "-i", str(raw_wav), "-ac", "1", "-ar", "24000", "-sample_fmt", "s16", str(wav_path)],
        check=True,
    )
    raw_wav.unlink(missing_ok=True)
    with wave.open(str(wav_path), "rb") as wf:
        return wf.getnframes() / float(wf.getframerate())


def build_voice_track(clips: list[SpeechClip], total_duration_s: float, out_wav: Path) -> None:
    sr = 24000
    total_samples = max(1, int((total_duration_s + 0.5) * sr))

    import array
    buf = array.array("h", [0] * total_samples)
    for clip in clips:
        if not clip.wav_path.exists():
            continue
        start_idx = max(0, int(clip.start_ts * sr))
        with wave.open(str(clip.wav_path), "rb") as wf:
            frames = wf.readframes(wf.getnframes())
        samples = array.array("h")
        samples.frombytes(frames)
        for i, val in enumerate(samples):
            pos = start_idx + i
            if pos >= total_samples:
                break
            merged = buf[pos] + val
            if merged > 32767:
                merged = 32767
            elif merged < -32768:
                merged = -32768
            buf[pos] = merged

    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(buf.tobytes())


def synth_in_worker_thread(
    executor: ThreadPoolExecutor,
    text: str,
    voice: str,
    rate_pct: int,
    wav_path: Path,
    ffmpeg_exe: str,
) -> tuple[float, str]:
    """Run Edge TTS inside a clean worker thread so it never collides with Playwright's event loop."""

    def _job() -> tuple[float, str]:
        try:
            dur = synth_edge_tts_to_wav(text, voice, rate_pct, wav_path, ffmpeg_exe)
            return dur, "edge"
        except Exception as edge_exc:
            print(f"  [Edge TTS failed for '{text[:32]}': {edge_exc} — falling back to SAPI]")
            dur = synth_sapi_to_wav(text, wav_path, ffmpeg_exe)
            return dur, "sapi"

    return executor.submit(_job).result()


def pick_music_track(explicit: str | None = None, seed: int | None = None) -> Path | None:
    if explicit:
        p = Path(explicit)
        return p if p.exists() else None
    if not MUSIC_DIR.exists():
        return None
    tracks = sorted([p for p in MUSIC_DIR.iterdir() if p.suffix.lower() in AUDIO_EXTS])
    if not tracks:
        return None
    rng = random.Random(seed)
    return rng.choice(tracks)


def record_video(
    pack: dict,
    output_mp4: Path,
    template: str = "showcase",
    aspect: str = "16:9",
    theme: str = "",
    speed: float = 1.0,
    voice: str = "en-US-AnaNeural",
    edge_rate_pct: int = 0,
    spell: bool = True,
    facts: bool = True,
    music: str | None = None,
    music_volume: float = 0.14,
    fps: int = 30,
    seed: int | None = None,
    channel_name: str = "WonderKids Studio",
) -> dict:
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    width, height = (1080, 1920) if aspect == "9:16" else (1920, 1080)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    thumb_path = output_mp4.with_name(f"{output_mp4.stem}_thumb.png")
    seo_path = output_mp4.with_name(f"{output_mp4.stem}_seo.txt")

    generate_seo_file(pack, template, aspect, seo_path)
    music_path = pick_music_track(music, seed=seed)

    tmp_dir = Path(tempfile.mkdtemp(prefix="wk_studio_"))
    frames_dir = tmp_dir / "frames"
    audio_dir = tmp_dir / "audio"
    frames_dir.mkdir()
    audio_dir.mkdir()

    clips: list[SpeechClip] = []
    tts_cache: dict[str, tuple[Path, float]] = {}
    frames: list[tuple[float, Path]] = []
    frame_lock = threading.Lock()
    speech_lock = threading.Lock()
    tts_executor = ThreadPoolExecutor(max_workers=1)
    record_t0 = time.monotonic()
    first_frame_ts: float | None = None
    seq_counter = 0

    try:
        with sync_playwright() as p:
            launch_args = [
                "--autoplay-policy=no-user-gesture-required",
                "--disable-blink-features=AutomationControlled",
                "--use-gl=angle",
                "--use-angle=swiftshader-webgl",
            ]
            browser = None
            for ch in ("msedge", "chrome", None):
                try:
                    kwargs = {"headless": True, "args": launch_args}
                    if ch:
                        kwargs["channel"] = ch
                    browser = p.chromium.launch(**kwargs)
                    break
                except Exception:
                    continue
            if browser is None:
                raise RuntimeError("Could not launch Edge, Chrome, or Playwright Chromium.")
            context = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1)
            page = context.new_page()

            def handle_speak(source, text: str, rate: float = 1.0):
                nonlocal seq_counter
                clean = re.sub(r"\s+", " ", str(text or "")).strip()
                if not clean:
                    return 0.05
                with speech_lock:
                    seq_counter += 1
                    seq = seq_counter
                cache_key = clean.lower()
                cached = tts_cache.get(cache_key)
                if cached and cached[0].exists():
                    wav_path, dur = cached
                else:
                    wav_path = audio_dir / f"utt_{seq:04d}.wav"
                    try:
                        dur, engine = synth_in_worker_thread(
                            tts_executor, clean, voice, edge_rate_pct, wav_path, ffmpeg_exe
                        )
                        if wav_path.exists() and dur > 0:
                            tts_cache[cache_key] = (wav_path, dur)
                        if seq <= 3:
                            print(f"  [TTS {engine}] '{clean[:45]}' -> {dur:.2f}s")
                    except Exception as exc:
                        print(f"  [TTS ERROR for '{clean[:32]}': {exc}]")
                        dur = max(0.45, len(clean) * 0.055)
                # Record start timestamp right when returning to JS so audio & visuals stay tightly synced!
                rel_start = time.monotonic() - (first_frame_ts if first_frame_ts is not None else record_t0)
                if wav_path.exists():
                    with speech_lock:
                        clips.append(SpeechClip(seq=seq, text=clean, wav_path=wav_path, duration_s=dur, start_ts=max(0.0, rel_start)))
                return round(dur, 3)

            page.expose_binding("__WK_SPEAK__", handle_speak)
            page.add_init_script(
                """
                (() => {
                  class FakeUtterance {
                    constructor(text = '') {
                      this.text = String(text);
                      this.lang = 'en-US';
                      this.rate = 1;
                      this.pitch = 1;
                      this.volume = 1;
                      this.voice = null;
                      this.onend = null;
                      this.onerror = null;
                      this.onstart = null;
                    }
                  }
                  const fakeSynth = {
                    speaking: false,
                    pending: false,
                    paused: false,
                    onvoiceschanged: null,
                    getVoices() { return []; },
                    cancel() { this.speaking = false; },
                    pause() {},
                    resume() {},
                    speak(utter) {
                      const txt = (utter && utter.text) || '';
                      this.speaking = true;
                      if (utter && typeof utter.onstart === 'function') utter.onstart();
                      window.__WK_SPEAK__(txt, utter ? utter.rate : 1)
                        .then((durSec) => {
                          const waitMs = Math.max(120, (durSec || 0.25) * 1000);
                          setTimeout(() => {
                            this.speaking = false;
                            if (utter && typeof utter.onend === 'function') utter.onend();
                          }, waitMs);
                        })
                        .catch(() => {
                          this.speaking = false;
                          if (utter && typeof utter.onend === 'function') utter.onend();
                        });
                    }
                  };
                  try { window.SpeechSynthesisUtterance = FakeUtterance; } catch (e) {}
                  try { Object.defineProperty(window, 'speechSynthesis', { value: fakeSynth, configurable: true }); } catch (e) {}
                  if (window.speechSynthesis && window.speechSynthesis !== fakeSynth) {
                    window.speechSynthesis.getVoices = fakeSynth.getVoices;
                    window.speechSynthesis.cancel = fakeSynth.cancel.bind(fakeSynth);
                    window.speechSynthesis.speak = fakeSynth.speak.bind(fakeSynth);
                  }
                })();
                """
            )

            page.goto(HTML_FILE.resolve().as_uri(), wait_until="domcontentloaded", timeout=30000)
            page.wait_for_function("() => !!window.WONDERKIDS_STUDIO", timeout=15000)

            page.evaluate(
                """({pack, opts}) => {
                    window.WONDERKIDS_STUDIO.loadPack(pack);
                    window.WONDERKIDS_STUDIO.configure(opts);
                }""",
                {
                    "pack": pack,
                    "opts": {
                        "template": template,
                        "aspect": aspect,
                        "theme": theme,
                        "speed": speed,
                        "spell": spell,
                        "facts": facts,
                        "sfxOn": False,
                        "voiceOn": True,
                        "cleanStage": True,
                        "channelName": channel_name,
                    },
                },
            )

            # Wait briefly for hero images & fonts to load
            page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
            page.wait_for_timeout(1400)

            # Snap crisp thumbnail first!
            page.evaluate("() => window.WONDERKIDS_STUDIO.renderThumbnail()")
            page.wait_for_timeout(600)
            page.screenshot(path=str(thumb_path))
            print(f"Saved thumbnail -> {thumb_path.name}")

            # Reset to intro slide for video capture
            page.evaluate(
                """(opts) => {
                    window.WONDERKIDS_STUDIO.configure(opts);
                }""",
                {"template": template, "aspect": aspect, "theme": theme, "speed": speed, "spell": spell, "facts": facts, "sfxOn": False, "voiceOn": True, "cleanStage": True, "channelName": channel_name},
            )
            page.wait_for_timeout(450)

            cdp = context.new_cdp_session(page)
            frame_count = 0

            def on_frame(event):
                nonlocal first_frame_ts, frame_count
                data = event.get("data")
                sid = event.get("sessionId")
                now = time.monotonic()
                if first_frame_ts is None:
                    first_frame_ts = now
                if data:
                    frame_count += 1
                    fpath = frames_dir / f"f_{frame_count:06d}.jpg"
                    fpath.write_bytes(base64.b64decode(data))
                    with frame_lock:
                        frames.append((now - first_frame_ts, fpath))
                try:
                    cdp.send("Page.screencastFrameAck", {"sessionId": sid})
                except Exception:
                    pass

            cdp.on("Page.screencastFrame", on_frame)
            cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 90, "maxWidth": width, "maxHeight": height, "everyNthFrame": 1})

            record_t0 = time.monotonic()
            page.evaluate("() => window.WONDERKIDS_STUDIO.playShow()")
            print(f"Recording '{pack['title']}' [{template}, {aspect}, {width}x{height}, voice={voice}] ...")

            # Poll completion generously (up to 15 min)
            deadline = time.monotonic() + 900
            last_idx = -1
            while time.monotonic() < deadline:
                st = page.evaluate("() => window.WONDERKIDS_STUDIO.getState()")
                if st["slideIndex"] != last_idx:
                    last_idx = st["slideIndex"]
                    print(f"  Slide {st['slideIndex'] + 1}/{st['slideCount']}...")
                if st.get("isFinished"):
                    break
                page.wait_for_timeout(400)

            page.wait_for_timeout(900)
            cdp.send("Page.stopScreencast")
            total_dur = max(2.0, (time.monotonic() - (first_frame_ts or record_t0)))
            browser.close()

        if not frames:
            raise RuntimeError("No screencast frames were captured.")

        # Build FFmpeg concat file respecting exact real-time timestamps
        concat_path = tmp_dir / "frames.txt"
        lines = []
        for i, (ts, fpath) in enumerate(frames):
            dur = (frames[i + 1][0] - ts) if i + 1 < len(frames) else max(0.05, total_dur - ts)
            dur = max(0.016, min(dur, 10.0))
            escaped = str(fpath).replace("\\", "/")
            lines.append(f"file '{escaped}'\nduration {dur:.4f}")
        lines.append(f"file '{str(frames[-1][1]).replace(chr(92), '/')}'")
        concat_path.write_text("\n".join(lines), encoding="utf-8")

        voice_wav = tmp_dir / "voice_mix.wav"
        build_voice_track(clips, total_dur, voice_wav)
        total_speech_s = sum(c.duration_s for c in clips)
        print(f"Voiceover track: {len(clips)} clips ({total_speech_s:.1f}s speech over {total_dur:.1f}s video)")
        if not clips:
            raise RuntimeError("No TTS voiceover clips were generated! Check Edge TTS connectivity or SAPI.")

        # Mux video + loud, crisp voice + gently ducked stereo background music
        cmd = [
            ffmpeg_exe, "-y", "-v", "error",
            "-f", "concat", "-safe", "0", "-i", str(concat_path),
            "-i", str(voice_wav),
        ]
        if music_path and music_path.exists():
            cmd.extend(["-stream_loop", "-1", "-i", str(music_path)])
            filter_complex = (
                f"[1:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=80,volume=1.35[va];"
                f"[2:a]aresample=48000,aformat=channel_layouts=stereo,volume={music_volume:.2f},afade=t=out:st={max(0, total_dur-2):.2f}:d=2[ma];"
                f"[va][ma]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[aout]"
            )
            cmd.extend(["-filter_complex", filter_complex, "-map", "0:v:0", "-map", "[aout]"])
        else:
            filter_complex = "[1:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=80,volume=1.35,alimiter=limit=0.95[aout]"
            cmd.extend(["-filter_complex", filter_complex, "-map", "0:v:0", "-map", "[aout]"])

        cmd.extend([
            "-vsync", "cfr", "-r", str(fps),
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
            "-shortest", "-movflags", "+faststart",
            str(output_mp4),
        ])
        print("Muxing H.264/AAC MP4 with FFmpeg...")
        subprocess.run(cmd, check=True)
        size_mb = output_mp4.stat().st_size / (1024 * 1024)
        print(f"DONE! Video: {output_mp4} ({size_mb:.2f} MB, {total_dur:.1f}s)")
        return {
            "video": str(output_mp4),
            "thumbnail": str(thumb_path),
            "seo": str(seo_path),
            "duration_s": round(total_dur, 1),
            "size_mb": round(size_mb, 2),
        }
    finally:
        tts_executor.shutdown(wait=False)
        shutil.rmtree(tmp_dir, ignore_errors=True)


def run_batch(args) -> None:
    jobs = [
        ("fruits.json", "showcase", "16:9", "orchard"),
        ("herbivores.json", "showcase", "16:9", "jungle"),
        ("carnivores.json", "showcase", "16:9", "savanna"),
        ("animals.json", "sort", "16:9", "sky"),
        ("carnivores.json", "quiz", "16:9", "night"),
        ("fruits.json", "shorts", "9:16", "orchard"),
        ("herbivores.json", "shorts", "9:16", "jungle"),
        ("vegetables.json", "spell", "16:9", "meadow"),
    ]
    print(f"Batch producing {len(jobs)} WonderKids shows...")
    for i, (fname, tpl, asp, thm) in enumerate(jobs):
        pack = load_pack_file(DATA_DIR / fname, limit=args.limit)
        voice = EDGE_VOICES[i % len(EDGE_VOICES)]
        safe_asp = asp.replace(":", "x")
        out_mp4 = OUTPUT_DIR / f"{pack['id']}_{tpl}_{safe_asp}.mp4"
        record_video(
            pack=pack,
            output_mp4=out_mp4,
            template=tpl,
            aspect=asp,
            theme=thm,
            speed=args.speed,
            voice=voice,
            spell=not args.no_spell,
            facts=not args.no_facts,
            music=args.music,
            seed=i + 42,
            channel_name=args.channel,
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="WonderKids Studio Automated HD Video Production House")
    parser.add_argument("--input", "-i", type=str, help="Path to JSON or CSV pack file")
    parser.add_argument("--output", "-o", type=str, help="Output MP4 path (optional)")
    parser.add_argument("--template", "-t", choices=["showcase", "quiz", "sort", "spell", "shorts", "grid"], default="showcase")
    parser.add_argument("--aspect", "-a", choices=["16:9", "9:16"], default="16:9")
    parser.add_argument("--theme", choices=[""] + THEMES, default="")
    parser.add_argument("--title", type=str, default=None, help="Override show title")
    parser.add_argument("--channel", type=str, default="WonderKids Studio")
    parser.add_argument("--voice", type=str, default="en-US-AnaNeural")
    parser.add_argument("--edge-rate", type=int, default=0, help="Edge TTS speed percent (e.g. -5 or +10)")
    parser.add_argument("--speed", type=float, default=1.0, help="Show pacing multiplier")
    parser.add_argument("--music", type=str, default=None, help="Explicit background music file path")
    parser.add_argument("--music-volume", type=float, default=0.10)
    parser.add_argument("--limit", type=int, default=None, help="Render only first N items (great for fast tests!)")
    parser.add_argument("--no-spell", action="store_true")
    parser.add_argument("--no-facts", action="store_true")
    parser.add_argument("--sync-js", action="store_true", help="Rebuild data/packs.js from data/*.json")
    parser.add_argument("--batch", action="store_true", help="Produce a curated multi-video season")
    args = parser.parse_args()

    if args.sync_js:
        sync_packs_js()
        if not args.input and not args.batch:
            return

    if args.batch:
        run_batch(args)
        return

    if not args.input:
        parser.error("Provide --input <file.json|file.csv>, or --batch, or --sync-js")

    pack = load_pack_file(Path(args.input), title_override=args.title, limit=args.limit)
    safe_asp = args.aspect.replace(":", "x")
    out_mp4 = Path(args.output) if args.output else (OUTPUT_DIR / f"{pack['id']}_{args.template}_{safe_asp}.mp4")

    record_video(
        pack=pack,
        output_mp4=out_mp4,
        template=args.template,
        aspect=args.aspect,
        theme=args.theme,
        speed=args.speed,
        voice=args.voice,
        edge_rate_pct=args.edge_rate,
        spell=not args.no_spell,
        facts=not args.no_facts,
        music=args.music,
        music_volume=args.music_volume,
        channel_name=args.channel,
    )


if __name__ == "__main__":
    main()
