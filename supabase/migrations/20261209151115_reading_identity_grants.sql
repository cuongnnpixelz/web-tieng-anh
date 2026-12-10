-- BFF identity role only. No grant on content, answer keys, results or admin tables.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'reading_app') THEN
    CREATE ROLE reading_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA reading TO reading_app;
GRANT SELECT (id, auth_user_id, kind, disabled_at), INSERT (auth_user_id, kind)
  ON reading.actors TO reading_app;
GRANT SELECT (actor_id, display_name, locale, reading_goal), INSERT (actor_id, display_name),
  UPDATE (display_name, locale, reading_goal)
  ON reading.profiles TO reading_app;

-- The BFF sets this transaction-local subject only after Supabase verifies its user token.
-- This is defense in depth for a server credential, not an end-user database login.
ALTER TABLE reading.actors ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY app_actor_read ON reading.actors FOR SELECT TO reading_app
  USING (auth_user_id::text = (SELECT current_setting('reading.auth_subject', true)));
CREATE POLICY app_actor_create ON reading.actors FOR INSERT TO reading_app
  WITH CHECK (kind = 'learner' AND disabled_at IS NULL
    AND auth_user_id::text = (SELECT current_setting('reading.auth_subject', true)));

CREATE POLICY app_profile_read ON reading.profiles FOR SELECT TO reading_app
  USING (EXISTS (SELECT 1 FROM reading.actors a WHERE a.id = actor_id AND a.disabled_at IS NULL));
CREATE POLICY app_profile_create ON reading.profiles FOR INSERT TO reading_app
  WITH CHECK (EXISTS (SELECT 1 FROM reading.actors a WHERE a.id = actor_id AND a.disabled_at IS NULL));
CREATE POLICY app_profile_update ON reading.profiles FOR UPDATE TO reading_app
  USING (EXISTS (SELECT 1 FROM reading.actors a WHERE a.id = actor_id AND a.disabled_at IS NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM reading.actors a WHERE a.id = actor_id AND a.disabled_at IS NULL));
