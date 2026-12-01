const test = require('node:test');
const assert = require('node:assert/strict');
const { remap, resolveLinks } = require('../lib/remap');
const { funnelUrl, getOffer, OFFERS } = require('../lib/offers');
const { fakePost, ANALYSIS } = require('./helpers');

test('funnelUrl routes to genesis1.one with attribution', () => {
  const u = new URL(funnelUrl('trust-formation', { campaign: 'reel-42', content: 'trust-formation' }));
  assert.equal(u.origin, 'https://genesis1.one');
  assert.equal(u.pathname, '/academy/trust-formation');
  assert.equal(u.searchParams.get('utm_source'), 'telegram');
  assert.equal(u.searchParams.get('utm_campaign'), 'reel-42');
  assert.equal(u.searchParams.get('utm_content'), 'trust-formation');
});

test('every offer has a unique key and slug', () => {
  assert.equal(new Set(OFFERS.map((o) => o.key)).size, OFFERS.length);
  assert.equal(new Set(OFFERS.map((o) => o.slug)).size, OFFERS.length);
  assert.ok(getOffer('sovereign-legacy'));
  assert.equal(getOffer('nope'), null);
});

test('resolveLinks replaces placeholders anywhere in text', () => {
  const out = resolveLinks('Go: {{LINK:agnotology}} and {{LINK:foundational-trust}}', 'c1');
  assert.ok(out.includes('https://genesis1.one/academy/agnotology?'));
  assert.ok(out.includes('https://genesis1.one/trust/foundational?'));
  assert.ok(!out.includes('{{LINK'));
});

test('remap resolves links deep in the payload and sets primary offer', async () => {
  const post = fakePost();
  const out = await remap(ANALYSIS, { post, campaign: 'test' });
  assert.equal(out.primary_offer.key, 'trust-formation');
  assert.ok(out.caption.text.includes('https://genesis1.one/academy/trust-formation?'));
  assert.ok(out.dm_followup.includes('utm_campaign=test'));
  assert.ok(!JSON.stringify(out).includes('{{LINK'));
});

test('remap with a forced offer tells the model and rejects unknown keys', async () => {
  const post = fakePost();
  await remap(ANALYSIS, { post, offerKey: 'sovereign-legacy' });
  assert.match(post.calls[0].messages[1].content, /TARGET OFFER: sovereign-legacy/);
  await assert.rejects(remap(ANALYSIS, { post, offerKey: 'bogus' }), /Unknown offer key/);
});
