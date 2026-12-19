create table public.graduation_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  snapshot jsonb not null,
  personal_requirements jsonb not null default '{"thesis": "unknown", "certification": null}'::jsonb,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint graduation_snapshots_snapshot_check check (jsonb_typeof(snapshot) = 'object'),
  constraint graduation_snapshots_personal_requirements_check check (jsonb_typeof(personal_requirements) = 'object'),
  constraint graduation_snapshots_revision_check check (revision > 0)
);

alter table public.graduation_snapshots enable row level security;

revoke all on table public.graduation_snapshots from anon, authenticated;
grant select, insert, update on table public.graduation_snapshots to authenticated;

create policy "Read own graduation snapshot"
  on public.graduation_snapshots
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Insert own graduation snapshot"
  on public.graduation_snapshots
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Update own graduation snapshot"
  on public.graduation_snapshots
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
