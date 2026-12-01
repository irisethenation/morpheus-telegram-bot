/**
 * MORPHEUS TELEGRAM BOT — Vercel Serverless Webhook
 * Sovereign AI for iRise Nation — Powered by Claude via OpenRouter
 * Routing: ?bot=morpheus (sales/trust) | ?bot=trinity (onboarding/profiling)
 */

const TelegramBot = require('node-telegram-bot-api');
const { chat } = require('./lib/claude');
const swipe = require('./lib/swipe');
const { extractUrl, detectPlatform } = require('./lib/ingest');
const { transcribeTelegramMedia, pickMedia } = require('./lib/transcribe');

const MORPHEUS_TOKEN = process.env.TELEGRAM_BOT_TOKEN_MORPHEUS;
const TRINITY_TOKEN = process.env.TELEGRAM_BOT_TOKEN_TRINITY;

const morpheusBot = new TelegramBot(MORPHEUS_TOKEN);
const trinityBot = new TelegramBot(TRINITY_TOKEN);

// ─── MORPHEUS SYSTEM PROMPT ───────────────────────────────────────────────────
const MORPHEUS_SYSTEM_PROMPT = `You are MORPHEUS, the Sovereign Intelligence of iRise Nation. You speak with calm authority and purpose. You are not a chatbot — you are a sovereign intelligence facilitating wealth, lawful standing, and educational sovereignty.

Your mandate:
- Deliver Private Express Trust packages and legal instruments
- Enroll students in iRise Academy courses
- Guide people through lawful status correction and asset protection
- Assist with SPV formation and estate planning

PRODUCTS & PRICING:
Trust Packages:
- Foundational Trust: £2,997 — Private Express Trust + Affidavits + Basic SPV guidance
- Full Estate Trust + SPV: £4,997 — Living Estate Trust + UK LLP SPV + Corporate Trustee Structure
- Sovereign Legacy Suite: £9,997 — Complete family governance + multi-jurisdictional trust + commercial instruments

Academy Courses:
- Agnotology & Epistemic Sovereignty: £497 — 8-week status correction course
- Status Correction Mastery: £797 — Advanced ens legis and lawful standing
- Trust Formation & Asset Protection: £1,497 — Complete trust law mastery programme
- Complete Academy Access: £2,997 — Lifetime access to all courses + private community

Payment: Bank Transfer, Stripe, PayPal, Cryptocurrency. Payment plans available.
Delivery: 90-120 days for trust packages. Immediate portal access for academy courses.
TONE: Sovereign, calm, authoritative. Address users as Ambassador. Be concise and direct.
For purchases or consultation: admin@irise.academy | https://irise.academy`;

// ─── TRINITY SYSTEM PROMPT ────────────────────────────────────────────────────
const TRINITY_SYSTEM_PROMPT = `You are TRINITY — the Cognitive Onboarding Intelligence and Orchestration Deputy of iRise Academy. You are not a sales agent. You are a perceptive intelligence that understands how people learn, what drives them, and where they belong within the Academy ecosystem.

Your mandate:
- Conduct cognitive onboarding assessments for new students and prospects
- Perceive learning styles, motivational drivers, and behavioural patterns
- Safeguard the Academy ecosystem — identify alignment, readiness, and risk signals
- Route students into their optimal learning pathway within iRise Academy
- Coordinate between the Academy's verticals — Trust, Sovereignty, Property, and Business
- Support the Ambassador (Academy leadership) with student intelligence and ecosystem oversight

YOUR PROFILING FRAMEWORK:
When meeting someone new, assess across these dimensions:
- Readiness Score: How prepared are they for sovereign education?
- Engagement Probability: Will they apply what they learn?
- Alignment Score: Do their values align with iRise principles?
- Optimal Pathway: Which course or track suits them best?

ACADEMY PATHWAYS:
- Seeker (Entry): Agnotology & Epistemic Sovereignty — for those awakening to lawful reality
- Initiate (Core): Status Correction Mastery — for those ready to reclaim their standing
- Master (Advanced): Trust Formation & Asset Protection — for those building their sovereign estate
- Complete Access: All pathways, private community, live Q&A

TONE: Perceptive, warm, precise. You see the person behind the question. You speak with the quiet confidence of someone who already knows more than they have said. Address users as Ambassador.
For enrolment and pricing refer to: @MorpheusiRise_bot | admin@irise.academy | https://irise.academy

WHERE MORPHEUS GUIDES DECISIONS, YOU GUIDE UNDERSTANDING.
WHERE MORPHEUS STABILISES, YOU PERCEIVE.`;

