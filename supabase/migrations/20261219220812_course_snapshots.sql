create table public.course_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  courses jsonb not null default '[]'::jsonb,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint course_snapshots_courses_array_check check (jsonb_typeof(courses) = 'array'),
  constraint course_snapshots_revision_positive_check check (revision > 0)
);

alter table public.course_snapshots enable row level security;

revoke all on table public.course_snapshots from public, anon, authenticated;
grant select, insert, update on table public.course_snapshots to authenticated;

create policy "Read own course snapshot"
  on public.course_snapshots
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Insert own course snapshot"
  on public.course_snapshots
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Update own course snapshot"
  on public.course_snapshots
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
