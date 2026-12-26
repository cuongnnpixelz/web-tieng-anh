SET search_path = reading, pg_catalog;

ALTER TABLE wrong_answer_records
  ADD COLUMN IF NOT EXISTS error_cause text
  CHECK (
    error_cause IS NULL
    OR error_cause IN ('vocab', 'grammar', 'missed_evidence', 'paraphrase_trap', 'time_pressure')
  );

CREATE INDEX IF NOT EXISTS wrong_answer_records_error_cause_idx
  ON wrong_answer_records(actor_id, error_cause)
  WHERE error_cause IS NOT NULL;

CREATE OR REPLACE VIEW learning_wrong_questions AS
SELECT w.actor_id, w.version_id, w.question_id AS id, missed.source_result_id,
  w.occurrence_count, w.mastered_at, q.part_no AS part, q.group_id, q.prompt, v.title, v.version_no,
  c.title AS collection, c.id AS collection_id,
  missed.first_at, missed.last_at, missed.flagged, missed.chosen AS selected_option,
  CASE WHEN retry.started_at > missed.last_at AND retry.status IN ('in_progress', 'paused', 'locked') THEN 'reviewing'
       WHEN retry.completed_at > missed.last_at AND retry.state = 'correct' THEN 'corrected'
       WHEN retry.completed_at > missed.last_at AND retry.state = 'unanswered' THEN 'more'
       WHEN w.occurrence_count > 1 THEN 'more' ELSE 'new' END AS review_status,
  w.error_cause
FROM wrong_answer_records w
JOIN questions q ON (q.version_id, q.id) = (w.version_id, w.question_id)
JOIN test_versions v ON v.id = w.version_id
JOIN tests t ON t.id = v.test_id
JOIN test_collections c ON c.id = t.collection_id
JOIN LATERAL (
  SELECT min(r.completed_at) AS first_at,
    max(r.completed_at) AS last_at,
    (array_agg(r.session_id ORDER BY r.completed_at DESC, r.session_id DESC))[1] AS source_result_id,
    bool_or(f.question_id IS NOT NULL) AS flagged,
    (array_agg(d.option_no ORDER BY r.completed_at DESC, r.session_id DESC))[1] AS chosen
  FROM question_results d
  JOIN exam_results r ON r.session_id = d.session_id
  LEFT JOIN question_flags f ON (f.session_id, f.question_id) = (d.session_id, d.question_id)
  WHERE r.actor_id = w.actor_id
    AND (d.version_id, d.question_id) = (w.version_id, w.question_id)
    AND d.state IN ('incorrect', 'unanswered')
) missed ON true
LEFT JOIN LATERAL (
  SELECT s.started_at, s.status, d.state, r.completed_at
  FROM exam_sessions s
  JOIN session_questions m ON m.session_id = s.id
  LEFT JOIN exam_results r ON r.session_id = s.id
  LEFT JOIN question_results d ON (d.session_id, d.question_id) = (m.session_id, m.question_id)
  WHERE s.actor_id = w.actor_id
    AND s.mode = 'wrong_retry'
    AND (m.version_id, m.question_id) = (w.version_id, w.question_id)
  ORDER BY coalesce(r.completed_at, s.started_at) DESC, s.id DESC
  LIMIT 1
) retry ON true;

