-- Everything the app saves, one row per thing, so it follows the account across devices.
-- `data` is the object exactly as the app uses it; a deleted thing stays as an empty row so other devices hear about it.

create table public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('task', 'project', 'note', 'pref')),
  id text not null check (length(id) between 1 and 100),
  data jsonb check (pg_column_size(data) < 2000000),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create index items_user_updated_idx on public.items (user_id, updated_at);

-- the server's clock decides what is new, never the device's
create trigger items_touch before insert or update on public.items for each row execute function public.touch_updated_at();

alter table public.items enable row level security;
create policy "owner all" on public.items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
