SET search_path = reading, pg_catalog;

-- Keep legacy actor IDs and all references to them. Only new local actors lack
-- an Auth subject. The singleton is included in the existing reading backups.
ALTER TABLE actors DROP CONSTRAINT actors_check;
ALTER TABLE actors ADD CONSTRAINT actors_identity_check CHECK (
  (kind = 'guest' AND auth_user_id IS NULL AND guest_token_hash IS NOT NULL AND expires_at IS NOT NULL)
  OR (kind <> 'guest' AND (auth_user_id IS NOT NULL OR kind = 'administrator')
      AND guest_token_hash IS NULL AND expires_at IS NULL)
);

CREATE TABLE personal_workspace (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  actor_id uuid NOT NULL UNIQUE REFERENCES actors(id)
);
REVOKE ALL ON personal_workspace FROM PUBLIC;

CREATE FUNCTION personal_actor() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT a.id FROM personal_workspace w JOIN actors a ON a.id = w.actor_id
  WHERE a.disabled_at IS NULL
    AND current_setting('reading.personal_access', true) = 'on';
$$;

CREATE FUNCTION initialize_personal_actor(legacy_subject uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE selected uuid; candidates uuid[];
BEGIN
  IF current_setting('reading.personal_access', true) IS DISTINCT FROM 'on' THEN
    RAISE insufficient_privilege;
  END IF;
  SELECT actor_id INTO selected FROM personal_workspace;
  IF selected IS NOT NULL THEN RETURN personal_actor(); END IF;

  PERFORM pg_advisory_xact_lock(41004, 1);
  SELECT actor_id INTO selected FROM personal_workspace;
  IF selected IS NOT NULL THEN RETURN personal_actor(); END IF;

  IF legacy_subject IS NOT NULL THEN
    SELECT id INTO selected FROM actors
    WHERE auth_user_id = legacy_subject AND disabled_at IS NULL AND kind <> 'guest';
    IF selected IS NULL THEN
      RAISE EXCEPTION 'PERSONAL_ACTOR_OWNER_NOT_FOUND' USING ERRCODE = 'P0404';
    END IF;
  ELSE
    SELECT array_agg(id) INTO candidates FROM actors
    WHERE kind = 'administrator' AND disabled_at IS NULL;
    IF candidates IS NULL THEN
      SELECT array_agg(id) INTO candidates FROM actors
      WHERE kind = 'learner' AND disabled_at IS NULL;
    END IF;
    IF cardinality(candidates) > 1 THEN
      RAISE EXCEPTION 'PERSONAL_ACTOR_AMBIGUOUS' USING ERRCODE = 'P0409';
    END IF;
    selected := candidates[1];
    IF selected IS NULL THEN
      IF EXISTS (SELECT 1 FROM actors WHERE kind <> 'guest') THEN
        RAISE EXCEPTION 'PERSONAL_ACTOR_OWNER_NOT_FOUND' USING ERRCODE = 'P0404';
      END IF;
      INSERT INTO actors(kind) VALUES ('administrator') RETURNING id INTO selected;
    END IF;
  END IF;

  INSERT INTO profiles(actor_id, display_name) VALUES (selected, 'Học viên')
  ON CONFLICT (actor_id) DO NOTHING;
  INSERT INTO personal_workspace(actor_id) VALUES (selected);
  RETURN selected;
END
$$;
REVOKE ALL ON FUNCTION personal_actor(), initialize_personal_actor(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION personal_actor(), initialize_personal_actor(uuid) TO reading_app, reading_author;

CREATE POLICY app_personal_profile_read ON profiles FOR SELECT TO reading_app
  USING (actor_id = (SELECT personal_actor()));
CREATE POLICY app_personal_profile_update ON profiles FOR UPDATE TO reading_app
  USING (actor_id = (SELECT personal_actor())) WITH CHECK (actor_id = (SELECT personal_actor()));

-- Keep the legacy scope available to older maintenance tooling. The website
-- exclusively selects the singleton scope on its restricted connections.
CREATE OR REPLACE FUNCTION content_actor(admin_only boolean) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT CASE WHEN current_setting('reading.personal_access', true) = 'on' THEN personal_actor()
    ELSE (SELECT id FROM actors
          WHERE auth_user_id::text = current_setting('reading.auth_subject', true)
            AND disabled_at IS NULL AND (NOT admin_only OR kind = 'administrator')) END;
$$;

CREATE OR REPLACE FUNCTION exam_actor() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT CASE WHEN current_setting('reading.personal_access', true) = 'on' THEN personal_actor()
    WHEN coalesce(subject, '') <> '' THEN (
      SELECT id FROM actors WHERE kind IN ('learner','administrator') AND disabled_at IS NULL
        AND auth_user_id = CASE WHEN subject ~ '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$'
          THEN subject::uuid END
    ) ELSE (
      SELECT id FROM actors WHERE kind = 'guest' AND disabled_at IS NULL AND expires_at > statement_timestamp()
        AND guest_token_hash = CASE WHEN digest ~ '^[a-f0-9]{64}$' THEN decode(digest, 'hex') END
    ) END FROM (SELECT current_setting('reading.auth_subject', true) AS subject,
      current_setting('reading.guest_digest', true) AS digest) identity;
$$;
