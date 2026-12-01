/**
 * Stage 2 — refill the extracted pattern with iRise Academy / trust offers and
 * route every CTA to genesis1.one.
 */
const { chatJson } = require('./claude');
const { catalogueForPrompt, getOffer, funnelUrl, OFFERS } = require('./offers');

const REMAP_SYSTEM = `You are the head of growth for iRise Academy (irise.academy) and its trust-delivery arm, selling through genesis1.one.
You take a deconstructed piece of competitor or adjacent content and rebuild it for iRise offers.

Positioning rules:
- Speak to adults building lawful standing, private express trusts and family governance. Engage on the merits: procedure, evidence, statute, equity.
- Never use "sovereign citizen" framing, never promise outcomes in court, never give the impression a product discharges debt or defeats jurisdiction. Sell education and professionally delivered structures.
- UK/Commonwealth register by default (£, "programme", trust law and equity vocabulary).
- Tone: calm authority. No hype adjectives, no emojis in scripts.
- The CTA must drive to genesis1.one. Use the placeholder {{LINK:<offer_key>}} wherever a link belongs; the system replaces it.

Reply with ONLY a JSON object matching the schema. No prose, no code fences.`;

const SCHEMA = `{
  "best_fit": [ { "offer_key": "", "reason": "", "fit_score": 0-100 } ],
  "angle": "the single strategic angle for the remix",
  "hooks": [ { "text": "", "type": "", "offer_key": "" } ],
  "script": { "offer_key": "", "format": "", "target_length_seconds": 0, "beats": [ { "beat": "", "seconds": "", "spoken": "", "on_screen": "" } ] },
  "caption": { "text": "", "hashtags": [ "..." ], "cta_keyword": "a single word viewers comment to get the link, or null" },
  "cta": { "spoken": "", "written": "", "offer_key": "" },
  "dm_followup": "the reply sent to anyone who comments the keyword, ending in {{LINK:<offer_key>}}",
  "variants": [ { "platform": "instagram|tiktok|youtube-shorts|x|linkedin", "adjustment": "" } ],
  "compliance_notes": [ "anything in the source we must NOT copy, and why" ],
  "test_plan": [ "what to A/B first" ]
}`;

const OFFER_KEYS = OFFERS.map((o) => o.key);

function resolveLinks(text, campaign) {
  return String(text || '').replace(/\{\{LINK:([a-z0-9-]+)\}\}/gi, (_, key) => funnelUrl(key, { campaign, content: key }));
}

function walk(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => walk(v, fn));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, fn)]));
  return value;
}

/**
 * @param {object} analysis   output of deconstruct()
 * @param {object} [opts]     { offerKey: force a target offer, campaign: utm_campaign value, post }
 */
async function remap(analysis, opts = {}) {
  const forced = opts.offerKey ? getOffer(opts.offerKey) : null;
  if (opts.offerKey && !forced) throw new Error(`Unknown offer key "${opts.offerKey}". Valid: ${OFFER_KEYS.join(', ')}`);

  const user = [
    'DECONSTRUCTED SOURCE:',
    JSON.stringify(analysis, null, 2),
    '',
    'iRISE OFFER CATALOGUE:',
    catalogueForPrompt(),
    '',
    forced ? `TARGET OFFER: ${forced.key} — write everything for this offer only.` : 'Pick the 1-3 best-fit offers; write the script for the top one.',
    '',
    'Produce: 7 hooks (vary type), a beat-by-beat script matching the source format and length, a platform caption, a comment-keyword CTA, the DM follow-up, and platform variants.',
    `SCHEMA:\n${SCHEMA}`
  ].join('\n');

  const raw = await chatJson({ system: REMAP_SYSTEM, user, botName: 'Morpheus Swipe', maxTokens: 2600, post: opts.post });
  const campaign = opts.campaign || 'swipe';
  const out = walk(raw, (s) => resolveLinks(s, campaign));

  // Guarantee a usable primary link even if the model dropped the placeholder.
  const primaryKey = (out.script && out.script.offer_key) || (out.best_fit && out.best_fit[0] && out.best_fit[0].offer_key) || (forced && forced.key) || 'complete-access';
  out.primary_offer = getOffer(primaryKey) || getOffer('complete-access');
  out.primary_link = funnelUrl(out.primary_offer.key, { campaign, content: out.primary_offer.key });
  return out;
}

module.exports = { remap, resolveLinks, REMAP_SYSTEM, SCHEMA };
