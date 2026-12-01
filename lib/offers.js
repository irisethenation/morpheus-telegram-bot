/**
 * iRise offer catalogue + genesis1.one funnel routing.
 *
 * genesis1.one is the conversion destination. Every remix the bot writes
 * resolves its CTA to a genesis1.one URL built from these slugs, so edit the
 * slugs here (or override GENESIS_BASE_URL) and every output follows.
 */

const GENESIS_BASE_URL = (process.env.GENESIS_BASE_URL || 'https://genesis1.one').replace(/\/$/, '');

const OFFERS = [
  // ── Academy courses ──────────────────────────────────────────────────────
  {
    key: 'agnotology',
    kind: 'course',
    name: 'Agnotology & Epistemic Sovereignty',
    price: '£497',
    tier: 'Seeker (entry)',
    slug: 'academy/agnotology',
    promise: 'See how manufactured ignorance shapes legal personhood, then rebuild your epistemic footing in 8 weeks.',
    audience: 'People who sense something is off about the system and want a disciplined, evidence-led way to understand it.',
    pains: ['confusion about legal identity', 'information overload', 'being told what to think', 'feeling powerless before institutions'],
    proofPoints: ['8-week structured curriculum', 'primary-source reading', 'immediate portal access']
  },
  {
    key: 'status-correction',
    kind: 'course',
    name: 'Status Correction Mastery',
    price: '£797',
    tier: 'Initiate (core)',
    slug: 'academy/status-correction',
    promise: 'Master ens legis, lawful standing and the procedural record so you act from standing, not from argument.',
    audience: 'Students who already grasp the basics and want procedure, evidence and standing done properly.',
    pains: ['losing on procedure not merits', 'no paper trail', 'reacting instead of filing', 'dismissed for lack of standing'],
    proofPoints: ['procedure-first method', 'template notices and affidavits', 'case-law and statute citations']
  },
  {
    key: 'trust-formation',
    kind: 'course',
    name: 'Trust Formation & Asset Protection',
    price: '£1,497',
    tier: 'Master (advanced)',
    slug: 'academy/trust-formation',
    promise: 'Design, settle and operate a private express trust with clean grantor / trustee / beneficiary separation.',
    audience: 'Builders ready to hold assets through structure rather than in their own name.',
    pains: ['assets exposed to claims', 'probate and inheritance drag', 'mixing personal and trust capacity', 'no governance for the family'],
    proofPoints: ['complete trust-law and equity programme', 'drafting walkthroughs', 'lifetime updates']
  },
  {
    key: 'complete-access',
    kind: 'course',
    name: 'Complete Academy Access',
    price: '£2,997',
    tier: 'All pathways',
    slug: 'academy/complete',
    promise: 'Every course, the private community and live Q&A, for life.',
    audience: 'Committed students who want the whole curriculum and the room.',
    pains: ['buying courses piecemeal', 'learning alone', 'no access to the people doing it'],
    proofPoints: ['lifetime access', 'private community', 'monthly live sessions']
  },
  // ── Trust delivery packages ─────────────────────────────────────────────
  {
    key: 'foundational-trust',
    kind: 'trust',
    name: 'Foundational Trust',
    price: '£2,997',
    tier: 'Done-with-you',
    slug: 'trust/foundational',
    promise: 'A settled Private Express Trust with supporting affidavits and basic SPV guidance, delivered in 90-120 days.',
    audience: 'Individuals and couples who want their first structure built correctly, not DIY.',
    pains: ['no idea where to start', 'fear of getting the drafting wrong', 'assets sitting in personal name'],
    proofPoints: ['drafted and delivered', 'affidavit pack included', 'payment plans']
  },
  {
    key: 'estate-trust-spv',
    kind: 'trust',
    name: 'Full Estate Trust + SPV',
    price: '£4,997',
    tier: 'Done-for-you',
    slug: 'trust/estate-spv',
    promise: 'Living Estate Trust, UK LLP SPV and corporate trustee structure working together.',
    audience: 'Property owners, business owners and families with real assets to separate and protect.',
    pains: ['property in personal name', 'business liability bleeding into family', 'no succession plan'],
    proofPoints: ['UK LLP SPV formation', 'corporate trustee layer', '90-120 day delivery']
  },
  {
    key: 'sovereign-legacy',
    kind: 'trust',
    name: 'Sovereign Legacy Suite',
    price: '£9,997',
    tier: 'Family office',
    slug: 'trust/sovereign-legacy',
    promise: 'Complete family governance, multi-jurisdictional trust and commercial instruments as one operating system.',
    audience: 'Families and founders building intergenerational structure across jurisdictions.',
    pains: ['wealth without governance', 'single-jurisdiction exposure', 'next generation unprepared'],
    proofPoints: ['multi-jurisdictional', 'family governance charter', 'commercial instrument suite']
  }
];

function getOffer(key) {
  return OFFERS.find((o) => o.key === key) || null;
}

function offersByKind(kind) {
  return OFFERS.filter((o) => o.kind === kind);
}

/**
 * Build the genesis1.one landing URL for an offer, tagged so every swipe
 * can be attributed back to the source content it was reverse-engineered from.
 */
function funnelUrl(offerKey, { source = 'telegram', medium = 'morpheus', campaign = 'swipe', content } = {}) {
  const offer = getOffer(offerKey);
  const path = offer ? offer.slug : '';
  const params = new URLSearchParams({ utm_source: source, utm_medium: medium, utm_campaign: campaign });
  if (content) params.set('utm_content', content);
  return `${GENESIS_BASE_URL}/${path}?${params.toString()}`;
}

/** Compact catalogue text for prompts. */
function catalogueForPrompt() {
  return OFFERS.map((o) =>
    `- key=${o.key} | ${o.kind.toUpperCase()} | ${o.name} (${o.price}, ${o.tier})\n  promise: ${o.promise}\n  audience: ${o.audience}\n  pains: ${o.pains.join('; ')}\n  proof: ${o.proofPoints.join('; ')}`
  ).join('\n');
}

module.exports = { OFFERS, GENESIS_BASE_URL, getOffer, offersByKind, funnelUrl, catalogueForPrompt };
