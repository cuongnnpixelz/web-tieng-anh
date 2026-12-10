SET search_path=reading,pg_catalog;

CREATE FUNCTION personal_collection(collection_slug text,collection_title text,collection_description text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE result uuid;
BEGIN
  IF content_actor(true) IS NULL THEN RAISE insufficient_privilege; END IF;
  IF collection_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(collection_slug)>80
    OR btrim(collection_title)='' OR length(collection_title)>120 OR length(collection_description)>600
    THEN RAISE check_violation; END IF;
  INSERT INTO test_collections(slug,title,description) VALUES(collection_slug,collection_title,collection_description)
    ON CONFLICT(slug) DO UPDATE SET title=excluded.title,description=excluded.description RETURNING id INTO result;
  RETURN result;
END
$$;

CREATE FUNCTION personal_archive(version_key uuid,expected int) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE manager uuid:=content_actor(true); test_key uuid;
BEGIN
  IF manager IS NULL THEN RAISE insufficient_privilege; END IF;
  SELECT test_id INTO test_key FROM test_versions WHERE id=version_key;
  PERFORM 1 FROM tests WHERE id=test_key FOR UPDATE;
  IF EXISTS(SELECT 1 FROM test_versions WHERE id=version_key AND revision=expected AND status='archived') THEN RETURN true; END IF;
  UPDATE test_versions SET status='archived' WHERE id=version_key AND revision=expected AND status='published';
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO publishing_events(version_id,validated_revision,actor_id,action) VALUES(version_key,expected,manager,'archive');
  INSERT INTO audit_events(actor_id,action,target_type,target_id,request_id)
    VALUES(manager,'version.archive','test_version',version_key,gen_random_uuid());
  RETURN true;
END
$$;

CREATE FUNCTION personal_conversion(test_key uuid,source text,points smallint[]) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE table_key uuid; version_key uuid; moment timestamptz;
BEGIN
  IF content_actor(true) IS NULL THEN RAISE insufficient_privilege; END IF;
  IF source IS NULL OR length(btrim(source)) NOT BETWEEN 1 AND 2000 OR cardinality(points) IS DISTINCT FROM 101
    OR EXISTS(SELECT 1 FROM unnest(points) WITH ORDINALITY p(score,i)
       WHERE score IS NULL OR score NOT BETWEEN 5 AND 495 OR score%5<>0 OR (i>1 AND score<points[(i-1)::int]))
    THEN RAISE check_violation; END IF;
  PERFORM 1 FROM tests t JOIN test_versions v ON v.test_id=t.id WHERE t.id=test_key
    AND v.kind='full_reading' AND v.status='published' FOR UPDATE OF t;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO conversion_tables(test_id,label) VALUES(test_key,'Reading')
    ON CONFLICT(test_id,collection_id) DO NOTHING;
  SELECT id INTO table_key FROM conversion_tables WHERE test_id=test_key;
  SELECT id INTO version_key FROM conversion_versions WHERE table_id=table_key AND approved_at IS NOT NULL
    AND retired_at IS NULL AND source_note=btrim(source) AND
    (SELECT array_agg(scaled ORDER BY raw) FROM conversion_points WHERE conversion_version_id=conversion_versions.id)=points;
  IF FOUND THEN RETURN version_key; END IF;
  moment:=clock_timestamp();
  UPDATE conversion_versions SET retired_at=moment WHERE table_id=table_key AND approved_at IS NOT NULL AND retired_at IS NULL;
  INSERT INTO conversion_versions(table_id,version_no,source_note)
    VALUES(table_key,(SELECT coalesce(max(version_no),0)+1 FROM conversion_versions WHERE table_id=table_key),btrim(source))
    RETURNING id INTO version_key;
  INSERT INTO conversion_points SELECT version_key,(i-1)::smallint,score FROM unnest(points) WITH ORDINALITY p(score,i);
  UPDATE conversion_versions SET approved_at=moment WHERE id=version_key;
  RETURN version_key;
END
$$;

CREATE FUNCTION personal_correction(session_key uuid,question_key uuid,note text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE manager uuid:=content_actor(true); version_key uuid;
BEGIN
  IF manager IS NULL THEN RAISE insufficient_privilege; END IF;
  SELECT r.version_id INTO version_key FROM exam_results r JOIN question_results q USING(session_id,version_id)
    WHERE r.actor_id=manager AND r.session_id=session_key AND q.question_id=question_key;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(session_key::text||question_key,0));
  UPDATE question_reports SET description=note WHERE actor_id=manager AND session_id=session_key
    AND question_id=question_key AND category='question' AND status='open';
  IF NOT FOUND THEN
    INSERT INTO question_reports(actor_id,session_id,version_id,question_id,category,description)
      VALUES(manager,session_key,version_key,question_key,'question',note);
  END IF;
  RETURN true;
END
$$;
ALTER TABLE question_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY personal_correction_read ON question_reports FOR SELECT TO reading_author USING(actor_id=(SELECT reading.content_actor(true)));
GRANT SELECT ON question_reports TO reading_author;

CREATE FUNCTION personal_remove_media(asset_key uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE object_name text;
BEGIN
  IF content_actor(true) IS NULL THEN RAISE insufficient_privilege; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('media:'||asset_key::text,0));
  SELECT object_key INTO object_name FROM media_assets WHERE id=asset_key FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM version_assets WHERE asset_id=asset_key)
    OR EXISTS(SELECT 1 FROM import_jobs j JOIN LATERAL jsonb_array_elements(coalesce(j.payload->'media','[]')) AS a ON true
      WHERE j.status='preview_ready' AND a->>'uploadId'=asset_key::text)
    THEN RETURN NULL; END IF;
  DELETE FROM media_assets WHERE id=asset_key;
  RETURN object_name;
END
$$;
REVOKE ALL ON FUNCTION personal_remove_media(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION personal_remove_media(uuid) TO reading_author;

CREATE FUNCTION personal_vocabulary_count() RETURNS int
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT count(*)::int FROM user_vocabulary WHERE actor_id=learning_actor()
$$;
REVOKE ALL ON FUNCTION personal_vocabulary_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION personal_vocabulary_count() TO reading_app;

REVOKE ALL ON FUNCTION personal_collection(text,text,text),personal_archive(uuid,int),personal_conversion(uuid,text,smallint[]),
 personal_correction(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION personal_collection(text,text,text),personal_archive(uuid,int),personal_conversion(uuid,text,smallint[]),
 personal_correction(uuid,uuid,text) TO reading_author;
RESET search_path;
