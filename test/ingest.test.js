const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveSource, extractUrl, detectPlatform, canonicalUrl, parseTimedText, metaTag } = require('../lib/ingest');
const { fakeHttp } = require('./helpers');

test('extractUrl pulls the first link and strips trailing punctuation', () => {
  assert.equal(extractUrl('look at this https://www.instagram.com/reel/Df6Fgf4qMP0/?fqnt=abc.'), 'https://www.instagram.com/reel/Df6Fgf4qMP0/?fqnt=abc');
  assert.equal(extractUrl('no link here'), null);
});

test('detectPlatform recognises the main networks', () => {
  assert.equal(detectPlatform('https://www.instagram.com/reel/x/'), 'instagram');
  assert.equal(detectPlatform('https://vm.tiktok.com/ZM123/'), 'tiktok');
  assert.equal(detectPlatform('https://youtu.be/abc'), 'youtube');
  assert.equal(detectPlatform('https://x.com/a/status/1'), 'x');
  assert.equal(detectPlatform('https://example.org/post'), 'web');
});

test('canonicalUrl drops Instagram share tracking params', () => {
  assert.equal(canonicalUrl('https://www.instagram.com/reel/Df6Fgf4qMP0/?fqnt=aHdkcTF3cGZxODNr&igsh=zz'), 'https://www.instagram.com/reel/Df6Fgf4qMP0/');
});

test('metaTag reads either attribute order and decodes entities', () => {
  const html = `<meta content="Tom &amp; Jerry" property="og:title"><meta property="og:description" content="It&#39;s fine">`;
  assert.equal(metaTag(html, 'og:title'), 'Tom & Jerry');
  assert.equal(metaTag(html, 'og:description'), "It's fine");
});

test('parseTimedText flattens YouTube caption XML', () => {
  const xml = `<transcript><text start="0.5" dur="2">Hello &amp; welcome</text><text start="2.5" dur="2"><b>second</b> line</text></transcript>`;
  const lines = parseTimedText(xml);
  assert.deepEqual(lines, [{ start: 0.5, text: 'Hello & welcome' }, { start: 2.5, text: 'second line' }]);
});

test('instagram: login wall → caption gap, pasted transcript fills it', async () => {
  const http = fakeHttp({ 'instagram.com/reel': '<html><title>Login</title></html>' });
  const text = 'https://www.instagram.com/reel/Df6Fgf4qMP0/?fqnt=abc\n' + 'Most people think the deed is the asset. '.repeat(6);
  const src = await resolveSource({ text }, { http, env: {} });
  assert.equal(src.platform, 'instagram');
  assert.equal(src.url, 'https://www.instagram.com/reel/Df6Fgf4qMP0/');
  assert.ok(src.transcript && src.transcript.startsWith('Most people'));
  assert.ok(src.hasContent);
  assert.ok(src.gaps.some((g) => /no transcript via API/.test(g)));
  assert.ok(!src.gaps.some((g) => /Paste the caption/.test(g)), 'paste gap removed once transcript supplied');
});

test('instagram: oEmbed token path populates author and caption', async () => {
  const http = fakeHttp({ 'graph.facebook.com': { author_name: 'irise.academy', title: 'Caption here', thumbnail_url: 'https://img' } });
  const src = await resolveSource({ text: 'https://www.instagram.com/reel/abc/' }, { http, env: { INSTAGRAM_OEMBED_TOKEN: 't' } });
  assert.equal(src.author, 'irise.academy');
  assert.equal(src.caption, 'Caption here');
  assert.ok(http.calls.some((u) => u.includes('graph.facebook.com')));
  assert.ok(!http.calls.some((u) => u === 'https://www.instagram.com/reel/abc/'), 'no page scrape when oEmbed succeeded');
});

test('instagram: fetch failure is recorded as a gap, not thrown', async () => {
  const http = fakeHttp({});
  const src = await resolveSource({ text: 'https://www.instagram.com/reel/abc/' }, { http, env: {} });
  assert.equal(src.hasContent, false);
  assert.ok(src.gaps.some((g) => /fetch failed/i.test(g)));
});

test('tiktok: oEmbed gives author + caption', async () => {
  const http = fakeHttp({ 'tiktok.com/oembed': { author_name: 'lawtok', title: 'Trusts explained in 30s #trust' } });
  const src = await resolveSource({ text: '/reverse https://www.tiktok.com/@lawtok/video/123' }, { http, env: {} });
  assert.equal(src.author, 'lawtok');
  assert.equal(src.caption, 'Trusts explained in 30s #trust');
  assert.equal(src.pastedText, null);
});

test('youtube: pulls oEmbed, description and English caption track', async () => {
  const page = `<meta property="og:description" content="Desc"> ... "captionTracks":[{"baseUrl":"https:\\/\\/www.youtube.com\\/api\\/timedtext?v=abc\\u0026lang=en","languageCode":"en"}] ...`;
  const http = fakeHttp({
    'youtube.com/oembed': { author_name: 'Chan', title: 'Why trusts', thumbnail_url: 'x' },
    'api/timedtext': '<transcript><text start="0">one</text><text start="1">two</text></transcript>',
    'watch?v=abc': page
  });
  const src = await resolveSource({ text: 'https://www.youtube.com/watch?v=abc' }, { http, env: {} });
  assert.equal(src.title, 'Why trusts');
  assert.equal(src.caption, 'Desc');
  assert.equal(src.transcript, 'one two');
  assert.equal(src.transcriptLines.length, 2);
});

test('text-only input becomes pastedText with platform=text', async () => {
  const src = await resolveSource({ text: '/reverse Here is a caption I copied' }, { http: fakeHttp({}), env: {} });
  assert.equal(src.platform, 'text');
  assert.equal(src.pastedText, 'Here is a caption I copied');
  assert.ok(src.hasContent);
});
