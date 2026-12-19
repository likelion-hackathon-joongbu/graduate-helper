begin;

-- PR #4 Course: per-user course records; meetings preserves the existing Meeting[] contract.
create table public.courses (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null default gen_random_uuid()::text check (char_length(id) between 1 and 200),
  course_code text not null default '' check (char_length(course_code) <= 200),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  credits numeric check (credits >= 0 and credits <= 100),
  category text check (category in ('general_basic','general_core','general_elective','major_basic','major_career','major_required','major_elective','elective')),
  topic_group text check (topic_group is null or char_length(topic_group) <= 120),
  status text not null default 'unknown' check (status in ('completed','in_progress','planned','cancelled','failed','unknown')),
  equivalence_key text check (equivalence_key is null or char_length(equivalence_key) <= 200),
  recognition_uncertain boolean not null default true,
  year integer not null check (year between 2000 and 2100),
  semester text not null check (semester in ('1','summer','2','winter')),
  meetings jsonb not null default '[]'::jsonb check (jsonb_typeof(meetings) = 'array' and jsonb_array_length(meetings) <= 100),
  canvas_course_id text check (canvas_course_id is null or canvas_course_id ~ '^[0-9]{1,20}$'),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index courses_user_term_idx on public.courses (user_id, year, semester);
create unique index courses_user_canvas_idx on public.courses(user_id, canvas_course_id)
  where canvas_course_id is not null;

-- PR #6 Activity: shared catalogue. No example notices or participation history are seeded.
create table public.activity_offers (
  id text primary key default gen_random_uuid()::text check (char_length(id) between 1 and 200),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  category text not null check (char_length(btrim(category)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 10000),
  advertised_hexa_points numeric check (advertised_hexa_points >= 0 and advertised_hexa_points <= 10000),
  source jsonb not null check (
    jsonb_typeof(source) = 'object'
    and source ?& array['title','reference','asOf','verified']
    and jsonb_typeof(source->'title') = 'string'
    and jsonb_typeof(source->'reference') = 'string'
    and jsonb_typeof(source->'asOf') = 'string'
    and jsonb_typeof(source->'verified') = 'boolean'
  ),
  is_published boolean not null default false,
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_published or source->'verified' = 'true'::jsonb)
);
create index activity_offers_published_category_idx on public.activity_offers(category) where is_published;

create table public.saved_activities (
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_id text not null references public.activity_offers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, activity_id)
);
create index saved_activities_activity_idx on public.saved_activities(activity_id);

-- Personal, self-reported participation. These rows do not confer official school recognition.
create table public.activity_participations (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null default gen_random_uuid()::text check (char_length(id) between 1 and 200),
  activity_id text not null references public.activity_offers(id),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  status text not null check (status in ('recognized','pending','planned')),
  recognized_points numeric check (recognized_points >= 0 and recognized_points <= 10000),
  expected_points numeric check (expected_points >= 0 and expected_points <= 10000),
  evidence text check (evidence is null or char_length(evidence) <= 4000),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(user_id, id),
  unique(user_id, activity_id),
  check (
    (status = 'recognized' and recognized_points is not null and expected_points is null)
    or (status in ('pending','planned') and expected_points is not null and recognized_points is null)
  )
);
create index activity_participations_activity_idx on public.activity_participations(activity_id);

-- Invoker trigger, fixed search_path, no elevated access or public RPC.
create function public.gradhelper_stamp_revision()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.created_at := old.created_at;
  new.updated_at := pg_catalog.statement_timestamp();
  return new;
end;
$$;
revoke all on function public.gradhelper_stamp_revision() from public, anon, authenticated;
create trigger courses_stamp_revision before update on public.courses
  for each row execute function public.gradhelper_stamp_revision();
create trigger activity_offers_stamp_revision before update on public.activity_offers
  for each row execute function public.gradhelper_stamp_revision();
create trigger activity_participations_stamp_revision before update on public.activity_participations
  for each row execute function public.gradhelper_stamp_revision();

alter table public.courses enable row level security;
alter table public.activity_offers enable row level security;
alter table public.saved_activities enable row level security;
alter table public.activity_participations enable row level security;

revoke all on public.courses, public.activity_offers, public.saved_activities, public.activity_participations from public, anon, authenticated;
grant select, insert, update, delete on public.courses, public.activity_participations to authenticated;
grant select, insert, delete on public.saved_activities to authenticated;
grant select on public.activity_offers to authenticated;

create policy courses_select_own on public.courses for select to authenticated using ((select auth.uid()) = user_id);
create policy courses_insert_own on public.courses for insert to authenticated with check ((select auth.uid()) = user_id);
create policy courses_update_own on public.courses for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy courses_delete_own on public.courses for delete to authenticated using ((select auth.uid()) = user_id);

create policy activity_offers_read_published on public.activity_offers for select to authenticated using (is_published);

create policy saved_activities_select_own on public.saved_activities for select to authenticated using ((select auth.uid()) = user_id);
create policy saved_activities_insert_own on public.saved_activities for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.activity_offers a where a.id = activity_id and a.is_published)
);
create policy saved_activities_delete_own on public.saved_activities for delete to authenticated using ((select auth.uid()) = user_id);

create policy activity_participations_select_own on public.activity_participations for select to authenticated using ((select auth.uid()) = user_id);
create policy activity_participations_insert_own on public.activity_participations for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.activity_offers a where a.id = activity_id and a.is_published)
);
create policy activity_participations_update_own on public.activity_participations for update to authenticated using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.activity_offers a where a.id = activity_id and a.is_published)
);
create policy activity_participations_delete_own on public.activity_participations for delete to authenticated using ((select auth.uid()) = user_id);

comment on table public.courses is 'PR4 Course records per authenticated user. meetings uses {day,start,end,location}[]; validate nested values server-side. School snapshots are a separate baseline; do not add totals blindly.';
comment on table public.activity_offers is 'PR6 shared catalogue. Published verified official entries readable by signed-in users; catalogue writes require trusted administration. Empty on initial migration.';
comment on table public.activity_participations is 'Self-reported personal records, not official school recognition. Do not double-count against school snapshot HEXA.';
comment on column public.courses.recognition_uncertain is 'Default true. Explicitly confirm imported credits/category/status before counting.';
comment on column public.courses.revision is 'DB increments on UPDATE; use WHERE revision=expected_revision and handle zero affected rows as a conflict.';
comment on column public.activity_participations.revision is 'DB increments on UPDATE; use WHERE revision=expected_revision and handle zero affected rows as a conflict.';
notify pgrst, 'reload schema';
commit;
