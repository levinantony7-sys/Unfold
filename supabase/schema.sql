-- UNFOLD — Supabase Schema & Row Level Security (RLS)
-- Run this entire script inside the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- No secret keys belong in frontend code; only the public project URL and anon key go in assets/config.js.

-- 1. User profiles (role-based access control: 'user' or 'admin')
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Automatically create a profile row whenever a new user signs up via Google or Email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: check if the current authenticated user is an admin (safe, definer-scoped).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Profiles RLS: users read & edit ONLY their own name/metadata; CANNOT escalate role.
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own profile safely" on public.profiles;
create policy "Users update own profile safely" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()));

-- 2. Published cases & Perspectives CMS (public reads published only; admins manage all)
create table if not exists public.published_cases (
  id text primary key,
  slug text unique,
  kind text not null default 'case' check (kind in ('case', 'perspective')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  payload jsonb not null,
  author_id uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.published_cases enable row level security;

drop policy if exists "Public reads published cases" on public.published_cases;
create policy "Public reads published cases" on public.published_cases
  for select using (status = 'published' or public.is_admin());

drop policy if exists "Admins insert cases" on public.published_cases;
create policy "Admins insert cases" on public.published_cases
  for insert with check (public.is_admin());

drop policy if exists "Admins update cases" on public.published_cases;
create policy "Admins update cases" on public.published_cases
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins delete cases" on public.published_cases;
create policy "Admins delete cases" on public.published_cases
  for delete using (public.is_admin());

-- 3. Per-user case progress & rubric scores
create table if not exists public.user_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  case_id text not null,
  status text not null default 'started' check (status in ('new', 'started', 'done')),
  answers jsonb not null default '{}'::jsonb,
  numeric_checks jsonb not null default '{}'::jsonb,
  revealed jsonb not null default '{}'::jsonb,
  assisted boolean not null default false,
  ratings jsonb not null default '{}'::jsonb,
  rubric jsonb not null default '{}'::jsonb,
  score numeric(5, 2),
  seconds integer not null default 0 check (seconds >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, case_id)
);

alter table public.user_progress enable row level security;

drop policy if exists "Users manage own progress" on public.user_progress;
create policy "Users manage own progress" on public.user_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Per-user Brain Gym attempts
create table if not exists public.drill_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  set_id text not null,
  score integer not null check (score >= 0),
  total integer not null check (total > 0),
  seconds integer not null default 0 check (seconds >= 0),
  created_at timestamptz not null default now()
);

alter table public.drill_attempts enable row level security;

drop policy if exists "Users manage own drills" on public.drill_attempts;
create policy "Users manage own drills" on public.drill_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. Per-user learning streak activity days
create table if not exists public.user_activity_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);

alter table public.user_activity_days enable row level security;

drop policy if exists "Users manage own activity days" on public.user_activity_days;
create policy "Users manage own activity days" on public.user_activity_days
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Helpful index for fast public reads & personal dashboard queries
create index if not exists idx_published_cases_status_kind on public.published_cases (status, kind);
create index if not exists idx_drill_attempts_user_created on public.drill_attempts (user_id, created_at desc);

-- AFTER creating your own account via the app, run this once (replace email) to grant admin access:
-- update public.profiles set role = 'admin' where email = 'you@example.com';
