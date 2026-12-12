SET search_path = reading, pg_catalog;

CREATE TABLE practice_checks (
  session_id uuid NOT NULL,
  version_id uuid NOT NULL,
  question_id uuid NOT NULL,
  selected_option smallint NOT NULL CHECK (selected_option BETWEEN 1 AND 4),
  checked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  first_attempt_correct boolean NOT NULL,
  PRIMARY KEY (session_id, question_id),
  FOREIGN KEY (session_id, version_id, question_id)
    REFERENCES session_questions(session_id, version_id, question_id) ON DELETE CASCADE
);

CREATE INDEX practice_checks_session_idx ON practice_checks(session_id, checked_at);

CREATE FUNCTION exam_question_explanation(
  version_key uuid,
  question_key uuid,
  chosen_option smallint,
  correct_option smallint
) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT jsonb_build_object(
    'questionId', q.id,
    'correctOption', correct_option,
    'selectedOption', chosen_option,
    'state', CASE WHEN chosen_option = correct_option THEN 'correct' ELSE 'incorrect' END,
    'explanation', x.explanation,
    'grammar', x.grammar,
    'translationVi', x.translation_vi,
    'explanationTranslationVi', x.explanation_translation_vi,
    'optionExplanations', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'ordinal', o.option_no,
          'text', o.explanation,
          'translationVi', o.translation_vi
        ) ORDER BY o.option_no
      )
      FROM option_explanations o
      WHERE (o.version_id, o.question_id) = (q.version_id, q.id)
    ), '[]'),
    'evidence', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'versionId', e.version_id,
          'passageId', e.passage_id,
          'blockId', e.block_key,
          'start', e.start_cp,
          'end', e.end_cp,
          'needsReview', e.needs_review
        ) ORDER BY e.passage_id, e.block_key, e.start_cp, e.id
      )
      FROM evidence_refs e
      WHERE (e.version_id, e.question_id) = (q.version_id, q.id)
    ), '[]'),
    'vocabulary', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', w.id,
          'term', w.term,
          'meaningVi', w.meaning_vi,
          'partOfSpeech', w.part_of_speech,
          'example', w.example,
          'context', w.context
        ) ORDER BY w.term
      )
      FROM vocabulary_entries w
      WHERE (w.version_id, w.question_id) = (q.version_id, q.id)
    ), '[]')
  )
  FROM questions q
  LEFT JOIN question_explanations x ON (x.version_id, x.question_id) = (q.version_id, q.id)
  WHERE q.version_id = version_key AND q.id = question_key
$$;

CREATE OR REPLACE FUNCTION exam_session_state(session_key uuid) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE owner_id uuid := exam_actor(); result jsonb;
BEGIN
  IF owner_id IS NULL THEN RETURN NULL; END IF;
  IF EXISTS (
    SELECT 1 FROM exam_sessions
    WHERE id = session_key AND actor_id = owner_id
      AND status = 'in_progress' AND deadline_at <= clock_timestamp()
  ) THEN
    PERFORM exam_expire(session_key);
  END IF;
  SELECT exam_timing(s, clock_timestamp()) || jsonb_build_object(
    'id', s.id,
    'actorId', s.actor_id,
    'testId', v.test_id,
    'versionId', s.version_id,
    'title', v.title,
    'mode', s.mode,
    'startedAt', s.started_at,
    'cursorPosition', s.cursor_position,
    'selectedParts', ARRAY(
      SELECT DISTINCT q.part_no
      FROM session_questions m
      JOIN questions q ON (q.version_id, q.id) = (m.version_id, m.question_id)
      WHERE m.session_id = s.id
      ORDER BY q.part_no
    ),
    'manifest', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'position', m.position,
          'ordinal', q.ordinal,
          'part', q.part_no,
          'groupId', q.group_id,
          'questionId', q.id
        ) ORDER BY m.position
      )
      FROM session_questions m
      JOIN questions q ON (q.version_id, q.id) = (m.version_id, m.question_id)
      WHERE m.session_id = s.id
    ),
    'answers', coalesce((
      SELECT jsonb_object_agg(m.position, a.option_no)
      FROM user_answers a
      JOIN session_questions m ON (m.session_id, m.question_id) = (a.session_id, a.question_id)
      WHERE a.session_id = s.id
    ), '{}'),
    'flags', coalesce((
      SELECT jsonb_agg(m.position ORDER BY m.position)
      FROM question_flags f
      JOIN session_questions m ON (m.session_id, m.question_id) = (f.session_id, f.question_id)
      WHERE f.session_id = s.id
    ), '[]'),
    'checked', CASE WHEN s.mode = 'practice' THEN coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'position', m.position,
          'questionId', pc.question_id,
          'selectedOption', pc.selected_option,
          'correctOption', k.correct_option,
          'firstAttemptCorrect', pc.first_attempt_correct,
          'checkedAt', pc.checked_at,
          'explanation', exam_question_explanation(s.version_id, pc.question_id, pc.selected_option, k.correct_option)
        ) ORDER BY m.position
      )
      FROM practice_checks pc
      JOIN session_questions m ON (m.session_id, m.question_id) = (pc.session_id, pc.question_id)
      JOIN answer_keys k ON (k.version_id, k.question_id) = (pc.version_id, pc.question_id)
      WHERE pc.session_id = s.id
    ), '[]') ELSE '[]'::jsonb END
  )
  INTO result
  FROM exam_sessions s
  JOIN test_versions v ON v.id = s.version_id
  WHERE s.id = session_key AND s.actor_id = owner_id;
  RETURN result;
