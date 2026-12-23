# GitHub Actions → YouTube Auto-Producer Setup Guide

Your workflow is ready at `.github/workflows/auto_youtube_kids.yml`. Every run:
1. Picks a **random pack** (`data/*.json` or `data/*.csv`), **template**, **aspect ratio**, **world theme**, and **Edge Neural TTS voice**
2. Renders a full **1080p MP4** with voiceover + music, **thumbnail PNG**, and **SEO JSON/TXT**
3. Uploads the video to your YouTube channel with **Title, Description, Tags (≤500 chars), Education category, Made-for-Kids flag**, and **custom thumbnail** (for `16:9`)
4. Checks your channel's already-scheduled & published videos and books the **next best available 10:00 AM slot** (default `Asia/Kolkata`, never double-booking a day!)

## Step 1: Create Google Cloud OAuth Credentials (5 min, one time)
1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create/select a project.
2. Enable **YouTube Data API v3** (*APIs & Services → Library*).
3. Configure **OAuth consent screen** (*External* or *Internal*): add your Google account as a **Test User** (or publish the app to Production so your refresh token doesn't expire after 7 days!).
4. Go to *APIs & Services → Credentials → Create Credentials → OAuth client ID* → choose **Desktop app** → download the JSON as `client_secret.json`.

## Step 2: Generate Your Refresh Token (one time on your PC)
```powershell
cd "d:\Ajay's Folder\Projects\pkv\kids_production_house"
pip install google-api-python-client google-auth google-auth-oauthlib tzdata
python get_youtube_token.py --client-secret client_secret.json
```
Approve access in your browser (make sure to select the **exact YouTube channel** you want to upload to!). The script prints 3 lines:
- `YT_CLIENT_ID`
- `YT_CLIENT_SECRET`
- `YT_REFRESH_TOKEN`

*(Never commit `client_secret.json` — it's already in `.gitignore`!)*

## Step 3: Add Secrets to GitHub
In your GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**:
- `YT_CLIENT_ID`
- `YT_CLIENT_SECRET`
- `YT_REFRESH_TOKEN`

Optional **Repository Variables** (*Variables* tab):
- `YT_TIMEZONE` — default `Asia/Kolkata` (change to e.g. `America/New_York`, `Europe/London`, etc.)
- `YT_PUBLISH_HOUR` — default `10` (10:00 AM)
- `YT_SCHEDULE_MODE` — `best-day` (default: prioritizes Sat/Sun/Fri/Wed/Tue/Thu/Mon in the next 7 days) or `next-free` (strictly next open day)
- `YT_MADE_FOR_KIDS` — default `true`

## Step 4: Test in GitHub Actions!
1. Push your repo to GitHub.
2. Open the **Actions** tab → **Auto Produce & Schedule Kids YouTube Video** → **Run workflow**.
3. Check **`dry_run: true`** for your first test to download the rendered MP4 artifact and inspect the exact metadata + chosen 10:00 AM slot.
4. Run again with `dry_run: false` — or let the daily cron (`01:30 UTC` / `07:00 AM IST`) run automatically!

> **Tip:** To add new content to the auto-producer, simply add a new `.json` or `.csv` file to `kids_production_house/data/` and push — `pick_random_job.py` discovers it automatically!
