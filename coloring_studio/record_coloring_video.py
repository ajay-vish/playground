#!/usr/bin/env python3
"""
Automated 16:9 (1920x1080) Audio + Video Recorder for ABC & 123 Coloring Studio v4.

Opens abc_123_coloring_studio_v4.html in headless Chromium/Edge via Playwright,
captures 1920x1080 frames via CDP Page.startScreencast, intercepts Web Speech API
(window.speechSynthesis) to synthesize crisp Windows SAPI audio WAV clips synced
to the exact screencast epoch timeline, clicks the Auto button, waits for full
completion, and muxes everything into a 16:9 H.264/AAC MP4 via FFmpeg.
"""

from __future__ import annotations

import argparse
import array
import asyncio
import base64
import ctypes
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


DEFAULT_HTML = Path(__file__).resolve().parent / "abc_123_coloring_studio_v4.html"
DEFAULT_OUT_DIR = Path(__file__).resolve().parent.parent / "videos"
DEFAULT_MUSIC_DIR = Path(__file__).resolve().parent.parent / "music"
AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"}


def sanitize_tts_text(text: str) -> str:
    """Central Python-side TTS guardrail mirroring app.js pronunciation rules."""
    clean = re.sub(r"\s+", " ", str(text or "")).strip()
    clean = re.sub(r"\b([a-zA-Z]{2,})\s+\1\b", r"\1", clean, flags=re.IGNORECASE)
    clean = re.sub(r"\bS\s+for\s+Sunday\b", "S for Sun", clean, flags=re.IGNORECASE)
    clean = re.sub(r"\borange\s+color\s+f\s+for\s+apple\b", "A for Apple", clean, flags=re.IGNORECASE)
    clean = re.sub(r"\bf\s+for\s+apple\b", "A for Apple", clean, flags=re.IGNORECASE)
    clean = re.sub(r"\btill\s+color\b", "Teal color", clean, flags=re.IGNORECASE)
    return clean

BG_THEME_IDS = ["sunny", "sky", "berry", "mint", "peach", "lavender", "ocean", "buttercup"]
BG_PATTERN_IDS = ["none", "dots", "grid", "stripes", "stars", "waves", "confetti"]
BORDER_STYLES = ["solid", "dashed", "dotted"]
EDGE_VOICES = [
    "en-US-AnaNeural",
    "en-US-AriaNeural",
    "en-US-JennyNeural",
    "en-US-AvaNeural",
    "en-US-EmmaNeural",
    "en-GB-SoniaNeural",
    "en-GB-LibbyNeural",
    "en-AU-NatashaNeural",
    "en-US-AndrewNeural",
    "en-GB-RyanNeural",
]
SAPI_VOICES = ["Microsoft Zira Desktop", "Microsoft David Desktop"]


@dataclass
class SpeechClip:
    seq: int
    text: str
    wav_path: Path
    duration_s: float
    sample_rate: int
    channels: int
    sampwidth: int
    start_ts: float | None = None
    end_ts: float | None = None


class SapiSynthesizer:
    """Persistent PowerShell System.Speech synthesizer for fast offline WAV generation."""

    def __init__(self, voice: str = "Microsoft Zira Desktop", rate: int = 0) -> None:
        self.voice = voice
        self.rate = max(-10, min(10, int(rate)))
        self._lock = threading.Lock()
        ps_script = f"""
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {{ $synth.SelectVoice("{self.voice.replace('"', '')}") }} catch {{}}
$synth.Rate = {self.rate}
$synth.Volume = 100
while ($null -ne ($line = [Console]::In.ReadLine())) {{
    if ($line -eq "QUIT") {{ break }}
    $parts = $line -split "`t", 2
    if ($parts.Length -eq 2) {{
        $wavPath = $parts[0]
        $text = $parts[1]
        $synth.SetOutputToWaveFile($wavPath)
        $synth.Speak($text)
        $synth.SetOutputToNull()
        Write-Output "OK"
    }}
}}
"""
        self._proc = subprocess.Popen(
            ["powershell", "-NoProfile", "-Command", ps_script],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
        )

    def synthesize(self, text: str, wav_path: Path, ffmpeg_exe: str | None = None) -> tuple[float, int, int, int]:
        clean_text = " ".join(text.replace("\t", " ").splitlines()).strip()
        raw_wav = wav_path.with_suffix(".raw.wav") if ffmpeg_exe else wav_path
        with self._lock:
            assert self._proc.stdin is not None and self._proc.stdout is not None
            self._proc.stdin.write(f"{raw_wav}\t{clean_text}\n")
            self._proc.stdin.flush()
            resp = self._proc.stdout.readline().strip()
            if resp != "OK" or not raw_wav.exists():
                raise RuntimeError(f"SAPI synthesis failed for {clean_text!r}: {resp!r}")
        if ffmpeg_exe:
            subprocess.run(
                [ffmpeg_exe, "-y", "-i", str(raw_wav), "-ar", "24000", "-ac", "1", "-sample_fmt", "s16", str(wav_path)],
                check=True,
                capture_output=True,
            )
            raw_wav.unlink(missing_ok=True)
        with wave.open(str(wav_path), "rb") as wf:
            frames = wf.getnframes()
            sr = wf.getframerate()
            ch = wf.getnchannels()
            sw = wf.getsampwidth()
            dur = frames / float(sr) if sr else 0.0
        return dur, sr, ch, sw

    def close(self) -> None:
        with self._lock:
            if self._proc.poll() is None:
                try:
                    assert self._proc.stdin is not None
                    self._proc.stdin.write("QUIT\n")
                    self._proc.stdin.flush()
                    self._proc.wait(timeout=5)
                except Exception:
                    self._proc.kill()


