#!/usr/bin/env node
/**
 * Place a demo call with one of the Morpheus agents, from the Twilio number imported
 * into ElevenLabs. Places a real call that costs credits.
 *
 *   node voice/scripts/call.mjs sales +447700900123 --client gem
 *   node voice/scripts/call.mjs aftersales +447700900123 --name Amira --job "the mould treatment last week" --ref GEM-4F2A
 *
 * Needs ELEVENLABS_API_KEY and MORPHEUS_PHONE_NUMBER_ID (from .env or the environment).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
for (const line of fs.existsSync(path.join(root, '.env')) ? fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n') : []) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

const [agentKey, toNumber, ...rest] = process.argv.slice(2);
const opts = Object.fromEntries(rest.map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]] : [])).filter(Boolean));
if (!agentKey || !toNumber) { console.error('usage: call.mjs <sales|reception|aftersales> <+44...> [--client gem] [--name X] [--job "..."] [--ref GEM-XXXX]'); process.exit(1); }

const ids = JSON.parse(fs.readFileSync(path.join(root, 'voice/ids.json'), 'utf8'));
const agent = ids.agents[agentKey];
const phoneId = process.env.MORPHEUS_PHONE_NUMBER_ID || Object.values(ids.phone_numbers || {})[0];
if (!agent) { console.error(`no agent "${agentKey}" in voice/ids.json`); process.exit(1); }
if (!phoneId) { console.error('MORPHEUS_PHONE_NUMBER_ID is not set and voice/ids.json has no phone number. Import a Twilio number in ElevenLabs first (see voice/README.md step 6).'); process.exit(1); }

const dynamic_variables = {};
if (opts.client) dynamic_variables.client_slug = opts.client;
if (opts.name) dynamic_variables.caller_name = opts.name;
if (opts.job) dynamic_variables.job_summary = opts.job;
if (opts.ref) dynamic_variables.booking_ref = opts.ref;

const res = await fetch(`${process.env.ELEVENLABS_API_HOST || 'https://api.elevenlabs.io'}/v1/convai/twilio/outbound-call`, {
  method: 'POST',
  headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    agent_id: agent.agent_id,
    agent_phone_number_id: phoneId,
    to_number: toNumber,
    call_recording_enabled: true,
    conversation_initiation_client_data: { dynamic_variables },
  }),
});
const data = await res.json();
if (!res.ok) { console.error('call failed:', JSON.stringify(data)); process.exit(1); }
console.log(`Calling ${toNumber} as ${agent.name}. conversation_id=${data.conversation_id} callSid=${data.callSid || ''}`);
console.log(`Transcript and recording: https://elevenlabs.io/app/agents/history/${data.conversation_id}`);
