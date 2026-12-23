#!/usr/bin/env python3
"""
One-time local helper to generate your YouTube OAuth Refresh Token for GitHub Secrets.

Usage:
  1. Download OAuth 2.0 Desktop Client JSON from Google Cloud Console -> client_secret.json
  2. Run: python get_youtube_token.py --client-secret client_secret.json
  3. Approve in your browser -> copy YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN
     into GitHub Repo Settings -> Secrets and variables -> Actions!
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate YouTube OAuth refresh token for GitHub Actions")
    parser.add_argument("--client-secret", required=True, help="Path to Google OAuth client_secret.json")
    args = parser.parse_args()

    secret_path = Path(args.client_secret)
    if not secret_path.exists():
        raise SystemExit(f"File not found: {secret_path}")

    flow = InstalledAppFlow.from_client_secrets_file(str(secret_path), SCOPES)
    creds = flow.run_local_server(port=0, access_type="offline", prompt="consent")

    raw = json.loads(secret_path.read_text(encoding="utf-8"))
    info = raw.get("installed") or raw.get("web") or {}

    print("\n=== ADD THESE 3 SECRETS TO GITHUB (Settings -> Secrets -> Actions) ===")
    print(f"YT_CLIENT_ID={info.get('client_id', '')}")
    print(f"YT_CLIENT_SECRET={info.get('client_secret', '')}")
    print(f"YT_REFRESH_TOKEN={creds.refresh_token}")
    print("====================================================================\n")


if __name__ == "__main__":
    main()
