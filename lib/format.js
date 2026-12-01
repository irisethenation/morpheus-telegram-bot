/**
 * Telegram rendering for swipe reports. Uses legacy Markdown (the bot's existing
 * parse_mode) and chunks to Telegram's 4096-char limit without splitting lines.
 */
const TELEGRAM_LIMIT = 4000;

/** Escape characters that break Telegram legacy Markdown inside user-sourced text. */
function esc(s) {
  return String(s ?? '').replace(/([_*`[])/g, '\\$1');
}

function list(items, bullet = '•') {
  if (!items || !items.length) return '—';
  return items.map((i) => `${bullet} ${esc(typeof i === 'string' ? i : JSON.stringify(i))}`).join('\n');
}

function chunk(text, limit = TELEGRAM_LIMIT) {
  const out = [];
  let cur = '';
  for (const line of String(text).split('\n')) {
    if (line.length > limit) {
      if (cur) { out.push(cur); cur = ''; }
      for (let i = 0; i < line.length; i += limit) out.push(line.slice(i, i + limit));
      continue;
    }
    if ((cur + '\n' + line).length > limit) { out.push(cur); cur = line; }
    else cur = cur ? cur + '\n' + line : line;
  }
  if (cur) out.push(cur);
  return out;
}

function renderSource(source) {
  const lines = ['🧬 *SOURCE*'];
  lines.push(`Platform: ${esc(source.platform)}${source.author ? ` · @${esc(source.author)}` : ''}`);
  if (source.url) lines.push(esc(source.url));
  if (source.title) lines.push(`Title: ${esc(source.title)}`);
  lines.push(`Transcript: ${source.transcript ? 'yes' : 'no'} · Caption: ${source.caption ? 'yes' : 'no'}`);
  if (source.gaps.length) lines.push(`\n⚠️ *Gaps*\n${list(source.gaps)}`);
  return lines.join('\n');
}

function renderDeconstruction(a) {
  const beats = (a.structure || []).map((b) => `${esc(b.beat)}${b.seconds ? ` (${esc(b.seconds)})` : ''} — ${esc(b.note)}`);
  return [
    '🔬 *DECONSTRUCTION*',
    esc(a.summary),
    '',
    `*Audience:* ${esc(a.audience?.who)} · ${esc(a.audience?.awareness_stage)} · sophistication ${esc(a.audience?.sophistication)}`,
    '',
    `*Hook* [${esc(a.hook?.type)}]\n"${esc(a.hook?.text)}"\n_${esc(a.hook?.why_it_works)}_`,
    '',
    `*Structure*\n${list(beats)}`,
    '',
    `*Pain:* ${esc(a.pain)}\n*Desire:* ${esc(a.desire)}\n*Enemy:* ${esc(a.enemy)}\n*Mechanism:* ${esc(a.mechanism)}`,
    '',
    `*Proof*\n${list(a.proof)}`,
    `*Objections handled*\n${list(a.objections_handled)}`,
    '',
    `*CTA* [${esc(a.cta?.type)} · friction ${esc(a.cta?.friction)}]: ${esc(a.cta?.text)}`,
    '',
    `*Format:* ${esc(a.format?.style)} · ${a.format?.length_seconds ? `${a.format.length_seconds}s · ` : ''}${esc(a.format?.pacing)}`,
    `*Retention devices*\n${list(a.format?.retention_devices)}`,
    `*Psychology*\n${list(a.psychology)}`,
    `*Virality factors*\n${list(a.virality_factors)}`,
    `*Weaknesses*\n${list(a.weaknesses)}`,
    '',
    `*Transferable pattern*\n${esc(a.transferable_pattern)}`,
    `_Confidence: ${esc(a.confidence)}_`
  ].join('\n');
}

function renderRemap(r) {
  const fits = (r.best_fit || []).map((f) => `${esc(f.offer_key)} (${f.fit_score}) — ${esc(f.reason)}`);
  const hooks = (r.hooks || []).map((h, i) => `${i + 1}. [${esc(h.type)}] ${esc(h.text)}`);
  const beats = (r.script?.beats || []).map((b) => `*${esc(b.beat)}*${b.seconds ? ` (${esc(b.seconds)})` : ''}\n🎙 ${esc(b.spoken)}${b.on_screen ? `\n🖥 ${esc(b.on_screen)}` : ''}`);
  const variants = (r.variants || []).map((v) => `${esc(v.platform)}: ${esc(v.adjustment)}`);
  return [
    '♻️ *iRISE REMIX*',
    `*Angle:* ${esc(r.angle)}`,
    '',
    `*Best-fit offers*\n${list(fits)}`,
    '',
    `*Hooks*\n${hooks.join('\n') || '—'}`,
    '',
    `*Script* — ${esc(r.primary_offer?.name)} · ${esc(r.script?.format)} · ~${r.script?.target_length_seconds || '?'}s\n\n${beats.join('\n\n') || '—'}`,
    '',
    `*Caption*\n${esc(r.caption?.text)}\n${(r.caption?.hashtags || []).map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`,
    r.caption?.cta_keyword ? `Comment keyword: *${esc(r.caption.cta_keyword)}*` : '',
    '',
    `*CTA*\n🎙 ${esc(r.cta?.spoken)}\n✍️ ${esc(r.cta?.written)}`,
    '',
    `*DM follow-up*\n${esc(r.dm_followup)}`,
    '',
    `*Platform variants*\n${list(variants)}`,
    `*Do not copy*\n${list(r.compliance_notes)}`,
    `*Test first*\n${list(r.test_plan)}`,
    '',
    `🔗 ${r.primary_link}`
  ].filter((l) => l !== undefined).join('\n');
}

function renderReport({ source, analysis, remix }) {
  const sections = [renderSource(source), renderDeconstruction(analysis)];
  if (remix) sections.push(renderRemap(remix));
  return chunk(sections.join('\n\n────────────\n\n'));
}

function renderHooks(payload) {
  const lines = ['🎣 *HOOK BANK* — ' + esc(payload.topic)];
  (payload.hooks || []).forEach((h, i) => lines.push(`${i + 1}. [${esc(h.type)} → ${esc(h.offer_key)}] ${esc(h.text)}`));
  if (payload.notes?.length) lines.push('', `*Notes*\n${list(payload.notes)}`);
  return chunk(lines.join('\n'));
}

module.exports = { esc, chunk, renderSource, renderDeconstruction, renderRemap, renderReport, renderHooks, TELEGRAM_LIMIT };
