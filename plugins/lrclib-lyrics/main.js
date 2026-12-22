// LRCLIB lyrics for Cueform (plugin API v2, QuickJS sandbox). API: https://lrclib.net
// Global: getLyrics(track) -> { synced?: [{timeMs, text}], plain?: string } | null.
const BASE = "https://lrclib.net/api/";
const HEADERS = { "User-Agent": "Cueform LRCLIB plugin/0.1.2 (https://github.com/PABLO-EXT0/Cueform-plugins)" };

function query(params) {
  return params.map(([k, v]) => k + "=" + encodeURIComponent(String(v))).join("&");
}

// Parses "[mm:ss.xx]" style timestamps; returns milliseconds or null.
function parseTimestamp(tag) {
  const m = /^(\d+):(\d{1,2})(?:[.:](\d+))?$/.exec(tag.trim());
  if (!m) return null;
  const secs = Number(m[2]);
  if (secs >= 60) return null;
  const frac = m[3] ? Number((m[3] + "00").slice(0, 3)) : 0;
  return (Number(m[1]) * 60 + secs) * 1000 + frac;
}

// Parses LRC text into [{timeMs, text}] sorted by time; metadata tags and empty lines are skipped.
function parseLrc(raw) {
  const lines = [];
  for (const rawLine of String(raw).split(/\r?\n/)) {
    let rest = rawLine.trim();
    const times = [];
    while (rest.startsWith("[")) {
      const close = rest.indexOf("]");
      if (close < 0) break;
      const ms = parseTimestamp(rest.slice(1, close));
      if (ms === null) break;
      times.push(ms);
      rest = rest.slice(close + 1).trimStart();
    }
    const text = rest.trim();
    if (times.length === 0 || text === "") continue;
    for (const timeMs of times) lines.push({ timeMs, text });
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

function entryToLyrics(entry) {
  if (!entry || typeof entry !== "object") return null;
  const plain = typeof entry.plainLyrics === "string" ? entry.plainLyrics.trim() : "";
  const synced = typeof entry.syncedLyrics === "string" ? parseLrc(entry.syncedLyrics) : [];
  if (synced.length > 0) return plain ? { synced, plain } : { synced };
  return plain ? { plain } : null; // also covers empty instrumental entries
}

// Returns parsed JSON, or null on 404. Throws "rate limited" on 429 and Error on other failures.
function request(path, params) {
  const res = host.fetch(BASE + path + "?" + query(params), { headers: HEADERS });
  if (res.status === 404) return null;
  if (res.status === 429) throw new Error("LRCLIB rate limited (HTTP 429)");
  if (res.status < 200 || res.status >= 300) {
    throw new Error("LRCLIB /api/" + path + " returned HTTP " + res.status + ": " + String(res.body).slice(0, 200));
  }
  try { return JSON.parse(res.body); } catch (e) { throw new Error("invalid JSON from LRCLIB /api/" + path); }
}

function fetchExact(track, title, artist) {
  const params = [["track_name", title], ["artist_name", artist]];
  if (track.album && String(track.album).trim()) params.push(["album_name", String(track.album).trim()]);
  if (track.durationMs > 0) params.push(["duration", Math.floor(track.durationMs / 1000)]);
  return entryToLyrics(request("get", params));
}

// Feature marker ("feat", "ft", "featuring") that starts a word; group 1 is the character before it.
const FEAT_RE = /(^|[^\p{L}\p{N}])(featuring|feat|ft)(?=[.\s]|$)/u;
// Tolerance, in seconds, between a search result's length and the track's length.
const DURATION_TOLERANCE_SECS = 3;

// Lowercases, drops "(feat. ...)" / "[feat. ...]" groups and any feat tail, keeps letters and digits.
function normaliseName(raw) {
  let s = String(raw == null ? "" : raw).toLowerCase();
  s = s.replace(/\([^()]*\)|\[[^[\]]*\]/g, (group) => (FEAT_RE.test(group.slice(1, -1)) ? "" : group));
  const tail = FEAT_RE.exec(s);
  if (tail) s = s.slice(0, tail.index + tail[1].length);
  return s.replace(/[^\p{L}\p{N}]/gu, "");
}

// Same song: normalised titles are equal or contain each other, and (when the track has an artist)
// the entry's artist contains the track's primary artist or the reverse.
function isSameSong(trackTitle, trackArtist, entry) {
  const title = normaliseName(entry.trackName);
  if (!trackTitle || !title) return false;
  if (!(title === trackTitle || title.includes(trackTitle) || trackTitle.includes(title))) return false;
  if (!trackArtist) return true;
  const artist = normaliseName(entry.artistName);
  return artist !== "" && (artist.includes(trackArtist) || trackArtist.includes(artist));
}

// Length in seconds, or null when LRCLIB did not report a usable one.
function knownDuration(entry) {
  const d = typeof entry.duration === "number" ? entry.duration : NaN;
  return Number.isFinite(d) && d > 0 ? d : null;
}

// Picks the search result that matches the track, or null. Returns the getLyrics shape.
function selectSearchMatch(entries, track) {
  const candidates = [];
  for (const entry of entries) {
    const lyrics = entryToLyrics(entry);
    if (lyrics) candidates.push({ entry, lyrics, duration: knownDuration(entry) });
  }
  const trackTitle = normaliseName(track.title);
  const trackArtist = normaliseName(Array.isArray(track.artists) && track.artists.length ? track.artists[0] : "");
  let pool = candidates.filter((c) => isSameSong(trackTitle, trackArtist, c.entry));
  if (pool.length > 0) {
    // An entry whose title equals the track's exactly beats looser containment matches, even when plain.
    const exact = pool.filter((c) => trackTitle && normaliseName(c.entry.trackName) === trackTitle);
    if (exact.length > 0) pool = exact;
  } else {
    pool = candidates;
  }
  if (pool.length === 0) return null;

  const syncedIndex = pool.findIndex((c) => c.lyrics.synced);
  const trackSecs = track.durationMs > 0 ? track.durationMs / 1000 : 0;
  if (!(trackSecs > 0)) return pool[syncedIndex >= 0 ? syncedIndex : 0].lyrics;
  if (syncedIndex < 0) return pool[0].lyrics;

  // Closest timed candidate; ties keep LRCLIB's order because only a strictly smaller diff wins.
  let closest = null;
  for (const c of pool) {
    if (!c.lyrics.synced || c.duration === null) continue;
    const diff = Math.abs(c.duration - trackSecs);
    if (closest === null || diff < closest.diff) closest = { c, diff };
  }
  if (closest && closest.diff <= DURATION_TOLERANCE_SECS) return closest.c.lyrics;

  const unknownLength = pool.find((c) => c.lyrics.synced && c.duration === null);
  if (unknownLength) return unknownLength.lyrics;

  // Only out-of-tolerance timings are left: keep the words as plain text, drop the timing.
  const timed = closest.c.lyrics;
  const text = timed.plain || timed.synced.map((l) => l.text).join("\n");
  return text ? { plain: text } : null;
}

function fetchSearch(track, title) {
  const first = Array.isArray(track.artists) && track.artists.length ? String(track.artists[0]).trim() : "";
  const entries = request("search", [["q", (title + " " + first).trim()]]);
  if (!Array.isArray(entries)) return null;
  return selectSearchMatch(entries, track);
}

function getLyrics(track) {
  const title = track && track.title ? String(track.title).trim() : "";
  if (!title) return null;
  const artist = Array.isArray(track.artists) ? track.artists.join(", ").trim() : "";
  let exact = null;
  if (artist) {
    try {
      exact = fetchExact(track, title, artist);
    } catch (e) {
      if (/rate limited/.test(String(e.message))) throw e;
      host.log("exact lookup failed, falling back to search: " + e.message);
    }
  }
  if (exact && exact.synced) return exact;

  // A plain-only exact match is kept unless the search finds synced lyrics; a search failure keeps it too.
  let search;
  try {
    search = fetchSearch(track, title);
  } catch (e) {
    if (!exact) throw e;
    host.log("search failed, keeping plain exact-match lyrics: " + e.message);
    return exact;
  }
  if (search && search.synced) return search;
  return exact || search;
}
