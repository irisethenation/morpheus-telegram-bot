/**
 * Source ingestion: turn a social URL, pasted text, or Telegram caption into a
 * normalised "source" object the deconstructor can work on.
 *
 * Every network call goes through `http` (axios-compatible `get`) so tests can
 * inject fixtures. Nothing here throws on a fetch failure — the gap is recorded
 * in `source.gaps` and the pipeline carries on with whatever text it has.
 */
const axios = require('axios');

const URL_RE = /https?:\/\/[^\s<>()]+/i;

const PLATFORM_PATTERNS = [
  { platform: 'instagram', re: /(?:^|\.)instagram\.com$/i },
  { platform: 'tiktok', re: /(?:^|\.)tiktok\.com$/i },
  { platform: 'youtube', re: /(?:^|\.)(?:youtube\.com|youtu\.be)$/i },
  { platform: 'x', re: /(?:^|\.)(?:x\.com|twitter\.com)$/i },
  { platform: 'facebook', re: /(?:^|\.)(?:facebook\.com|fb\.watch)$/i },
  { platform: 'linkedin', re: /(?:^|\.)linkedin\.com$/i }
];

function detectPlatform(url) {
  let host;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'unknown';
  }
  const hit = PLATFORM_PATTERNS.find((p) => p.re.test(host));
  return hit ? hit.platform : 'web';
}

function extractUrl(text) {
  const m = String(text || '').match(URL_RE);
  if (!m) return null;
  // Trim trailing punctuation Telegram users often attach.
  return m[0].replace(/[.,;:!?)\]]+$/, '');
}

/** Drop Instagram's share-tracking params so the same reel dedupes. */
function canonicalUrl(url) {
  try {
    const u = new URL(url);
    ['fqnt', 'igsh', 'igshid', 'utm_source', 'utm_medium', 'utm_campaign', 'si', 'feature'].forEach((k) => u.searchParams.delete(k));
    u.hash = '';
    const s = u.toString();
    return s.endsWith('?') ? s.slice(0, -1) : s;
  } catch {
    return url;
  }
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function metaTag(html, property) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']*)["']`, 'i')
  const alt = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${property}["']`, 'i');
  const m = html.match(re) || html.match(alt);
  return m ? decodeEntities(m[1]) : null;
}

const UA = 'Mozilla/5.0 (compatible; MorpheusSwipe/1.0; +https://irise.academy)';

async function safeGet(http, url, opts = {}) {
  try {
    const res = await http.get(url, { timeout: 8000, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, ...opts });
    return { ok: true, data: res.data, status: res.status };
  } catch (err) {
    return { ok: false, error: err.response ? `HTTP ${err.response.status}` : err.message };
  }
}

// ── Platform fetchers ──────────────────────────────────────────────────────

async function fetchInstagram(url, http, env) {
  const out = { fields: {}, gaps: [] };
  const token = env.INSTAGRAM_OEMBED_TOKEN;
  if (token) {
    const api = `https://graph.facebook.com/v19.0/instagram_oembed?url=${encodeURIComponent(url)}&omitscript=true&access_token=${encodeURIComponent(token)}`;
    const r = await safeGet(http, api);
    if (r.ok && r.data) {
      out.fields.author = r.data.author_name;
      out.fields.caption = r.data.title || null;
      out.fields.thumbnail = r.data.thumbnail_url;
    } else {
      out.gaps.push(`Instagram oEmbed failed (${r.error}).`);
    }
  }
  if (!out.fields.caption) {
    const r = await safeGet(http, url);
    if (r.ok && typeof r.data === 'string') {
      const desc = metaTag(r.data, 'og:description') || metaTag(r.data, 'description');
      const title = metaTag(r.data, 'og:title');
      if (desc) out.fields.caption = desc;
      if (title) out.fields.title = title;
      out.fields.thumbnail = out.fields.thumbnail || metaTag(r.data, 'og:image');
      if (!desc) out.gaps.push('Instagram page returned no caption (login wall). Paste the caption or transcript.');
    } else {
      out.gaps.push(`Instagram page fetch failed (${r.error}). Paste the caption or transcript.`);
    }
  }
  out.gaps.push('Instagram exposes no transcript via API; spoken content must be pasted or forwarded as video.');
  return out;
}

async function fetchTikTok(url, http) {
  const out = { fields: {}, gaps: [] };
  const r = await safeGet(http, `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`);
  if (r.ok && r.data && typeof r.data === 'object') {
    out.fields.author = r.data.author_name;
    out.fields.caption = r.data.title;
    out.fields.thumbnail = r.data.thumbnail_url;
  } else {
    out.gaps.push(`TikTok oEmbed failed (${r.error}).`);
  }
  out.gaps.push('TikTok exposes no transcript via API; paste spoken content for a full read.');
  return out;
}

function youtubeId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('/')[0];
    if (u.pathname.startsWith('/shorts/')) return u.pathname.split('/')[2];
    return u.searchParams.get('v');
  } catch {
    return null;
  }
}

