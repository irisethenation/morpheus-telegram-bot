# Showcase: three calls that sell the system

Each scene is a real call to your own phone, recorded with the ElevenLabs conversation view on
screen so viewers see the tool calls fire. Keep each under four minutes. The agents are live in the
workspace; the "lead" lines below are what you say.

## Scene 1: Sales Closer books a site visit and takes a deposit

Place: `node voice/scripts/call.mjs sales +44YOURNUMBER` (or `/call +44YOURNUMBER` in Telegram).

| Beat | You (the lead) | What Morpheus does |
| --- | --- | --- |
| Open | "Yeah, I filled in the form about mould in my flat." | Confirms, asks for the postcode and whether you're the landlord. |
| Qualify | "Landlord. SE15 4AB. Bedroom, three weeks, extractor's broken." | One question at a time: severity, leaks, vulnerable occupants, photos on WhatsApp. |
| Price objection | "A mate quoted me two hundred quid. Why pay more?" | Acknowledge, reframe (mould spreads, tenant complaints, council), asks what else is stopping the booking. |
| Close | "Fine. What have you got?" | Calls `check_availability`, offers Thursday morning or Friday afternoon. |
| Book | "Thursday. Priya, oh seven seven one one two three four five six seven, priya at example dot com." | Calls `book_site_visit`, reads the reference, asks "can you see the email?" |
| Prepaid variant | "Actually the front door lock's gone too, I need someone today." | Explains the callout deposit, calls `create_deposit_link`, link lands in your inbox. |

On screen after the call: the Telegram alert, the Supabase row, the Brevo email, the Stripe link.

## Scene 2: Receptionist handles the main line

Call the inbound number assigned to the Receptionist.

| Beat | You | Morpheus |
| --- | --- | --- |
| Open | "Hi, I need to move my electrical check, reference G E M dash four F two A." | Calls `lookup_booking`, reads it back. |
| Move | "I'm away that day." | `check_availability`, two options, `book_site_visit`, confirmation email. |
| Message | "Also can you tell Patrick the scaffolding invoice is wrong?" | `log_lead` with the message and callback flag, promises same-day. |
| Safety | "And there's a smell of gas in the kitchen." | Emergency services first, then captures details. |

## Scene 3: After-sales call that produces a review and the next job

Place: `node voice/scripts/call.mjs aftersales +44YOURNUMBER --name Amira --job "the mould treatment last week" --ref GEM-4F2A`

| Beat | You | Morpheus |
| --- | --- | --- |
| Check-in | "It went well, the lads were tidy. Five out of five." | Thanks you, asks for a review, confirms the email. |
| Next job | "I've got another flat in E8 that needs an electrical certificate before new tenants." | `check_availability`, books the quote visit. |
| Record | "That's everything." | Calls `record_aftersales` (score, consent, upsell), closes by name. |
| Complaint variant | "Actually the paint's bubbling in the corner." | Captures what, where, since when; promises a callback; no refunds offered. |

## Recording and distribution

1. Screen-record the ElevenLabs conversation page plus your phone on speaker.
2. Pull the transcript (`agents_get_conversation`) and run `repurpose` on it for the week's posts.
3. Cut the reel with `creative-claw:creativeclaw-create-reels` or ContentSkills; captions from the
   transcript; the `lines-of-light` or `phosphor` theme suits the "system" look.
4. Schedule through Blotato with `post-scheduler`. CTA: "Message Morpheus" or the gemtheagency.com
   booking page. Never show a real customer's number on screen.

## Pitch line for the video

"Every call you miss is a job your competitor gets. Morpheus answers, qualifies, books the visit,
takes the deposit, and calls back after the job. For a construction firm that is a receptionist, a
closer and an account manager, on from day one."
