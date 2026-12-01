/**
 * Optional: transcribe a video/voice/audio forwarded to the bot.
 * Requires OPENAI_API_KEY (Whisper). Without it, returns null and the pipeline
 * falls back to caption-only analysis. Telegram bots can download files ≤ 20 MB.
 */
const MAX_BYTES = 20 * 1024 * 1024;

function pickMedia(message) {
  if (!message) return null;
  const m = message.video || message.video_note || message.voice || message.audio || message.document;
  if (!m) return null;
  if (message.document && !/^(video|audio)\//.test(message.document.mime_type || '')) return null;
  return { file_id: m.file_id, size: m.file_size || 0, mime: m.mime_type || 'video/mp4' };
}

async function transcribeTelegramMedia(message, deps = {}) {
  const env = deps.env || process.env;
  const fetchFn = deps.fetch || globalThis.fetch;
  const media = pickMedia(message);
  if (!media) return { transcript: null, reason: 'no media' };
  if (!env.OPENAI_API_KEY) return { transcript: null, reason: 'OPENAI_API_KEY not set — caption-only analysis' };
  if (media.size > MAX_BYTES) return { transcript: null, reason: 'file exceeds 20 MB Telegram download limit' };

  const token = deps.botToken;
  const meta = await fetchFn(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(media.file_id)}`);
  const metaJson = await meta.json();
  if (!metaJson.ok) return { transcript: null, reason: `getFile failed: ${metaJson.description || meta.status}` };

  const fileRes = await fetchFn(`https://api.telegram.org/file/bot${token}/${metaJson.result.file_path}`);
  if (!fileRes.ok) return { transcript: null, reason: `file download failed: HTTP ${fileRes.status}` };
  const buf = Buffer.from(await fileRes.arrayBuffer());

  const form = new FormData();
  form.append('model', env.WHISPER_MODEL || 'whisper-1');
  form.append('response_format', 'text');
  form.append('file', new Blob([buf], { type: media.mime }), metaJson.result.file_path.split('/').pop() || 'media.mp4');

  const res = await fetchFn('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: form
  });
  if (!res.ok) return { transcript: null, reason: `whisper failed: HTTP ${res.status}` };
  const text = (await res.text()).trim();
  return { transcript: text || null, reason: text ? null : 'empty transcript' };
}

module.exports = { transcribeTelegramMedia, pickMedia, MAX_BYTES };
