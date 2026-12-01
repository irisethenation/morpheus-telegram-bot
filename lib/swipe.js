/**
 * Swipe engine — orchestrates ingest → deconstruct → remap → store → render.
 * Exposed to the webhook as three operations: runSwipe, runHooks, listRecent.
 */
const { resolveSource } = require('./ingest');
const { deconstruct } = require('./deconstruct');
const { remap } = require('./remap');
const { renderReport, renderHooks, chunk, esc } = require('./format');
const { saveSwipe, listSwipes, configured } = require('./store');
const { chatJson } = require('./claude');
const { catalogueForPrompt, OFFERS, funnelUrl } = require('./offers');

const OFFER_KEYS = OFFERS.map((o) => o.key);

/** Parse "/reverse <url> [offer=key] [campaign=name]" style arguments. */
function parseArgs(text) {
  const opts = {};
  let rest = String(text || '');
  rest = rest.replace(/\b(offer|campaign)=([a-z0-9-]+)/gi, (_, k, v) => { opts[k.toLowerCase()] = v.toLowerCase(); return ''; });
  // Bare offer key as a word also works: "/remix <url> trust-formation"
  for (const key of OFFER_KEYS) {
    const re = new RegExp(`(^|\\s)${key}(\\s|$)`, 'i');
    if (!opts.offer && re.test(rest)) { opts.offer = key; rest = rest.replace(re, ' '); }
  }
  return { opts, text: rest.trim() };
}

/**
 * @param {object} input  { text, caption, transcript, chatId, requestedBy, mode: 'full'|'deconstruct'|'remix' }
 * @param {object} deps   { http, post, env }
 * @returns {Promise<{ chunks: string[], source, analysis, remix, stored }>}
 */
async function runSwipe(input, deps = {}) {
  const { opts, text } = parseArgs(input.text);
  const source = await resolveSource({ text, caption: input.caption, transcript: input.transcript }, deps);

  if (!source.hasContent) {
    const msg = [
      '⚠️ Nothing to analyse yet.',
      source.url ? `I could not pull content from ${esc(source.url)}.` : 'Send a link, forward the reel, or paste the caption/transcript.',
      source.gaps.length ? `\n${source.gaps.map((g) => `• ${esc(g)}`).join('\n')}` : '',
      '\nFastest path: forward the reel with its caption, or paste the spoken words under the link.'
    ].join('\n');
    return { chunks: [msg], source, analysis: null, remix: null, stored: { stored: false, reason: 'no content' } };
  }

  const analysis = await deconstruct(source, deps);
  let remix = null;
  if (input.mode !== 'deconstruct') {
    remix = await remap(analysis, { offerKey: opts.offer, campaign: opts.campaign, post: deps.post });
  }
  const stored = await saveSwipe({ source, analysis, remix, chatId: input.chatId, requestedBy: input.requestedBy }, deps);
  const chunks = renderReport({ source, analysis, remix });
  if (stored.stored) chunks.push(`💾 Saved to swipe file (${stored.id || 'ok'}).`);
  return { chunks, source, analysis, remix, stored };
}

const HOOKS_SYSTEM = `You write opening lines for short-form video and carousels for iRise Academy (trust law, lawful standing, family governance education) sold via genesis1.one.
Calm authority, UK register, no hype, no emojis, no "sovereign citizen" framing, no promises of legal outcomes. Engage on the merits: procedure, evidence, statute, equity.
Reply with ONLY JSON: { "topic": "", "hooks": [ { "text": "", "type": "curiosity-gap|contrarian|callout|story-open|bold-claim|question|pattern-interrupt", "offer_key": "" } ], "notes": [ "" ] }`;

async function runHooks(topic, deps = {}) {
  const { opts, text } = parseArgs(topic);
  if (!text) return { chunks: ['Usage: /hooks <topic> [offer=key]\nExample: /hooks why probate is optional offer=trust-formation'] };
  const user = `TOPIC: ${text}\n${opts.offer ? `TARGET OFFER: ${opts.offer}\n` : ''}\nOFFER CATALOGUE:\n${catalogueForPrompt()}\n\nWrite 10 hooks, each ≤ 14 words, each mapped to the offer it best sets up. Vary the type across all seven types.`;
  const payload = await chatJson({ system: HOOKS_SYSTEM, user, botName: 'Morpheus Swipe', maxTokens: 900, post: deps.post });
  payload.topic = payload.topic || text;
  return { chunks: renderHooks(payload), payload };
}

async function listRecent(deps = {}) {
  if (!configured(deps.env || process.env)) {
    return { chunks: ['💾 Swipe file not connected. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then apply supabase/marketing_swipes.sql.'] };
  }
  const rows = await listSwipes({ limit: 10 }, deps);
  if (!rows.length) return { chunks: ['💾 Swipe file is empty. Send a reel link to begin.'] };
  const lines = ['💾 *RECENT SWIPES*'];
  rows.forEach((r, i) => {
    lines.push(`${i + 1}. ${esc(r.platform)}${r.author ? ` @${esc(r.author)}` : ''} · ${esc(r.hook_type || '?')} → ${esc(r.primary_offer || '—')}${r.fit_score != null ? ` (${r.fit_score})` : ''}\n   ${esc(r.source_url || '')}`);
  });
  return { chunks: chunk(lines.join('\n')), rows };
}

function offersText() {
  const lines = ['🎯 *OFFER KEYS* (use with offer=key)'];
  for (const o of OFFERS) lines.push(`• *${o.key}* — ${esc(o.name)} ${esc(o.price)}\n  ${funnelUrl(o.key)}`);
  return chunk(lines.join('\n'));
}

module.exports = { runSwipe, runHooks, listRecent, offersText, parseArgs };
