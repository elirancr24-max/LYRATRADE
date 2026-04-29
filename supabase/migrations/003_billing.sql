-- ==================== Billing ====================

create table public.billing (
  user_id uuid references public.users(id) primary key,
  stripe_customer_id text unique,
  plan text default 'free' check (plan in ('free','pro','enterprise')),
  trial_ends_at timestamptz,
  subscription_status text default 'active'
    check (subscription_status in ('active','past_due','canceled','trialing')),
  messages_used_today int default 0,
  messages_reset_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.billing enable row level security;

create policy "Users read own billing" on public.billing
  for select using (auth.uid() = user_id);

-- Service role handles all writes via webhooks — no direct user writes.

-- Auto-create billing row when a user row is created.
create or replace function public.handle_new_billing()
returns trigger language plpgsql security definer as $$
begin
  insert into public.billing(user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_user_created_billing
  after insert on public.users
  for each row execute procedure public.handle_new_billing();

-- ==================== Referrals ====================

create table public.referrals (
  referrer_id uuid references public.users(id),
  referred_id uuid references public.users(id),
  created_at timestamptz default now(),
  rewarded boolean default false,
  primary key (referrer_id, referred_id)
);

alter table public.referrals enable row level security;

create policy "Users read own referrals" on public.referrals
  for select using (auth.uid() = referrer_id or auth.uid() = referred_id);
