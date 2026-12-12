SET search_path = reading, pg_catalog;

CREATE FUNCTION practice_passage_translations(session_key uuid, group_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, reading AS $$
  WITH eligible_groups AS (
    SELECT q.group_id
    FROM exam_sessions s
    JOIN session_questions m ON m.session_id = s.id
    JOIN questions q ON (q.version_id, q.id) = (m.version_id, m.question_id)
    LEFT JOIN practice_checks pc ON (pc.session_id, pc.question_id) = (m.session_id, m.question_id)
    WHERE s.id = session_key AND s.mode = 'practice' AND q.group_id IS NOT NULL
      AND (group_key IS NULL OR q.group_id = group_key)
    GROUP BY q.group_id
    HAVING count(*) = count(pc.question_id)
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('passageId', p.id, 'blocks', t.blocks)
    ORDER BY p.group_id, p.ordinal), '[]'::jsonb)
  FROM exam_sessions s
  JOIN passages p ON p.version_id = s.version_id
  JOIN eligible_groups g ON g.group_id = p.group_id
  JOIN passage_translations t ON (t.version_id, t.passage_id) = (p.version_id, p.id)
  WHERE s.id = session_key
$$;

REVOKE ALL ON FUNCTION practice_passage_translations(uuid, uuid) FROM PUBLIC;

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
    ), '[]') ELSE '[]'::jsonb END,
    'practicePassageTranslations', CASE WHEN s.mode = 'practice'
      THEN practice_passage_translations(s.id, NULL) ELSE '[]'::jsonb END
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
  -- Reject locked answers before any row in the batch is written.
  IF s.mode = 'practice' AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements(changes) patch_change(value)
    JOIN session_questions m ON m.session_id = session_key AND m.position::text = patch_change.value->>'position'
    JOIN practice_checks pc ON (pc.session_id, pc.question_id) = (m.session_id, m.question_id)
    WHERE patch_change.value?'option'
  ) THEN
    RETURN jsonb_build_object('error', 'ANSWER_LOCKED');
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

CREATE OR REPLACE FUNCTION exam_check_answer(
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
  group_key uuid;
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
  IF s.mode <> 'practice' THEN
    RETURN jsonb_build_object('error', 'CHECK_ONLY_IN_PRACTICE');
  END IF;
  fingerprint := sha256(convert_to(jsonb_build_array(base_revision, position_value, chosen_option)::text, 'UTF8'));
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
  IF s.status = 'paused' THEN RETURN jsonb_build_object('error', 'SESSION_PAUSED'); END IF;
  IF s.status <> 'in_progress' THEN RETURN jsonb_build_object('error', 'SESSION_LOCKED'); END IF;
  IF s.writer_id IS DISTINCT FROM candidate OR s.writer_expires_at <= checked_at THEN
    RETURN jsonb_build_object('error', 'WRITER_CONFLICT');
  END IF;
  IF s.revision <> base_revision THEN RETURN jsonb_build_object('error', 'REVISION_CONFLICT', 'revision', s.revision); END IF;

  SELECT * INTO q FROM session_questions WHERE session_id = session_key AND position = position_value;
  IF NOT FOUND THEN RAISE EXCEPTION 'QUESTION_OUTSIDE_MANIFEST' USING ERRCODE = 'P0722'; END IF;

  SELECT group_id INTO group_key FROM questions WHERE (version_id, id) = (q.version_id, q.question_id);
  SELECT k.correct_option INTO correct_opt FROM answer_keys k WHERE (k.version_id, k.question_id) = (q.version_id, q.question_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0704'; END IF;

  SELECT * INTO existing_check FROM practice_checks WHERE session_id = session_key AND question_id = q.question_id;
  IF NOT FOUND THEN
    IF NOT EXISTS(SELECT 1 FROM answer_options WHERE (version_id, question_id, ordinal) = (q.version_id, q.question_id, chosen_option)) THEN
      RAISE EXCEPTION 'INVALID_OPTION' USING ERRCODE = 'P0722';
    END IF;

    -- Check the same choice acknowledged by autosave.
    IF chosen_option IS DISTINCT FROM (SELECT a.option_no FROM user_answers a
      WHERE (a.session_id, a.question_id) = (session_key, q.question_id)) THEN
      RETURN jsonb_build_object('error', 'REVISION_CONFLICT', 'revision', s.revision);
    END IF;

    INSERT INTO practice_checks(session_id, version_id, question_id, selected_option, checked_at, first_attempt_correct)
      VALUES(session_key, q.version_id, q.question_id, chosen_option, checked_at, chosen_option = correct_opt)
      RETURNING * INTO existing_check;

    UPDATE exam_sessions SET revision = revision + 1, last_saved_at = checked_at,
      writer_expires_at = checked_at + interval '20 seconds'
    WHERE id = session_key RETURNING * INTO s;
  END IF;

  check_payload := jsonb_build_object(
    'position', position_value,
    'questionId', existing_check.question_id,
    'selectedOption', existing_check.selected_option,
    'correctOption', correct_opt,
    'firstAttemptCorrect', existing_check.first_attempt_correct,
    'checkedAt', existing_check.checked_at,
    'explanation', exam_question_explanation(q.version_id, q.question_id, existing_check.selected_option, correct_opt)
  );
  ack := exam_timing(s, checked_at) || jsonb_build_object('acceptedAt', checked_at, 'check', check_payload,
    'practicePassageTranslations', CASE WHEN group_key IS NULL THEN '[]'::jsonb
      ELSE practice_passage_translations(session_key, group_key) END);
  INSERT INTO idempotency_records(actor_id, operation, request_key, request_hash, response_status, response_ref, result_meta, expires_at)
    VALUES(s.actor_id, operation_name, operation_key, fingerprint, 200, session_key, ack, checked_at + interval '1 day');
  RETURN ack;
END
$$;

RESET search_path;