class EdgeTtsSynthesizer:
    """Microsoft Edge Neural TTS synthesizer with exact WordBoundary timestamps and SAPI fallback."""

    def __init__(
        self,
        ffmpeg_exe: str,
        voice: str = "en-US-AnaNeural",
        rate_pct: int = -14,
        fallback_sapi: SapiSynthesizer | None = None,
    ) -> None:
        self.ffmpeg_exe = ffmpeg_exe
        self.voice = voice
        self.rate_str = f"{rate_pct:+d}%"
        self.fallback_sapi = fallback_sapi

    @staticmethod
    def _map_word_boundaries(text: str, word_events: list[tuple[int, str]]) -> list[dict]:
        boundaries: list[dict] = []
        cursor = 0
        lower_text = text.lower()
        for delay_ms, word in word_events:
            clean = word.strip(".,!?;: ").lower()
            pos = lower_text.find(clean, cursor) if clean else -1
            if pos == -1:
                pos = cursor
            boundaries.append({"delayMs": max(0, delay_ms), "charIndex": pos})
            if clean:
                cursor = min(len(text), pos + len(clean))
        return boundaries

    async def _synthesize_edge(self, text: str, mp3_path: Path) -> list[tuple[int, str]]:
        import edge_tts

        comm = edge_tts.Communicate(text, self.voice, rate=self.rate_str, boundary="WordBoundary")
        events: list[tuple[int, str]] = []
        with open(mp3_path, "wb") as f:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    events.append((int(round(chunk["offset"] / 10000)), chunk["text"]))
        return events

    def synthesize(self, text: str, wav_path: Path) -> tuple[float, int, int, int, list[dict]]:
        mp3_path = wav_path.with_suffix(".mp3")
        last_err = None
        for attempt in range(3):
            try:
                if attempt > 0:
                    time.sleep(0.4 * attempt + random.uniform(0.1, 0.5))
                with ThreadPoolExecutor(max_workers=1) as pool:
                    events = pool.submit(lambda: asyncio.run(self._synthesize_edge(text, mp3_path))).result(timeout=30)
                if not mp3_path.exists() or mp3_path.stat().st_size < 200:
                    raise RuntimeError("Empty edge-tts audio stream")
                subprocess.run(
                    [self.ffmpeg_exe, "-y", "-i", str(mp3_path), "-ar", "24000", "-ac", "1", "-sample_fmt", "s16", str(wav_path)],
                    check=True,
                    capture_output=True,
                )
                mp3_path.unlink(missing_ok=True)
                with wave.open(str(wav_path), "rb") as wf:
                    sr = wf.getframerate()
                    ch = wf.getnchannels()
                    sw = wf.getsampwidth()
                    dur = wf.getnframes() / float(sr) if sr else 0.0
                boundaries = self._map_word_boundaries(text, events)
                return dur, sr, ch, sw, boundaries
            except Exception as exc:
                last_err = exc
                mp3_path.unlink(missing_ok=True)

        print(f"[warn] Edge TTS fallback to SAPI ({last_err})", file=sys.stderr)
        if self.fallback_sapi is not None:
            dur, sr, ch, sw = self.fallback_sapi.synthesize(text, wav_path, ffmpeg_exe=self.ffmpeg_exe)
            boundaries = compute_wav_boundaries(wav_path, text)
            return dur, sr, ch, sw, boundaries
        raise RuntimeError(f"Edge TTS failed without SAPI fallback: {last_err}")


SPEECH_SHIM_JS = r"""
(() => {
  const synthState = {
    seq: 0,
    activeSeq: 0,
    activeTimer: null,
    boundaryTimers: [],
    activeUtter: null,
    speaking: false,
    pending: false,
    paused: false,
    onvoiceschanged: null,
  };

  class ShimUtterance {
    constructor(text = '') {
      this.text = String(text ?? '');
      this.lang = 'en-US';
      this.voice = null;
      this.volume = 1;
      this.rate = 1;
      this.pitch = 1;
      this.onstart = null;
      this.onend = null;
      this.onerror = null;
      this.onboundary = null;
    }
  }

  const fakeVoices = [
    {
      name: 'Microsoft Zira Desktop - English (United States)',
      lang: 'en-US',
      default: true,
      localService: true,
      voiceURI: 'Microsoft Zira Desktop',
    },
  ];

  function clearBoundaryTimers() {
    while (synthState.boundaryTimers.length) {
      clearTimeout(synthState.boundaryTimers.pop());
    }
  }

  function finishActive(cancelled) {
    if (synthState.activeTimer) {
      clearTimeout(synthState.activeTimer);
      synthState.activeTimer = null;
    }
    clearBoundaryTimers();
    const prevSeq = synthState.activeSeq;
    const prevUtter = synthState.activeUtter;
    synthState.activeSeq = 0;
    synthState.activeUtter = null;
    synthState.speaking = false;
    synthState.pending = false;
    if (prevSeq && window.__pyMarkSpeechEnd) {
      window.__pyMarkSpeechEnd(prevSeq, Date.now() / 1000.0);
    }
    if (prevUtter && typeof prevUtter.onend === 'function') {
      try { prevUtter.onend({ utterance: prevUtter, cancelled }); } catch (_) {}
    }
  }

  const shimSynth = {
    get speaking() { return synthState.speaking; },
    get pending() { return synthState.pending; },
    get paused() { return synthState.paused; },
    get onvoiceschanged() { return synthState.onvoiceschanged; },
    set onvoiceschanged(fn) { synthState.onvoiceschanged = fn; },
    getVoices() { return fakeVoices; },
    pause() { synthState.paused = true; },
    resume() { synthState.paused = false; },
    cancel() {
      synthState.seq += 1;
      finishActive(true);
    },
    speak(utter) {
      if (!utter || !utter.text) return;
      synthState.seq += 1;
      const mySeq = synthState.seq;
      if (synthState.activeSeq) {
        finishActive(true);
      }
      synthState.activeSeq = mySeq;
      synthState.activeUtter = utter;
      synthState.speaking = true;

      Promise.resolve(
        window.__pySynthSpeech(
          mySeq,
          String(utter.text),
          Number(utter.rate ?? 1),
          Number(utter.pitch ?? 1),
          Number(utter.volume ?? 1)
        )
      ).then((info) => {
        if (synthState.seq !== mySeq) return;
        const durMs = Math.max(250, Math.round((info && info.durMs) || 1000));
        if (window.__pyMarkSpeechStart) {
          window.__pyMarkSpeechStart(mySeq, Date.now() / 1000.0);
        }
        if (typeof utter.onstart === 'function') {
          try { utter.onstart({ utterance: utter }); } catch (_) {}
        }
        const boundaries = (info && Array.isArray(info.boundaries)) ? info.boundaries : [];
        for (const b of boundaries) {
          const delay = Math.max(0, Math.round(b.delayMs || 0));
          const charIndex = Number(b.charIndex || 0);
          const tId = setTimeout(() => {
            if (synthState.seq !== mySeq) return;
            if (typeof utter.onboundary === 'function') {
              try { utter.onboundary({ name: 'word', charIndex, utterance: utter }); } catch (_) {}
            }
          }, delay);
          synthState.boundaryTimers.push(tId);
        }
        synthState.activeTimer = setTimeout(() => {
          if (synthState.seq !== mySeq) return;
          finishActive(false);
        }, durMs);
      }).catch(() => {
        if (synthState.seq !== mySeq) return;
        finishActive(true);
      });
    },
  };

  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    writable: true,
    value: ShimUtterance,
  });
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    writable: true,
    value: shimSynth,
  });
})();
"""


