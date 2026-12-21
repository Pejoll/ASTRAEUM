/**
 * ASTRAEUM — Synced One-Line Music Lyrics (Wallpaper Engine Media Integration + LRCLIB)
 *
 * - Registers Wallpaper Engine media listeners synchronously at module evaluation.
 * - Fetches time-synced LRC lyrics from LRCLIB (free, no API key) with localStorage caching.
 * - Displays strictly ONE line at a time synced to live playback position.
 * - If a track has no synced lyrics, is paused/stopped, or lyrics are disabled, shows NOTHING.
 */

const LYRIC_CACHE_PREFIX = 'astraeum.lrc.v1.';
const CACHE_TTL_MS = 7 * 86400 * 1000;
const MISS_TTL_MS = 24 * 3600 * 1000;

// Module-level media state populated synchronously by Wallpaper Engine callbacks
let mediaTitle = '';
let mediaArtist = '';
let mediaAlbum = '';
let isPlaying = false;
let timelinePosSec = 0;
let timelineDurationSec = 0;
let timelineUpdatedMs = 0;
let onMediaUpdate = null;

if (typeof window !== 'undefined') {
  if (typeof window.wallpaperRegisterMediaPropertiesListener === 'function') {
    window.wallpaperRegisterMediaPropertiesListener((event) => {
      mediaTitle = String(event?.title || '').trim();
      mediaArtist = String(event?.artist || '').trim();
      mediaAlbum = String(event?.albumTitle || '').trim();
      if (onMediaUpdate) onMediaUpdate('properties');
    });
  }
  if (typeof window.wallpaperRegisterMediaPlaybackListener === 'function') {
    window.wallpaperRegisterMediaPlaybackListener((event) => {
      const playingVal = window.wallpaperMediaIntegration?.PLAYBACK_PLAYING ?? 1;
      isPlaying = event?.state === playingVal || event?.state === 'PLAYING' || event?.state === 1;
      if (onMediaUpdate) onMediaUpdate('playback');
    });
  }
  if (typeof window.wallpaperRegisterMediaTimelineListener === 'function') {
    window.wallpaperRegisterMediaTimelineListener((event) => {
      const pos = Number(event?.position);
      const dur = Number(event?.duration);
      if (Number.isFinite(pos) && pos >= 0) {
        timelinePosSec = pos;
        timelineUpdatedMs = performance.now();
      }
      if (Number.isFinite(dur) && dur > 0) {
        timelineDurationSec = dur;
      }
      if (onMediaUpdate) onMediaUpdate('timeline');
    });
  }
}

/**
 * Parses standard LRC synced lyrics (`[mm:ss.xx] text`) into sorted `{ timeSec, text }[]`.
 */
export function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const entries = [];
  const tagRe = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const times = [];
    let match;
    tagRe.lastIndex = 0;
    while ((match = tagRe.exec(rawLine)) !== null) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const fracRaw = match[3] || '0';
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      times.push(mins * 60 + secs + frac);
    }
    if (times.length === 0) continue;
    const text = rawLine.replace(tagRe, '').trim();
    for (const timeSec of times) {
      entries.push({ timeSec, text });
    }
  }

  entries.sort((a, b) => a.timeSec - b.timeSec);
  return entries;
}

/**
 * Returns the single active lyric line for `positionSec`, or `''` if none is active.
 */
export function getActiveLyricLine(lines, positionSec) {
  if (!Array.isArray(lines) || lines.length === 0 || !Number.isFinite(positionSec)) return '';
  const target = positionSec + 0.15;
  let lo = 0;
  let hi = lines.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeSec <= target) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best >= 0 ? lines[best].text : '';
}

function readCachedLyrics(trackKey) {
  try {
    if (typeof localStorage === 'undefined') return undefined;
    const raw = localStorage.getItem(LYRIC_CACHE_PREFIX + trackKey);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    const ttl = parsed.lrc ? CACHE_TTL_MS : MISS_TTL_MS;
    if (Date.now() - parsed.ts > ttl) return undefined;
    return parsed.lrc || null;
  } catch {
    return undefined;
  }
}

