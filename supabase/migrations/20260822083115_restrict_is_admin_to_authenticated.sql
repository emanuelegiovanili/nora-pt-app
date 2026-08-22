-- APPLIED to project icgcezhsklwrfptdqiyf.
--
-- Supabase's default privileges on the public schema grant EXECUTE to anon on
-- every new function, which re-added it after the REVOKE ... FROM PUBLIC in the
-- previous migration. is_admin() is harmless for anon (auth.uid() is null, so it
-- returns false), but only signed-in callers have any reason to evaluate it.
revoke execute on function public.is_admin() from anon;
