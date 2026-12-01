const test = require('node:test');
const assert = require('node:assert/strict');
const { runSwipe, runHooks, parseArgs, listRecent } = require('../lib/swipe');
const { chunk, esc } = require('../lib/format');
const { fakePost, fakeHttp } = require('./helpers');

test('parseArgs lifts offer= / campaign= and bare offer keys', () => {
  assert.deepEqual(parseArgs('https://x.com/a offer=trust-formation campaign=q4'), { opts: { offer: 'trust-formation', campaign: 'q4' }, text: 'https://x.com/a' });
  assert.deepEqual(parseArgs('https://x.com/a sovereign-legacy'), { opts: { offer: 'sovereign-legacy' }, text: 'https://x.com/a' });
});

test('chunk respects the Telegram limit and never splits lines when it can avoid it', () => {
  const lines = Array.from({ length: 300 }, (_, i) => `line ${i} ${'x'.repeat(40)}`);
  const parts = chunk(lines.join('\n'), 1000);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(p.length <= 1000);
  assert.equal(parts.join('\n'), lines.join('\n'));
});

test('esc neutralises legacy-Markdown control characters', () => {
  assert.equal(esc('a_b*c`d[e'), 'a\\_b\\*c\\`d\\[e');
});

test('runSwipe end-to-end: tiktok link → analysis + remix + rendered chunks', async () => {
  const http = fakeHttp({ 'tiktok.com/oembed': { author_name: 'lawtok', title: 'Your house is not yours' } });
  const post = fakePost();
  const res = await runSwipe({ text: 'https://www.tiktok.com/@lawtok/video/1 offer=trust-formation', chatId: 1, requestedBy: 'T' }, { http, post, env: {} });
  assert.equal(res.analysis.hook.type, 'bold-claim');
  assert.equal(res.remix.primary_offer.key, 'trust-formation');
  assert.equal(post.calls.length, 2, 'one deconstruct call + one remap call');
  const text = res.chunks.join('\n');
  assert.match(text, /SOURCE/);
  assert.match(text, /DECONSTRUCTION/);
  assert.match(text, /iRISE REMIX/);
  assert.match(text, /genesis1\.one\/academy\/trust-formation/);
  assert.equal(res.stored.stored, false);
  for (const c of res.chunks) assert.ok(c.length <= 4000);
});

test('runSwipe deconstruct mode skips the remap call', async () => {
  const post = fakePost();
  const res = await runSwipe({ text: 'Pasted caption of a reel about probate and why it is slow for families.', mode: 'deconstruct' }, { http: fakeHttp({}), post, env: {} });
  assert.equal(post.calls.length, 1);
  assert.equal(res.remix, null);
  assert.ok(!res.chunks.join('').includes('iRISE REMIX'));
});

test('runSwipe with nothing fetchable returns guidance instead of calling the model', async () => {
  const post = fakePost();
  const res = await runSwipe({ text: 'https://www.instagram.com/reel/Df6Fgf4qMP0/?fqnt=aHdkcTF3cGZxODNr' }, { http: fakeHttp({}), post, env: {} });
  assert.equal(post.calls.length, 0);
  assert.match(res.chunks[0], /Nothing to analyse yet/);
  assert.match(res.chunks[0], /forward the reel/i);
});

test('runSwipe with forwarded caption + transcript analyses without a URL', async () => {
  const post = fakePost();
  const res = await runSwipe({ text: '', caption: 'Reel caption #trust', transcript: 'spoken words here' }, { http: fakeHttp({}), post, env: {} });
  assert.equal(res.source.platform, 'text');
  assert.match(post.calls[0].messages[1].content, /TRANSCRIPT:\nspoken words here/);
  assert.match(post.calls[0].messages[1].content, /CAPTION:\nReel caption/);
});

test('runSwipe stores to Supabase when configured', async () => {
  const http = fakeHttp({ 'tiktok.com/oembed': { author_name: 'a', title: 'b' } });
  const env = { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' };
  const res = await runSwipe({ text: 'https://www.tiktok.com/@a/video/1', chatId: 9 }, { http, post: fakePost(), env });
  assert.equal(res.stored.stored, true);
  assert.equal(res.stored.id, 'row-1');
  assert.ok(http.calls.some((u) => u === 'https://proj.supabase.co/rest/v1/marketing_swipes'));
  assert.match(res.chunks.at(-1), /Saved to swipe file/);
});

test('runHooks renders a numbered hook bank', async () => {
  const res = await runHooks('probate offer=trust-formation', { post: fakePost() });
  assert.match(res.chunks[0], /HOOK BANK/);
  assert.match(res.chunks[0], /1\. \[contrarian → trust-formation\]/);
  const usage = await runHooks('', { post: fakePost() });
  assert.match(usage.chunks[0], /Usage/);
});

test('listRecent explains when Supabase is not configured', async () => {
  const res = await listRecent({ env: {} });
  assert.match(res.chunks[0], /not connected/);
});
