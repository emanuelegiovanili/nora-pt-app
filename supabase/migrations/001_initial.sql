-- ============================================================================
-- Nora — initial schema
-- Roles: 'admin' (personal trainer / nutritionist) and 'client'.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------- enums ---
create type public.user_role as enum ('admin', 'client');
create type public.assignment_status as enum ('active', 'paused', 'completed', 'archived');
create type public.session_status as enum ('pending', 'in_progress', 'completed', 'skipped');
create type public.session_feedback as enum ('none', 'positive', 'pain');

-- -------------------------------------------------------------- profiles ---
create table public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  role                  public.user_role not null default 'client',
  full_name             text not null default '',
  email                 text not null default '',
  phone                 text,
  birth_date            date,
  -- Free-form experience label shown by the "Level" chip in the admin UI.
  level                 text,
  notes                 text,
  -- The trainer this client belongs to. Null for admins.
  trainer_id            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

comment on column public.profiles.level is 'Experience level chip rendered in the admin client list.';

create index profiles_trainer_id_idx on public.profiles (trainer_id);
create index profiles_role_idx on public.profiles (role);

-- Initials for the avatar are derived, not stored, so a rename stays correct.
create or replace function public.profile_initials(full_name text)
returns text
language sql
immutable
as $$
  select coalesce(
    upper(
      substring(split_part(nullif(trim(full_name), ''), ' ', 1) from 1 for 1) ||
      substring(split_part(nullif(trim(full_name), ''), ' ', 2) from 1 for 1)
    ),
    '?'
  );
$$;

-- ------------------------------------------------------------- exercises ---
create table public.exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_group  text,
  video_url     text,
  notes         text,
  owner_id      uuid references public.profiles (id) on delete cascade,
  -- Global exercises are visible to every trainer; owned ones are private.
  is_global     boolean not null default false,
  created_at    timestamptz not null default now()
);

create index exercises_owner_id_idx on public.exercises (owner_id);
create index exercises_name_idx on public.exercises (lower(name));

