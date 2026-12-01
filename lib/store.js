/**
 * Optional persistence to Supabase (PostgREST). No-op when SUPABASE_URL /
 * SUPABASE_SERVICE_ROLE_KEY are absent, so the bot runs stateless by default.
 * Table DDL: supabase/marketing_swipes.sql
 */
const axios = require('axios');

function configured(env = process.env) {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}

function headers(env) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };
}

async function saveSwipe({ source, analysis, remix, chatId, requestedBy }, deps = {}) {
  const env = deps.env || process.env;
  if (!configured(env)) return { stored: false, reason: 'supabase not configured' };
  const http = deps.http || axios;
  const row = {
    source_url: source.url,
    platform: source.platform,
    author: source.author,
    title: source.title,
    had_transcript: Boolean(source.transcript),
    hook_type: analysis.hook?.type || null,
    hook_text: analysis.hook?.text || null,
    cta_type: analysis.cta?.type || null,
    format_style: analysis.format?.style || null,
    primary_offer: remix?.primary_offer?.key || null,
    fit_score: remix?.best_fit?.[0]?.fit_score ?? null,
    confidence: analysis.confidence || null,
    analysis,
    remix: remix || null,
    telegram_chat_id: chatId != null ? String(chatId) : null,
    requested_by: requestedBy || null
  };
  try {
    const res = await http.post(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/marketing_swipes`, row, { headers: headers(env), timeout: 8000 });
    return { stored: true, id: res.data?.[0]?.id || null };
  } catch (err) {
    return { stored: false, reason: err.response ? `HTTP ${err.response.status}` : err.message };
  }
}

async function listSwipes({ limit = 10 } = {}, deps = {}) {
  const env = deps.env || process.env;
  if (!configured(env)) return [];
  const http = deps.http || axios;
  const url = `${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/marketing_swipes?select=id,created_at,platform,author,hook_type,primary_offer,fit_score,source_url&order=created_at.desc&limit=${limit}`;
  const res = await http.get(url, { headers: headers(env), timeout: 8000 });
  return res.data || [];
}

module.exports = { configured, saveSwipe, listSwipes };
