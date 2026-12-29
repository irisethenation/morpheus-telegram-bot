/**
 * MORPHEUS VOICE TOOLS — Vercel serverless endpoint called by the ElevenLabs agents.
 *
 * One URL, one POST body, `action` picks the operation. Every action is idempotent
 * where it can be and returns a small JSON object the agent can read aloud.
 *
 * Security: the ElevenLabs webhook tools send `x-morpheus-tool-key`. When
 * MORPHEUS_TOOL_KEY is set, the header must match. When ELEVENLABS_API_KEY is also
 * set, the `conversation_id` the platform injects is verified against ElevenLabs.
 *
 * Storage: Supabase when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set, otherwise
 * an in-memory demo store (survives only within a warm function instance).
 */

const crypto = require('crypto');

const env = (k, d = '') => (process.env[k] || d).trim();
const TZ = 'Europe/London';

// ─── Storage ──────────────────────────────────────────────────────────────────
const memory = { leads: [], bookings: [], payments: [], aftersales: [] };

async function sb(path, { method = 'GET', body, query = '' } = {}) {
  const url = env('SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/${path}${query}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: method === 'POST' ? 'return=representation' : 'return=representation',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`supabase ${path} ${res.status}: ${await res.text()}`);
  return res.json();
}

async function insert(table, row) {
  const saved = await sb(table, { method: 'POST', body: row });
  if (saved) return saved[0];
  memory[table].push(row);
  return row;
}

async function findBooking({ booking_ref, phone, email }) {
  if (env('SUPABASE_URL')) {
    const q = booking_ref
      ? `?booking_ref=eq.${encodeURIComponent(booking_ref)}`
      : phone
        ? `?phone=eq.${encodeURIComponent(normalisePhone(phone))}&order=created_at.desc&limit=1`
        : `?email=ilike.${encodeURIComponent(email)}&order=created_at.desc&limit=1`;
    const rows = await sb('bookings', { query: q });
    return rows && rows[0];
  }
  return [...memory.bookings].reverse().find(
    (b) =>
      (booking_ref && b.booking_ref === booking_ref.toUpperCase()) ||
      (phone && b.phone === normalisePhone(phone)) ||
      (email && b.email && b.email.toLowerCase() === String(email).toLowerCase()),
  );
}

async function bookedSlots(client_slug) {
  if (env('SUPABASE_URL')) {
    const rows = await sb('bookings', {
      query: `?client_slug=eq.${encodeURIComponent(client_slug)}&status=neq.cancelled&select=slot_iso`,
    });
    return new Set((rows || []).map((r) => r.slot_iso));
  }
  return new Set(memory.bookings.filter((b) => b.client_slug === client_slug).map((b) => b.slot_iso));
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function normalisePhone(p) {
  if (!p) return '';
  let s = String(p).replace(/[^\d+]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  if (s.startsWith('0')) s = `+44${s.slice(1)}`;
  if (!s.startsWith('+')) s = `+${s}`;
  return s;
}

function bookingRef(prefix = 'GEM') {
  return `${prefix}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function londonParts(date) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false,
  });
  return Object.fromEntries(f.formatToParts(date).map((p) => [p.type, p.value]));
}

function speakSlot(iso) {
  const p = londonParts(new Date(iso));
  const h = Number(p.hour);
  const ampm = h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening';
  const hour12 = ((h + 11) % 12) + 1;
  return `${p.weekday} ${p.day} ${p.month} at ${hour12}${p.minute !== '00' ? `:${p.minute}` : ''} ${ampm}`;
}

/** ISO instant for a London wall-clock hour on a YYYY-MM-DD date (handles GMT/BST). */
function londonIso(ymd, hour) {
  const guess = new Date(`${ymd}T${String(hour).padStart(2, '0')}:00:00Z`);
  const drift = Number(londonParts(guess).hour) - hour; // 1 in BST, 0 in GMT
  const offset = drift === 1 ? '+01:00' : '+00:00';
  return `${ymd}T${String(hour).padStart(2, '0')}:00:00${offset}`;
}

/** Next working-day slots, two per day (10:00 and 14:00 London), skipping booked ones. */
async function availableSlots(client_slug, count = 2, urgency = 'standard') {
  const booked = await bookedSlots(client_slug);
  const out = [];
  const start = new Date();
  // Urgent: offer from tomorrow. Standard: offer from the day after, leaving a day for the client's team.
  for (let d = urgency === 'urgent' ? 1 : 2; out.length < count && d < 15; d++) {
    const day = new Date(start.getTime() + d * 86400000);
    const dow = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' }).format(day);
    if (dow === 'Sat' || dow === 'Sun') continue;
    for (const hour of [10, 14]) {
      const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(day); // YYYY-MM-DD
      const iso = londonIso(ymd, hour);
      if (booked.has(iso)) continue;
      out.push({ slot_iso: iso, spoken: speakSlot(iso) });
      if (out.length >= count) break;
    }
  }
  return out;
}

// ─── Side channels ────────────────────────────────────────────────────────────
async function notifyOperator(text) {
  const token = env('TELEGRAM_BOT_TOKEN_MORPHEUS');
  const chat = env('OPERATOR_TELEGRAM_CHAT_ID');
  if (!token || !chat) return { sent: false, reason: 'OPERATOR_TELEGRAM_CHAT_ID not set' };
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: 'Markdown' }),
  });
  return { sent: res.ok };
}

async function sendEmail({ to, name, subject, html }) {
  const key = env('BREVO_API_KEY');
  if (!key || !to) return { sent: false, reason: key ? 'no recipient' : 'BREVO_API_KEY not set' };
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: env('BREVO_SENDER_EMAIL', 'bookings@gemtheagency.com'), name: env('BREVO_SENDER_NAME', 'GEM The Agency') },
      to: [{ email: to, name: name || to }],
      subject,
      htmlContent: html,
    }),
  });
  return { sent: res.ok, status: res.status };
}

async function stripeCheckout({ amount_gbp, description, customer_email, booking_ref, client_slug }) {
  const key = env('STRIPE_SECRET_KEY');
  if (!key) return { url: null, reason: 'STRIPE_SECRET_KEY not set' };
  const base = env('PUBLIC_BASE_URL', 'https://gemtheagency.com');
  const params = new URLSearchParams({
    mode: 'payment',
    'line_items[0][price_data][currency]': 'gbp',
    'line_items[0][price_data][unit_amount]': String(Math.round(Number(amount_gbp) * 100)),
    'line_items[0][price_data][product_data][name]': description,
    'line_items[0][quantity]': '1',
    success_url: `${base}/booking-confirmed?ref=${encodeURIComponent(booking_ref || '')}`,
    cancel_url: `${base}/booking-cancelled?ref=${encodeURIComponent(booking_ref || '')}`,
    'metadata[booking_ref]': booking_ref || '',
    'metadata[client_slug]': client_slug || '',
  });
  if (customer_email) params.set('customer_email', customer_email);
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`stripe ${res.status}: ${data.error && data.error.message}`);
  return { url: data.url, session_id: data.id };
}

async function verifyConversation(conversation_id) {
  const key = env('ELEVENLABS_API_KEY');
  if (!key || !conversation_id) return true; // verification only when configured
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(conversation_id)}`, {
    headers: { 'xi-api-key': key },
  });
  return res.ok;
}

// ─── Actions ──────────────────────────────────────────────────────────────────
const actions = {
  async check_availability(b) {
    const slots = await availableSlots(b.client_slug || 'gem', 2, b.urgency);
    return {
      ok: true,
      slots,
      say: slots.length
        ? `Two options: ${slots[0].spoken}, or ${slots[1] ? slots[1].spoken : 'a later date'}.`
        : 'No open slots in the next two weeks, offer a callback.',
    };
  },

  async book_site_visit(b) {
    const required = ['name', 'phone', 'service', 'postcode', 'slot_iso'];
    const missing = required.filter((k) => !b[k]);
    if (missing.length) return { ok: false, error: `missing: ${missing.join(', ')}` };
    const ref = bookingRef((b.client_slug || 'GEM').slice(0, 3).toUpperCase());
    const row = {
      booking_ref: ref,
      client_slug: b.client_slug || 'gem',
      name: b.name,
      phone: normalisePhone(b.phone),
      email: b.email || null,
      postcode: String(b.postcode).toUpperCase(),
      service: b.service,
      caller_type: b.caller_type || null,
      urgency: b.urgency || 'standard',
      slot_iso: b.slot_iso,
      notes: b.notes || null,
      status: 'booked',
      conversation_id: b.conversation_id || null,
      created_at: new Date().toISOString(),
    };
    await insert('bookings', row);
    const when = speakSlot(b.slot_iso);
    const email = await sendEmail({
      to: b.email,
      name: b.name,
      subject: `Your site visit is booked: ${when} (ref ${ref})`,
      html: `<p>Hello ${b.name},</p><p>Your <strong>${b.service}</strong> site visit at <strong>${row.postcode}</strong> is booked for <strong>${when}</strong>.</p><p>Reference: <strong>${ref}</strong>. Reply to this email or call us to change it.</p><p>${env('BREVO_SENDER_NAME', 'GEM The Agency')}</p>`,
    });
    await notifyOperator(`📅 *Site visit booked* ${ref}\n${b.name} · ${row.phone}${b.email ? ` · ${b.email}` : ''}\n${b.service} · ${row.postcode} · ${when}\nUrgency: ${row.urgency}${b.notes ? `\nNotes: ${b.notes}` : ''}`);
    return { ok: true, booking_ref: ref, when, email_sent: email.sent, say: `Booked for ${when}. Reference ${ref.split('').join(' ')}.${email.sent ? ' Confirmation email sent.' : ''}` };
  },

  async create_deposit_link(b) {
    if (!b.amount_gbp) return { ok: false, error: 'missing amount_gbp' };
    const ref = b.booking_ref || bookingRef('PAY');
    const description = b.description || `Deposit for ${b.service || 'booking'} (${ref})`;
    const pay = await stripeCheckout({ amount_gbp: b.amount_gbp, description, customer_email: b.email, booking_ref: ref, client_slug: b.client_slug });
    const row = { booking_ref: ref, client_slug: b.client_slug || 'gem', amount_gbp: Number(b.amount_gbp), description, email: b.email || null, phone: b.phone ? normalisePhone(b.phone) : null, url: pay.url, session_id: pay.session_id || null, status: pay.url ? 'link_sent' : 'pending_config', created_at: new Date().toISOString() };
    await insert('payments', row);
    let delivered = { sent: false };
    if (pay.url) {
      delivered = await sendEmail({ to: b.email, name: b.name, subject: `Secure payment link: ${description}`, html: `<p>Hello ${b.name || ''},</p><p>Pay your deposit of <strong>£${Number(b.amount_gbp).toFixed(2)}</strong> securely here:</p><p><a href="${pay.url}">${pay.url}</a></p><p>Reference ${ref}. Your booking is confirmed the moment payment lands.</p>` });
    }
    await notifyOperator(`💳 *Deposit link* ${ref}: £${Number(b.amount_gbp).toFixed(2)} for ${b.name || 'caller'}${pay.url ? '' : ' (Stripe not configured)'}`);
    return { ok: true, booking_ref: ref, link_created: Boolean(pay.url), delivered_by_email: delivered.sent, say: pay.url ? `Secure payment link for £${Number(b.amount_gbp).toFixed(2)} sent${delivered.sent ? ' to your email' : ''}. Reference ${ref}.` : 'Payment link could not be created. Tell the caller the team will send it within the hour.' };
  },

  async lookup_booking(b) {
    const found = await findBooking(b);
    if (!found) return { ok: true, found: false, say: 'No booking found for those details.' };
    return { ok: true, found: true, booking_ref: found.booking_ref, name: found.name, service: found.service, postcode: found.postcode, when: speakSlot(found.slot_iso), status: found.status, say: `${found.name}, ${found.service} at ${found.postcode}, ${speakSlot(found.slot_iso)}, status ${found.status}.` };
  },

  async log_lead(b) {
    const row = { client_slug: b.client_slug || 'gem', name: b.name || null, phone: b.phone ? normalisePhone(b.phone) : null, email: b.email || null, postcode: b.postcode || null, service: b.service || null, caller_type: b.caller_type || null, urgency: b.urgency || null, stage: b.stage || 'enquiry', blocker: b.blocker || null, summary: b.summary || null, callback_requested: Boolean(b.callback_requested), conversation_id: b.conversation_id || null, created_at: new Date().toISOString() };
    await insert('leads', row);
    await notifyOperator(`🧲 *Lead* (${row.stage}) ${row.name || 'unknown'} · ${row.phone || ''}\n${row.service || ''} · ${row.postcode || ''}${row.blocker ? `\nBlocker: ${row.blocker}` : ''}${row.callback_requested ? '\n☎️ Callback requested' : ''}${row.summary ? `\n${row.summary}` : ''}`);
    return { ok: true, say: 'Logged.' };
  },

  async record_aftersales(b) {
    const row = { client_slug: b.client_slug || 'gem', booking_ref: b.booking_ref || null, name: b.name || null, phone: b.phone ? normalisePhone(b.phone) : null, email: b.email || null, satisfaction: b.satisfaction ? Number(b.satisfaction) : null, issue: b.issue || null, wants_callback: Boolean(b.wants_callback), review_consent: Boolean(b.review_consent), upsell_interest: b.upsell_interest || null, conversation_id: b.conversation_id || null, created_at: new Date().toISOString() };
    await insert('aftersales', row);
    let review = { sent: false };
    if (row.review_consent && row.email) {
      review = await sendEmail({ to: row.email, name: row.name, subject: 'Thank you. One quick favour?', html: `<p>Hello ${row.name || ''},</p><p>Thank you for choosing us. A short review helps other homeowners and landlords find us:</p><p><a href="${env('REVIEW_URL', env('PUBLIC_BASE_URL', 'https://gemtheagency.com') + '/review')}">Leave a review</a></p>` });
    }
    await notifyOperator(`🛠 *After-sales* ${row.booking_ref || ''} ${row.name || ''}\nSatisfaction: ${row.satisfaction ?? 'n/a'}/5${row.issue ? `\nIssue: ${row.issue}` : ''}${row.wants_callback ? '\n☎️ Wants a callback' : ''}${row.upsell_interest ? `\nInterested in: ${row.upsell_interest}` : ''}`);
    return { ok: true, review_email_sent: review.sent, say: row.issue ? 'Issue logged, the team will call back.' : 'Thank you, noted.' };
  },

  async send_confirmation_email(b) {
    if (!b.email) return { ok: false, error: 'missing email' };
    const r = await sendEmail({ to: b.email, name: b.name, subject: b.subject || 'Your booking confirmation', html: `<p>Hello ${b.name || ''},</p><p>${(b.summary || '').replace(/\n/g, '<br>')}</p><p>${env('BREVO_SENDER_NAME', 'GEM The Agency')}</p>` });
    return { ok: r.sent, email_sent: r.sent, say: r.sent ? 'Confirmation email sent.' : 'Email could not be sent right now; the team will send it shortly.' };
  },
};

// ─── Handler ──────────────────────────────────────────────────────────────────
module.exports = async (req, res) => {
  if (req.method === 'GET') return res.status(200).json({ service: 'morpheus-voice-tools', actions: Object.keys(actions), storage: env('SUPABASE_URL') ? 'supabase' : 'memory' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const expected = env('MORPHEUS_TOOL_KEY');
  if (expected && req.headers['x-morpheus-tool-key'] !== expected) return res.status(401).json({ error: 'bad tool key' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const action = actions[body.action];
  if (!action) return res.status(400).json({ error: `unknown action ${body.action}`, actions: Object.keys(actions) });

  if (!(await verifyConversation(body.conversation_id))) return res.status(401).json({ error: 'conversation not recognised' });

  try {
    const out = await action(body);
    console.log(`[voice-tools] ${body.action}`, JSON.stringify({ ...body, ok: out.ok }));
    return res.status(200).json(out);
  } catch (err) {
    console.error(`[voice-tools] ${body.action} failed`, err.message);
    return res.status(200).json({ ok: false, error: err.message, say: 'That did not go through. Take the details and tell the caller the team will confirm by email within the hour.' });
  }
};