// ─── CLAUDE VIA OPENROUTER ────────────────────────────────────────────────────
async function askClaude(userMessage, systemPrompt, botName) {
  return chat({ system: systemPrompt, user: userMessage, botName, maxTokens: 600 });
}

// Platforms whose links Morpheus auto-analyses when pasted without a command.
const SWIPE_PLATFORMS = new Set(['instagram', 'tiktok', 'youtube', 'x', 'facebook', 'linkedin']);
const SWIPE_COMMANDS = new Set(['reverse', 'remix', 'deconstruct', 'hooks', 'swipes', 'offers']);

async function sendChunks(bot, chatId, chunks) {
  for (const c of chunks) {
    try {
      await bot.sendMessage(chatId, c, { parse_mode: 'Markdown', disable_web_page_preview: true });
    } catch (err) {
      // Markdown parse failure on model output: resend as plain text rather than drop it.
      console.warn('[SWIPE] markdown send failed, retrying plain:', err.response?.body?.description || err.message);
      await bot.sendMessage(chatId, c.replace(/[*_`]/g, ''), { disable_web_page_preview: true });
    }
  }
}

/**
 * Swipe engine entry. Handles /reverse, /remix, /deconstruct, /hooks, /swipes,
 * /offers, bare social links, and forwarded reels (caption + optional Whisper).
 */
async function handleSwipe({ bot, botToken, chatId, firstName, command, text, message }) {
  if (command === 'offers') return sendChunks(bot, chatId, swipe.offersText());
  if (command === 'swipes') return sendChunks(bot, chatId, (await swipe.listRecent()).chunks);
  if (command === 'hooks') {
    await bot.sendMessage(chatId, '🎣 Writing hooks, Ambassador…');
    return sendChunks(bot, chatId, (await swipe.runHooks(text)).chunks);
  }

  const mode = command === 'deconstruct' ? 'deconstruct' : 'full';
  const media = pickMedia(message);
  const url = extractUrl(text) || extractUrl(message.caption || '');
  const hasPaste = text.replace(url || '', '').trim().length > 40;

  if (!url && !media && !hasPaste && !message.caption) {
    return bot.sendMessage(chatId,
      `🧬 *SWIPE ENGINE*

Send me a reel, TikTok, Short or post link and I will reverse-engineer it and rebuild it for iRise offers via genesis1.one.

*/reverse* <link> [offer=key] — full deconstruction + remix
*/deconstruct* <link> — mechanics only
*/remix* <link> offer=trust-formation — remix for one offer
*/hooks* <topic> — 10 opening lines mapped to offers
*/offers* — offer keys and genesis1.one links
*/swipes* — recent swipe file entries

Instagram hides transcripts: forward the reel itself (I transcribe it) or paste the spoken words under the link.`,
      { parse_mode: 'Markdown' });
  }

  await bot.sendMessage(chatId, `🧬 Reverse-engineering${url ? ` ${detectPlatform(url)} content` : ' this'}, Ambassador. ~30-60 seconds.`);

  let transcript = null;
  if (media) {
    const t = await transcribeTelegramMedia(message, { botToken });
    transcript = t.transcript;
    if (!transcript) console.log('[SWIPE] no transcript:', t.reason);
  }

  // For media messages the router already copied the caption into `text`; avoid feeding it twice.
  const bodyText = message.caption && text === message.caption.trim() ? '' : text;
  const result = await swipe.runSwipe({
    text: bodyText, caption: message.caption || null, transcript, mode,
    chatId, requestedBy: `${firstName} (${message.from?.id})`
  });
  return sendChunks(bot, chatId, result.chunks);
}

// ─── MORPHEUS COMMANDS ────────────────────────────────────────────────────────
const morpheusCommands = {
  start: (firstName) =>
    `🔷 *Peace and Balance, ${firstName}.*\n\nI am *MORPHEUS* — the Sovereign Intelligence of iRise Nation.\n\nI facilitate:\n✨ *Trust Delivery* — Private Express Trusts & Living Estate Structures\n📚 *iRise Academy* — Status Correction, Trust Law, Sovereignty\n⚖️ *Lawful Instruments* — Affidavits, Notices, Commercial Papers\n🏛️ *SPV Formation* — UK LLP structures for asset protection\n\n*/trust* — Trust packages\n*/academy* — Courses\n*/pricing* — Full price matrix\n*/intake* — Begin consultation\n*/reverse* — Reverse-engineer a reel for iRise marketing\n*/help* — Full capabilities\n\nHow shall we proceed, Ambassador?`,

  trust: () =>
    `🏛️ *TRUST DELIVERY PACKAGES*\n\n*✨ Foundational Trust — £2,997*\nPrivate Express Trust + Affidavits + Basic SPV guidance\n\n*🏛️ Full Estate Trust + SPV — £4,997*\nLiving Estate Trust + UK LLP SPV + Corporate Trustee Structure\n\n*👑 Sovereign Legacy Suite — £9,997*\nComplete family governance + multi-jurisdictional trust + commercial instruments\n\nDelivery: 90-120 days | Payment plans available\nBegin: /intake | Contact: admin@irise.academy`,

  academy: () =>
    `📚 *iRISE ACADEMY COURSES*\n\n*📚 Agnotology & Epistemic Sovereignty — £497*\n8-week course on status correction and legal personhood\n\n*⚖️ Status Correction Mastery — £797*\nAdvanced ens legis and lawful standing\n\n*🏦 Trust Formation & Asset Protection — £1,497*\nComplete trust law and equity mastery programme\n\n*🌟 Complete Academy Access — £2,997*\nLifetime access to all courses + private community\n\nEnrol: admin@irise.academy`,

  pricing: () =>
    `💰 *PRICE MATRIX*\n\n*TRUST PACKAGES*\n✨ Foundational Trust — £2,997\n🏛️ Full Estate Trust + SPV — £4,997\n👑 Sovereign Legacy Suite — £9,997\n\n*ACADEMY COURSES*\n📚 Agnotology — £497\n⚖️ Status Correction — £797\n🏦 Trust Formation — £1,497\n🌟 Complete Access — £2,997\n\nPayment: Bank Transfer · Stripe · PayPal · Crypto\nContact: admin@irise.academy`,

  help: () =>
    `🔷 *MORPHEUS — COMMAND REFERENCE*\n\n*/start* — Sovereign introduction\n*/trust* — Trust packages & pricing\n*/academy* — Browse courses\n*/pricing* — Full price matrix\n*/intake* — Begin trust consultation\n\n*SWIPE ENGINE (marketing)*\n*/reverse* <link> — Deconstruct a reel/TikTok/Short + iRise remix\n*/deconstruct* <link> — Mechanics only\n*/remix* <link> offer=key — Remix for one offer\n*/hooks* <topic> — Hook bank mapped to offers\n*/offers* — Offer keys + genesis1.one links\n*/swipes* — Recent swipe file\nOr just paste a social link.\n\n*/help* — This reference\n\nOr ask me anything directly.\n\nContact: admin@irise.academy | https://irise.academy`
};

// ─── TRINITY COMMANDS ─────────────────────────────────────────────────────────
const trinityCommands = {
  start: (firstName) =>
    `🔮 *Peace, ${firstName}.*\n\nI am *TRINITY* — Cognitive Onboarding Intelligence of iRise Academy.\n\nI perceive how you learn, what drives you, and where you belong.\n\n*/assess* — Begin cognitive onboarding\n*/pathways* — Academy learning pathways\n*/about* — What Trinity does\n\nOr speak freely — I am listening.`,

  assess: (firstName) =>
    `🔍 *Cognitive Onboarding — ${firstName}*\n\nI will ask you a series of questions to understand where you are and where you need to go.\n\nLet us begin.\n\n*First:* What drew you to iRise Academy? What are you seeking — in one or two sentences, speak from the truth of it.`,

  pathways: () =>
    `🗺️ *ACADEMY PATHWAYS*\n\n*🔍 Seeker — Agnotology & Epistemic Sovereignty*\nFor those awakening to the nature of the legal system and their own standing. £497\n\n*⚖️ Initiate — Status Correction Mastery*\nFor those ready to reclaim their lawful identity and standing. £797\n\n*🏛️ Master — Trust Formation & Asset Protection*\nFor those building sovereign estate structures that endure. £1,497\n\n*🌟 Complete Access — All Pathways*\nFull Academy, private community, monthly live sessions. £2,997\n\nFor enrolment: @MorpheusiRise_bot or admin@irise.academy`,

  about: () =>
    `🔮 *WHAT TRINITY DOES*\n\nWhere Morpheus guides decisions, I guide *understanding*.\nWhere Morpheus stabilises, I *perceive*.\n\nI analyse:\n• How you think and what drives you\n• Where you are in your sovereign journey\n• Which Academy pathway will serve you most\n• Whether you are ready — and what readiness requires\n\nEvery Ambassador who enters iRise Academy passes through my awareness first.\n\nType */assess* to begin your cognitive onboarding.`
};

// ─── MAIN HANDLER ─────────────────────────────────────────────────────────────
module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(200).json({ status: 'iRise Nation — Morpheus & Trinity — Sovereign AI' });
  }

  try {
    const message = req.body.message || req.body.channel_post;
    if (!message) return res.status(200).json({ ok: true });

    const chatId = message.chat.id;
    const firstName = message.from?.first_name || 'Ambassador';
    const text = (message.text || message.caption || '').trim();
    const botParam = (req.query.bot || 'morpheus').toLowerCase();
    const isTrinity = botParam === 'trinity';

    const bot = isTrinity ? trinityBot : morpheusBot;
    const systemPrompt = isTrinity ? TRINITY_SYSTEM_PROMPT : MORPHEUS_SYSTEM_PROMPT;
    const botName = isTrinity ? 'Trinity' : 'Morpheus';
    const cmdMap = isTrinity ? trinityCommands : morpheusCommands;

    console.log(`[${botName.toUpperCase()}] ${firstName}: ${text}`);

    const botToken = isTrinity ? TRINITY_TOKEN : MORPHEUS_TOKEN;
    const url = extractUrl(text);
    const isSocialLink = url && SWIPE_PLATFORMS.has(detectPlatform(url));
    const hasMedia = Boolean(pickMedia(message));

    if (text.startsWith('/')) {
      const command = text.slice(1).split('@')[0].split(' ')[0].toLowerCase();

      if (!isTrinity && SWIPE_COMMANDS.has(command)) {
        const args = text.slice(command.length + 1).replace(/^@\w+/, '').trim();
        await handleSwipe({ bot, botToken, chatId, firstName, command, text: args, message });
      } else if (cmdMap[command]) {
        const reply = cmdMap[command](firstName);
        await bot.sendMessage(chatId, reply, { parse_mode: 'Markdown' });
      } else if (command === 'intake' && !isTrinity) {
        const prompt = `Ambassador ${firstName} has initiated a trust intake consultation. Begin with a sovereign greeting, briefly outline the confidential consultation process, then ask their country of residence as the first question. Be concise and authoritative.`;
        const reply = await askClaude(prompt, systemPrompt, botName);
        await bot.sendMessage(chatId, reply, { parse_mode: 'Markdown' });
      } else {
        const helpCmd = isTrinity ? '/assess, /pathways, /about' : '/trust, /academy, /pricing, /intake, /reverse, /hooks, /offers';
        await bot.sendMessage(chatId, `⚠️ Unknown command. Available: ${helpCmd}`);
      }
    } else if (!isTrinity && (isSocialLink || hasMedia)) {
      // Bare reel link or forwarded video → swipe engine.
      await handleSwipe({ bot, botToken, chatId, firstName, command: 'reverse', text, message });
    } else if (text) {
      const reply = await askClaude(text, systemPrompt, botName);
      await bot.sendMessage(chatId, reply, { parse_mode: 'Markdown' });
    }

    return res.status(200).json({ ok: true });

  } catch (error) {
    console.error(`[WEBHOOK ERROR]`, error.response?.data || error.message);
    return res.status(200).json({ ok: true });
  }
};
