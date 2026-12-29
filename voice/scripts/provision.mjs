#!/usr/bin/env node
/**
 * Provision (or re-sync) the Morpheus voice system in an ElevenLabs workspace from the
 * specs in voice/agents and voice/tools. Idempotent: matches tools and agents by name,
 * creates what is missing, updates prompts/tools/analysis on what exists, and writes
 * every id to voice/ids.json.
 *
 *   ELEVENLABS_API_KEY=... MORPHEUS_TOOL_KEY=... node voice/scripts/provision.mjs
 *   Options: --endpoint https://your-deployment/api/voice-tools   --client gem
 *
 * Reads .env from the repo root if present. Never prints secrets.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
loadDotEnv(path.join(root, '.env'));

const API = process.env.ELEVENLABS_API_HOST || 'https://api.elevenlabs.io';
const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) die('ELEVENLABS_API_KEY is not set. Run `npx -y @elevenlabs/cli@latest onboard init` first.');

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1]] : []).filter(Boolean));
const toolsSpec = readJson('voice/tools/tools.json');
const agentsSpec = readJson('voice/agents/agents.json');
const ids = fs.existsSync(path.join(root, 'voice/ids.json')) ? readJson('voice/ids.json') : { tools: {}, agents: {}, tests: {}, phone_numbers: {} };
const endpoint = args.endpoint || toolsSpec.endpoint;

// 1. Secret for the tool header
let secretId = ids.secret && ids.secret.secret_id;
const secrets = await api('GET', '/v1/convai/secrets');
const existingSecret = (secrets.secrets || []).find((s) => s.name === toolsSpec.secret_name);
if (existingSecret) secretId = existingSecret.secret_id;
if (!secretId) {
  if (!process.env.MORPHEUS_TOOL_KEY) die('MORPHEUS_TOOL_KEY is not set; it must match the value in Vercel.');
  const created = await api('POST', '/v1/convai/secrets', { type: 'new', name: toolsSpec.secret_name, value: process.env.MORPHEUS_TOOL_KEY });
  secretId = created.secret_id;
  log(`secret ${toolsSpec.secret_name} created`);
}
ids.secret = { name: toolsSpec.secret_name, secret_id: secretId };

// 2. Tools
const existingTools = (await api('GET', '/v1/convai/tools')).tools || [];
for (const t of toolsSpec.tools) {
  const body = toolBody(t, endpoint, secretId, toolsSpec.header);
  const found = existingTools.find((x) => x.tool_config && x.tool_config.name === t.name);
  if (found) {
    await api('PATCH', `/v1/convai/tools/${found.id}`, body);
    ids.tools[t.name] = found.id;
    log(`tool ${t.name} updated (${found.id})`);
  } else {
    const created = await api('POST', '/v1/convai/tools', body);
    ids.tools[t.name] = created.id;
    log(`tool ${t.name} created (${created.id})`);
  }
}

// 3. Agents
const existingAgents = (await api('GET', '/v1/convai/agents?page_size=100')).agents || [];
for (const a of agentsSpec.agents) {
  const prompt = fs.readFileSync(path.join(root, 'voice/agents', a.prompt_file), 'utf8');
  const d = agentsSpec.defaults;
  const placeholders = { ...d.dynamic_variable_placeholders };
  if (args.client) placeholders.client_slug = args.client;
  const config = {
    name: a.name,
    tags: a.tags,
    conversation_config: {
      agent: {
        first_message: a.first_message,
        language: d.language,
        dynamic_variables: { dynamic_variable_placeholders: placeholders },
        prompt: {
          prompt,
          llm: d.llm,
          temperature: d.temperature,
          timezone: d.timezone,
          ignore_default_personality: true,
          tool_ids: a.tools.map((n) => ids.tools[n]).filter(Boolean),
        },
      },
      tts: { voice_id: d.voice_id, model_id: d.tts_model_id },
      turn: { turn_timeout: 8, silence_end_call_timeout: 30, turn_eagerness: a.key === 'aftersales' ? 'patient' : 'normal' },
    },
    platform_settings: {
      evaluation: { criteria: a.evaluation.map((c) => ({ id: c.id, name: c.name, type: 'prompt', conversation_goal_prompt: c.prompt, use_knowledge_base: false })) },
      data_collection: a.data_collection,
    },
  };
  const found = existingAgents.find((x) => x.name === a.name) || (ids.agents[a.key] && { agent_id: ids.agents[a.key].agent_id });
  if (found) {
    await api('PATCH', `/v1/convai/agents/${found.agent_id}`, config);
    ids.agents[a.key] = { ...(ids.agents[a.key] || {}), agent_id: found.agent_id, name: a.name };
    log(`agent ${a.name} updated (${found.agent_id})`);
  } else {
    const created = await api('POST', '/v1/convai/agents/create', config);
    ids.agents[a.key] = { agent_id: created.agent_id, name: a.name };
    log(`agent ${a.name} created (${created.agent_id})`);
  }
  ids.agents[a.key].talk_url = `https://elevenlabs.io/app/talk-to?agent_id=${ids.agents[a.key].agent_id}`;
  ids.agents[a.key].dashboard_url = `https://elevenlabs.io/app/agents/agents/${ids.agents[a.key].agent_id}`;
}

fs.writeFileSync(path.join(root, 'voice/ids.json'), JSON.stringify(ids, null, 2) + '\n');
log('voice/ids.json written');
console.log('\nTalk to the agents:');
for (const [k, v] of Object.entries(ids.agents)) console.log(`  ${k.padEnd(11)} ${v.talk_url}`);

// ─── helpers ──────────────────────────────────────────────────────────────────
function toolBody(t, url, secret_id, header) {
  const properties = {
    action: { type: 'string', constant_value: t.name },
    conversation_id: { type: 'string', is_system_provided: true },
    client_slug: { type: 'string', dynamic_variable: 'client_slug' },
  };
  for (const [k, v] of Object.entries(t.properties)) properties[k] = { type: v.type, description: v.description, ...(v.enum ? { enum: v.enum } : {}) };
  return {
    tool_config: {
      type: 'webhook',
      name: t.name,
      description: t.description,
      response_timeout_secs: 20,
      assignments: (t.assignments || []).map((a) => ({ source: 'response', ...a })),
      api_schema: {
        url, method: 'POST', content_type: 'application/json',
        request_headers: { [header]: { secret_id }, 'X-Request-Source': 'elevenlabs-agent' },
        request_body_schema: { type: 'object', description: `${t.name} request`, properties, required: ['action', ...t.required] },
      },
    },
  };
}

async function api(method, p, body) {
  const res = await fetch(API + p, { method, headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) die(`${method} ${p} -> ${res.status}: ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}
function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')); }
function log(m) { console.log(`• ${m}`); }
function die(m) { console.error(`✗ ${m}`); process.exit(1); }
function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
