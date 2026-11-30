-- =====================================================================
-- Caltag — Supabase veritabanı şeması
-- Supabase Dashboard > SQL Editor'e yapıştırıp çalıştırın
-- (veya Supabase CLI ile: supabase db push)
-- =====================================================================

-- ---------- Profiller (deneme süresi başlangıcı sunucuda tutulur) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  trial_started_at timestamptz not null default now(),
  stripe_customer_id text unique,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: kendi profilini okur" on public.profiles;
create policy "profiles: kendi profilini okur" on public.profiles
  for select using (auth.uid() = id);
-- Not: İstemci profili GÜNCELLEYEMEZ (trial_started_at değiştirilmesin diye).
-- Satır, kayıt anında aşağıdaki tetikleyici ile oluşturulur.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mevcut kullanıcılar için (şema sonradan kurulursa) profil oluştur
insert into public.profiles (id, display_name, trial_started_at)
select u.id, split_part(u.email, '@', 1), u.created_at
from auth.users u
on conflict (id) do nothing;

-- ---------- Abonelikler (sadece Stripe webhook'u yazar) ----------
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_subscription_id text unique,
  stripe_customer_id text,
  status text not null default 'incomplete', -- active | trialing | past_due | canceled | incomplete | unpaid ...
  price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions: kendi aboneliğini okur" on public.subscriptions;
create policy "subscriptions: kendi aboneliğini okur" on public.subscriptions
  for select using (auth.uid() = user_id);

-- ---------- Erişim kontrolü: 90 gün deneme VEYA geçerli ücretli dönem ----------
create or replace function public.has_access(uid uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select
    exists (
      select 1 from public.profiles p
      where p.id = uid and p.trial_started_at + interval '90 days' > now()
    )
    or exists (
      select 1 from public.subscriptions s
      where s.user_id = uid
        and s.status in ('active', 'trialing', 'past_due', 'canceled')
        and s.current_period_end > now()
    );
$$;

grant execute on function public.has_access(uuid) to authenticated;

-- ---------- Kullanıcı verileri (günlük, kilo, su, tarifler, vb.) ----------
-- Tüm koleksiyonlar tek tabloda JSONB olarak tutulur; istemci en-son-yazan-kazanır ile senkronize eder.
create table if not exists public.user_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  collection text not null check (collection in (
    'profile', 'entries', 'exercises', 'weights', 'water', 'journal',
    'recipes', 'savedMeals', 'customFoods', 'fasts', 'favorites'
  )),
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, collection, id)
);

create index if not exists user_records_user_updated_idx on public.user_records (user_id, updated_at);

alter table public.user_records enable row level security;

drop policy if exists "records: kendi verisini okur" on public.user_records;
create policy "records: kendi verisini okur" on public.user_records
  for select using (auth.uid() = user_id);

-- Yazma işlemleri sadece erişimi olan (deneme süresinde veya abone) kullanıcılara açık
drop policy if exists "records: erişimi varsa ekler" on public.user_records;
create policy "records: erişimi varsa ekler" on public.user_records
  for insert with check (auth.uid() = user_id and public.has_access(auth.uid()));

drop policy if exists "records: erişimi varsa günceller" on public.user_records;
create policy "records: erişimi varsa günceller" on public.user_records
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id and public.has_access(auth.uid()));

-- Kullanıcı kendi verisini her zaman silebilir (KVKK/GDPR)
drop policy if exists "records: kendi verisini siler" on public.user_records;
create policy "records: kendi verisini siler" on public.user_records
  for delete using (auth.uid() = user_id);

-- ---------- Topluluk ----------
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  author text not null check (char_length(author) between 1 and 60),
  text text not null check (char_length(text) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists community_posts_created_idx on public.community_posts (created_at desc);

alter table public.community_posts enable row level security;

drop policy if exists "posts: giriş yapanlar okur" on public.community_posts;
create policy "posts: giriş yapanlar okur" on public.community_posts
  for select to authenticated using (not hidden);

drop policy if exists "posts: erişimi varsa paylaşır" on public.community_posts;
create policy "posts: erişimi varsa paylaşır" on public.community_posts
  for insert to authenticated with check (auth.uid() = user_id and public.has_access(auth.uid()));

drop policy if exists "posts: kendi paylaşımını siler" on public.community_posts;
create policy "posts: kendi paylaşımını siler" on public.community_posts
  for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, reporter_id)
);

alter table public.community_reports enable row level security;

drop policy if exists "reports: bildirim yapabilir" on public.community_reports;
create policy "reports: bildirim yapabilir" on public.community_reports
  for insert to authenticated with check (auth.uid() = reporter_id);

-- 3 veya daha fazla bildirim alan paylaşım otomatik gizlenir
create or replace function public.auto_hide_reported()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.community_posts set hidden = true
  where id = new.post_id
    and (select count(*) from public.community_reports r where r.post_id = new.post_id) >= 3;
  return new;
end;
$$;

drop trigger if exists on_report_created on public.community_reports;
create trigger on_report_created
  after insert on public.community_reports
  for each row execute function public.auto_hide_reported();
