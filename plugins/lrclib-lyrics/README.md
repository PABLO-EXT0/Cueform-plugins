# LRCLIB Lyrics

Fetches time-synced (LRC) and plain-text lyrics for the playing track from [LRCLIB](https://lrclib.net), a free, open lyrics database. Lyrics data and the API are provided by LRCLIB: https://lrclib.net

It first asks `/api/get` for an exact match (title, artists, album, duration). If that match has only plain text, it also checks `/api/search` and uses the result only if it has synced lyrics. If there is no exact match, it uses `/api/search`. A search result is used when it looks like the same song and its length is within 3 seconds of the track, or when its length is unknown. Otherwise its words are shown as plain text without timing, because the timing belongs to another version. Instrumental tracks and tracks without lyrics return nothing, so Cueform moves on to the next lyrics provider.

No account or setting is needed.

Permissions: network `lrclib.net`.
