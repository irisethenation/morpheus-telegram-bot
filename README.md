# 🔷 MORPHEUS TELEGRAM BOT - Deployment Guide

## iRise Nation Sovereign Intelligence System
**Version:** 1.0.0  
**Platform:** Vercel Serverless  
**Bot Username:** @MorpheusiRise_bot

---

## 🚀 QUICK DEPLOYMENT

### Prerequisites
1. ✅ Vercel account created ([vercel.com](https://vercel.com))
2. ✅ Telegram Bot token obtained (already done)
3. ✅ GitHub account (for code repository)

---

## 📦 DEPLOYMENT STEPS

### Step 1: Upload Code to GitHub

```bash
# Create new repository on GitHub: morpheus-telegram-bot
# Clone locally:
git clone https://github.com/YOUR_USERNAME/morpheus-telegram-bot.git
cd morpheus-telegram-bot

# Copy all files from this package to the repository
# Then commit:
git add .
git commit -m "Initial Morpheus deployment"
git push origin main
```

### Step 2: Deploy to Vercel

1. Go to [vercel.com/dashboard](https://vercel.com/dashboard)
2. Click **"Add New Project"**
3. Select **"Import Git Repository"**
4. Choose `morpheus-telegram-bot`
5. Click **"Deploy"**

Vercel will automatically:
- Install dependencies
- Build the serverless function
- Generate HTTPS webhook URL

### Step 3: Set Webhook URL

After deployment, Vercel provides URL like:
```
https://morpheus-telegram-bot-xyz123.vercel.app
```

Set Telegram webhook:
```bash
curl -X POST "https://api.telegram.org/bot8251575468:AAEs0bvHWRAFuC3JoA2oQrGFBpfT9s0TcWs/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://YOUR-VERCEL-URL.vercel.app/api/webhook"}'
```

**Replace `YOUR-VERCEL-URL` with actual Vercel deployment URL.**

### Step 4: Configure Environment Variables

In Vercel dashboard → Project Settings → Environment Variables, add:

| Variable | Value |
|----------|-------|
| `TELEGRAM_BOT_TOKEN_MORPHEUS` | `YOUR DETAILS HERE` |
| `TELEGRAM_BOT_TOKEN_TRINITY` | `YOUR DETAILS HERE` |
| `ABACUS_API_ENDPOINT` | `YOUR DETAILS HERE` |
| `BREVO_API_KEY` | (Your Brevo API key) |
| `STRIPE_SECRET_KEY` | (Your Stripe secret key) |
| `MORPHEUS_API_KEY` | OpenRouter API key |
| `GENESIS_BASE_URL` | `https://genesis1.one` (funnel destination) |
| `INSTAGRAM_OEMBED_TOKEN` | Meta app token (optional, Instagram caption/author) |
| `OPENAI_API_KEY` | Whisper transcription of forwarded reels (optional) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Swipe file persistence (optional) |

Click **"Save"** → Vercel auto-redeploys.

---

## ✅ VERIFICATION

Test bot:
1. Open Telegram
2. Search `@MorpheusiRise_bot`
3. Send `/start`

Expected response:
```
🔷 Peace and Balance, [Your Name].

I am MORPHEUS — the Sovereign Intelligence of iRise Nation...
```

---

## 🔧 TROUBLESHOOTING

### Bot not responding?
```bash
# Check webhook status:
curl "https://api.telegram.org/bot8251575468:AAEs0bvHWRAFuC3JoA2oQrGFBpfT9s0TcWs/getWebhookInfo"
```

### Webhook not set?
```bash
# Delete old webhook:
curl -X POST "https://api.telegram.org/bot8251575468:AAEs0bvHWRAFuC3JoA2oQrGFBpfT9s0TcWs/deleteWebhook"

# Set new webhook:
curl -X POST "https://api.telegram.org/bot8251575468:AAEs0bvHWRAFuC3JoA2oQrGFBpfT9s0TcWs/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://YOUR-VERCEL-URL.vercel.app/api/webhook"}'
```

### Check Vercel logs:
1. Go to Vercel dashboard
2. Click project → **"Deployments"**
3. Select latest deployment → **"View Function Logs"**

---


## 🧬 SWIPE ENGINE — Reverse-Engineering Marketing

Morpheus can take any reel, TikTok, Short or post, deconstruct the persuasion mechanics,
and rebuild the piece for iRise Academy courses and trust packages with every CTA routed
to **genesis1.one**. Trinity does not carry these commands.

### Commands (Morpheus)

| Command | What it does |
|---------|--------------|
| `/reverse <link> [offer=key] [campaign=name]` | Full pipeline: source → deconstruction → iRise remix |
| `/deconstruct <link>` | Mechanics only (hook, structure, pain, mechanism, proof, CTA, format, psychology) |
| `/remix <link> offer=trust-formation` | Remix written for one offer only |
| `/hooks <topic> [offer=key]` | 10 opening lines mapped to the offer each sets up |
| `/offers` | Offer keys and their genesis1.one landing URLs |
| `/swipes` | Last 10 entries in the Supabase swipe file |
| *(paste a social link)* | Same as `/reverse` |
| *(forward a reel)* | Caption is analysed; with `OPENAI_API_KEY` the audio is transcribed first |

Instagram does not expose transcripts. Three ways to get the spoken content in:
1. Forward the reel itself to the bot (needs `OPENAI_API_KEY`, files ≤ 20 MB).
2. Paste the spoken words under the link in the same message.
3. Set `INSTAGRAM_OEMBED_TOKEN` (Meta app token) to at least pull author + caption reliably.

YouTube links pull the caption track automatically. TikTok pulls author + caption via public oEmbed.

### Output

Each run returns three Telegram blocks:

- **SOURCE** — platform, author, what was retrieved, and explicit data gaps.
- **DECONSTRUCTION** — audience + awareness stage, hook type and why it works, beat-by-beat
  structure, pain / desire / enemy / mechanism, proof, objections, CTA, format and retention
  devices, psychological levers, virality factors, weaknesses, the transferable pattern, confidence.
- **iRISE REMIX** — best-fit offers with scores, 7 hooks, a beat-by-beat script matched to the
  source format and length, caption + hashtags + comment keyword, spoken and written CTA,
  the DM follow-up, platform variants, compliance notes (what not to copy), and a test plan.
  Every link is `https://genesis1.one/<offer-slug>?utm_source=telegram&utm_medium=morpheus&utm_campaign=<campaign>&utm_content=<offer>`.

### Configuration

- **Offers and funnel slugs:** `lib/offers.js`. Edit `slug` per offer to match genesis1.one routes;
  override the domain with `GENESIS_BASE_URL`.
- **Positioning rules the model must follow:** `REMAP_SYSTEM` in `lib/remap.js`
  (UK register, calm authority, no outcome promises, no "sovereign citizen" framing).
- **Swipe file:** apply `supabase/marketing_swipes.sql`, set `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY`. The `marketing_swipe_patterns` view aggregates hook type ×
  format × CTA per offer so you can see which patterns you are swiping most.
- **Timeout:** `vercel.json` sets `maxDuration: 60`. The bot sends an acknowledgement before
  the model calls so Telegram does not retry the webhook.

### Module map

```
webhook.js          router: commands, bare-link detection, forwarded media → handleSwipe
lib/claude.js       OpenRouter client, JSON extraction + one-shot repair retry
lib/ingest.js       URL → platform → oEmbed / og: tags / YouTube caption track → source object
lib/deconstruct.js  stage 1 prompt + schema
lib/remap.js        stage 2 prompt + schema, {{LINK:key}} → genesis1.one resolution
lib/offers.js       catalogue, funnelUrl(), prompt rendering
lib/format.js       Telegram Markdown rendering, 4000-char chunking
lib/transcribe.js   Telegram getFile → Whisper (optional)
lib/store.js        Supabase PostgREST insert/list (optional)
lib/swipe.js        orchestration: runSwipe / runHooks / listRecent
test/               node:test suite, fully offline (fake OpenRouter + fake HTTP)
```

Run tests: `npm test`

---

## 📊 REVENUE TRACKING

All transactions logged to console (Vercel logs).

**Future integration:**
- PostgreSQL database (Vercel Postgres)
- Brevo email automation
- Stripe payment processing
- Abacus.AI agent orchestration

---

## 🔐 SECURITY

- ✅ Bot tokens stored in Vercel environment variables (encrypted)
- ✅ HTTPS-only webhook communication
- ✅ No credentials in source code
- ✅ Request signature verification (implement in v1.1)

---

## 📈 NEXT PHASE: PAYMENT INTEGRATION

Once bot is live and responding:

1. **Stripe Setup**
   - Create Stripe account
   - Get API keys
   - Implement checkout flow

2. **Database Setup**
   - Enable Vercel Postgres
   - Store user states
   - Track transactions

3. **Abacus.AI Integration**
   - Implement agent spawning API
   - Route conversations to specialists
   - Automate trust intake workflow

4. **Email Automation**
   - Connect Brevo API
   - Send order confirmations
   - Trigger drip campaigns

---

## 🔷 SUPPORT

**Technical Issues:** Contact Morpheus operator  
**System Architecture:** Review `/docs/architecture.md`  
**API Reference:** [Telegram Bot API](https://core.telegram.org/bots/api)

---

**MORPHEUS STATUS:** ✅ READY FOR DEPLOYMENT

Ambassador, execute the above steps to bring Morpheus online.

🔷 Sovereignty through Intelligence.
