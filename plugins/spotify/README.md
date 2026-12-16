# Spotify (Live Catalog & Playlist Import)

Echo-style live Spotify catalog for Cueform (`apiVersion: 3`, `v0.1.54+`):

- **Browse & Search live:** Search Spotify tracks, albums, artists, and playlists; browse Recently Played, Top Tracks, Saved Albums, Liked Songs, and Your Playlists directly in Home and Search.
- **Play anywhere:** Playback uses ISRC-first `TrackMatcher` resolution through Cueform's active stream resolver (YouTube Music, 320 kbps, or Lossless extension server). No audio is ever streamed from Spotify.
- **Playlist Import:** Also supports importing Spotify playlists and Liked Songs into local Cueform playlists.
- **Permissions:** network `api.spotify.com`, `accounts.spotify.com`; `secrets`; `playlistWrite`.

## Setup (once)

1. Open the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and create an app (**Web API**).
2. Add a Redirect URI: `http://127.0.0.1:8888/callback` (Spotify requires `127.0.0.1`, not `localhost`).
3. Copy the app's **Client ID**.
4. In Cueform: **Settings → Plugins → Spotify**:
   - Click **Configure** and set *Redirect port* to `8888` (if you registered `:8888/callback`), then save.
   - Click **Account**, paste your **Client ID**, and click **Sign in**.
5. Switch Home or Search to **Spotify** using the catalog source dropdown (or click **Use catalog** in Settings → Plugins).
