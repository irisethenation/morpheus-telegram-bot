/** Router-level test: stub Telegram and OpenRouter, drive the Vercel handler directly. */
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.TELEGRAM_BOT_TOKEN_MORPHEUS = '1:m';
process.env.TELEGRAM_BOT_TOKEN_TRINITY = '1:t';
process.env.MORPHEUS_API_KEY = 'k';

const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const { fakePost } = require('./helpers');

const sent = [];
TelegramBot.prototype.sendMessage = async function (chatId, text) { sent.push({ token: this.token, chatId, text }); return {}; };

// Swipe flows call axios.get for oEmbed and axios.post for OpenRouter.
axios.get = async (url) => {
  if (url.includes('tiktok.com/oembed')) return { status: 200, data: { author_name: 'lawtok', title: 'Caption' } };
  throw new Error('ENOTFOUND');
};
axios.post = fakePost();

const handler = require('../webhook');

function req(text, { bot = 'morpheus', extra = {} } = {}) {
  return { method: 'POST', query: { bot }, body: { message: { chat: { id: 7 }, from: { id: 1, first_name: 'Iris' }, text, ...extra } } };
}
const res = () => ({ status() { return this; }, json(v) { this.body = v; return this; } });

test.beforeEach(() => { sent.length = 0; });

test('/reverse with a tiktok link runs the swipe engine on Morpheus', async () => {
  await handler(req('/reverse https://www.tiktok.com/@lawtok/video/1'), res());
  assert.match(sent[0].text, /Reverse-engineering tiktok content/);
  assert.ok(sent.some((m) => /iRISE REMIX/.test(m.text)));
  assert.ok(sent.every((m) => m.token === '1:m'));
});

test('bare instagram link is auto-routed to the swipe engine', async () => {
  await handler(req('https://www.instagram.com/reel/Df6Fgf4qMP0/?fqnt=aHdkcTF3cGZxODNr'), res());
  assert.match(sent[0].text, /Reverse-engineering instagram content/);
  assert.ok(sent.some((m) => /Nothing to analyse yet/.test(m.text)), 'login wall → guidance, not a crash');
});

test('/reverse with no arguments prints swipe engine usage', async () => {
  await handler(req('/reverse'), res());
  assert.match(sent[0].text, /SWIPE ENGINE/);
});

test('/offers lists keys with genesis1.one links', async () => {
  await handler(req('/offers'), res());
  assert.match(sent[0].text, /OFFER KEYS/);
  assert.match(sent[0].text, /genesis1\.one\/trust\/sovereign-legacy/);
});

test('/hooks writes a hook bank', async () => {
  await handler(req('/hooks probate'), res());
  assert.ok(sent.some((m) => /HOOK BANK/.test(m.text)));
});

test('Trinity ignores swipe commands and links (treated as chat)', async () => {
  await handler(req('/reverse https://www.tiktok.com/@a/video/1', { bot: 'trinity' }), res());
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Unknown command/);
  await handler(req('https://www.tiktok.com/@a/video/1', { bot: 'trinity' }), res());
  assert.equal(sent[1].token, '1:t');
  assert.ok(!/Reverse-engineering/.test(sent[1].text));
});

test('existing commands still work', async () => {
  await handler(req('/pricing'), res());
  assert.match(sent[0].text, /PRICE MATRIX/);
  await handler(req('/help'), res());
  assert.match(sent[1].text, /SWIPE ENGINE/);
});

test('forwarded video with caption triggers the swipe engine (no Whisper key → caption only)', async () => {
  delete process.env.OPENAI_API_KEY;
  await handler(req(undefined, { extra: { caption: 'Your deed is not your asset #trust', video: { file_id: 'f', file_size: 1000, mime_type: 'video/mp4' } } }), res());
  assert.match(sent[0].text, /Reverse-engineering this/);
  assert.ok(sent.some((m) => /DECONSTRUCTION/.test(m.text)));
});