-- -------------------------------------------------------------- programs ---
create table public.programs (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null,
  description            text,
  owner_id               uuid not null references public.profiles (id) on delete cascade,
  is_template            boolean not null default false,
  weeks                  integer not null default 4 check (weeks between 1 and 52),
  -- Denormalised counter maintained by trigger; see below.
  assigned_clients_count integer not null default 0,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index programs_owner_id_idx on public.programs (owner_id);

-- ---------------------------------------------------------- program_days ---
create table public.program_days (
  id          uuid primary key default gen_random_uuid(),
  program_id  uuid not null references public.programs (id) on delete cascade,
  -- "Giorno A", "Giorno B", ...
  label       text not null,
  order_index integer not null default 0,
  notes       text,
  created_at  timestamptz not null default now(),
  unique (program_id, order_index)
);

create index program_days_program_id_idx on public.program_days (program_id, order_index);

-- ----------------------------------------------------- program_exercises ---
create table public.program_exercises (
  id              uuid primary key default gen_random_uuid(),
  program_day_id  uuid not null references public.program_days (id) on delete cascade,
  exercise_id     uuid not null references public.exercises (id) on delete restrict,
  order_index     integer not null default 0,
  -- Exercises sharing a superset_group are performed back-to-back. Null = standalone.
  superset_group  uuid,
  -- Position inside the superset (A1, A2, ...). Ignored when superset_group is null.
  superset_order  integer not null default 0,
  sets            integer not null default 3 check (sets between 1 and 20),
  reps            text not null default '10',
  weight          numeric(6, 2),
  -- Week-over-week load progression, as a percentage delta (e.g. +5 = +5%).
  load_percent    numeric(5, 2) not null default 0,
  rest_seconds    integer not null default 90 check (rest_seconds >= 0),
  tempo           text,
  rpe             numeric(3, 1) check (rpe is null or rpe between 1 and 10),
  notes           text,
  created_at      timestamptz not null default now()
);

create index program_exercises_day_idx on public.program_exercises (program_day_id, order_index);
create index program_exercises_superset_idx on public.program_exercises (superset_group);

-- ----------------------------------------------------------- progressions ---
-- Per-week overrides for a program exercise. Week 1 falls back to the base row.
create table public.progressions (
  id                  uuid primary key default gen_random_uuid(),
  program_exercise_id uuid not null references public.program_exercises (id) on delete cascade,
  week_number         integer not null check (week_number between 1 and 52),
  sets                integer check (sets is null or sets between 1 and 20),
  reps                text,
  weight              numeric(6, 2),
  load_percent        numeric(5, 2),
  rest_seconds        integer check (rest_seconds is null or rest_seconds >= 0),
  rpe                 numeric(3, 1) check (rpe is null or rpe between 1 and 10),
  notes               text,
  created_at          timestamptz not null default now(),
  unique (program_exercise_id, week_number)
);

create index progressions_exercise_idx on public.progressions (program_exercise_id, week_number);

-- ------------------------------------------------------------ assignments ---
create table public.assignments (
  id           uuid primary key default gen_random_uuid(),
  program_id   uuid not null references public.programs (id) on delete cascade,
  client_id    uuid not null references public.profiles (id) on delete cascade,
  assigned_by  uuid not null references public.profiles (id) on delete cascade,
  start_date   date not null default current_date,
  end_date     date,
  status       public.assignment_status not null default 'active',
  current_week integer not null default 1 check (current_week >= 1),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- A client may only hold one live copy of a given program at a time.
create unique index assignments_one_active_per_program_client
  on public.assignments (program_id, client_id)
  where status = 'active';

create index assignments_client_idx on public.assignments (client_id, status);
create index assignments_program_idx on public.assignments (program_id);

-- --------------------------------------------------------------- sessions ---
create table public.sessions (
  id                uuid primary key default gen_random_uuid(),
  assignment_id     uuid not null references public.assignments (id) on delete cascade,
  program_day_id    uuid not null references public.program_days (id) on delete cascade,
  client_id         uuid not null references public.profiles (id) on delete cascade,
  week_number       integer not null check (week_number between 1 and 52),
  status            public.session_status not null default 'pending',
  started_at        timestamptz,
  completed_at      timestamptz,
  duration_seconds  integer check (duration_seconds is null or duration_seconds >= 0),
  feedback          public.session_feedback not null default 'none',
  feedback_note     text,
  perceived_effort  integer check (perceived_effort is null or perceived_effort between 1 and 10),
  created_at        timestamptz not null default now(),
  unique (assignment_id, program_day_id, week_number)
);

create index sessions_client_idx on public.sessions (client_id, status);
create index sessions_assignment_week_idx on public.sessions (assignment_id, week_number);

-- --------------------------------------------------------------- set_logs ---
create table public.set_logs (
  id                  uuid primary key default gen_random_uuid(),
  session_id          uuid not null references public.sessions (id) on delete cascade,
  program_exercise_id uuid not null references public.program_exercises (id) on delete cascade,
  set_number          integer not null check (set_number between 1 and 20),
  reps                integer check (reps is null or reps >= 0),
  weight              numeric(6, 2),
  rpe                 numeric(3, 1) check (rpe is null or rpe between 1 and 10),
  completed           boolean not null default false,
  completed_at        timestamptz,
  note                text,
  unique (session_id, program_exercise_id, set_number)
);

create index set_logs_session_idx on public.set_logs (session_id);
create index set_logs_exercise_idx on public.set_logs (program_exercise_id);

-- ============================================================================
-- Triggers
-- ============================================================================

-- updated_at ------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

create trigger programs_touch_updated_at
  before update on public.programs
  for each row execute function public.touch_updated_at();

create trigger assignments_touch_updated_at
  before update on public.assignments
  for each row execute function public.touch_updated_at();

-- assigned_clients_count ------------------------------------------------------
-- Keeps programs.assigned_clients_count equal to the number of DISTINCT clients
-- holding an 'active' assignment for that program.
create or replace function public.refresh_assigned_clients_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  affected uuid[];
  pid uuid;
begin
  affected := case tg_op
    when 'INSERT' then array[new.program_id]
    when 'DELETE' then array[old.program_id]
    else array[new.program_id, old.program_id]
  end;

  foreach pid in array affected loop
    update public.programs p
       set assigned_clients_count = (
             select count(distinct a.client_id)
               from public.assignments a
              where a.program_id = pid
                and a.status = 'active'
           )
     where p.id = pid
       and p.assigned_clients_count is distinct from (
             select count(distinct a.client_id)
               from public.assignments a
              where a.program_id = pid
                and a.status = 'active'
           );
  end loop;

  return coalesce(new, old);
end;
$$;

create trigger assignments_refresh_count
  after insert or delete or update of program_id, client_id, status
  on public.assignments
  for each row execute function public.refresh_assigned_clients_count();

-- New auth user -> profile ----------------------------------------------------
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
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'client')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Session bookkeeping ---------------------------------------------------------
create or replace function public.stamp_session_timestamps()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'in_progress' and old.status is distinct from 'in_progress' then
    new.started_at := coalesce(new.started_at, now());
  end if;

  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
    if new.started_at is not null and new.duration_seconds is null then
      new.duration_seconds := greatest(0, extract(epoch from (new.completed_at - new.started_at))::int);
    end if;
  end if;

  return new;
end;
$$;

create trigger sessions_stamp_timestamps
  before update on public.sessions
  for each row execute function public.stamp_session_timestamps();

-- ============================================================================
-- Row level security
-- ============================================================================

-- SECURITY DEFINER helpers avoid infinite recursion: a policy on `profiles`
-- cannot itself SELECT from `profiles` under RLS.
create or replace function public.current_role_is_admin()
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

create or replace function public.is_my_client(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = target and trainer_id = auth.uid()
  );
$$;

alter table public.profiles          enable row level security;
alter table public.exercises         enable row level security;
alter table public.programs          enable row level security;
alter table public.program_days      enable row level security;
alter table public.program_exercises enable row level security;
alter table public.progressions      enable row level security;
alter table public.assignments       enable row level security;
alter table public.sessions          enable row level security;
alter table public.set_logs          enable row level security;

-- profiles --------------------------------------------------------------------
create policy profiles_select_self on public.profiles
  for select using (id = auth.uid());

create policy profiles_select_admin on public.profiles
  for select using (public.current_role_is_admin());

create policy profiles_update_self on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy profiles_admin_write on public.profiles
  for all using (public.current_role_is_admin())
  with check (public.current_role_is_admin());

-- exercises -------------------------------------------------------------------
create policy exercises_select on public.exercises
  for select using (is_global or owner_id = auth.uid() or public.current_role_is_admin());

create policy exercises_admin_write on public.exercises
  for all using (public.current_role_is_admin())
  with check (public.current_role_is_admin());

-- programs --------------------------------------------------------------------
create policy programs_select_owner on public.programs
  for select using (owner_id = auth.uid());

-- A client can read a program only while it is assigned to them.
create policy programs_select_assigned on public.programs
  for select using (
    exists (
      select 1 from public.assignments a
       where a.program_id = programs.id
         and a.client_id = auth.uid()
         and a.status in ('active', 'paused', 'completed')
    )
  );

create policy programs_admin_write on public.programs
  for all using (public.current_role_is_admin() and owner_id = auth.uid())
  with check (public.current_role_is_admin() and owner_id = auth.uid());

-- program_days ----------------------------------------------------------------
create policy program_days_select on public.program_days
  for select using (
    exists (select 1 from public.programs p where p.id = program_days.program_id)
  );

create policy program_days_admin_write on public.program_days
  for all using (
    public.current_role_is_admin()
    and exists (select 1 from public.programs p
                 where p.id = program_days.program_id and p.owner_id = auth.uid())
  )
  with check (
    public.current_role_is_admin()
    and exists (select 1 from public.programs p
                 where p.id = program_days.program_id and p.owner_id = auth.uid())
  );

-- program_exercises -----------------------------------------------------------
create policy program_exercises_select on public.program_exercises
  for select using (
    exists (select 1 from public.program_days d where d.id = program_exercises.program_day_id)
  );

create policy program_exercises_admin_write on public.program_exercises
  for all using (
    public.current_role_is_admin()
    and exists (
      select 1 from public.program_days d
        join public.programs p on p.id = d.program_id
       where d.id = program_exercises.program_day_id and p.owner_id = auth.uid()
    )
  )
  with check (
    public.current_role_is_admin()
    and exists (
      select 1 from public.program_days d
        join public.programs p on p.id = d.program_id
       where d.id = program_exercises.program_day_id and p.owner_id = auth.uid()
    )
  );

-- progressions ----------------------------------------------------------------
create policy progressions_select on public.progressions
  for select using (
    exists (select 1 from public.program_exercises e where e.id = progressions.program_exercise_id)
  );

create policy progressions_admin_write on public.progressions
  for all using (
    public.current_role_is_admin()
    and exists (
      select 1 from public.program_exercises e
        join public.program_days d on d.id = e.program_day_id
        join public.programs p on p.id = d.program_id
       where e.id = progressions.program_exercise_id and p.owner_id = auth.uid()
    )
  )
  with check (
    public.current_role_is_admin()
    and exists (
      select 1 from public.program_exercises e
        join public.program_days d on d.id = e.program_day_id
        join public.programs p on p.id = d.program_id
       where e.id = progressions.program_exercise_id and p.owner_id = auth.uid()
    )
  );

-- assignments -----------------------------------------------------------------
create policy assignments_select_client on public.assignments
  for select using (client_id = auth.uid());

create policy assignments_select_admin on public.assignments
  for select using (public.current_role_is_admin() and assigned_by = auth.uid());

create policy assignments_admin_write on public.assignments
  for all using (public.current_role_is_admin() and assigned_by = auth.uid())
  with check (public.current_role_is_admin() and assigned_by = auth.uid());

-- Clients may advance their own current_week, nothing else.
create policy assignments_client_advance on public.assignments
  for update using (client_id = auth.uid())
  with check (client_id = auth.uid());

-- sessions --------------------------------------------------------------------
create policy sessions_client_all on public.sessions
  for all using (client_id = auth.uid())
  with check (client_id = auth.uid());

create policy sessions_admin_select on public.sessions
  for select using (public.current_role_is_admin() and public.is_my_client(client_id));

create policy sessions_admin_write on public.sessions
  for all using (public.current_role_is_admin() and public.is_my_client(client_id))
  with check (public.current_role_is_admin() and public.is_my_client(client_id));

-- set_logs --------------------------------------------------------------------
create policy set_logs_client_all on public.set_logs
  for all using (
    exists (select 1 from public.sessions s
             where s.id = set_logs.session_id and s.client_id = auth.uid())
  )
  with check (
    exists (select 1 from public.sessions s
             where s.id = set_logs.session_id and s.client_id = auth.uid())
  );

create policy set_logs_admin_select on public.set_logs
  for select using (
    public.current_role_is_admin()
    and exists (select 1 from public.sessions s
                 where s.id = set_logs.session_id and public.is_my_client(s.client_id))
  );
