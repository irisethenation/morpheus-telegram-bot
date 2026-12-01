/**
 * OpenRouter → Claude client shared by Morpheus, Trinity and the Swipe engine.
 * `post` is injectable so tests never touch the network.
 */
const axios = require('axios');

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = process.env.MORPHEUS_MODEL || 'anthropic/claude-sonnet-4-5';

function headers(botName) {
  return {
    Authorization: `Bearer ${process.env.MORPHEUS_API_KEY}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'https://morpheus-telegram-bot.vercel.app',
    'X-Title': `${botName} — iRise Nation`
  };
}

async function chat({ system, user, botName = 'Morpheus', maxTokens = 600, temperature, post = axios.post, model = DEFAULT_MODEL }) {
  const body = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ],
    max_tokens: maxTokens
  };
  if (temperature !== undefined) body.temperature = temperature;
  const response = await post(OPENROUTER_URL, body, { headers: headers(botName) });
  return response.data.choices[0].message.content;
}

/** Strip ```json fences and any prose around the first {...} or [...] block. */
function extractJson(text) {
  if (!text) throw new Error('Empty model response');
  let t = String(text).trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const start = t.search(/[[{]/);
  if (start === -1) throw new Error('No JSON object in model response');
  const open = t[start];
  const close = open === '{' ? '}' : ']';
  const end = t.lastIndexOf(close);
  if (end <= start) throw new Error('Unterminated JSON in model response');
  return JSON.parse(t.slice(start, end + 1));
}

/** Ask for JSON, retry once with a repair prompt if the first answer does not parse. */
async function chatJson(opts) {
  const first = await chat({ ...opts, temperature: opts.temperature ?? 0.4 });
  try {
    return extractJson(first);
  } catch (err) {
    const repair = await chat({
      ...opts,
      temperature: 0,
      user: `${opts.user}\n\nYour previous reply was not valid JSON (${err.message}). Reply with ONLY the JSON object, no prose, no code fences.`
    });
    return extractJson(repair);
  }
}

module.exports = { chat, chatJson, extractJson, OPENROUTER_URL, DEFAULT_MODEL };
