SET search_path = reading, pg_catalog;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'reading_author') THEN
    CREATE ROLE reading_author NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;

ALTER TABLE test_versions ADD COLUMN duration_minutes smallint CHECK (duration_minutes BETWEEN 1 AND 75);
ALTER TABLE questions ADD COLUMN completion_kind text
  CHECK (part_no = 6 AND completion_kind IN ('word', 'phrase', 'sentence') OR completion_kind IS NULL);
ALTER TABLE evidence_refs ADD COLUMN needs_review boolean NOT NULL DEFAULT false;
ALTER TABLE validation_issues ADD COLUMN issue_detail jsonb;
ALTER TABLE import_jobs ALTER COLUMN target_test_id DROP NOT NULL;
ALTER TABLE import_jobs ADD COLUMN payload jsonb, ADD COLUMN report jsonb,
  ADD COLUMN draft_revision integer CHECK (draft_revision >= 1),
  ADD COLUMN request_sha256 text CHECK (request_sha256 ~ '^[a-f0-9]{64}$'),
  ADD COLUMN idempotency_key text CHECK (char_length(idempotency_key) BETWEEN 1 AND 128);
ALTER TABLE import_jobs ADD CHECK (status <> 'draft_saved' OR target_test_id IS NOT NULL);
CREATE UNIQUE INDEX import_actor_key ON import_jobs(actor_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE content_packages (
  version_id uuid PRIMARY KEY REFERENCES test_versions(id),
  revision integer NOT NULL CHECK (revision > 0),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object')
);
CREATE TABLE author_rate_limits (
  actor_id uuid NOT NULL REFERENCES actors(id),
  operation text NOT NULL,
  minute timestamptz NOT NULL,
  hits integer NOT NULL CHECK (hits > 0),
  PRIMARY KEY (actor_id, operation)
);
CREATE TABLE passage_assets (
  version_id uuid NOT NULL,
  group_id uuid NOT NULL,
  passage_id uuid NOT NULL,
  block_key text NOT NULL,
  asset_id uuid NOT NULL,
  PRIMARY KEY (version_id, passage_id, block_key),
  FOREIGN KEY (version_id, group_id, passage_id) REFERENCES passages(version_id, group_id, id),
  FOREIGN KEY (version_id, asset_id) REFERENCES version_assets(version_id, asset_id)
);

CREATE FUNCTION content_actor(admin_only boolean) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT id FROM actors
  WHERE auth_user_id::text = current_setting('reading.auth_subject', true)
    AND disabled_at IS NULL AND (NOT admin_only OR kind = 'administrator');
$$;
REVOKE ALL ON FUNCTION content_actor(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION content_actor(boolean) TO reading_author;
GRANT USAGE ON SCHEMA reading TO reading_author;

DO $$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['test_collections','tests','test_versions','sections','parts',
    'question_groups','media_assets','version_assets','passages','questions','answer_options',
    'answer_keys','question_explanations','option_explanations','passage_translations','evidence_refs',
    'vocabulary_entries','mini_presets','mini_preset_questions','import_jobs','validation_reports',
    'validation_issues','publishing_events','audit_events','content_packages','author_rate_limits','passage_assets',
    'idempotency_records']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', name);
    EXECUTE format('CREATE POLICY author_content ON %I TO reading_author USING ((SELECT reading.content_actor(true)) IS NOT NULL) WITH CHECK ((SELECT reading.content_actor(true)) IS NOT NULL)', name);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO reading_author', name);
  END LOOP;
END
$$;
REVOKE INSERT ON publishing_events FROM reading_author;
REVOKE INSERT ON tests, test_collections FROM reading_author;
GRANT UPDATE (title, kind, access_tier, is_demo, duration_minutes, revision, status) ON test_versions TO reading_author;
GRANT UPDATE ON import_jobs, author_rate_limits TO reading_author;
GRANT DELETE ON content_packages, sections, parts, question_groups, version_assets, passages,
  questions, answer_options, answer_keys, question_explanations, option_explanations,
  passage_translations, evidence_refs, vocabulary_entries, mini_presets, mini_preset_questions,
  passage_assets TO reading_author;

CREATE FUNCTION ensure_import_target(collection jsonb, test_slug text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE collection_id_value uuid; result uuid;
BEGIN
  IF content_actor(true) IS NULL THEN RAISE insufficient_privilege; END IF;
  INSERT INTO test_collections(slug, title, description)
    VALUES (collection->>'slug', collection->>'title', coalesce(collection->>'description',''))
    ON CONFLICT (slug) DO NOTHING;
  SELECT id INTO collection_id_value FROM test_collections WHERE slug = collection->>'slug';
  INSERT INTO tests(collection_id, slug) VALUES (collection_id_value, test_slug) ON CONFLICT (slug) DO NOTHING;
  SELECT id INTO result FROM tests
    WHERE slug = test_slug AND collection_id = collection_id_value AND archived_at IS NULL;
  RETURN result;
END
$$;
REVOKE ALL ON FUNCTION ensure_import_target(jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ensure_import_target(jsonb,text) TO reading_author;

CREATE FUNCTION lock_content_test(target uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
BEGIN
  IF content_actor(true) IS NULL THEN RAISE insufficient_privilege; END IF;
  PERFORM 1 FROM tests WHERE id = target AND archived_at IS NULL FOR UPDATE;
  RETURN FOUND;
END
$$;
REVOKE ALL ON FUNCTION lock_content_test(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION lock_content_test(uuid) TO reading_author;

CREATE FUNCTION protect_content_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, reading AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' OR NEW.revision <> 1 THEN
      RAISE EXCEPTION 'New content version must start as Draft at revision 1' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('published','archived') THEN RAISE EXCEPTION 'Immutable content version' USING ERRCODE = '23514'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.id <> OLD.id OR NEW.test_id <> OLD.test_id OR NEW.version_no <> OLD.version_no
    OR NEW.supersedes_id IS DISTINCT FROM OLD.supersedes_id THEN
    RAISE EXCEPTION 'Immutable version identity' USING ERRCODE = '23514';
  END IF;
  IF OLD.status IN ('published','archived') THEN
    IF OLD.status = 'published' AND NEW.status = 'archived'
      AND current_user = pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid = 'reading.test_versions'::regclass))
      AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Immutable content version' USING ERRCODE = '23514';
  END IF;
  IF NEW.revision = OLD.revision + 1 AND NEW.status = 'draft'
    AND OLD.status <> 'validating' AND NEW.published_at IS NULL THEN RETURN NEW; END IF;
  IF NEW.revision <> OLD.revision OR
    (to_jsonb(NEW) - ARRAY['status','published_at']) <> (to_jsonb(OLD) - ARRAY['status','published_at']) THEN
    RAISE EXCEPTION 'Version edit requires a new Draft revision' USING ERRCODE = '23514';
  END IF;
  IF (OLD.status = 'draft' AND NEW.status = 'validating')
    OR (OLD.status = 'validating' AND NEW.status = 'draft')
    OR (OLD.status = 'validating' AND NEW.status = 'ready' AND EXISTS (
      SELECT 1 FROM validation_reports WHERE version_id = NEW.id AND revision = NEW.revision AND error_count = 0))
    OR (OLD.status = 'ready' AND NEW.status = 'published' AND EXISTS (
      SELECT 1 FROM validation_reports WHERE version_id = NEW.id AND revision = NEW.revision AND error_count = 0)) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Invalid version transition' USING ERRCODE = '23514';
END
$$;
CREATE TRIGGER version_lifecycle BEFORE INSERT OR UPDATE OR DELETE ON test_versions
  FOR EACH ROW EXECUTE FUNCTION protect_content_version();

CREATE FUNCTION protect_version_rows() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE target uuid; state version_status;
BEGIN
  IF TG_OP <> 'INSERT' THEN target := OLD.version_id; ELSE target := NEW.version_id; END IF;
  IF TG_OP = 'UPDATE' AND NEW.version_id <> target THEN
    RAISE EXCEPTION 'Version-scoped rows cannot move' USING ERRCODE = '23514';
  END IF;
  SELECT status INTO state FROM test_versions WHERE id = target FOR SHARE;
  IF state IS DISTINCT FROM 'draft'::version_status THEN
    RAISE EXCEPTION 'Content can only change in Draft' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$$;
DO $$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['sections','parts','question_groups','version_assets','passages',
    'questions','answer_options','answer_keys','question_explanations','option_explanations','passage_translations',
    'evidence_refs','vocabulary_entries','mini_presets','mini_preset_questions','content_packages','passage_assets']
  LOOP
    EXECUTE format('CREATE TRIGGER draft_content_only BEFORE INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reading.protect_version_rows()', name);
  END LOOP;
END
$$;

CREATE FUNCTION protect_used_asset() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, reading AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM version_assets WHERE asset_id = OLD.id) THEN
    RAISE EXCEPTION 'Referenced media cannot change' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER referenced_asset_immutable BEFORE UPDATE OR DELETE ON media_assets
  FOR EACH ROW EXECUTE FUNCTION protect_used_asset();

CREATE FUNCTION content_links_valid(target uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog, reading AS $$
  SELECT EXISTS (SELECT 1 FROM questions WHERE version_id = target)
    AND NOT EXISTS (
      SELECT 1 FROM questions q WHERE q.version_id = target
        AND ((SELECT count(*) FROM answer_options o WHERE (o.version_id,o.question_id) = (q.version_id,q.id)) <> 4
          OR NOT EXISTS (SELECT 1 FROM answer_keys k WHERE (k.version_id,k.question_id) = (q.version_id,q.id))))
    AND NOT EXISTS (
      SELECT 1 FROM passages p CROSS JOIN LATERAL jsonb_array_elements(p.blocks) b
      WHERE p.version_id = target AND (
        (b->>'kind' = 'image' AND NOT EXISTS (
          SELECT 1 FROM passage_assets a WHERE (a.version_id,a.passage_id) = (p.version_id,p.id)
            AND a.block_key = b->>'id' AND a.asset_id::text = b->>'mediaId'))
        OR (b->>'kind' = 'blank' AND NOT EXISTS (
          SELECT 1 FROM questions q WHERE (q.version_id,q.group_id) = (p.version_id,p.group_id)
            AND q.part_no = 6 AND q.id::text = b->>'questionId'))))
    AND NOT EXISTS (
      SELECT 1 FROM evidence_refs e JOIN passages p ON (p.version_id,p.id) = (e.version_id,e.passage_id)
      WHERE e.version_id = target AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(p.blocks) b
        WHERE b->>'id' = e.block_key AND b->>'kind' = 'text'
          AND e.end_cp <= char_length(b->>'text')));
$$;
REVOKE ALL ON FUNCTION content_links_valid(uuid) FROM PUBLIC;

CREATE FUNCTION publish_content(target uuid, expected integer, request_id_value uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE current_version test_versions%ROWTYPE; previous test_versions%ROWTYPE; test_key uuid; actor uuid;
BEGIN
  actor := content_actor(true);
  IF actor IS NULL THEN RAISE insufficient_privilege; END IF;
  SELECT test_id INTO test_key FROM test_versions WHERE id = target;
  IF NOT coalesce(lock_content_test(test_key), false) THEN RETURN false; END IF;
  SELECT * INTO current_version FROM test_versions WHERE id = target FOR UPDATE;
  IF current_version.revision <> expected THEN RETURN false; END IF;
  IF current_version.status = 'published' THEN RETURN true; END IF;
  IF current_version.status <> 'ready' OR NOT EXISTS (
    SELECT 1 FROM validation_reports WHERE version_id = target AND revision = expected AND error_count = 0
  ) OR NOT EXISTS (
    SELECT 1 FROM content_packages WHERE version_id = target AND revision = expected
  ) OR EXISTS (
    SELECT 1 FROM version_assets v JOIN media_assets m ON m.id = v.asset_id
    WHERE v.version_id = target AND m.scan_state <> 'accepted'
  ) OR NOT content_links_valid(target) THEN RETURN false; END IF;
  SELECT * INTO previous FROM test_versions WHERE test_id = test_key AND status = 'published' FOR UPDATE;
  IF current_version.supersedes_id IS DISTINCT FROM previous.id THEN RETURN false; END IF;
  IF previous.id IS NOT NULL THEN
    UPDATE test_versions SET status = 'archived' WHERE id = previous.id;
    INSERT INTO publishing_events(version_id, validated_revision, actor_id, action)
      SELECT previous.id, previous.revision, actor, 'archive'
      WHERE EXISTS (SELECT 1 FROM validation_reports WHERE version_id = previous.id AND revision = previous.revision);
    INSERT INTO audit_events(actor_id, action, target_type, target_id, request_id)
      VALUES (actor, 'version.archive', 'test_version', previous.id, request_id_value);
  END IF;
  UPDATE test_versions SET status = 'published', published_at = now() WHERE id = target;
  INSERT INTO publishing_events(version_id, validated_revision, actor_id, action)
    VALUES (target, expected, actor, 'publish');
  INSERT INTO audit_events(actor_id, action, target_type, target_id, request_id)
    VALUES (actor, 'version.publish', 'test_version', target, request_id_value);
  RETURN true;
END
$$;
REVOKE ALL ON FUNCTION publish_content(uuid,integer,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION publish_content(uuid,integer,uuid) TO reading_author;

CREATE VIEW published_metadata AS
  SELECT c.id AS collection_id, c.slug AS collection_slug, c.title AS collection_title,
    c.description AS collection_description, t.id AS test_id, t.slug,
    v.id AS version_id, v.title, v.kind, v.is_demo, v.access_tier, v.duration_minutes, v.published_at
  FROM test_versions v JOIN tests t ON t.id = v.test_id JOIN test_collections c ON c.id = t.collection_id
  WHERE v.status = 'published' AND t.archived_at IS NULL;

CREATE FUNCTION list_content(list_kind text, target uuid, collection_filter uuid, page_size integer,
  before_time timestamptz, before_id uuid, title_filter text DEFAULT NULL, part_filter smallint DEFAULT NULL, kind_filter text DEFAULT NULL)
RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  WITH visible AS (
    SELECT * FROM published_metadata
    WHERE (access_tier = 'public' OR content_actor(false) IS NOT NULL)
  )
  SELECT data FROM (
    SELECT jsonb_build_object('id', collection_id, 'slug', collection_slug, 'title', collection_title,
      'description', collection_description) AS data, '-infinity'::timestamptz AS sort_time, collection_id AS sort_id
    FROM visible WHERE list_kind = 'collections' AND (before_id IS NULL OR collection_id > before_id)
    GROUP BY collection_id, collection_slug, collection_title, collection_description
    UNION ALL
    SELECT jsonb_build_object('id', test_id, 'slug', slug, 'title', title, 'versionId', version_id,
      'collectionId', collection_id, 'kind', kind, 'isDemo', is_demo, 'accessTier', access_tier,
      'durationMinutes', duration_minutes, 'publishedAt', published_at,
      'miniPresets', coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'label',label,'minutes',duration_minutes)
        ORDER BY label,id) FROM mini_presets WHERE version_id = visible.version_id), '[]'),
      'parts', ARRAY(SELECT part_no FROM parts WHERE version_id = visible.version_id ORDER BY part_no)),
      published_at, test_id
    FROM visible WHERE list_kind = 'tests'
      AND (target IS NULL OR test_id = target) AND (collection_filter IS NULL OR collection_id = collection_filter)
      AND (title_filter IS NULL OR strpos(lower(title), lower(title_filter)) > 0)
      AND (kind_filter IS NULL OR kind = kind_filter)
      AND (part_filter IS NULL OR EXISTS (SELECT 1 FROM parts WHERE version_id = visible.version_id AND part_no = part_filter))
      AND (before_time IS NULL OR (published_at, test_id) < (before_time, before_id))
  ) result
  ORDER BY sort_time DESC, CASE WHEN list_kind = 'collections' THEN sort_id END,
    CASE WHEN list_kind = 'tests' THEN sort_id END DESC
  LIMIT greatest(1, least(51, page_size));
$$;

CREATE FUNCTION exam_blocks(items jsonb, version_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, reading AS $$
  SELECT coalesce(jsonb_agg(CASE item->>'kind'
    WHEN 'text' THEN jsonb_build_object('id', item->'id', 'kind', 'text', 'text', item->'text')
    WHEN 'table' THEN jsonb_build_object('id', item->'id', 'kind', 'table', 'caption', item->'caption',
      'headers', item->'headers', 'rows', item->'rows')
    WHEN 'blank' THEN jsonb_build_object('id', item->'id', 'kind', 'blank', 'questionId', item->'questionId')
    WHEN 'image' THEN jsonb_build_object('id', item->'id', 'kind', 'image', 'mediaId', item->'mediaId',
      'alt', item->'alt', 'url', '/api/v1/media/' || (item->>'mediaId') || '?versionId=' || version_key)
    END ORDER BY ordinal), '[]') FROM jsonb_array_elements(items) WITH ORDINALITY AS b(item,ordinal)
  WHERE item->>'kind' IN ('text','table','blank','image');
$$;

CREATE FUNCTION read_published_content(target uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT jsonb_build_object('test', (SELECT value FROM list_content('tests', target, NULL, 1, NULL, NULL) AS value),
    'section', 'reading',
    'groups', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'part', part_no, 'order', ordinal)
      ORDER BY part_no, ordinal) FROM question_groups WHERE version_id = v.version_id), '[]'),
    'passages', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'groupId', p.group_id, 'order', p.ordinal,
      'kind', p.kind, 'title', p.title, 'blocks', exam_blocks(p.blocks, v.version_id))
      ORDER BY g.part_no, g.ordinal, p.ordinal) FROM passages p JOIN question_groups g
      ON (g.version_id,g.id) = (p.version_id,p.group_id) WHERE p.version_id = v.version_id), '[]'),
    'questions', coalesce((SELECT jsonb_agg(jsonb_build_object('id', q.id, 'part', q.part_no, 'groupId', q.group_id,
      'ordinal', q.ordinal, 'prompt', q.prompt, 'completionKind', q.completion_kind,
      'options', (SELECT jsonb_agg(jsonb_build_object('ordinal', o.ordinal, 'body', o.body) ORDER BY o.ordinal)
        FROM answer_options o WHERE o.version_id = q.version_id AND o.question_id = q.id))
      ORDER BY q.ordinal) FROM questions q WHERE q.version_id = v.version_id), '[]'))
  FROM published_metadata v WHERE v.test_id = target
    AND (v.access_tier = 'public' OR content_actor(false) IS NOT NULL);
$$;

CREATE FUNCTION read_content_asset(version_key uuid, asset_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT jsonb_build_object('id', m.id, 'objectKey', m.object_key, 'contentType', m.content_type,
    'byteSize', m.byte_size, 'sha256', m.sha256)
  FROM version_assets a JOIN media_assets m ON m.id = a.asset_id
  JOIN published_metadata v ON v.version_id = a.version_id
  WHERE a.version_id = version_key AND a.asset_id = asset_key AND m.scan_state = 'accepted'
    AND (v.access_tier = 'public' OR content_actor(false) IS NOT NULL);
$$;
REVOKE ALL ON FUNCTION list_content(text,uuid,uuid,integer,timestamptz,uuid,text,smallint,text),
  exam_blocks(jsonb,uuid), read_published_content(uuid), read_content_asset(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION list_content(text,uuid,uuid,integer,timestamptz,uuid,text,smallint,text),
  read_published_content(uuid), read_content_asset(uuid,uuid) TO reading_app;
RESET search_path;
