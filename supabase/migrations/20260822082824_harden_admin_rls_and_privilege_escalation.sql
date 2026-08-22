-- ============================================================================
-- APPLIED to project icgcezhsklwrfptdqiyf. Recorded here for review; the
-- database is the source of truth for schema (see README → Database).
--
-- Closes three privilege-escalation paths to the admin role.
--
-- 1. Admin RLS policies trusted auth.jwt() -> 'user_metadata' ->> 'role'.
--    user_metadata is writable by the client, so any signed-in user could call
--    updateUser({ data: { role: 'admin' } }) and gain admin on every table.
--    They now call public.is_admin(), which reads public.users.role — the same
--    shape client_diets/client_notifications already used.
--
-- 2. handle_new_user() copied raw_user_meta_data->>'role' into public.users,
--    so a self-signup asking for role 'admin' provisioned an admin profile.
--    New profiles are always 'client'; promotion is a deliberate UPDATE.
--
-- 3. create_user_profile() is SECURITY DEFINER, was executable by PUBLIC/anon,
--    and does ON CONFLICT DO UPDATE SET role — so an unauthenticated caller
--    could promote ANY existing account by passing its id. Execute is now
--    restricted to service_role; on_auth_user_created covers the real flow.
--
-- Also pins search_path on two trigger functions and makes effective_exercises
-- a security_invoker view (clients and admins both already hold SELECT policies
-- on the tables underneath it, so this narrows nothing they legitimately see).
-- ============================================================================

-- 1. The admin predicate --------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users where id = auth.uid() and role = 'admin'
  );
$$;

comment on function public.is_admin() is
  'True when the caller is an admin. Reads public.users.role, never user_metadata (client-writable).';

revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

-- Every policy below had exactly this body and no WITH CHECK, so swapping the
-- USING expression preserves their semantics one-for-one.
alter policy notif_admin_all               on public.client_notifications   using (public.is_admin());
alter policy exercise_instances_admin_all  on public.exercise_instances     using (public.is_admin());
alter policy exercise_templates_admin_all  on public.exercise_templates     using (public.is_admin());
alter policy feedback_tags_admin_write     on public.feedback_tags          using (public.is_admin());
alter policy instance_days_admin_all       on public.instance_days          using (public.is_admin());
alter policy program_days_admin_all        on public.program_days           using (public.is_admin());
alter policy instances_admin_all           on public.program_instances      using (public.is_admin());
alter policy programs_admin_all            on public.programs               using (public.is_admin());
alter policy session_exercises_admin_all   on public.session_exercises      using (public.is_admin());
alter policy sft_admin_all                 on public.session_feedback_tags  using (public.is_admin());
alter policy feedbacks_admin_all           on public.session_feedbacks      using (public.is_admin());
alter policy sessions_admin_all            on public.sessions               using (public.is_admin());
alter policy superset_groups_admin_all     on public.superset_groups        using (public.is_admin());
alter policy users_admin_read              on public.users                  using (public.is_admin());
alter policy week_progressions_admin_all   on public.week_progressions      using (public.is_admin());

-- 2. Signup must not be able to ask for admin -----------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
BEGIN
  -- role is deliberately NOT read from raw_user_meta_data: that field is
  -- attacker-controlled at signup. Promote an admin with an explicit UPDATE.
  INSERT INTO public.users (id, email, first_name, last_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    'client'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW; -- Non bloccare la creazione utente anche se il profilo fallisce
END;
$function$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 3. The unauthenticated promotion RPC ------------------------------------
revoke execute on function public.create_user_profile(uuid, text, text, text, text)
  from public, anon, authenticated;

comment on function public.create_user_profile(uuid, text, text, text, text) is
  'service_role only: does ON CONFLICT DO UPDATE SET role, so exposing it lets a caller promote any account. Normal signup goes through on_auth_user_created.';

-- 4. Advisor warnings on the remaining trigger functions -------------------
alter function public.set_updated_at()                set search_path = public;
alter function public.update_assigned_clients_count() set search_path = public;

-- 5. The view should enforce the caller's own RLS -------------------------
alter view public.effective_exercises set (security_invoker = on);
