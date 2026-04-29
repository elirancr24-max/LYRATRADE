-- Migration 001: User profiles table
--
-- Extends auth.users (managed by Supabase Auth) with application-specific
-- profile data. Row is created automatically on signup via trigger.
-- RLS: users can only read and update their own row.

create table if not exists public.users (
  id uuid references auth.users(id) on delete cascade primary key,
  name text,
  timezone text not null default 'UTC',
  preferred_currency text not null default 'USD',
  trading_experience text not null default 'beginner'
    check (trading_experience in ('beginner', 'intermediate', 'advanced')),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;

create policy "users_select_own"
  on public.users for select
  using (auth.uid() = id);

create policy "users_update_own"
  on public.users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Auto-create a users row when a new auth.users entry is inserted.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