function writeCachedLyrics(trackKey, lrc) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LYRIC_CACHE_PREFIX + trackKey, JSON.stringify({ lrc: lrc || '', ts: Date.now() }));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchSyncedLyrics(artist, title, durationSec, signal) {
  if (!title || typeof fetch !== 'function') return null;

  // 1. Exact track lookup on LRCLIB
  const params = new URLSearchParams({ track_name: title });
  if (artist) params.set('artist_name', artist);
  if (durationSec > 10) params.set('duration', String(Math.round(durationSec)));

  try {
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, { signal });
    if (res.ok) {
      const data = await res.json();
      if (data && !data.instrumental && typeof data.syncedLyrics === 'string' && data.syncedLyrics.trim()) {
        return data.syncedLyrics;
      }
    }
  } catch (e) {
    if (e?.name === 'AbortError') return null;
  }

  // 2. Fuzzy search fallback (handles "(feat. ...)", Japanese/romaji variants, etc.)
  try {
    const q = artist ? `${artist} ${title}` : title;
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { signal });
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list)) {
        const hit = list.find((item) => item && !item.instrumental && typeof item.syncedLyrics === 'string' && item.syncedLyrics.trim());
        if (hit) return hit.syncedLyrics;
      }
    }
  } catch {
    // Offline or aborted: stay silent
  }

  return null;
}

export function createLyricsController(el, { enabled = true } = {}) {
  let isEnabled = Boolean(enabled);
  let activeTrackKey = '';
  let parsedLines = [];
  let lastRenderedText = '';
  let fetchAbort = null;
  let fadeTimer = null;

  function setDisplay(text) {
    if (!el) return;
    const clean = isEnabled && isPlaying ? String(text || '').trim() : '';
    if (clean === lastRenderedText) return;
    lastRenderedText = clean;

    if (fadeTimer) {
      clearTimeout(fadeTimer);
      fadeTimer = null;
    }

    if (!clean) {
      el.classList.remove('is-visible');
      fadeTimer = setTimeout(() => {
        if (!lastRenderedText) el.textContent = '';
      }, 320);
      return;
    }

    el.textContent = clean;
    el.classList.add('is-visible');
  }

  async function loadTrackLyrics() {
    if (!isEnabled || !mediaTitle) {
      parsedLines = [];
      setDisplay('');
      return;
    }
    const key = `${mediaArtist.toLowerCase()}|${mediaTitle.toLowerCase()}`;
    if (key === activeTrackKey) return;
    activeTrackKey = key;
    parsedLines = [];
    setDisplay('');

    if (fetchAbort) fetchAbort.abort();
    fetchAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const signal = fetchAbort?.signal;

    const cached = readCachedLyrics(key);
    if (cached !== undefined) {
      parsedLines = cached ? parseLrc(cached) : [];
      return;
    }

    const lrc = await fetchSyncedLyrics(mediaArtist, mediaTitle, timelineDurationSec, signal);
    if (key !== activeTrackKey) return; // Track changed while fetching
    writeCachedLyrics(key, lrc);
    parsedLines = lrc ? parseLrc(lrc) : [];
  }

  function handleMediaEvent(kind) {
    if (kind === 'properties') {
      loadTrackLyrics();
    } else if (kind === 'playback' && !isPlaying) {
      setDisplay('');
    }
  }

  onMediaUpdate = handleMediaEvent;
  if (mediaTitle) loadTrackLyrics();

  return {
    setEnabled(next) {
      isEnabled = Boolean(next);
      if (!isEnabled) {
        setDisplay('');
      } else if (mediaTitle) {
        activeTrackKey = '';
        loadTrackLyrics();
      }
    },
    update() {
      if (!isEnabled || !isPlaying || parsedLines.length === 0) {
        setDisplay('');
        return;
      }
      const elapsedSec = timelineUpdatedMs > 0 ? Math.max(0, (performance.now() - timelineUpdatedMs) / 1000) : 0;
      const posSec = timelinePosSec + elapsedSec;
      setDisplay(getActiveLyricLine(parsedLines, posSec));
    },
    dispose() {
      if (onMediaUpdate === handleMediaEvent) onMediaUpdate = null;
      if (fetchAbort) fetchAbort.abort();
      if (fadeTimer) clearTimeout(fadeTimer);
      setDisplay('');
    },
  };
}