def compute_wav_boundaries(wav_path: Path, text: str) -> list[dict]:
    """Detect spoken segment onsets in a SAPI WAV and map them to charIndex offsets for live highlighting."""
    if "," not in text:
        return []

    token_offsets: list[int] = []
    if ". " in text:
        dot_pos = text.index(". ")
        token_offsets.append(0)
        cursor = dot_pos + 2
        for part in text[cursor:].split(","):
            stripped = part.lstrip()
            lead = len(part) - len(stripped)
            token_offsets.append(cursor + lead)
            cursor += len(part) + 1
    else:
        cursor = 0
        for part in text.split(","):
            stripped = part.lstrip()
            lead = len(part) - len(stripped)
            token_offsets.append(cursor + lead)
            cursor += len(part) + 1

    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())

    if sw != 2 or not sr:
        return []
    pcm = array.array("h")
    pcm.frombytes(raw)
    if ch > 1:
        pcm = array.array("h", pcm[::ch])

    win = max(1, int(sr * 0.02))  # 20ms window
    segments: list[int] = []
    in_speech = False
    sil_count = 0
    for i in range(0, len(pcm), win):
        chunk = pcm[i:i + win]
        peak = max((abs(x) for x in chunk), default=0)
        ms = int(i * 1000 / sr)
        if peak > 350:
            if not in_speech:
                in_speech = True
                segments.append(ms)
            sil_count = 0
        else:
            if in_speech:
                sil_count += 1
                if sil_count >= 8:  # >= 160ms pause splits comma-separated letters
                    in_speech = False

    if not segments or not token_offsets:
        return []

    if ". " in text and len(segments) >= len(token_offsets):
        # First segment is intro ("S for Sun."), tail N-1 segments are spelled letters + final word
        mapped_ms = [segments[0]] + segments[-(len(token_offsets) - 1):]
    elif len(segments) >= len(token_offsets):
        mapped_ms = segments[-len(token_offsets):]
    else:
        mapped_ms = segments[:len(token_offsets)]

    return [
        {"delayMs": ms, "charIndex": char_idx}
        for ms, char_idx in zip(mapped_ms, token_offsets)
    ]