END
$$;

CREATE OR REPLACE FUNCTION exam_sync(
  session_key uuid,
  candidate uuid,
  base_revision bigint,
  operation_key text,
  patch jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE s exam_sessions%ROWTYPE; checked_at timestamptz; cached idempotency_records%ROWTYPE;
  operation_name text := 'exam_sync:' || session_key; fingerprint bytea; changes jsonb; cursor_value smallint;
  transition_value text; change jsonb; position_value smallint; chosen smallint; q session_questions%ROWTYPE; ack jsonb;
BEGIN
  SELECT * INTO s FROM exam_sessions WHERE id = session_key AND actor_id = exam_actor() FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF candidate IS NULL OR base_revision IS NULL OR base_revision < 0 OR operation_key IS NULL
    OR operation_key !~ '^[a-f0-9-]{36}$' OR jsonb_typeof(patch) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
  END IF;
  fingerprint := sha256(convert_to(jsonb_build_array(base_revision, patch)::text, 'UTF8'));
  SELECT * INTO cached FROM idempotency_records r
    WHERE r.actor_id = s.actor_id AND r.operation = operation_name AND r.request_key = operation_key;
  IF FOUND THEN
    IF cached.request_hash <> fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE = 'P0709'; END IF;
    RETURN cached.result_meta;
  END IF;
  checked_at := clock_timestamp();
  IF s.status = 'in_progress' AND s.deadline_at <= checked_at THEN
    PERFORM exam_expire(session_key);
    RETURN jsonb_build_object('error', 'SESSION_EXPIRED');
  END IF;
  IF s.status NOT IN ('in_progress', 'paused') THEN RETURN jsonb_build_object('error', 'SESSION_LOCKED'); END IF;
  IF s.writer_id IS DISTINCT FROM candidate OR s.writer_expires_at <= checked_at THEN
    RETURN jsonb_build_object('error', 'WRITER_CONFLICT');
  END IF;
  IF s.revision <> base_revision THEN RETURN jsonb_build_object('error', 'REVISION_CONFLICT', 'revision', s.revision); END IF;
  changes := coalesce(patch->'changes', '[]');
  transition_value := patch->>'transition';
  IF jsonb_typeof(changes) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722'; END IF;
  IF jsonb_array_length(changes) > 100 OR EXISTS(SELECT 1 FROM jsonb_object_keys(patch) p(name)
    WHERE p.name NOT IN ('changes', 'cursor', 'transition')) OR
    (jsonb_array_length(changes) = 0 AND NOT patch?'cursor' AND transition_value IS NULL) OR
    (patch?'transition' AND (transition_value IS NULL OR transition_value NOT IN ('pause', 'resume'))) THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
  END IF;
  IF transition_value IS NOT NULL AND (s.deadline_at IS NOT NULL
    OR (transition_value = 'pause' AND s.status <> 'in_progress')
    OR (transition_value = 'resume' AND s.status <> 'paused')) THEN
    RETURN jsonb_build_object('error', 'INVALID_TRANSITION');
  END IF;
  IF s.status = 'paused' AND (transition_value IS DISTINCT FROM 'resume'
    OR jsonb_array_length(changes) > 0 OR patch?'cursor') THEN
    RETURN jsonb_build_object('error', 'SESSION_PAUSED');
  END IF;
  IF patch?'cursor' THEN
    IF jsonb_typeof(patch->'cursor') <> 'number' OR (patch->>'cursor') !~ '^([1-9][0-9]?|100)$' THEN
      RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
    END IF;
    cursor_value := (patch->>'cursor')::smallint;
    IF NOT EXISTS(SELECT 1 FROM session_questions WHERE session_id = session_key AND position = cursor_value) THEN
      RAISE EXCEPTION 'QUESTION_OUTSIDE_MANIFEST' USING ERRCODE = 'P0722';
    END IF;
  END IF;
  IF (SELECT count(DISTINCT elem->>'position') FROM jsonb_array_elements(changes) elem) <> jsonb_array_length(changes) THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
  END IF;
  FOR change IN SELECT value FROM jsonb_array_elements(changes) LOOP
    IF jsonb_typeof(change) <> 'object' OR coalesce(jsonb_typeof(change->'position'), '') <> 'number'
      OR (change->>'position') !~ '^([1-9][0-9]?|100)$' OR NOT(change?'option' OR change?'flagged') THEN
      RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
    END IF;
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(change) c(name) WHERE c.name NOT IN ('position', 'option', 'flagged')) THEN
      RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
    END IF;
    position_value := (change->>'position')::smallint;
    SELECT * INTO q FROM session_questions WHERE session_id = session_key AND position = position_value;
    IF NOT FOUND THEN RAISE EXCEPTION 'QUESTION_OUTSIDE_MANIFEST' USING ERRCODE = 'P0722'; END IF;
    IF change?'option' THEN
      IF s.mode = 'practice' AND EXISTS (
        SELECT 1 FROM practice_checks pc WHERE pc.session_id = session_key AND pc.question_id = q.question_id
      ) THEN
        RETURN jsonb_build_object('error', 'ANSWER_LOCKED');
      END IF;
      IF jsonb_typeof(change->'option') = 'null' THEN
        DELETE FROM user_answers WHERE session_id = session_key AND question_id = q.question_id;
      ELSE
        IF jsonb_typeof(change->'option') <> 'number' OR (change->>'option') !~ '^[1-4]$' THEN
          RAISE EXCEPTION 'INVALID_OPTION' USING ERRCODE = 'P0722';
        END IF;
        chosen := (change->>'option')::smallint;
        IF NOT EXISTS(SELECT 1 FROM answer_options WHERE (version_id, question_id, ordinal) = (q.version_id, q.question_id, chosen)) THEN
          RAISE EXCEPTION 'INVALID_OPTION' USING ERRCODE = 'P0722';
        END IF;
        INSERT INTO user_answers(session_id, question_id, version_id, option_no, accepted_at)
          VALUES(session_key, q.question_id, q.version_id, chosen, checked_at)
          ON CONFLICT(session_id, question_id) DO UPDATE SET option_no = excluded.option_no, accepted_at = excluded.accepted_at;
      END IF;
    END IF;
    IF change?'flagged' THEN
      IF jsonb_typeof(change->'flagged') <> 'boolean' THEN RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722'; END IF;
      IF (change->>'flagged')::boolean THEN
        INSERT INTO question_flags(session_id, question_id) VALUES(session_key, q.question_id) ON CONFLICT DO NOTHING;
      ELSE
        DELETE FROM question_flags WHERE session_id = session_key AND question_id = q.question_id;
      END IF;
    END IF;
  END LOOP;
  UPDATE exam_sessions SET revision = revision + 1, last_saved_at = checked_at,
    writer_expires_at = checked_at + interval '20 seconds', cursor_position = coalesce(cursor_value, cursor_position),
    status = CASE transition_value WHEN 'pause' THEN 'paused'::session_status WHEN 'resume' THEN 'in_progress'::session_status ELSE status END,
    accrued_active_ms = accrued_active_ms + CASE WHEN transition_value = 'pause' THEN greatest(0, coalesce(floor(
      extract(epoch FROM (checked_at - active_segment_started_at)) * 1000)::bigint, 0)) ELSE 0 END,
    active_segment_started_at = CASE transition_value WHEN 'pause' THEN NULL WHEN 'resume' THEN checked_at ELSE active_segment_started_at END
  WHERE id = session_key RETURNING * INTO s;
  ack := exam_timing(s, checked_at) || jsonb_build_object('acceptedAt', checked_at);
  INSERT INTO idempotency_records(actor_id, operation, request_key, request_hash, response_status, response_ref, result_meta, expires_at)
    VALUES(s.actor_id, operation_name, operation_key, fingerprint, 200, session_key, ack, checked_at + interval '1 day');
  RETURN ack;
