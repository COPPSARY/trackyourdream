-- trackyourdream: initial schema. Run in Supabase → SQL editor (or `supabase db push`).
-- Every table is owned by auth.users and locked down with RLS: users only ever see their own rows.

create extension if not exists pgcrypto;

create type task_status as enum ('backlog', 'todo', 'in_progress', 'done', 'canceled');

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  color text not null default '#6e6af0',
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  project_id uuid references public.projects on delete set null,
  title text not null,
  description text not null default '',
  status task_status not null default 'todo',
  priority smallint not null default 0 check (priority between 0 and 4),
  due_at timestamptz,
  due_has_time boolean not null default false,
  remind_at timestamptz,
  completed_at timestamptz,
  last_worked_at timestamptz,
  resume_note text not null default '',
  next_step text not null default '',
  google_event_id text,
  mirror_to_calendar boolean not null default false,
  created_by text not null default 'user' check (created_by in ('user', 'hiro', 'telegram')),
  hiro_flag text,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_user_status_idx on public.tasks (user_id, status);
create index tasks_user_due_idx on public.tasks (user_id, due_at);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  task_id uuid not null references public.tasks on delete cascade,
  url text not null,
  title text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  task_id uuid not null references public.tasks on delete cascade,
  title text not null,
  done boolean not null default false,
  sort_order int not null default 0
);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  task_id uuid references public.tasks on delete set null,
  actor text not null check (actor in ('user', 'hiro', 'system')),
  type text not null,
  payload jsonb not null default '{}',
  undone_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.hiro_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default 'Hiro',
  avatar jsonb not null default '{}',
  tone text not null default 'friendly',
  autonomy text not null default 'do_tell',
  stale_days int not null default 3,
  briefing_time text not null default '08:30',
  quiet_start text,
  quiet_end text,
  max_nudges_per_day int not null default 3,
  permissions jsonb not null default '{}',
  custom_prompt text not null default '',
  updated_at timestamptz not null default now()
);

create table public.telegram_links (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  chat_id bigint unique,
  link_token text unique,
  linked_at timestamptz,
  muted_until timestamptz
);

create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  task_id uuid references public.tasks on delete cascade,
  kind text not null,
  channel text not null default 'app',
  sent_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Google provider tokens (captured at sign-in) for Calendar sync. Never readable from the browser.
create table public.google_tokens (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  refresh_token text,
  sync_token text,
  last_synced_at timestamptz
);

-- keep updated_at fresh
create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger tasks_touch before update on public.tasks for each row execute function public.touch_updated_at();
create trigger hiro_touch before update on public.hiro_settings for each row execute function public.touch_updated_at();

-- RLS: owner-only on everything
do $$
declare t text;
begin
  foreach t in array array['projects','tasks','resources','subtasks','activity','hiro_settings','telegram_links','nudges'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner all" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- google_tokens: RLS on with NO policy → only the service role (server cron/sync) can touch it.
alter table public.google_tokens enable row level security;