CREATE OR REPLACE FUNCTION learning_notebook(notebook_kind text, filters jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  WITH items AS (
    SELECT id, version_id, part, collection_id, prompt AS label, last_at AS saved_at, to_jsonb(w) - 'actor_id' AS value
    FROM learning_wrong_questions w
    WHERE notebook_kind = 'wrong-answers' AND w.actor_id = learning_actor()
      AND (filters->>'minWrong' IS NULL OR occurrence_count >= (filters->>'minWrong')::int)
      AND (filters->>'review' IS NULL OR review_status = filters->>'review')
      AND (filters->>'cause' IS NULL OR error_cause = filters->>'cause')
      AND (filters->>'flagged' IS NULL OR flagged)
    UNION ALL
    SELECT b.question_id, b.version_id, q.part_no, c.id, q.prompt, b.saved_at,
      jsonb_build_object('id', q.id, 'version_id', q.version_id, 'part', q.part_no, 'prompt', q.prompt,
        'source_result_id', b.source_result_id, 'title', v.title, 'version_no', v.version_no, 'collection', c.title, 'saved_at', b.saved_at)
    FROM saved_questions b
    JOIN questions q ON (q.version_id, q.id) = (b.version_id, b.question_id)
    JOIN test_versions v ON v.id = b.version_id
    JOIN tests t ON t.id = v.test_id
    JOIN test_collections c ON c.id = t.collection_id
    WHERE notebook_kind = 'saved-questions' AND b.actor_id = learning_actor()
    UNION ALL
    SELECT e.id, e.version_id, q.part_no, c.id, concat_ws(' ', e.term, e.meaning_vi), b.saved_at,
      jsonb_build_object('id', e.id, 'version_id', e.version_id, 'part', q.part_no, 'prompt', q.prompt, 'question_id', q.id,
        'term', e.term, 'meaning', e.meaning_vi, 'part_of_speech', e.part_of_speech, 'example', e.example,
        'context', e.context, 'title', v.title, 'version_no', v.version_no, 'collection', c.title,
        'source_result_id', b.source_result_id, 'saved_at', b.saved_at, 'note', b.note, 'studied', b.studied_at IS NOT NULL)
    FROM user_vocabulary b
    JOIN vocabulary_entries e ON (e.version_id, e.id) = (b.version_id, b.entry_id)
    JOIN questions q ON (q.version_id, q.id) = (e.version_id, e.question_id)
    JOIN test_versions v ON v.id = b.version_id
    JOIN tests t ON t.id = v.test_id
    JOIN test_collections c ON c.id = t.collection_id
    WHERE notebook_kind = 'vocabulary' AND b.actor_id = learning_actor()
      AND (filters->>'studied' IS NULL OR (b.studied_at IS NOT NULL) = (filters->>'studied')::boolean)
  ), page AS (
    SELECT * FROM items
    WHERE (filters->>'q' IS NULL OR strpos(lower(label), lower(filters->>'q')) > 0)
      AND (filters->>'part' IS NULL OR part = (filters->>'part')::smallint)
      AND (filters->>'collectionId' IS NULL OR collection_id = (filters->>'collectionId')::uuid)
      AND (filters->>'from' IS NULL OR saved_at >= ((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'to' IS NULL OR saved_at < (((filters->>'to')::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
    ORDER BY CASE WHEN filters->>'sort' = 'oldest' THEN saved_at END ASC,
      CASE WHEN filters->>'sort' = 'frequency' THEN (value->>'occurrence_count')::int END DESC NULLS LAST,
      saved_at DESC, id DESC, version_id DESC
    LIMIT 21 OFFSET coalesce((filters->>'offset')::int, 0)
  )
  SELECT CASE WHEN learning_actor() IS NOT NULL THEN jsonb_build_object(
    'items', coalesce((SELECT jsonb_agg(value ORDER BY
      CASE WHEN filters->>'sort' = 'oldest' THEN saved_at END ASC,
      CASE WHEN filters->>'sort' = 'frequency' THEN (value->>'occurrence_count')::int END DESC NULLS LAST,
      saved_at DESC, id DESC, version_id DESC) FROM page), '[]'),
    'collections', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title) ORDER BY c.title)
      FROM test_collections c WHERE EXISTS(SELECT 1 FROM learning_attempts a WHERE a.actor_id = learning_actor() AND a.collection_id = c.id)), '[]')) END
$$;

CREATE OR REPLACE FUNCTION learning_retry(version_key uuid, question_keys uuid[], filters jsonb, operation_key text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE owner_id uuid := learning_actor(); anchor uuid; fresh uuid; chosen uuid[]; existing idempotency_records%ROWTYPE;
  fingerprint bytea := sha256(convert_to(jsonb_build_array(version_key, question_keys, filters)::text, 'UTF8'));
BEGIN
  IF operation_key IS NULL OR operation_key !~ '^[A-Za-z0-9._:-]{1,128}$'
    OR cardinality(question_keys) > 100 THEN RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722'; END IF;
  PERFORM 1 FROM actors WHERE id = owner_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO existing FROM idempotency_records WHERE actor_id = owner_id AND operation = 'learning_retry' AND request_key = operation_key;
  IF FOUND THEN
    IF existing.request_hash <> fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE = 'P0709'; END IF;
    RETURN existing.response_ref;
  END IF;
  SELECT array_agg(id ORDER BY id), (array_agg(source_result_id ORDER BY last_at DESC, id))[1]
  INTO chosen, anchor FROM learning_wrong_questions w
  WHERE w.actor_id = owner_id AND w.version_id = version_key
    AND (question_keys IS NULL OR w.id = ANY(question_keys))
    AND (filters->>'part' IS NULL OR part = (filters->>'part')::smallint)
    AND (filters->>'review' IS NULL OR review_status = filters->>'review')
    AND (filters->>'cause' IS NULL OR error_cause = filters->>'cause')
    AND (filters->>'minWrong' IS NULL OR occurrence_count >= (filters->>'minWrong')::int)
    AND (filters->>'q' IS NULL OR strpos(lower(prompt), lower(filters->>'q')) > 0)
    AND (filters->>'collectionId' IS NULL OR collection_id = (filters->>'collectionId')::uuid)
    AND (filters->>'flagged' IS NULL OR flagged)
    AND (filters->>'from' IS NULL OR last_at >= ((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
    AND (filters->>'to' IS NULL OR last_at < (((filters->>'to')::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'));
  IF coalesce(cardinality(chosen), 0) = 0 OR (question_keys IS NOT NULL AND cardinality(question_keys) <> cardinality(chosen))
    THEN RETURN NULL; END IF;
  IF (SELECT count(*) FROM exam_sessions WHERE actor_id = owner_id AND started_at > now() - interval '1 minute') >= 12
    THEN RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE = 'P0729'; END IF;
  INSERT INTO exam_sessions(actor_id, version_id, mode, source_result_id, cursor_position, active_segment_started_at)
    VALUES(owner_id, version_key, 'wrong_retry', anchor, 1, now()) RETURNING id INTO fresh;
  INSERT INTO session_questions(session_id, question_id, version_id, position)
    SELECT fresh, q.id, q.version_id, row_number() OVER(ORDER BY q.ordinal)
    FROM questions q WHERE q.version_id = version_key AND q.id = ANY(chosen);
  INSERT INTO idempotency_records(actor_id, operation, request_key, request_hash, response_status, response_ref, expires_at)
    VALUES(owner_id, 'learning_retry', operation_key, fingerprint, 201, fresh, now() + interval '1 day');
  RETURN fresh;
END
$$;

CREATE OR REPLACE FUNCTION learning_review_marks(result_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT jsonb_build_object(
    'questions', coalesce((SELECT jsonb_agg(question_id) FROM saved_questions
      WHERE (actor_id, version_id) = (r.actor_id, r.version_id)), '[]'),
    'vocabulary', coalesce((SELECT jsonb_agg(entry_id) FROM user_vocabulary
      WHERE (actor_id, version_id) = (r.actor_id, r.version_id)), '[]'),
    'causes', coalesce((SELECT jsonb_object_agg(question_id::text, error_cause) FROM wrong_answer_records
      WHERE (actor_id, version_id) = (r.actor_id, r.version_id) AND error_cause IS NOT NULL), '{}'::jsonb)
  )
  FROM exam_results r WHERE session_id = result_key AND actor_id = learning_actor()
$$;

CREATE OR REPLACE FUNCTION learning_set_error_cause(result_key uuid, question_key uuid, cause text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE owner_id uuid := learning_actor(); version_key uuid; q_state text;
BEGIN
  IF cause IS NOT NULL AND cause NOT IN ('vocab', 'grammar', 'missed_evidence', 'paraphrase_trap', 'time_pressure') THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
  END IF;
  SELECT version_id INTO version_key FROM exam_results WHERE session_id = result_key AND actor_id = owner_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT state::text INTO q_state FROM question_results WHERE (session_id, question_id) = (result_key, question_key);
  IF NOT FOUND OR q_state NOT IN ('incorrect', 'unanswered') THEN RETURN NULL; END IF;
  IF cause IS NULL THEN
    UPDATE wrong_answer_records SET error_cause = NULL
    WHERE (actor_id, version_id, question_id) = (owner_id, version_key, question_key);
  ELSE
    INSERT INTO wrong_answer_records(actor_id, version_id, question_id, last_result_id, error_cause)
    VALUES(owner_id, version_key, question_key, result_key, cause)
    ON CONFLICT (actor_id, version_id, question_id)
    DO UPDATE SET error_cause = excluded.error_cause;
  END IF;
  RETURN jsonb_build_object('questionId', question_key, 'cause', cause);
END
$$;

REVOKE ALL ON FUNCTION learning_set_error_cause(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION learning_set_error_cause(uuid, uuid, text) TO reading_app;
RESET search_path;
