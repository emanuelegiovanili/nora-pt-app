-- ============================================================================
-- Nora — seed
--
-- Run AFTER migrations/001_initial.sql, e.g.
--   supabase db push && psql "$DATABASE_URL" -f supabase/seed.sql
-- or by pasting this file into the Supabase SQL editor.
--
-- Only the global exercise catalogue is seeded here: it is the one table the
-- program editor cannot work without, and it depends on no auth user.
-- Profiles are created automatically by the on_auth_user_created trigger when
-- you invite users from Authentication → Users (see "Primo accesso" below).
-- ============================================================================

insert into public.exercises (name, muscle_group, is_global)
values
  ('Panca piana bilanciere',     'Petto'),
  ('Panca inclinata manubri',    'Petto'),
  ('Croci ai cavi',              'Petto'),
  ('Rematore bilanciere',        'Dorso'),
  ('Lat machine presa larga',    'Dorso'),
  ('Pulley basso',               'Dorso'),
  ('Trazioni alla sbarra',       'Dorso'),
  ('Squat bilanciere',           'Gambe'),
  ('Leg press 45°',              'Gambe'),
  ('Affondi con manubri',        'Gambe'),
  ('Stacco rumeno',              'Gambe'),
  ('Leg curl sdraiato',          'Gambe'),
  ('Military press manubri',     'Spalle'),
  ('Alzate laterali',            'Spalle'),
  ('Alzate posteriori',          'Spalle'),
  ('Curl bilanciere EZ',         'Bicipiti'),
  ('Curl manubri alternato',     'Bicipiti'),
  ('French press',               'Tricipiti'),
  ('Push down ai cavi',          'Tricipiti'),
  ('Crunch a terra',             'Core'),
  ('Plank',                      'Core')
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Primo accesso
-- ----------------------------------------------------------------------------
-- 1. Authentication → Users → "Add user" per il trainer (es. nora@example.com).
--    Il trigger crea il profilo con role = 'client': promuovilo ad admin con
--
--      update public.profiles set role = 'admin', full_name = 'Nora'
--       where email = 'nora@example.com';
--
-- 2. Crea gli utenti cliente allo stesso modo, poi collegali al trainer:
--
--      update public.profiles
--         set trainer_id = (select id from public.profiles where role = 'admin' limit 1)
--       where role = 'client';
--
--    Senza trainer_id le RLS policy impediscono al trainer di vedere il cliente.
--
-- 3. Assegna al trainer le esercitazioni globali (facoltativo — sono già
--    leggibili da tutti grazie a is_global = true):
--
--      update public.exercises
--         set owner_id = (select id from public.profiles where role = 'admin' limit 1)
--       where owner_id is null;
