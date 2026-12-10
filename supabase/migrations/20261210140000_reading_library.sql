SET search_path = reading, pg_catalog;

CREATE OR REPLACE FUNCTION reading_library(test_key uuid, collection_key uuid, search_text text, part_filter smallint,
  kind_filter text, oldest boolean, page_size integer, cursor_time timestamptz, cursor_id uuid, publication_year integer)
RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT jsonb_build_object('id', v.test_id, 'slug', v.slug, 'title', v.title, 'versionId', v.version_id,
    'versionNo', version.version_no, 'collectionId', v.collection_id, 'collectionTitle', v.collection_title,
    'kind', v.kind, 'isDemo', v.is_demo, 'accessTier', v.access_tier,
    'durationMinutes', v.duration_minutes, 'publishedAt', v.published_at,
    'questionCount', (SELECT count(*) FROM questions WHERE version_id = v.version_id),
    'partCounts', coalesce((SELECT jsonb_object_agg(part_no, question_count) FROM (
      SELECT part_no,count(*) AS question_count FROM questions WHERE version_id = v.version_id GROUP BY part_no
    ) totals), '{}'),
    'presets', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'label', p.label,
      'minutes', p.duration_minutes, 'questionCount', (SELECT count(*) FROM mini_preset_questions q
        WHERE q.version_id = p.version_id AND q.preset_id = p.id)) ORDER BY p.label,p.id)
      FROM mini_presets p WHERE p.version_id = v.version_id), '[]'))
  FROM published_metadata v JOIN test_versions version ON version.id = v.version_id
  WHERE (v.access_tier = 'public' OR content_actor(false) IS NOT NULL)
    AND (test_key IS NULL OR v.test_id = test_key)
    AND (publication_year IS NULL OR extract(year FROM v.published_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = publication_year)
    AND (collection_key IS NULL OR v.collection_id = collection_key)
    AND (search_text IS NULL OR strpos(lower(v.title || ' ' || v.collection_title),lower(search_text)) > 0)
    AND (kind_filter IS NULL OR v.kind = kind_filter)
    AND (part_filter IS NULL OR EXISTS (SELECT 1 FROM parts p WHERE p.version_id = v.version_id AND p.part_no = part_filter))
    AND (cursor_time IS NULL OR CASE WHEN oldest THEN (v.published_at, v.test_id) > (cursor_time, cursor_id)
      ELSE (v.published_at, v.test_id) < (cursor_time, cursor_id) END)
  ORDER BY CASE WHEN oldest THEN v.published_at END, CASE WHEN oldest THEN v.test_id END,
    v.published_at DESC, v.test_id DESC
  LIMIT greatest(1, least(page_size, 51));
$$;

CREATE OR REPLACE FUNCTION reading_catalog(test_key uuid, collection_key uuid, search_text text,
  part_filter smallint, kind_filter text, oldest boolean, page_size integer, cursor_time timestamptz, cursor_id uuid)
RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT * FROM reading_library(test_key, collection_key, search_text, part_filter,
    kind_filter, oldest, page_size, cursor_time, cursor_id, NULL);
$$;

CREATE OR REPLACE FUNCTION reading_library_years() RETURNS SETOF integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT DISTINCT extract(year FROM published_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS year
  FROM published_metadata
  WHERE access_tier = 'public' OR content_actor(false) IS NOT NULL
  ORDER BY year DESC;
$$;

CREATE OR REPLACE FUNCTION reading_library_progress(test_ids uuid[]) RETURNS TABLE(
  test_id uuid, completed integer, latest_accuracy numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT v.test_id, count(*)::int,
    (array_agg(round(100.0 * r.correct / nullif(r.total, 0), 1)
                ORDER BY r.completed_at DESC, r.session_id DESC))[1]
  FROM exam_results r JOIN test_versions v ON v.id = r.version_id
  JOIN exam_sessions s ON s.id = r.session_id
  WHERE s.mode <> 'wrong_retry' AND r.actor_id = (SELECT exam_actor()) AND v.test_id = ANY(test_ids)
    AND cardinality(test_ids) <= 50
  GROUP BY v.test_id;
$$;

REVOKE ALL ON FUNCTION reading_library(uuid,uuid,text,smallint,text,boolean,integer,timestamptz,uuid,integer),
  reading_library_years(), reading_library_progress(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reading_library(uuid,uuid,text,smallint,text,boolean,integer,timestamptz,uuid,integer),
  reading_library_years(), reading_library_progress(uuid[]) TO reading_app;
RESET search_path;
