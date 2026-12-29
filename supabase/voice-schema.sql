-- Morpheus voice system: run in the Supabase SQL editor (service role writes only).
create extension if not exists pgcrypto;

create table if not exists clients (
  client_slug      text primary key,            -- e.g. 'gem', 'thames-build'
  client_name      text not null,               -- spoken name, e.g. 'Thames Build Ltd'
  vertical         text not null default 'construction',
  services         text,                        -- comma list the agent may quote
  service_area     text,
  deposit_gbp      numeric(10,2) default 150,   -- default urgent-work deposit
  callback_number  text,
  review_url       text,
  active           boolean default true,
  created_at       timestamptz default now()
);

create table if not exists leads (
  id                 uuid primary key default gen_random_uuid(),
  client_slug        text references clients(client_slug),
  name text, phone text, email text, postcode text, service text,
  caller_type        text,   -- landlord | tenant | agent | homeowner | business
  urgency            text,   -- urgent | standard
  stage              text,   -- enquiry | qualified | booked | lost
  blocker            text,
  summary            text,
  callback_requested boolean default false,
  conversation_id    text,
  created_at         timestamptz default now()
);

create table if not exists bookings (
  id              uuid primary key default gen_random_uuid(),
  booking_ref     text unique not null,
  client_slug     text references clients(client_slug),
  name text not null, phone text not null, email text,
  postcode        text not null,
  service         text not null,
  caller_type     text,
  urgency         text default 'standard',
  slot_iso        text not null,
  notes           text,
  status          text default 'booked',   -- booked | confirmed | completed | cancelled
  conversation_id text,
  created_at      timestamptz default now()
);
create index if not exists bookings_client_slot on bookings(client_slug, slot_iso);
create index if not exists bookings_phone on bookings(phone);

create table if not exists payments (
  id           uuid primary key default gen_random_uuid(),
  booking_ref  text,
  client_slug  text references clients(client_slug),
  amount_gbp   numeric(10,2) not null,
  description  text,
  email text, phone text,
  url          text,
  session_id   text,
  status       text default 'link_sent',   -- link_sent | paid | expired | pending_config
  created_at   timestamptz default now()
);

create table if not exists aftersales (
  id              uuid primary key default gen_random_uuid(),
  client_slug     text references clients(client_slug),
  booking_ref     text,
  name text, phone text, email text,
  satisfaction    smallint check (satisfaction between 1 and 5),
  issue           text,
  wants_callback  boolean default false,
  review_consent  boolean default false,
  upsell_interest text,
  conversation_id text,
  created_at      timestamptz default now()
);

-- Seed the demo tenant used by the showcase.
insert into clients (client_slug, client_name, vertical, services, service_area, deposit_gbp, callback_number)
values ('gem', 'GEM The Agency', 'construction',
        'painting, extensions, mould removal and repair, landlord management contracts, HMO cover, locksmiths, EPC, gas safety, EICR electrical checks, refurbishments, urgent plumber and electrician callouts',
        'London, Luton, Milton Keynes, South East for mould', 150, null)
on conflict (client_slug) do nothing;
