-- Swipe file: every piece of content Morpheus reverse-engineers, with the iRise remix.
-- Apply in the Supabase SQL editor. The bot writes with the service-role key via PostgREST.

create extension if not exists pgcrypto;

create table if not exists public.marketing_swipes (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  source_url       text,
  platform         text,
  author           text,
  title            text,
  had_transcript   boolean not null default false,
  hook_type        text,
  hook_text        text,
  cta_type         text,
  format_style     text,
  primary_offer    text,
  fit_score        integer,
  confidence       text,
  analysis         jsonb not null,
  remix            jsonb,
  telegram_chat_id text,
  requested_by     text
);

create index if not exists marketing_swipes_created_at_idx on public.marketing_swipes (created_at desc);
create index if not exists marketing_swipes_platform_idx   on public.marketing_swipes (platform);
create index if not exists marketing_swipes_offer_idx      on public.marketing_swipes (primary_offer);
create index if not exists marketing_swipes_hook_idx       on public.marketing_swipes (hook_type);

-- One row per canonical URL keeps the swipe file deduplicated; re-runs overwrite.
create unique index if not exists marketing_swipes_source_url_uidx
  on public.marketing_swipes (source_url) where source_url is not null;

alter table public.marketing_swipes enable row level security;
-- Service role bypasses RLS. Add read policies for dashboard roles as needed, e.g.:
-- create policy "team read" on public.marketing_swipes for select to authenticated using (true);

-- Pattern view: which hook types and formats are being swiped most, per offer.
create or replace view public.marketing_swipe_patterns as
select primary_offer, hook_type, format_style, cta_type,
       count(*)                      as swipes,
       round(avg(fit_score))         as avg_fit,
       max(created_at)               as last_seen
from public.marketing_swipes
group by 1, 2, 3, 4
order by swipes desc;
