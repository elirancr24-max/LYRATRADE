-- Phase 2: Multi-tenant storage tables
-- Run after 001_users.sql

-- ==================== Sessions ====================

create table public.sessions (
  id         text        not null,
  user_id    uuid        references public.users(id) not null,
  entries    jsonb       not null default '[]',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (user_id, id)
);
alter table public.sessions enable row level security;
create policy "Users own sessions" on public.sessions
  using (auth.uid() = user_id);

-- ==================== Events Log ====================

create table public.events_log (
  seq        bigserial   primary key,
  user_id    uuid,           -- null = system events (heartbeat, background tasks)
  ts         bigint      not null,
  type       text        not null,
  payload    jsonb       not null,
  caused_by  bigint
);
alter table public.events_log enable row level security;
create policy "Users see own events" on public.events_log
  using (user_id is null or auth.uid() = user_id);

create index events_log_user_type  on public.events_log(user_id, type);
create index events_log_user_seq   on public.events_log(user_id, seq desc);

-- ==================== Config ====================

create table public.user_configs (
  user_id    uuid        references public.users(id) not null,
  section    text        not null,
  data       jsonb       not null,
  updated_at timestamptz default now(),
  primary key (user_id, section)
);
alter table public.user_configs enable row level security;
create policy "Users own config" on public.user_configs
  using (auth.uid() = user_id);

-- ==================== Brain State ====================

create table public.brain_states (
  user_id                 uuid        references public.users(id) primary key,
  frontal_lobe            text        not null default '',
  persona                 text        not null default '',
  heartbeat_instructions  text        not null default '',
  brain_export            jsonb,
  updated_at              timestamptz default now()
);
alter table public.brain_states enable row level security;
create policy "Users own brain" on public.brain_states
  using (auth.uid() = user_id);

-- ==================== Cron Jobs ====================

create table public.cron_jobs (
  id         text        not null,
  user_id    uuid        references public.users(id) not null,
  definition jsonb       not null,
  created_at timestamptz default now(),
  primary key (user_id, id)
);
alter table public.cron_jobs enable row level security;
create policy "Users own cron jobs" on public.cron_jobs
  using (auth.uid() = user_id);

-- ==================== Push Tokens (Phase 4) ====================

create table public.push_tokens (
  user_id    uuid        references public.users(id) not null,
  device_id  text        not null,
  fcm_token  text        not null,
  created_at timestamptz default now(),
  primary key (user_id, device_id)
);
alter table public.push_tokens enable row level security;
create policy "Users own push tokens" on public.push_tokens
  using (auth.uid() = user_id);
