-- Today: one row per entry, readable and writable only by its owner.
create table if not exists public.items (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  data jsonb not null,
  updated_at bigint not null,
  deleted boolean not null default false
);

create index if not exists items_user_id_idx on public.items (user_id);

alter table public.items enable row level security;

drop policy if exists "Own items: select" on public.items;
drop policy if exists "Own items: insert" on public.items;
drop policy if exists "Own items: update" on public.items;
drop policy if exists "Own items: delete" on public.items;

create policy "Own items: select" on public.items for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own items: insert" on public.items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own items: update" on public.items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own items: delete" on public.items for delete to authenticated using ((select auth.uid()) = user_id);

-- Newer Supabase projects no longer grant table access to API roles automatically.
grant select, insert, update, delete on public.items to authenticated;