function parseTimedText(xml) {
  const lines = [];
  const re = /<text[^>]*start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
  let m;
  while ((m = re.exec(xml))) {
    const t = decodeEntities(m[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    if (t) lines.push({ start: Number(m[1]), text: t });
  }
  return lines;
}

async function fetchYouTube(url, http) {
  const out = { fields: {}, gaps: [] };
  const o = await safeGet(http, `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
  if (o.ok && o.data && typeof o.data === 'object') {
    out.fields.author = o.data.author_name;
    out.fields.title = o.data.title;
    out.fields.thumbnail = o.data.thumbnail_url;
  } else {
    out.gaps.push(`YouTube oEmbed failed (${o.error}).`);
  }
  const id = youtubeId(url);
  const page = id ? await safeGet(http, `https://www.youtube.com/watch?v=${id}&hl=en`) : { ok: false, error: 'no video id' };
  if (page.ok && typeof page.data === 'string') {
    const desc = metaTag(page.data, 'og:description');
    if (desc) out.fields.caption = desc;
    const tracks = page.data.match(/"captionTracks":(\[[^\]]*\])/);
    if (tracks) {
      try {
        const list = JSON.parse(tracks[1].replace(/\\u0026/g, '&'));
        const track = list.find((t) => /^en/.test(t.languageCode)) || list[0];
        if (track && track.baseUrl) {
          const tt = await safeGet(http, track.baseUrl);
          if (tt.ok && typeof tt.data === 'string') {
            const lines = parseTimedText(tt.data);
            if (lines.length) {
              out.fields.transcript = lines.map((l) => l.text).join(' ');
              out.fields.transcriptLines = lines;
            }
          }
        }
      } catch {
        out.gaps.push('YouTube caption track list could not be parsed.');
      }
    }
    if (!out.fields.transcript) out.gaps.push('No caption track found; paste the transcript for a full read.');
  } else {
    out.gaps.push(`YouTube page fetch failed (${page.error}).`);
  }
  return out;
}

async function fetchGeneric(url, http) {
  const out = { fields: {}, gaps: [] };
  const r = await safeGet(http, url);
  if (r.ok && typeof r.data === 'string') {
    out.fields.title = metaTag(r.data, 'og:title');
    out.fields.caption = metaTag(r.data, 'og:description') || metaTag(r.data, 'description');
    out.fields.thumbnail = metaTag(r.data, 'og:image');
    if (!out.fields.caption) out.gaps.push('Page exposed no description; paste the text.');
  } else {
    out.gaps.push(`Fetch failed (${r.error}). Paste the caption or transcript.`);
  }
  return out;
}

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * @param {object} input
 * @param {string} [input.text]        raw message text (may contain a URL and/or pasted copy)
 * @param {string} [input.caption]     Telegram media caption (forwarded reel)
 * @param {string} [input.transcript]  transcript supplied by a caller (e.g. Whisper on forwarded video)
 * @param {object} [deps]              { http, env }
 */
async function resolveSource(input, deps = {}) {
  const http = deps.http || axios;
  const env = deps.env || process.env;
  const text = String(input.text || '');
  const url = extractUrl(text) || extractUrl(input.caption || '');
  const pasted = url ? text.replace(url, '').replace(/^\/\w+/, '').trim() : text.replace(/^\/\w+/, '').trim();

  const source = {
    url: url ? canonicalUrl(url) : null,
    platform: url ? detectPlatform(url) : 'text',
    author: null,
    title: null,
    caption: input.caption && !extractUrl(input.caption) ? input.caption : null,
    transcript: input.transcript || null,
    thumbnail: null,
    pastedText: pasted || null,
    gaps: []
  };

  if (url) {
    let fetched;
    switch (source.platform) {
      case 'instagram': fetched = await fetchInstagram(url, http, env); break;
      case 'tiktok': fetched = await fetchTikTok(url, http); break;
      case 'youtube': fetched = await fetchYouTube(url, http); break;
      default: fetched = await fetchGeneric(url, http);
    }
    Object.assign(source, Object.fromEntries(Object.entries(fetched.fields).filter(([, v]) => v != null && v !== '')));
    source.gaps.push(...fetched.gaps);
  }

  // If the user pasted a long block alongside the URL, treat it as transcript.
  if (source.pastedText && source.pastedText.length > 160 && !source.transcript) {
    source.transcript = source.pastedText;
    source.gaps = source.gaps.filter((g) => !/paste the (caption|transcript)|paste spoken|paste the text/i.test(g));
  }

  source.hasContent = Boolean(source.transcript || source.caption || source.pastedText || source.title);
  return source;
}

/** Plain-text bundle of everything we know, for the model. */
function sourceToPrompt(source) {
  const parts = [];
  parts.push(`PLATFORM: ${source.platform}`);
  if (source.url) parts.push(`URL: ${source.url}`);
  if (source.author) parts.push(`AUTHOR: ${source.author}`);
  if (source.title) parts.push(`TITLE: ${source.title}`);
  if (source.caption) parts.push(`CAPTION:\n${source.caption}`);
  if (source.transcript) parts.push(`TRANSCRIPT:\n${source.transcript}`);
  if (source.pastedText && source.pastedText !== source.transcript) parts.push(`USER NOTES:\n${source.pastedText}`);
  if (source.gaps.length) parts.push(`DATA GAPS:\n- ${source.gaps.join('\n- ')}`);
  return parts.join('\n\n');
}

module.exports = {
  resolveSource, sourceToPrompt, extractUrl, detectPlatform, canonicalUrl,
  metaTag, parseTimedText, youtubeId, decodeEntities
};
