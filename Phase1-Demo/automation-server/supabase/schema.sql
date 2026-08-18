-- Run once in Supabase SQL Editor before deploying automation-server.
create extension if not exists pgcrypto;

create table if not exists kb_chunks (
  id uuid primary key default gen_random_uuid(), category text not null,
  title text not null, content text not null, search_text text generated always as
    (lower(title || ' ' || category || ' ' || content)) stored
);
create index if not exists kb_chunks_search_idx on kb_chunks using gin (to_tsvector('english', search_text));

create table if not exists products (
  id uuid primary key default gen_random_uuid(), external_key text unique not null,
  name text not null, category text not null, price text not null,
  price_min numeric not null default 0, details text not null, in_stock boolean not null,
  url text, search_text text not null
);
create index if not exists products_search_idx on products using gin (to_tsvector('english', search_text));

create table if not exists leads (
  id uuid primary key default gen_random_uuid(), name text not null, phone text not null,
  email text, intent text not null, notes text, channel text not null, hot_lead boolean not null,
  created_at timestamptz not null default now()
);
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(), reference text unique not null,
  name text not null, phone text not null, service text not null, preferred_date text not null,
  preferred_time text not null, notes text, channel text not null, status text not null,
  created_at timestamptz not null default now()
);
create table if not exists profiles (
  visitor_id text primary key, name text, phone text, email text, stage text,
  sentiment text, brief text, last_channel text, updated_at timestamptz not null default now()
);
create table if not exists conversations (
  id bigint generated always as identity primary key, session_id text not null,
  channel text not null, role text not null, message text not null,
  created_at timestamptz not null default now()
);
create index if not exists conversations_session_idx on conversations(session_id, created_at);
create table if not exists pending_messages (
  id bigint generated always as identity primary key, session_id text not null,
  message text not null, source text not null default 'voice', delivered boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists pending_messages_poll_idx on pending_messages(session_id, delivered, created_at);
create table if not exists escalations (
  id uuid primary key default gen_random_uuid(), visitor_id text not null, channel text not null,
  question text not null, reason text not null, customer_name text, customer_phone text,
  status text not null default 'open', created_at timestamptz not null default now()
);

-- The dashboard should authenticate users and have explicit RLS policies. The
-- service role used by automation-server bypasses RLS and must stay secret.
alter table kb_chunks enable row level security;
alter table products enable row level security;
alter table leads enable row level security;
alter table bookings enable row level security;
alter table profiles enable row level security;
alter table conversations enable row level security;
alter table pending_messages enable row level security;
alter table escalations enable row level security;

insert into storage.buckets (id, name, public) values ('customer-photos', 'customer-photos', true)
on conflict (id) do nothing;
