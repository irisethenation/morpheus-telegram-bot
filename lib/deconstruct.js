/**
 * Stage 1 — reverse-engineer a piece of content into its persuasion mechanics.
 * Output is strict JSON so the remap stage and the Supabase store can rely on shape.
 */
const { chatJson } = require('./claude');
const { sourceToPrompt } = require('./ingest');

const DECONSTRUCT_SYSTEM = `You are a direct-response strategist and short-form content analyst working for iRise Academy.
You reverse-engineer viral educational / authority content into reusable mechanics.
You are precise, non-generic, and you never invent facts about the source: where the transcript is missing you say so and work from the caption and format signals.
Reply with ONLY a JSON object matching the schema. No prose, no code fences.`;

const SCHEMA = `{
  "summary": "one sentence: what the piece is and what it is really selling",
  "audience": { "who": "", "awareness_stage": "unaware|problem-aware|solution-aware|product-aware|most-aware", "sophistication": "low|medium|high" },
  "hook": { "text": "verbatim or reconstructed opening line", "type": "curiosity-gap|contrarian|callout|story-open|bold-claim|question|pattern-interrupt|other", "why_it_works": "" },
  "structure": [ { "beat": "hook|context|problem|agitate|mechanism|proof|objection|cta|loop", "seconds": "approx or null", "note": "" } ],
  "pain": "", "desire": "", "enemy": "the villain or false belief being attacked",
  "mechanism": "the unique method / insight that makes the promise plausible",
  "proof": [ "..." ],
  "objections_handled": [ "..." ],
  "cta": { "text": "", "type": "comment-keyword|link-in-bio|follow|dm|save-share|none", "friction": "low|medium|high" },
  "format": { "style": "talking-head|text-on-screen|b-roll|skit|screen-record|carousel|other", "length_seconds": null, "pacing": "", "on_screen_text": "", "retention_devices": [ "..." ] },
  "psychology": [ "named levers, e.g. loss aversion, authority, social proof, open loop" ],
  "virality_factors": [ "..." ],
  "weaknesses": [ "where it under-delivers or over-claims" ],
  "transferable_pattern": "the abstract template, stated so it can be refilled with a different topic",
  "confidence": "high|medium|low — low when working from caption only"
}`;

async function deconstruct(source, deps = {}) {
  const user = `Reverse-engineer this content.\n\n${sourceToPrompt(source)}\n\nSCHEMA:\n${SCHEMA}`;
  const result = await chatJson({
    system: DECONSTRUCT_SYSTEM,
    user,
    botName: 'Morpheus Swipe',
    maxTokens: 1800,
    post: deps.post
  });
  result.source = {
    url: source.url, platform: source.platform, author: source.author || null, title: source.title || null,
    had_transcript: Boolean(source.transcript), gaps: source.gaps
  };
  return result;
}

module.exports = { deconstruct, DECONSTRUCT_SYSTEM, SCHEMA };
