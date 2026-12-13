# Lossless Stream Worker

Resolves lossless FLAC / ALAC and 320 kbps audio from your own Vesper Cloudflare Worker (`workers/stream-worker` in `PABLO-EXT0/agmusic`) connected to your personal **Navidrome / Subsonic**, **Jellyfin**, or **Cloudflare R2** library.

When unconfigured or when a track isn't found in high quality, Vesper falls back automatically to YouTube Music with zero interruption.

## Setup

1. Deploy `workers/stream-worker` to your Cloudflare account (`npm install && npx wrangler deploy`).
2. Install **Lossless Stream Worker** from Vesper's Plugin Store.
3. Open **Settings -> Plugins -> Lossless Stream Worker -> Configure**, paste your `https://<your-worker>.workers.dev` URL, and save.
