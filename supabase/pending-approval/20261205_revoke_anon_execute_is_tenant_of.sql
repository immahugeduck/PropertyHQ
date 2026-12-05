-- ============================================================================
-- NOT APPLIED. DO NOT RUN until Zakary approves.
-- Kept in supabase/pending-approval/ (not supabase/migrations/) on purpose so
-- no tool that applies the migrations folder can run it by accident.
-- After approval: run it in the Supabase SQL editor (or ask Bouncer to prepare
-- the apply step), then move this file into supabase/migrations/ with a
-- real timestamp.
-- ============================================================================
--
-- Why: Supabase's security advisor flags public.is_tenant_of(uuid) because
-- anonymous (not signed-in) visitors can call it through
--   /rest/v1/rpc/is_tenant_of
-- The function is SECURITY DEFINER. It only answers "is the signed-in user this
-- tenant?" (auth.uid() = tenants.auth_user_id), so for an anonymous caller the
-- answer is always false and nothing leaks. It's still better not to expose a
-- privileged function to people who aren't signed in, and the 'public'
-- pseudo-role is what currently grants it to anon.
--
-- What it does: removes EXECUTE from PUBLIC and anon. Signed-in users
-- (authenticated) and the server (service_role) keep it, because the tenant
-- row-level-security policies on leases, messages, rent_payments,
-- rent_schedules, maintenance_requests and lease_templates call it.
--
-- Side effect to know about: an anonymous request that reads one of those
-- tables will now get "permission denied for function is_tenant_of" instead of
-- an empty result. The app never reads those tables anonymously (every
-- dashboard and portal page requires sign-in), so users see no change.
--
-- Not changed here: the four maintenance_* SECURITY DEFINER functions that the
-- advisor also lists for signed-in users. They are the app's intended RPC API
-- and each one checks auth.uid() ownership inside the function, so they stay.
--
-- Verify after applying (should return no 'anon' row and no PUBLIC row):
--   select grantee from information_schema.routine_privileges
--   where routine_schema='public' and routine_name='is_tenant_of';
--
-- Roll back:
--   grant execute on function public.is_tenant_of(uuid) to public, anon;

begin;

revoke execute on function public.is_tenant_of(uuid) from public, anon;
grant execute on function public.is_tenant_of(uuid) to authenticated, service_role;

commit;
