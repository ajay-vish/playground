#!/usr/bin/env python3
"""
YouTube Data API v3 Uploader + Smart 10:00 AM Slot Scheduler for ASK Kids.

Features:
- Authenticates headless in CI via OAuth 2.0 refresh token env vars / GitHub Secrets:
    YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN
- Queries your channel's existing scheduled & published videos so it never double-books a day.
- Picks the best next available 10:00 AM slot in your timezone (default: Asia/Kolkata / +05:30).
  Supports two scheduling strategies:
    * best-day  : picks the earliest open 10:00 AM on a preferred high-engagement day
                  (Sat, Sun, Fri, Wed, Tue, Thu, Mon) within the next 7 days, or earliest open day after.
    * next-free : picks the very next calendar day whose 10:00 AM slot isn't already taken.
- Uploads title, description, tags (≤500 chars), Education category (27), Made-for-Kids flag,
  schedules publishAt (privacyStatus='private'), and sets the custom thumbnail (16:9).
- Supports --dry-run to preview the exact metadata and chosen 10:00 AM slot safely!
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]

# Weekday numbers: Mon=0, Tue=1, Wed=2, Thu=3, Fri=4, Sat=5, Sun=6
# Kids channels typically see strongest morning watch time on weekends, then Fri/Wed/Tue/Thu/Mon.
BEST_WEEKDAYS_PRIORITY = [5, 6, 4, 2, 1, 3, 0]


def get_zone(tz_name: str):
    try:
        return ZoneInfo(tz_name)
    except Exception:
        if tz_name in ("Asia/Kolkata", "Asia/Calcutta", "IST"):
            return timezone(timedelta(hours=5, minutes=30), name="IST")
        if tz_name.upper() in ("UTC", "GMT"):
            return timezone.utc
        print(f"Warning: unknown timezone '{tz_name}' (install tzdata), falling back to UTC.")
        return timezone.utc


def find_next_available_slot(
    occupied_dates: set[str],
    tz_name: str = "Asia/Kolkata",
    publish_hour: int = 10,
    publish_minute: int = 0,
    mode: str = "best-day",
    min_hours_ahead: float = 2.0,
    now_utc: datetime | None = None,
    max_lookahead_days: int = 90,
) -> datetime:
    """Return timezone-aware datetime for the next open publish slot (default 10:00 AM)."""
    tz = get_zone(tz_name)
    now_local = (now_utc or datetime.now(timezone.utc)).astimezone(tz)
    earliest_allowed = now_local + timedelta(hours=min_hours_ahead)

    candidates: list[datetime] = []
    for offset in range(0, max_lookahead_days):
        day = (now_local + timedelta(days=offset)).date()
        slot = datetime(day.year, day.month, day.day, publish_hour, publish_minute, 0, tzinfo=tz)
        if slot < earliest_allowed:
            continue
        if day.isoformat() in occupied_dates:
            continue
        candidates.append(slot)
        if mode == "next-free":
            return slot

    if not candidates:
        fallback = earliest_allowed + timedelta(days=1)
        return datetime(fallback.year, fallback.month, fallback.day, publish_hour, publish_minute, 0, tzinfo=tz)

    if mode == "best-day":
        # Prefer best-engagement weekdays inside the upcoming 7-day window first.
        near_window = [c for c in candidates if (c - now_local).days <= 7]
        if near_window:
            near_window.sort(key=lambda c: (BEST_WEEKDAYS_PRIORITY.index(c.weekday()), c))
            return near_window[0]

    return candidates[0]


def build_youtube_service():
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    client_id = os.environ.get("YT_CLIENT_ID", "").strip()
    client_secret = os.environ.get("YT_CLIENT_SECRET", "").strip()
    refresh_token = os.environ.get("YT_REFRESH_TOKEN", "").strip()

    missing = [k for k, v in [("YT_CLIENT_ID", client_id), ("YT_CLIENT_SECRET", client_secret), ("YT_REFRESH_TOKEN", refresh_token)] if not v]
    if missing:
        raise RuntimeError(f"Missing YouTube OAuth env vars / GitHub Secrets: {', '.join(missing)}")

    creds = Credentials(
        token=None,
        refresh_token=refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=client_id,
        client_secret=client_secret,
        scopes=SCOPES,
    )
    creds.refresh(Request())
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def fetch_occupied_dates(youtube, tz_name: str, max_pages: int = 3) -> set[str]:
    """Read recent scheduled & published videos to avoid booking two videos on the same day."""
    tz = get_zone(tz_name)
    occupied: set[str] = set()

    ch_resp = youtube.channels().list(part="contentDetails", mine=True).execute()
    items = ch_resp.get("items") or []
    if not items:
        return occupied
    uploads_id = items[0]["contentDetails"]["relatedPlaylists"]["uploads"]

    video_ids: list[str] = []
    page_token = None
    for _ in range(max_pages):
        pl_resp = (
            youtube.playlistItems()
            .list(part="contentDetails", playlistId=uploads_id, maxResults=50, pageToken=page_token)
            .execute()
        )
        for it in pl_resp.get("items") or []:
            vid = it.get("contentDetails", {}).get("videoId")
            if vid:
                video_ids.append(vid)
        page_token = pl_resp.get("nextPageToken")
        if not page_token:
            break

    for i in range(0, len(video_ids), 50):
        chunk = video_ids[i : i + 50]
        v_resp = youtube.videos().list(part="status,snippet", id=",".join(chunk)).execute()
        for v in v_resp.get("items") or []:
            status = v.get("status") or {}
            snippet = v.get("snippet") or {}
            ts_str = status.get("publishAt") or snippet.get("publishedAt")
            if not ts_str:
                continue
            try:
                dt = datetime.fromisoformat(ts_str.replace("Z", "+00:00")).astimezone(tz)
                occupied.add(dt.date().isoformat())
            except Exception:
                continue

    return occupied


def upload_and_schedule(
    meta: dict,
    video_path: Path,
    thumb_path: Path | None,
    tz_name: str,
    publish_hour: int,
    schedule_mode: str,
    made_for_kids: bool,
    dry_run: bool,
) -> dict:
    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")

    title = str(meta["title"])[:100].strip()
    description = str(meta["description"])[:5000]
    tags = [str(t).strip() for t in (meta.get("tags") or []) if str(t).strip()]
    category_id = str(meta.get("category_id") or "27")

    if dry_run:
        slot_local = find_next_available_slot(
            occupied_dates=set(),
            tz_name=tz_name,
            publish_hour=publish_hour,
            mode=schedule_mode,
        )
        slot_utc = slot_local.astimezone(timezone.utc)
        summary = {
            "dry_run": True,
            "video": str(video_path),
            "thumbnail": str(thumb_path) if (thumb_path and thumb_path.exists()) else None,
            "title": title,
            "tags_count": len(tags),
            "tags": tags,
            "category_id": category_id,
            "made_for_kids": made_for_kids,
            "scheduled_local": slot_local.strftime("%Y-%m-%d %H:%M %Z (%A)"),
            "scheduled_utc": slot_utc.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "mode": schedule_mode,
        }
        print("=== DRY RUN (NO UPLOAD PERFORMED) ===")
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return summary

    from googleapiclient.http import MediaFileUpload

    youtube = build_youtube_service()
    occupied = fetch_occupied_dates(youtube, tz_name)
    print(f"Found {len(occupied)} already-occupied publish dates on channel.")

    slot_local = find_next_available_slot(
        occupied_dates=occupied,
        tz_name=tz_name,
        publish_hour=publish_hour,
        mode=schedule_mode,
    )
    slot_utc_str = slot_local.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    print(f"Selected publish slot: {slot_local.strftime('%Y-%m-%d %H:%M %Z (%A)')} -> UTC {slot_utc_str}")

    body = {
        "snippet": {
            "title": title,
            "description": description,
            "tags": tags,
            "categoryId": category_id,
            "defaultLanguage": "en",
        },
        "status": {
            "privacyStatus": "private",  # Required by YouTube API when publishAt is set
            "publishAt": slot_utc_str,
            "selfDeclaredMadeForKids": made_for_kids,
        },
    }

    media = MediaFileUpload(str(video_path), mimetype="video/mp4", resumable=True, chunksize=8 * 1024 * 1024)
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            print(f"  Upload progress: {int(status.progress() * 100)}%")

    video_id = response["id"]
    watch_url = f"https://www.youtube.com/watch?v={video_id}"
    print(f"Uploaded video ID: {video_id} ({watch_url})")

    # Upload custom thumbnail for 16:9 videos (and optionally Shorts if channel supports it)
    thumb_uploaded = False
    if thumb_path and thumb_path.exists() and meta.get("aspect", "16:9") == "16:9":
        try:
            youtube.thumbnails().set(
                videoId=video_id,
                media_body=MediaFileUpload(str(thumb_path), mimetype="image/png"),
            ).execute()
            thumb_uploaded = True
            print(f"Uploaded custom thumbnail: {thumb_path.name}")
        except Exception as exc:
            print(f"Warning: could not set custom thumbnail (is channel verified?): {exc}")

    summary = {
        "dry_run": False,
        "video_id": video_id,
        "url": watch_url,
        "studio_url": f"https://studio.youtube.com/video/{video_id}/edit",
        "title": title,
        "tags": tags,
        "scheduled_local": slot_local.strftime("%Y-%m-%d %H:%M %Z (%A)"),
        "scheduled_utc": slot_utc_str,
        "thumbnail_uploaded": thumb_uploaded,
        "mode": schedule_mode,
    }

    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as fh:
            fh.write(f"video_id={video_id}\n")
            fh.write(f"video_url={watch_url}\n")
            fh.write(f"scheduled_local={summary['scheduled_local']}\n")
            fh.write(f"title={title}\n")

    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Upload & schedule an ASK Kids video to YouTube")
    parser.add_argument("--meta", required=True, help="Path to *_meta.json produced by produce_videos.py")
    parser.add_argument("--video", default=None, help="Override video path")
    parser.add_argument("--thumbnail", default=None, help="Override thumbnail PNG path")
    parser.add_argument("--timezone", default=os.environ.get("YT_TIMEZONE", "Asia/Kolkata"))
    parser.add_argument("--publish-hour", type=int, default=int(os.environ.get("YT_PUBLISH_HOUR", "10")))
    parser.add_argument("--schedule-mode", choices=["best-day", "next-free"], default=os.environ.get("YT_SCHEDULE_MODE", "best-day"))
    parser.add_argument("--made-for-kids", choices=["true", "false"], default=os.environ.get("YT_MADE_FOR_KIDS", "true"))
    parser.add_argument("--dry-run", action="store_true", help="Preview chosen slot & metadata without uploading")
    parser.add_argument("--write-result", default=None, help="Optional JSON path to save upload summary")
    args = parser.parse_args()

    meta_path = Path(args.meta)
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    video_path = Path(args.video) if args.video else Path(meta["video_path"])
    if not video_path.exists():
        # Try relative to meta_path directory
        candidate = meta_path.parent / video_path.name
        if candidate.exists():
            video_path = candidate

    thumb_raw = args.thumbnail or meta.get("thumbnail_path")
    thumb_path = Path(thumb_raw) if thumb_raw else None
    if thumb_path and not thumb_path.exists():
        candidate = meta_path.parent / thumb_path.name
        if candidate.exists():
            thumb_path = candidate

    res = upload_and_schedule(
        meta=meta,
        video_path=video_path,
        thumb_path=thumb_path,
        tz_name=args.timezone,
        publish_hour=args.publish_hour,
        schedule_mode=args.schedule_mode,
        made_for_kids=(args.made_for_kids == "true"),
        dry_run=args.dry_run,
    )
    if args.write_result:
        Path(args.write_result).write_text(json.dumps(res, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