def mix_clips_to_wav(
    clips: list[SpeechClip],
    video_start_ts: float,
    total_duration_s: float,
    out_wav: Path,
) -> None:
    """Mixes timestamped mono/stereo 16-bit SAPI WAV clips into one synchronized stereo 44.1/22.05kHz WAV."""
    valid = [c for c in clips if c.start_ts is not None and c.wav_path.exists()]
    if valid:
        sample_rate = valid[0].sample_rate
    else:
        sample_rate = 22050

    total_frames = max(1, int(round(total_duration_s * sample_rate)))
    mix_buf = [0] * total_frames

    for clip in valid:
        offset_s = clip.start_ts - video_start_ts
        if offset_s < 0:
            skip_frames = int(round(-offset_s * sample_rate))
            dst_start = 0
        else:
            skip_frames = 0
            dst_start = int(round(offset_s * sample_rate))

        if dst_start >= total_frames:
            continue

        with wave.open(str(clip.wav_path), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
            ch = wf.getnchannels()
            sw = wf.getsampwidth()

        if sw != 2:
            continue
        pcm = array.array("h")
        pcm.frombytes(raw)
        if ch > 1:
            pcm = array.array("h", pcm[::ch])

        if clip.end_ts is not None and clip.end_ts > clip.start_ts:
            max_play_frames = int(round((clip.end_ts - clip.start_ts) * sample_rate))
            pcm = pcm[:max_play_frames]

        if skip_frames > 0:
            pcm = pcm[skip_frames:]

        usable = min(len(pcm), total_frames - dst_start)
        for i in range(usable):
            mix_buf[dst_start + i] += pcm[i]

    out_pcm = array.array("h", (max(-32768, min(32767, s)) for s in mix_buf))
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(out_pcm.tobytes())


def list_music_tracks(music_dir: Path | None = None) -> list[Path]:
    folder = (music_dir or DEFAULT_MUSIC_DIR).resolve()
    if not folder.exists() or not folder.is_dir():
        return []
    return sorted(p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in AUDIO_EXTS)


def pick_bgm_track(
    bgm: str | Path | None,
    bgm_dir: Path | None = None,
    rng: random.Random | None = None,
) -> Path | None:
    if bgm is None:
        return None
    raw = str(bgm).strip()
    if not raw or raw.lower() in ("none", "off", "false", "0"):
        return None
    if raw.lower() in ("auto", "random"):
        tracks = list_music_tracks(bgm_dir)
        if not tracks:
            return None
        return (rng or random).choice(tracks)
    p = Path(raw)
    if not p.is_absolute():
        candidate_dir = (bgm_dir or DEFAULT_MUSIC_DIR).resolve() / p
        if candidate_dir.exists():
            return candidate_dir
        p = p.resolve()
    if not p.exists():
        raise FileNotFoundError(f"BGM track not found: {bgm}")
    return p


def get_audio_duration_s(ffmpeg_exe: str, audio_path: Path) -> float:
    probe = subprocess.run([ffmpeg_exe, "-i", str(audio_path)], capture_output=True, text=True)
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", probe.stderr)
    if not m:
        return 0.0
    h, mn, s = int(m.group(1)), int(m.group(2)), float(m.group(3))
    return h * 3600.0 + mn * 60.0 + s


def _measure_loudness(ffmpeg_exe: str, input_args: list[str], extra_filter: str = "", target_i: float = -16.0, target_tp: float = -1.5, target_lra: float = 11.0) -> dict[str, str] | None:
    chain = f"{extra_filter}," if extra_filter else ""
    chain += f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:print_format=json"
    res = subprocess.run(
        [ffmpeg_exe, "-hide_banner", *input_args, "-af", chain, "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    m = re.search(r"\{\s*\"input_i\".*?\}", res.stderr, re.DOTALL)
    if not m:
        return None
    try:
        data = json.loads(m.group(0))
    except Exception:
        return None
    if data.get("input_i") in (None, "-inf", "inf"):
        return None
    return data


def _build_loudnorm_filter(stats: dict[str, str] | None, target_i: float = -16.0, target_tp: float = -1.5, target_lra: float = 11.0) -> str:
    if not stats:
        return f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}"
    return (
        f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}"
        f":measured_I={stats['input_i']}"
        f":measured_TP={stats['input_tp']}"
        f":measured_LRA={stats['input_lra']}"
        f":measured_thresh={stats['input_thresh']}"
        f":offset={stats['target_offset']}"
        f":linear=true"
    )


def mix_voice_and_bgm(
    ffmpeg_exe: str,
    voice_wav: Path,
    bgm_path: Path,
    total_duration_s: float,
    out_wav: Path,
    bgm_volume_db: float = -19.0,
    ducking: bool = True,
    fade_in_s: float = 0.6,
    fade_out_s: float = 1.2,
    bgm_offset_s: float = 0.0,
) -> Path:
    """Loudness-normalizes both voice and BGM, places BGM at a cozy low level with optional sidechain ducking."""
    dur = max(0.5, float(total_duration_s))
    bgm_input_args = ["-stream_loop", "-1", "-ss", f"{max(0.0, bgm_offset_s):.2f}", "-t", f"{dur:.3f}", "-i", str(bgm_path)]

    voice_stats = _measure_loudness(ffmpeg_exe, ["-i", str(voice_wav)], extra_filter="highpass=f=90", target_i=-16.0, target_tp=-1.5, target_lra=11.0)
    bgm_stats = _measure_loudness(ffmpeg_exe, bgm_input_args, target_i=-16.0, target_tp=-1.5, target_lra=11.0)

    v_ln = _build_loudnorm_filter(voice_stats, target_i=-16.0, target_tp=-1.5, target_lra=11.0)
    b_ln = _build_loudnorm_filter(bgm_stats, target_i=-16.0, target_tp=-1.5, target_lra=11.0)

    fade_in = min(fade_in_s, dur * 0.25)
    fade_out = min(fade_out_s, dur * 0.35)
    fade_out_start = max(0.0, dur - fade_out)

    # Voice: crisp normalized stereo speech. BGM: normalized to same baseline then attenuated to cozy bed.
    # Sidechain ducking softly dips BGM ~3-5 dB while a letter/word is being spoken.
    if ducking:
        filter_complex = (
            f"[0:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=90,{v_ln},asplit=2[v_main][v_sc];"
            f"[1:a]aresample=48000,aformat=channel_layouts=stereo,{b_ln},"
            f"volume={bgm_volume_db:.1f}dB,"
            f"afade=t=in:st=0:d={fade_in:.2f},afade=t=out:st={fade_out_start:.2f}:d={fade_out:.2f}[bgm_bed];"
            f"[bgm_bed][v_sc]sidechaincompress=threshold=0.025:ratio=4:attack=35:release=380:level_sc=1[bgm_duck];"
            f"[v_main][bgm_duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
            f"alimiter=limit=0.95[out]"
        )
    else:
        filter_complex = (
            f"[0:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=90,{v_ln}[v_main];"
            f"[1:a]aresample=48000,aformat=channel_layouts=stereo,{b_ln},"
            f"volume={bgm_volume_db:.1f}dB,"
            f"afade=t=in:st=0:d={fade_in:.2f},afade=t=out:st={fade_out_start:.2f}:d={fade_out:.2f}[bgm_bed];"
            f"[v_main][bgm_bed]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
            f"alimiter=limit=0.95[out]"
        )

    cmd = [
        ffmpeg_exe,
        "-y",
        "-i", str(voice_wav),
        *bgm_input_args,
        "-filter_complex", filter_complex,
        "-map", "[out]",
        "-ar", "48000",
        "-ac", "2",
        "-c:a", "pcm_s16le",
        str(out_wav),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"BGM mixing failed:\n{res.stderr[-1200:]}")
    return out_wav


def detect_browser_channel() -> str:
    """Prefer installed Edge or Chrome on Windows."""
    for candidate in ("msedge", "chrome"):
        try:
            with sync_playwright() as p:
                b = p.chromium.launch(headless=True, channel=candidate)
                b.close()
                return candidate
        except Exception:
            continue
    return "msedge"


def record_coloring_video(
    html_path: Path,
    output_path: Path,
    mode: str = "ABC",
    speed: int | None = None,
    preset: int | None = None,
    font: str | None = None,
    border: str | None = None,
    bg_theme: str | None = None,
    bg_pattern: str | None = None,
    shuffle_colors: bool = False,
    brush_size: int | None = None,
    tts_engine: str = "auto",
    voice: str = "auto",
    rate: int = 0,
    edge_rate_pct: int | None = None,
    randomize: bool = False,
    seed: int | None = None,
    hide_header: bool = True,
    batch_size: int | None = None,
    num_start: int | None = None,
    num_end: int | None = None,
    single_after: int | None = None,
    items: list[str] | str | None = None,
    announce_color: bool = True,
    bgm: str | Path | None = None,
    bgm_dir: Path | None = None,
    bgm_volume_db: float = -19.0,
    bgm_ducking: bool = True,
    bgm_offset_s: float | None = None,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    headed: bool = False,
    max_seconds: float | None = None,
    keep_temp: bool = False,
    ffmpeg_threads: int | None = None,
) -> Path:
    html_path = html_path.resolve()
    if not html_path.exists():
        raise FileNotFoundError(f"HTML file not found: {html_path}")

    rng = random.Random(seed)
    if randomize:
        if bg_theme is None or bg_theme == "random":
            bg_theme = rng.choice(BG_THEME_IDS)
        if bg_pattern is None or bg_pattern == "random":
            bg_pattern = rng.choice(BG_PATTERN_IDS)
        if border is None or border == "random":
            border = rng.choice(BORDER_STYLES)
        if brush_size is None:
            brush_size = rng.randint(44, 60)
        if not shuffle_colors:
            shuffle_colors = True
        if edge_rate_pct is None:
            edge_rate_pct = rng.randint(-18, -10)
    else:
        if bg_theme == "random":
            bg_theme = rng.choice(BG_THEME_IDS)
        if bg_pattern == "random":
            bg_pattern = rng.choice(BG_PATTERN_IDS)
        if border == "random":
            border = rng.choice(BORDER_STYLES)
        if edge_rate_pct is None:
            edge_rate_pct = -14

    use_edge = tts_engine == "edge"
    if tts_engine == "auto":
        try:
            import edge_tts  # noqa: F401
            use_edge = True
        except Exception:
            use_edge = False

    if use_edge:
        if voice in ("auto", "random", "", "Microsoft Zira Desktop"):
            chosen_voice = rng.choice(EDGE_VOICES) if (randomize or voice == "random") else EDGE_VOICES[0]
        else:
            chosen_voice = voice
    else:
        if voice in ("auto", "random", ""):
            chosen_voice = rng.choice(SAPI_VOICES) if (randomize or voice == "random") else SAPI_VOICES[0]
        else:
            chosen_voice = voice

    output_path = output_path.resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    chosen_bgm = pick_bgm_track(bgm, bgm_dir=bgm_dir, rng=rng)
    resolved_bgm_offset = 0.0
    if chosen_bgm is not None:
        if bgm_offset_s is not None:
            resolved_bgm_offset = max(0.0, float(bgm_offset_s))
        elif randomize:
            track_dur = get_audio_duration_s(ffmpeg_exe, chosen_bgm)
            if track_dur > 45.0:
                resolved_bgm_offset = round(rng.uniform(0.0, track_dur - 35.0), 2)

    tmp_dir = Path(tempfile.mkdtemp(prefix="abc_rec_"))
    frames_dir = tmp_dir / "frames"
    audio_dir = tmp_dir / "audio"
    frames_dir.mkdir()
    audio_dir.mkdir()

    sapi = SapiSynthesizer(voice=chosen_voice if not use_edge else "Microsoft Zira Desktop", rate=rate)
    edge_synth = (
        EdgeTtsSynthesizer(ffmpeg_exe=ffmpeg_exe, voice=chosen_voice, rate_pct=edge_rate_pct, fallback_sapi=sapi)
        if use_edge
        else None
    )
    clips_by_seq: dict[int, SpeechClip] = {}
    clips_order: list[SpeechClip] = []
    speech_cache: dict[str, tuple[Path, float, int, int, int, list[dict]]] = {}
    speech_cache_lock = threading.Lock()
    frames: list[tuple[float, Path]] = []
    frame_lock = threading.Lock()
    frame_writer = ThreadPoolExecutor(max_workers=2)
    capturing = {"active": False}

    try:
        with sync_playwright() as p:
            channel = "msedge"
            try:
                browser = p.chromium.launch(
                    headless=not headed,
                    channel=channel,
                    args=["--autoplay-policy=no-user-gesture-required"],
                )
            except Exception:
                browser = p.chromium.launch(
                    headless=not headed,
                    channel="chrome",
                    args=["--autoplay-policy=no-user-gesture-required"],
                )

            context = browser.new_context(viewport={"width": width, "height": height})
            page = context.new_page()
            page.add_init_script(SPEECH_SHIM_JS)

            def _synth_uncached(text: str, out_wav: Path) -> tuple[Path, float, int, int, int, list[dict]]:
                if edge_synth is not None:
                    dur_s, sr, ch, sw, boundaries = edge_synth.synthesize(text, out_wav)
                else:
                    dur_s, sr, ch, sw = sapi.synthesize(text, out_wav, ffmpeg_exe=ffmpeg_exe)
                    boundaries = compute_wav_boundaries(out_wav, text)
                return (out_wav, dur_s, sr, ch, sw, boundaries)

            def py_synth_speech(seq: int, text: str, _rate: float, _pitch: float, _vol: float):
                text = sanitize_tts_text(text)
                with speech_cache_lock:
                    cached = speech_cache.get(text)
                if cached is not None:
                    wav_path, dur_s, sr, ch, sw, boundaries = cached
                else:
                    wav_path = audio_dir / f"tts_{int(seq):05d}.wav"
                    wav_path, dur_s, sr, ch, sw, boundaries = _synth_uncached(text, wav_path)
                    with speech_cache_lock:
                        speech_cache[text] = (wav_path, dur_s, sr, ch, sw, boundaries)
                clip = SpeechClip(
                    seq=int(seq),
                    text=text,
                    wav_path=wav_path,
                    duration_s=dur_s,
                    sample_rate=sr,
                    channels=ch,
                    sampwidth=sw,
                )
                clips_by_seq[int(seq)] = clip
                clips_order.append(clip)
                return {"durMs": int(round(dur_s * 1000)), "boundaries": boundaries}

            def py_mark_speech_start(seq: int, ts: float):
                clip = clips_by_seq.get(int(seq))
                if clip and clip.start_ts is None:
                    clip.start_ts = float(ts)

            def py_mark_speech_end(seq: int, ts: float):
                clip = clips_by_seq.get(int(seq))
                if clip and clip.end_ts is None:
                    clip.end_ts = float(ts)

            page.expose_function("__pySynthSpeech", py_synth_speech)
            page.expose_function("__pyMarkSpeechStart", py_mark_speech_start)
            page.expose_function("__pyMarkSpeechEnd", py_mark_speech_end)

            cdp = context.new_cdp_session(page)

            def _write_frame(fpath: Path, b64_data: str) -> None:
                fpath.write_bytes(base64.b64decode(b64_data))

            def on_frame(event):
                session_id = event["sessionId"]
                try:
                    cdp.send("Page.screencastFrameAck", {"sessionId": session_id})
                except Exception:
                    pass
                if not capturing["active"]:
                    return
                ts = float(event["metadata"]["timestamp"])
                b64_data = event["data"]
                with frame_lock:
                    idx = len(frames)
                    fpath = frames_dir / f"frame_{idx:06d}.jpg"
                    frames.append((ts, fpath))
                frame_writer.submit(_write_frame, fpath, b64_data)

            cdp.on("Page.screencastFrame", on_frame)

            aspect_label = "9:16" if height > width else "16:9"
            bgm_label = f"{chosen_bgm.name} ({bgm_volume_db:+.1f}dB{' ducked' if bgm_ducking else ''})" if chosen_bgm else "none"
            print(
                f"[1/4] Opening {html_path.name} ({width}x{height} {aspect_label} | "
                f"voice={chosen_voice}, bg={bg_theme or 'sunny'}/{bg_pattern or 'none'}, "
                f"border={border or 'solid'}, color_voice={'on' if announce_color else 'off'}, bgm={bgm_label})..."
            )
            url_flags = "export=1" if hide_header else "export=0&showUI=1"
            page.goto(f"{html_path.as_uri()}?{url_flags}", wait_until="networkidle")
            page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
            page.wait_for_timeout(400)

            # Configure optional UI controls before recording starts
            if font:
                page.select_option("#font-select", font)
                page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
                page.wait_for_timeout(350)
            if border:
                page.select_option("#border-select", border)
                page.wait_for_timeout(150)
            if bg_theme or bg_pattern:
                page.evaluate(
                    """([t, p]) => { if (typeof applyVisualTheme === 'function') applyVisualTheme(t, p); }""",
                    [bg_theme or "sunny", bg_pattern or "none"],
                )
                page.wait_for_timeout(150)
            if brush_size is not None:
                page.evaluate(
                    """(bs) => {
                        state.brushSize = bs;
                        const sl = document.getElementById('brush-size-slider');
                        if (sl) sl.value = String(bs);
                    }""",
                    int(brush_size),
                )
            if shuffle_colors:
                page.evaluate(
                    """(sd) => {
                        shuffleColorsEnabled = true;
                        if (typeof buildAutoColorOrder === 'function') buildAutoColorOrder(true);
                    }""",
                    seed or 0,
                )
            if preset is not None or speed is not None:
                page.click("#settings-btn")
                if preset is not None:
                    page.select_option("#word-preset-select", str(int(preset)))
                    page.wait_for_timeout(100)
                if speed is not None:
                    speed_val = max(1, min(5, int(speed)))
                    page.evaluate(
                        """(spd) => {
                            const s = document.getElementById('auto-speed-slider');
                            s.value = String(spd);
                            s.dispatchEvent(new Event('input', { bubbles: true }));
                        }""",
                        speed_val,
                    )
                page.click("#save-settings-btn")
                page.wait_for_timeout(200)

            if batch_size is not None or num_start is not None or num_end is not None or single_after is not None or items is not None or not announce_color:
                props: dict = {"announceColor": bool(announce_color)}
                if batch_size is not None:
                    props["batchSize"] = int(batch_size)
                if num_start is not None:
                    props["numStart"] = int(num_start)
                if num_end is not None:
                    props["numEnd"] = int(num_end)
                if single_after is not None:
                    props["singleAfter"] = int(single_after)
                if items is not None:
                    props["items"] = items
                page.evaluate("(p) => { if (typeof configureStudio === 'function') configureStudio(p); }", props)
                page.wait_for_timeout(150)

            if hide_header:
                page.evaluate("""() => {
                    if (typeof configureStudio === 'function') {
                        configureStudio({ exportMode: true, showUIInCapture: false });
                    } else {
                        document.body.classList.add('export-mode');
                        const h = document.getElementById('studio-header');
                        if (h) h.classList.add('hidden');
                        if (typeof resizeCanvases === 'function') resizeCanvases(false);
                    }
                }""")
                page.wait_for_timeout(200)

            # Fail-fast asset & TTS preflight check before screencast capture
            pf_report = page.evaluate("() => (typeof window.runPreflightCheck === 'function') ? window.runPreflightCheck() : { ok: true, blockingCount: 0, items: [] }")
            if pf_report and not pf_report.get("ok", True):
                bad = [it for it in pf_report.get("items", []) if it.get("severity") == "block"]
                details = "; ".join(f"{it['token']}: {', '.join(it.get('issues', []))}" for it in bad[:6])
                raise RuntimeError(f"Preflight validation blocked export ({pf_report.get('blockingCount')} issues): {details}")

            modes_to_run = ["ABC", "123"] if mode.upper() == "BOTH" else [mode.upper()]

            # Pre-synthesize TTS phrases before screencast starts so recording never stalls on network/TTS
            planned_phrases = page.evaluate(
                """(args) => {
                    const [modes, cap, includeColor] = args;
                    const out = [];
                    const prevMode = state.mode;
                    let itemCount = 0;
                    for (const m of modes) {
                        state.mode = m;
                        for (const grp of getSequenceGroups()) {
                            for (const tok of grp) {
                                if (cap && itemCount >= cap) break;
                                if (includeColor) {
                                    const cIdx = autoColorOrder[itemCount % autoColorOrder.length] ?? (itemCount % ALL_COLORS.length);
                                    out.push(`${ALL_COLORS[cIdx].name} color`);
                                }
                                out.push(formatPhraseWithSpelling(tok, getItemPhrase(tok)));
                                itemCount++;
                            }
                            if (cap && itemCount >= cap) break;
                        }
                        if (cap && itemCount >= cap) break;
                    }
                    state.mode = prevMode;
                    return Array.from(new Set(out));
                }""",
                [modes_to_run, 6 if (max_seconds is not None and max_seconds <= 25) else 0, bool(announce_color)],
            )
            if planned_phrases:
                print(f"[prewarm] Synthesizing {len(planned_phrases)} voice clips...")

                def _prewarm_one(idx_txt: tuple[int, str]) -> None:
                    p_idx, p_txt = idx_txt
                    out_wav = audio_dir / f"cache_{p_idx:04d}.wav"
                    res = _synth_uncached(p_txt, out_wav)
                    with speech_cache_lock:
                        speech_cache[p_txt] = res

                with ThreadPoolExecutor(max_workers=3) as pre_pool:
                    list(pre_pool.map(_prewarm_one, enumerate(planned_phrases)))

            capturing["active"] = True
            cdp.send(
                "Page.startScreencast",
                {
                    "format": "jpeg",
                    "quality": 90,
                    "maxWidth": width,
                    "maxHeight": height,
                    "everyNthFrame": 1,
                },
            )
            rec_start_wall = time.time()
            # Trigger a subtle repaint wait so frame 0 arrives right before clicking Auto
            page.wait_for_timeout(250)

            for m_idx, current_mode in enumerate(modes_to_run):
                if current_mode == "123":
                    page.evaluate("() => { if (typeof configureStudio === 'function') configureStudio({ mode: '123' }); else document.getElementById('mode-123-btn')?.click(); }")
                    page.wait_for_timeout(300)
                elif m_idx == 0 and current_mode == "ABC":
                    page.evaluate("() => { if (typeof configureStudio === 'function') configureStudio({ mode: 'ABC' }); else document.getElementById('mode-abc-btn')?.click(); }")
                    page.wait_for_timeout(200)

                print(f"[2/4] Hitting Auto button (mode={current_mode})...")
                page.evaluate("() => document.getElementById('auto-play-btn')?.click()")

                while True:
                    elapsed = time.time() - rec_start_wall
                    if max_seconds is not None and elapsed >= max_seconds:
                        print(f"[info] Reached --max-seconds={max_seconds}s, stopping early.")
                        page.evaluate("() => { if (typeof stopAutoPlay === 'function') stopAutoPlay(); }")
                        break
                    still_playing = page.evaluate(
                        """() => {
                            const btn = document.getElementById('auto-play-btn');
                            return Boolean(window.isAutoPlaying) || (btn && btn.textContent.includes('Stop'));
                        }"""
                    )
                    if not still_playing:
                        break
                    page.wait_for_timeout(250)

                # Brief 140ms flush after final item finishes (no 2-3s dead hold or canvas reset)
                page.wait_for_timeout(140)
                if max_seconds is not None and (time.time() - rec_start_wall) >= max_seconds:
                    break

            executed_manifest = page.evaluate("() => (typeof window.getStudioExportManifest === 'function') ? window.getStudioExportManifest() : null")
            stop_ts = page.evaluate("() => Date.now() / 1000.0")
            capturing["active"] = False
            try:
                cdp.send("Page.stopScreencast")
            except Exception:
                pass
            browser.close()
        frame_writer.shutdown(wait=True)

        if len(frames) < 2:
            raise RuntimeError(f"Too few frames captured ({len(frames)}).")

        with frame_lock:
            video_start_ts = frames[0][0]
            total_duration_s = max(0.5, stop_ts - video_start_ts)
            concat_file = tmp_dir / "frames.txt"
            lines: list[str] = []
            for i, (ts, fpath) in enumerate(frames):
                next_ts = frames[i + 1][0] if i + 1 < len(frames) else stop_ts
                dur = max(0.004, next_ts - ts)
                lines.append(f"file '{fpath.as_posix()}'")
                lines.append(f"duration {dur:.6f}")
            lines.append(f"file '{frames[-1][1].as_posix()}'")
            concat_file.write_text("\n".join(lines) + "\n", encoding="utf-8")

        print(
            f"[3/4] Captured {len(frames)} frames ({total_duration_s:.1f}s) and "
            f"{len([c for c in clips_order if c.start_ts is not None])} voice clips. Mixing audio..."
        )
        voice_wav = tmp_dir / "voice_audio.wav"
        mix_clips_to_wav(clips_order, video_start_ts, total_duration_s, voice_wav)

        if chosen_bgm is not None:
            mixed_wav = tmp_dir / "mixed_audio.wav"
            print(
                f"[3b/4] Blending cozy BGM: {chosen_bgm.name} "
                f"(offset={resolved_bgm_offset:.1f}s, bed={bgm_volume_db:+.1f}dB, ducking={bgm_ducking})..."
            )
            mix_voice_and_bgm(
                ffmpeg_exe=ffmpeg_exe,
                voice_wav=voice_wav,
                bgm_path=chosen_bgm,
                total_duration_s=total_duration_s,
                out_wav=mixed_wav,
                bgm_volume_db=bgm_volume_db,
                ducking=bgm_ducking,
                bgm_offset_s=resolved_bgm_offset,
            )
        else:
            mixed_wav = voice_wav

        print(f"[4/4] Encoding {aspect_label} ({width}x{height}) MP4 -> {output_path}...")
        ffmpeg_cmd = [
            ffmpeg_exe,
            "-y",
            "-f", "concat",
            "-safe", "0",
            "-i", str(concat_file),
            "-i", str(mixed_wav),
            "-vf", f"fps={fps},scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,scale=in_range=full:out_range=tv,format=yuv420p",
            "-pix_fmt", "yuv420p",
            "-c:v", "libx264",
            *(["-threads", str(ffmpeg_threads)] if ffmpeg_threads else []),
            "-preset", "medium",
            "-crf", "18",
            "-c:a", "aac",
            "-b:a", "192k",
            "-ar", "48000",
            "-ac", "2",
            "-movflags", "+faststart",
            "-shortest",
            str(output_path),
        ]
        res = subprocess.run(ffmpeg_cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"FFmpeg encoding failed:\n{res.stderr[-1500:]}")

        # Write JSON sidecar alongside video synced strictly to actual executed timeline & duration
        sidecar_path = output_path.with_suffix(".sidecar.json")
        sidecar_payload = executed_manifest if isinstance(executed_manifest, dict) else {}
        sidecar_payload.update({
            "brand": "ASK Kids",
            "videoPath": str(output_path),
            "aspect": aspect_label,
            "resolution": f"{width}x{height}",
            "fps": fps,
            "voice": chosen_voice,
            "bgm": chosen_bgm.name if chosen_bgm else None,
            "durationSec": round(float(total_duration_s), 2),
            "durationMs": int(round(total_duration_s * 1000)),
            "cleanExportMode": bool(hide_header),
            "capturedFrames": len(frames),
            "recordedSpeechClips": [
                {
                    "seq": c.seq,
                    "text": c.text,
                    "startSec": round(max(0.0, (c.start_ts or video_start_ts) - video_start_ts), 2),
                    "durationSec": round(c.duration_s, 2),
                }
                for c in clips_order
                if c.start_ts is not None
            ],
        })
        sidecar_path.write_text(json.dumps(sidecar_payload, ensure_ascii=False, indent=2), encoding="utf-8")

        print(f"Done! {aspect_label} video saved to: {output_path}")
        print(f"Sidecar JSON saved to: {sidecar_path}")
        return output_path
    finally:
        frame_writer.shutdown(wait=True)
        sapi.close()
        if not keep_temp:
            shutil.rmtree(tmp_dir, ignore_errors=True)
        else:
            print(f"[debug] Kept temp dir: {tmp_dir}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Auto-run ABC & 123 Coloring Studio v4 and export a 16:9 MP4 with audio."
    )
    parser.add_argument("--html", type=Path, default=DEFAULT_HTML, help="Path to abc_123_coloring_studio_v4.html")
    parser.add_argument("--output", type=Path, default=None, help="Output MP4 file path")
    parser.add_argument("--mode", choices=["ABC", "123", "both"], default="ABC", help="Mode to auto-color (default: ABC)")
    parser.add_argument("--speed", type=int, choices=[1, 2, 3, 4, 5], default=None, help="Auto brush speed (1-5)")
    parser.add_argument("--preset", type=int, choices=[0, 1, 2, 3, 4], default=None, help="Word preset index (0-4)")
    parser.add_argument(
        "--font",
        choices=["Nunito", "Fredoka", "Bubblegum Sans", "Comfortaa", "Varela Round"],
        default=None,
        help="Optional font override",
    )
    parser.add_argument("--border", choices=["solid", "dashed", "dotted", "random"], default=None, help="Optional border style")
    parser.add_argument("--bg-theme", choices=[*BG_THEME_IDS, "random"], default=None, help="Background color theme")
    parser.add_argument("--bg-pattern", choices=[*BG_PATTERN_IDS, "random"], default=None, help="Canvas paper pattern")
    parser.add_argument("--shuffle-colors", action="store_true", help="Shuffle paint color order during Auto mode")
    parser.add_argument("--brush-size", type=int, default=None, help="Optional brush size (18-90)")
    parser.add_argument("--tts-engine", choices=["auto", "edge", "sapi"], default="auto", help="TTS engine (default: auto)")
    parser.add_argument("--voice", default="auto", help="Voice name or 'auto'/'random'")
    parser.add_argument("--rate", type=int, default=0, help="SAPI speech rate (-10 to 10, default 0)")
    parser.add_argument("--edge-rate-pct", type=int, default=None, help="Edge TTS speed percent e.g. -14")
    parser.add_argument("--randomize", action="store_true", help="Randomize BG theme, pattern, border, colors, and voice")
    parser.add_argument("--seed", type=int, default=None, help="Optional RNG seed for reproducible randomization")
    parser.add_argument("--show-header", action="store_true", help="Keep top toolbar visible during recording")
    parser.add_argument("--batch-size", type=int, default=None, help="Items per screen (e.g. 1, 3, 5)")
    parser.add_argument("--num-start", type=int, default=None, help="Start number for 123 mode (default 1)")
    parser.add_argument("--num-end", type=int, default=None, help="End number for 123 mode (default 10, up to 999)")
    parser.add_argument("--single-after", type=int, default=None, help="Show 1 per screen above this number (default 10)")
    parser.add_argument("--items", default=None, help="Custom comma-separated sequence (e.g. A,B,C or 1,2,3)")
    parser.add_argument("--no-announce-color", action="store_true", help="Skip saying '<Color> color' before each item")
    parser.add_argument("--short", action="store_true", help="YouTube Short preset (1080x1920 9:16, 1/pg, random music BGM)")
    parser.add_argument("--bgm", default=None, help="BGM track path, 'random'/'auto' (from --bgm-dir), or 'none'")
    parser.add_argument("--bgm-dir", type=Path, default=DEFAULT_MUSIC_DIR, help="Folder of BGM audio files (default: music/)")
    parser.add_argument("--bgm-volume-db", type=float, default=-19.0, help="BGM level relative to normalized voice in dB (default: -19.0)")
    parser.add_argument("--bgm-offset", type=float, default=None, help="Start offset inside BGM track in seconds")
    parser.add_argument("--no-bgm-ducking", action="store_true", help="Disable gentle voice-triggered BGM ducking")
    parser.add_argument("--width", type=int, default=None, help="Output video width (default 1920, or 1080 with --short)")
    parser.add_argument("--height", type=int, default=None, help="Output video height (default 1080, or 1920 with --short)")
    parser.add_argument("--fps", type=int, default=30, help="Output FPS (default 30)")
    parser.add_argument("--headed", action="store_true", help="Show browser window during capture")
    parser.add_argument("--max-seconds", type=float, default=None, help="Optional cap in seconds for quick tests")
    parser.add_argument("--keep-temp", action="store_true", help="Keep temporary frame/audio files")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    width = args.width if args.width is not None else (1080 if args.short else 1920)
    height = args.height if args.height is not None else (1920 if args.short else 1080)
    batch_size = args.batch_size if args.batch_size is not None else (1 if args.short else None)
    bgm = args.bgm if args.bgm is not None else ("random" if args.short else None)
    aspect_tag = "9x16" if height > width else "16x9"
    if args.output is None:
        ts = time.strftime("%Y%m%d_%H%M%S")
        folder = DEFAULT_OUT_DIR / "shorts" if args.short else DEFAULT_OUT_DIR
        out_path = folder / f"{args.mode.lower()}_coloring_{aspect_tag}_{ts}.mp4"
    else:
        out_path = args.output

    record_coloring_video(
        html_path=args.html,
        output_path=out_path,
        mode=args.mode,
        speed=args.speed,
        preset=args.preset,
        font=args.font,
        border=args.border,
        bg_theme=args.bg_theme,
        bg_pattern=args.bg_pattern,
        shuffle_colors=args.shuffle_colors,
        brush_size=args.brush_size,
        tts_engine=args.tts_engine,
        voice=args.voice,
        rate=args.rate,
        edge_rate_pct=args.edge_rate_pct,
        randomize=args.randomize,
        seed=args.seed,
        hide_header=not args.show_header,
        batch_size=batch_size,
        num_start=args.num_start,
        num_end=args.num_end,
        single_after=args.single_after,
        items=args.items,
        announce_color=not args.no_announce_color,
        bgm=bgm,
        bgm_dir=args.bgm_dir,
        bgm_volume_db=args.bgm_volume_db,
        bgm_ducking=not args.no_bgm_ducking,
        bgm_offset_s=args.bgm_offset,
        width=width,
        height=height,
        fps=args.fps,
        headed=args.headed,
        max_seconds=args.max_seconds,
        keep_temp=args.keep_temp,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