END
$$;

CREATE FUNCTION exam_check_answer(
  session_key uuid,
  candidate uuid,
  base_revision bigint,
  operation_key text,
  position_value smallint,
  chosen_option smallint
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE
  s exam_sessions%ROWTYPE;
  checked_at timestamptz;
  cached idempotency_records%ROWTYPE;
  operation_name text := 'exam_check_answer:' || session_key;
  fingerprint bytea;
  q session_questions%ROWTYPE;
  existing_check practice_checks%ROWTYPE;
  correct_opt smallint;
  check_payload jsonb;
  ack jsonb;
BEGIN
  SELECT * INTO s FROM exam_sessions WHERE id = session_key AND actor_id = exam_actor() FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF candidate IS NULL OR base_revision IS NULL OR base_revision < 0 OR operation_key IS NULL
    OR operation_key !~ '^[a-f0-9-]{36}$' OR position_value IS NULL OR position_value < 1 OR position_value > 100
    OR chosen_option IS NULL OR chosen_option NOT IN (1, 2, 3, 4) THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
  END IF;
  fingerprint := sha256(convert_to(jsonb_build_array(base_revision, position_value, chosen_option)::text, 'UTF8'));
  SELECT * INTO cached FROM idempotency_records r
    WHERE r.actor_id = s.actor_id AND r.operation = operation_name AND r.request_key = operation_key;
  IF FOUND THEN
    IF cached.request_hash <> fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE = 'P0709'; END IF;
    RETURN cached.result_meta;
  END IF;
  IF s.mode <> 'practice' THEN
    RETURN jsonb_build_object('error', 'CHECK_ONLY_IN_PRACTICE');
  END IF;
  checked_at := clock_timestamp();
  IF s.status = 'in_progress' AND s.deadline_at <= checked_at THEN
    PERFORM exam_expire(session_key);
    RETURN jsonb_build_object('error', 'SESSION_EXPIRED');
  END IF;
  IF s.status NOT IN ('in_progress', 'paused') THEN RETURN jsonb_build_object('error', 'SESSION_LOCKED'); END IF;
  IF s.writer_id IS DISTINCT FROM candidate OR s.writer_expires_at <= checked_at THEN
    RETURN jsonb_build_object('error', 'WRITER_CONFLICT');
  END IF;
  IF s.revision <> base_revision THEN RETURN jsonb_build_object('error', 'REVISION_CONFLICT', 'revision', s.revision); END IF;

  SELECT * INTO q FROM session_questions WHERE session_id = session_key AND position = position_value;
  IF NOT FOUND THEN RAISE EXCEPTION 'QUESTION_OUTSIDE_MANIFEST' USING ERRCODE = 'P0722'; END IF;

  SELECT k.correct_option INTO correct_opt FROM answer_keys k WHERE (k.version_id, k.question_id) = (q.version_id, q.question_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0704'; END IF;

  SELECT * INTO existing_check FROM practice_checks WHERE session_id = session_key AND question_id = q.question_id;
  IF FOUND THEN
    check_payload := jsonb_build_object(
      'position', position_value,
      'questionId', existing_check.question_id,
      'selectedOption', existing_check.selected_option,
      'correctOption', correct_opt,
      'firstAttemptCorrect', existing_check.first_attempt_correct,
      'checkedAt', existing_check.checked_at,
      'explanation', exam_question_explanation(q.version_id, q.question_id, existing_check.selected_option, correct_opt)
    );
    ack := exam_timing(s, checked_at) || jsonb_build_object('acceptedAt', checked_at, 'check', check_payload);
    INSERT INTO idempotency_records(actor_id, operation, request_key, request_hash, response_status, response_ref, result_meta, expires_at)
      VALUES(s.actor_id, operation_name, operation_key, fingerprint, 200, session_key, ack, checked_at + interval '1 day');
    RETURN ack;
  END IF;

  IF NOT EXISTS(SELECT 1 FROM answer_options WHERE (version_id, question_id, ordinal) = (q.version_id, q.question_id, chosen_option)) THEN
    RAISE EXCEPTION 'INVALID_OPTION' USING ERRCODE = 'P0722';
  END IF;

  INSERT INTO user_answers(session_id, question_id, version_id, option_no, accepted_at)
    VALUES(session_key, q.question_id, q.version_id, chosen_option, checked_at)
    ON CONFLICT(session_id, question_id) DO UPDATE SET option_no = excluded.option_no, accepted_at = excluded.accepted_at;

  INSERT INTO practice_checks(session_id, version_id, question_id, selected_option, checked_at, first_attempt_correct)
    VALUES(session_key, q.version_id, q.question_id, chosen_option, checked_at, chosen_option = correct_opt)
    ON CONFLICT(session_id, question_id) DO NOTHING
    RETURNING * INTO existing_check;

  IF NOT FOUND THEN
    SELECT * INTO existing_check FROM practice_checks WHERE session_id = session_key AND question_id = q.question_id;
  END IF;

  UPDATE exam_sessions SET revision = revision + 1, last_saved_at = checked_at,
    writer_expires_at = checked_at + interval '20 seconds'
  WHERE id = session_key RETURNING * INTO s;

  check_payload := jsonb_build_object(
    'position', position_value,
    'questionId', existing_check.question_id,
    'selectedOption', existing_check.selected_option,
    'correctOption', correct_opt,
    'firstAttemptCorrect', existing_check.first_attempt_correct,
    'checkedAt', existing_check.checked_at,
    'explanation', exam_question_explanation(q.version_id, q.question_id, existing_check.selected_option, correct_opt)
  );
  ack := exam_timing(s, checked_at) || jsonb_build_object('acceptedAt', checked_at, 'check', check_payload);
  INSERT INTO idempotency_records(actor_id, operation, request_key, request_hash, response_status, response_ref, result_meta, expires_at)
    VALUES(s.actor_id, operation_name, operation_key, fingerprint, 200, session_key, ack, checked_at + interval '1 day');
  RETURN ack;
END
$$;

CREATE OR REPLACE FUNCTION learning_analytics(filters jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  WITH mine AS MATERIALIZED (
    SELECT a.*, (a.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
    FROM learning_attempts a
    WHERE a.actor_id = learning_actor() AND a.status = 'completed' AND a.completed_at IS NOT NULL
      AND CASE
        WHEN filters->>'mode' IS NULL THEN a.mode IN ('full_reading', 'mini_reading')
        ELSE a.mode::text = filters->>'mode'
      END
      AND (filters->>'from' IS NULL OR a.completed_at >= ((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'to' IS NULL OR a.completed_at < (((filters->>'to')::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
  ), part_stats AS (
    SELECT p.part_no AS part, count(*) AS attempts,
      result_counts(sum(p.correct)::int, sum(p.incorrect)::int, sum(p.unanswered)::int) AS counts,
      (array_agg(100.0 * p.correct / (p.correct + p.incorrect + p.unanswered) ORDER BY m.completed_at DESC, m.id DESC))[1] AS latest
    FROM mine m JOIN part_results p ON p.session_id = m.id GROUP BY p.part_no
  ), bucketed AS (
    SELECT *, date_trunc(coalesce(filters->>'bucket', 'week'), day::timestamp)::date AS bucket FROM mine
  ), activity AS (
    SELECT bucket, count(*) AS attempts, sum(duration_ms) AS duration_ms,
      result_counts(sum(correct)::int, sum(incorrect)::int, sum(unanswered)::int) AS counts,
      avg(estimated_reading) FILTER (WHERE mode = 'full_reading') AS estimate
    FROM bucketed GROUP BY bucket ORDER BY bucket DESC LIMIT 366
  ), trends AS (
    SELECT m.bucket, p.part_no AS part,
      100.0 * sum(p.correct) / nullif(sum(p.correct + p.incorrect + p.unanswered), 0) AS accuracy
    FROM bucketed m JOIN activity a USING(bucket) JOIN part_results p ON p.session_id = m.id
    GROUP BY m.bucket, p.part_no
  ), totals AS (
    SELECT count(*) AS attempts, coalesce(sum(duration_ms), 0) AS duration_ms,
      result_counts(coalesce(sum(correct), 0)::int, coalesce(sum(incorrect), 0)::int, coalesce(sum(unanswered), 0)::int) AS counts,
      coalesce(sum(correct + incorrect), 0) AS answered, avg(100.0 * correct / total) AS average,
      max(100.0 * correct / total) AS best, count(*) FILTER (WHERE mode = 'full_reading') AS full_attempts
    FROM mine
  ), scores AS (
    SELECT estimated_reading, completed_at, id FROM mine WHERE mode = 'full_reading' AND estimated_reading IS NOT NULL
  ), pending AS (
    SELECT count(*) FILTER (WHERE w.review_status <> 'corrected') AS pending_wrong,
      count(*) FILTER (WHERE w.review_status <> 'corrected' AND w.occurrence_count > 1) AS repeated_wrong
    FROM learning_wrong_questions w WHERE w.actor_id = learning_actor()
  ), practice_checks_stats AS (
    SELECT
      count(*)::int AS checked,
      count(*) FILTER (WHERE pc.first_attempt_correct)::int AS correct,
      count(*) FILTER (WHERE NOT pc.first_attempt_correct)::int AS incorrect,
      100.0 * count(*) FILTER (WHERE pc.first_attempt_correct) / nullif(count(*), 0) AS accuracy_pct
    FROM practice_checks pc
    JOIN exam_sessions s ON s.id = pc.session_id
    WHERE s.actor_id = learning_actor() AND s.mode = 'practice'
      AND (filters->>'from' IS NULL OR pc.checked_at >= ((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'to' IS NULL OR pc.checked_at < (((filters->>'to')::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
  ), practice_time AS (
    SELECT coalesce(sum(
      s.accrued_active_ms + CASE WHEN s.status = 'in_progress' AND s.active_segment_started_at IS NOT NULL
        THEN greatest(0, floor(extract(epoch FROM (least(statement_timestamp(), coalesce(s.deadline_at, statement_timestamp())) - s.active_segment_started_at)) * 1000)::bigint)
        ELSE 0 END
    ), 0)::bigint AS duration_ms
    FROM exam_sessions s
    WHERE s.actor_id = learning_actor() AND s.mode = 'practice'
      AND (filters->>'from' IS NULL OR s.started_at >= ((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'to' IS NULL OR s.started_at < (((filters->>'to')::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
  )
  SELECT CASE WHEN learning_actor() IS NOT NULL THEN to_jsonb(totals) || to_jsonb(pending) || jsonb_build_object(
    'goal', (SELECT reading_goal FROM profiles WHERE actor_id = learning_actor()),
    'latest_score', (SELECT estimated_reading FROM scores ORDER BY completed_at DESC, id DESC LIMIT 1),
    'best_score', (SELECT max(estimated_reading) FROM scores),
    'score_points', (SELECT count(*) FROM scores),
    'parts', coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.part) FROM part_stats p), '[]'),
    'activity', coalesce((SELECT jsonb_agg(to_jsonb(a) || jsonb_build_object('parts',
      coalesce((SELECT jsonb_agg(to_jsonb(t) - 'bucket' ORDER BY t.part) FROM trends t WHERE t.bucket = a.bucket), '[]'))
      ORDER BY bucket) FROM activity a), '[]'),
    'practice_stats', jsonb_build_object(
      'checked', (SELECT checked FROM practice_checks_stats),
      'correct', (SELECT correct FROM practice_checks_stats),
      'incorrect', (SELECT incorrect FROM practice_checks_stats),
      'accuracyPct', (SELECT accuracy_pct FROM practice_checks_stats),
      'duration_ms', (SELECT duration_ms FROM practice_time)
    )
  ) END FROM totals CROSS JOIN pending
$$;

REVOKE ALL ON TABLE practice_checks FROM PUBLIC;
REVOKE ALL ON FUNCTION exam_question_explanation(uuid, uuid, smallint, smallint),
  exam_check_answer(uuid, uuid, bigint, text, smallint, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION exam_check_answer(uuid, uuid, bigint, text, smallint, smallint) TO reading_app;

RESET search_path;
