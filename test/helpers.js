/** Fake OpenRouter: returns canned JSON per prompt type so the pipeline is tested end-to-end offline. */
const ANALYSIS = {
  summary: 'A talking-head reel claiming most people hold property in the wrong name and selling a free guide.',
  audience: { who: 'UK homeowners 35-60', awareness_stage: 'problem-aware', sophistication: 'medium' },
  hook: { text: 'Your house is not yours. Legally.', type: 'bold-claim', why_it_works: 'Contradicts an assumed fact about the viewer.' },
  structure: [{ beat: 'hook', seconds: '0-3', note: 'bold claim' }, { beat: 'mechanism', seconds: '3-20', note: 'title vs beneficial ownership' }, { beat: 'cta', seconds: '20-28', note: 'comment TRUST' }],
  pain: 'exposure of the family home', desire: 'security', enemy: 'solicitors who never explain this',
  mechanism: 'legal title vs equitable interest', proof: ['claims 400 clients'], objections_handled: ['is this legal?'],
  cta: { text: 'Comment TRUST', type: 'comment-keyword', friction: 'low' },
  format: { style: 'talking-head', length_seconds: 28, pacing: 'fast', on_screen_text: 'captions', retention_devices: ['open loop'] },
  psychology: ['loss aversion', 'authority'], virality_factors: ['shareable claim'], weaknesses: ['no citation'],
  transferable_pattern: 'Bold claim → reframe a familiar asset → simple mechanism → keyword CTA', confidence: 'medium'
};

const REMIX = {
  best_fit: [{ offer_key: 'trust-formation', reason: 'same subject, deeper mechanism', fit_score: 91 }],
  angle: 'Legal title versus equitable interest, taught properly.',
  hooks: [{ text: 'The Land Registry shows who holds title, not who benefits.', type: 'contrarian', offer_key: 'trust-formation' }],
  script: { offer_key: 'trust-formation', format: 'talking-head', target_length_seconds: 30, beats: [{ beat: 'hook', seconds: '0-3', spoken: 'Title and benefit are two different things.', on_screen: 'TITLE ≠ BENEFIT' }] },
  caption: { text: 'Who holds title is not who benefits. Learn the distinction: {{LINK:trust-formation}}', hashtags: ['trustlaw', 'estateplanning'], cta_keyword: 'EQUITY' },
  cta: { spoken: 'Comment EQUITY and I will send the programme.', written: 'Comment EQUITY', offer_key: 'trust-formation' },
  dm_followup: 'Here is the programme: {{LINK:trust-formation}}',
  variants: [{ platform: 'tiktok', adjustment: 'faster cut' }],
  compliance_notes: ['Do not copy the "400 clients" claim.'],
  test_plan: ['hook 1 vs hook 2']
};

const HOOKS = { topic: 'probate', hooks: [{ text: 'Probate is a queue you chose to join.', type: 'contrarian', offer_key: 'trust-formation' }], notes: ['keep UK register'] };

function fakePost(overrides = {}) {
  const calls = [];
  const post = async (url, body) => {
    calls.push(body);
    const sys = body.messages[0].content;
    let payload;
    if (/reverse-engineer viral/i.test(sys)) payload = overrides.analysis || ANALYSIS;
    else if (/head of growth/i.test(sys)) payload = overrides.remix || REMIX;
    else if (/opening lines/i.test(sys)) payload = overrides.hooks || HOOKS;
    else payload = { text: 'generic' };
    const content = overrides.wrap ? overrides.wrap(payload) : JSON.stringify(payload);
    return { data: { choices: [{ message: { content } }] } };
  };
  post.calls = calls;
  return post;
}

/** Fake axios.get keyed by URL substring. */
function fakeHttp(routes) {
  const calls = [];
  return {
    calls,
    async get(url) {
      calls.push(url);
      for (const [needle, value] of Object.entries(routes)) {
        if (url.includes(needle)) {
          if (value instanceof Error) throw value;
          return { status: 200, data: value };
        }
      }
      const err = new Error('ENOTFOUND'); throw err;
    },
    async post(url, body) { calls.push(url); return { status: 201, data: [{ id: 'row-1', ...body }] }; }
  };
}

module.exports = { fakePost, fakeHttp, ANALYSIS, REMIX, HOOKS };
