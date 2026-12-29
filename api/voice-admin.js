/**
 * MORPHEUS CONTROL DESK — admin API behind /admin.
 *
 * Proxies a small, safe subset of the ElevenLabs Agents API using the server-side
 * ELEVENLABS_API_KEY, so the operator can change how Morpheus is instructed (prompt,
 * first message, voice, model, client variables, knowledge) without the dashboard.
 *
 * Auth: every request carries `x-morpheus-admin-key` matching MORPHEUS_ADMIN_KEY.
 * Agents the desk may touch are the ones in voice/ids.json (or MORPHEUS_*_AGENT_ID).
 */

const fs = require('fs');
const path = require('path');

const env = (k, d = '') => (process.env[k] || d).trim();
const API = env('ELEVENLABS_API_HOST', 'https://api.elevenlabs.io');

function agentMap() {
  let ids = {};
  try { ids = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'voice', 'ids.json'), 'utf8')); } catch (_) { /* no ids.json in bundle */ }
  const fromFile = Object.fromEntries(Object.entries(ids.agents || {}).map(([k, v]) => [k, { agent_id: v.agent_id, name: v.name }]));
  const fromEnv = {
    sales: env('MORPHEUS_SALES_AGENT_ID'), reception: env('MORPHEUS_RECEPTION_AGENT_ID'), aftersales: env('MORPHEUS_AFTERSALES_AGENT_ID'),
  };
  for (const [k, id] of Object.entries(fromEnv)) if (id) fromFile[k] = { agent_id: id, name: (fromFile[k] && fromFile[k].name) || k };
  return fromFile;
}

