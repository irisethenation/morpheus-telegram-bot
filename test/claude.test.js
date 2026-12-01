const test = require('node:test');
const assert = require('node:assert/strict');
const { extractJson, chatJson } = require('../lib/claude');

test('extractJson handles fences, prose and arrays', () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Sure! Here it is: {"a":{"b":[1,2]}} hope that helps'), { a: { b: [1, 2] } });
  assert.deepEqual(extractJson('[1,2]'), [1, 2]);
  assert.throws(() => extractJson('no json'), /No JSON/);
});

test('chatJson retries once with a repair prompt', async () => {
  const replies = ['not json at all', '{"ok":true}'];
  const bodies = [];
  const post = async (_u, body) => { bodies.push(body); return { data: { choices: [{ message: { content: replies.shift() } }] } }; };
  const out = await chatJson({ system: 's', user: 'u', post });
  assert.deepEqual(out, { ok: true });
  assert.equal(bodies.length, 2);
  assert.match(bodies[1].messages[1].content, /not valid JSON/);
  assert.equal(bodies[1].temperature, 0);
});