async function xi(method, p, body, raw = false) {
  const res = await fetch(API + p, {
    method,
    headers: { 'xi-api-key': env('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) { const e = new Error(`ElevenLabs ${method} ${p} -> ${res.status}: ${text.slice(0, 400)}`); e.status = res.status; throw e; }
  return raw ? text : (text ? JSON.parse(text) : {});
}

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));

const actions = {
  /** Agents the desk controls, with talk links. */
  async list_agents() {
    const agents = agentMap();
    return { agents: Object.entries(agents).map(([key, v]) => ({ key, ...v, talk_url: `https://elevenlabs.io/app/talk-to?agent_id=${v.agent_id}`, dashboard_url: `https://elevenlabs.io/app/agents/agents/${v.agent_id}` })) };
  },

  /** Everything the desk edits, for one agent. */
  async get_agent({ agent_id }) {
    const a = await xi('GET', `/v1/convai/agents/${agent_id}`);
    const ag = a.conversation_config.agent;
    return {
      name: a.name,
      first_message: ag.first_message,
      language: ag.language,
      prompt: ag.prompt.prompt,
      llm: ag.prompt.llm,
      temperature: ag.prompt.temperature,
      voice_id: a.conversation_config.tts.voice_id,
      tts_model_id: a.conversation_config.tts.model_id,
      stability: a.conversation_config.tts.stability,
      speed: a.conversation_config.tts.speed,
      similarity_boost: a.conversation_config.tts.similarity_boost,
      dynamic_variables: (ag.dynamic_variables && ag.dynamic_variables.dynamic_variable_placeholders) || {},
      knowledge_base: ag.prompt.knowledge_base || [],
      tool_ids: ag.prompt.tool_ids || [],
    };
  },

  /** Save instructions: prompt, first message, model, temperature, client variables. */
  async save_instructions({ agent_id, prompt, first_message, llm, temperature, dynamic_variables, name }) {
    const body = { conversation_config: { agent: { prompt: {} } } };
    if (name) body.name = name;
    if (typeof first_message === 'string') body.conversation_config.agent.first_message = first_message;
    if (typeof prompt === 'string') body.conversation_config.agent.prompt.prompt = prompt;
    if (llm) body.conversation_config.agent.prompt.llm = llm;
    if (temperature !== undefined && temperature !== '') body.conversation_config.agent.prompt.temperature = Number(temperature);
    if (dynamic_variables && typeof dynamic_variables === 'object') body.conversation_config.agent.dynamic_variables = { dynamic_variable_placeholders: dynamic_variables };
    const a = await xi('PATCH', `/v1/convai/agents/${agent_id}`, body);
    return { ok: true, version_id: a.version_id || null, saved: Object.keys(body.conversation_config.agent) };
  },

  /** Save the voice and its delivery settings. */
  async save_voice({ agent_id, voice_id, tts_model_id, stability, speed, similarity_boost }) {
    const tts = {};
    if (voice_id) tts.voice_id = voice_id;
    if (tts_model_id) tts.model_id = tts_model_id;
    for (const [k, v] of Object.entries({ stability, speed, similarity_boost })) if (v !== undefined && v !== '') tts[k] = Number(v);
    const a = await xi('PATCH', `/v1/convai/agents/${agent_id}`, { conversation_config: { tts } });
    return { ok: true, version_id: a.version_id || null, tts };
  },

  /** Voices available to the workspace (own, cloned and added library voices). */
  async list_voices() {
    const v = await xi('GET', '/v2/voices?page_size=100');
    return { voices: (v.voices || []).map((x) => ({ voice_id: x.voice_id, name: x.name, category: x.category, labels: x.labels || {}, preview_url: x.preview_url })) };
  },

  /** Short speech sample in a candidate voice, returned as base64 MP3. */
  async preview_voice({ voice_id, text }) {
    const res = await fetch(`${API}/v1/text-to-speech/${encodeURIComponent(voice_id)}?output_format=mp3_22050_32`, {
      method: 'POST',
      headers: { 'xi-api-key': env('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: (text || 'Hello, this is Morpheus, the assistant for GEM The Agency. Have I caught you at an okay time?').slice(0, 300), model_id: 'eleven_flash_v2_5' }),
    });
    if (!res.ok) throw new Error(`preview failed ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return { audio_base64: Buffer.from(await res.arrayBuffer()).toString('base64'), mime: 'audio/mpeg' };
  },

  /** Add a knowledge document (facts, prices, FAQs) and attach it to the agent. */
  async add_knowledge({ agent_id, name, text }) {
    if (!name || !text) throw new Error('name and text are required');
    const doc = await xi('POST', '/v1/convai/knowledge-base/text', { name, text });
    const a = await xi('GET', `/v1/convai/agents/${agent_id}`);
    const existing = a.conversation_config.agent.prompt.knowledge_base || [];
    const knowledge_base = [...existing.filter((d) => d.id !== doc.id), { type: 'text', name, id: doc.id, usage_mode: 'auto' }];
    await xi('PATCH', `/v1/convai/agents/${agent_id}`, { conversation_config: { agent: { prompt: { knowledge_base } } } });
    return { ok: true, document_id: doc.id, knowledge_base };
  },

  /** Detach a knowledge document from the agent (the document itself is kept). */
  async remove_knowledge({ agent_id, document_id }) {
    const a = await xi('GET', `/v1/convai/agents/${agent_id}`);
    const knowledge_base = (a.conversation_config.agent.prompt.knowledge_base || []).filter((d) => d.id !== document_id);
    await xi('PATCH', `/v1/convai/agents/${agent_id}`, { conversation_config: { agent: { prompt: { knowledge_base } } } });
    return { ok: true, knowledge_base };
  },

  /** Run the agent's attached tests and return the run id. */
  async run_tests({ agent_id }) {
    const a = await xi('GET', `/v1/convai/agents/${agent_id}`);
    const attached = (a.platform_settings && a.platform_settings.testing && a.platform_settings.testing.attached_tests) || [];
    if (!attached.length) return { ok: false, error: 'No tests attached to this agent.' };
    const run = await xi('POST', `/v1/convai/agents/${agent_id}/run-tests`, { tests: attached.map((t) => ({ test_id: t.test_id })) });
    return { ok: true, test_invocation_id: run.id, count: attached.length };
  },

  async test_summary({ test_invocation_id }) {
    const r = await xi('GET', `/v1/convai/test-invocations/${test_invocation_id}`);
    return { runs: (r.test_runs || []).map((t) => ({ test_name: t.test_name, status: t.status, rationale: t.condition_result && t.condition_result.rationale ? t.condition_result.rationale.summary : null })) };
  },

  /** Latest conversations with outcome, for a quick read of how calls are going. */
  async recent_conversations({ agent_id }) {
    const c = await xi('GET', `/v1/convai/conversations?agent_id=${agent_id}&page_size=10`);
    return { conversations: (c.conversations || []).map((x) => ({ id: x.conversation_id, started: x.start_time_unix_secs, duration_secs: x.call_duration_secs, status: x.status, success: x.call_successful, summary: x.transcript_summary || x.call_summary_title || null, url: `https://elevenlabs.io/app/agents/history/${x.conversation_id}` })) };
  },
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const adminKey = env('MORPHEUS_ADMIN_KEY');
  if (!adminKey) return res.status(503).json({ error: 'MORPHEUS_ADMIN_KEY is not set in Vercel.' });
  if (req.headers['x-morpheus-admin-key'] !== adminKey) return res.status(401).json({ error: 'bad admin key' });
  if (!env('ELEVENLABS_API_KEY')) return res.status(503).json({ error: 'ELEVENLABS_API_KEY is not set in Vercel.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const fn = actions[body.action];
  if (!fn) return res.status(400).json({ error: `unknown action ${body.action}`, actions: Object.keys(actions) });

  // Only the Morpheus agents this deployment knows about can be touched.
  if (body.agent_id) {
    const allowed = Object.values(agentMap()).map((a) => a.agent_id);
    if (allowed.length && !allowed.includes(body.agent_id)) return res.status(403).json({ error: 'agent not managed by this desk' });
  }

  try {
    return res.status(200).json(await fn(body));
  } catch (err) {
    console.error('[voice-admin]', body.action, err.message);
    return res.status(err.status === 401 ? 502 : 500).json({ error: err.message });
  }
};
