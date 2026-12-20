SET search_path = reading, pg_catalog;

CREATE FUNCTION exam_result_blocking_mocks(result_session uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id',s.id,'title',v.title,'mode',s.mode,
      'answered',(SELECT count(*) FROM user_answers a WHERE a.session_id=s.id),
      'total',(SELECT count(*) FROM session_questions q WHERE q.session_id=s.id)
    ) ORDER BY s.deadline_at NULLS LAST,s.started_at,s.id)
    FROM exam_sessions s JOIN test_versions v ON v.id=s.version_id
    WHERE s.actor_id=exam_actor() AND s.mode IN ('full_reading','mini_reading')
      AND s.status IN ('in_progress','paused')
      AND (s.deadline_at IS NULL OR s.deadline_at>statement_timestamp())
  ),'[]'::jsonb)
  WHERE EXISTS (
    SELECT 1 FROM exam_results r JOIN exam_sessions s ON s.id=r.session_id
    WHERE r.session_id=result_session AND r.actor_id=exam_actor() AND s.status='completed'
  )
$$;

REVOKE ALL ON FUNCTION exam_result_blocking_mocks(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION exam_result_blocking_mocks(uuid) TO reading_app;

CREATE OR REPLACE FUNCTION exam_repeat(session_key uuid, wrong_only boolean, operation_key text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE old_session exam_sessions%ROWTYPE; owner_id uuid:=exam_actor(); owner_kind actor_kind;
  result_id uuid; started timestamptz; mode_value exam_mode;
  fingerprint bytea:=sha256(convert_to(jsonb_build_array(session_key,wrong_only)::text,'UTF8'));
  existing idempotency_records%ROWTYPE;
BEGIN
  IF wrong_only IS NULL OR operation_key IS NULL OR operation_key !~ '^[A-Za-z0-9._:-]{1,128}$' THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
  END IF;
  SELECT * INTO old_session FROM exam_sessions WHERE id=session_key AND actor_id=owner_id AND status='completed';
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT kind INTO owner_kind FROM actors WHERE id=owner_id AND disabled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF wrong_only AND (owner_kind='guest' OR NOT EXISTS (
    SELECT 1 FROM part_results WHERE session_id=session_key AND incorrect>0)) THEN
    RAISE EXCEPTION 'MODE_CONFIGURATION_INVALID' USING ERRCODE='P0722';
  END IF;
  SELECT * INTO existing FROM idempotency_records
    WHERE actor_id=owner_id AND operation='exam_repeat' AND request_key=operation_key;
  IF FOUND THEN
    IF existing.request_hash<>fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE='P0709'; END IF;
    RETURN existing.response_ref;
  END IF;
  -- Replays resolve the saved attempt before checking for a new active mock.
  IF NOT wrong_only THEN
    BEGIN
      PERFORM dictionary_assert_allowed();
    EXCEPTION WHEN SQLSTATE 'P0903' THEN
      RAISE EXCEPTION 'REPEAT_BLOCKED_DURING_MOCK' USING ERRCODE='P0730';
    END;
  END IF;
  started:=clock_timestamp();
  IF (SELECT count(*) FROM exam_sessions WHERE actor_id=owner_id AND started_at>=started-interval '1 minute')>=12 THEN
    RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE='P0729';
  END IF;
  mode_value:=CASE WHEN wrong_only THEN 'wrong_retry'::exam_mode ELSE old_session.mode END;
  INSERT INTO exam_sessions(actor_id,version_id,mode,preset_id,source_result_id,cursor_position,
    started_at,deadline_at,active_segment_started_at)
  VALUES(owner_id,old_session.version_id,mode_value,CASE WHEN NOT wrong_only THEN old_session.preset_id END,
    CASE WHEN wrong_only THEN session_key ELSE old_session.source_result_id END,1,started,
    CASE WHEN NOT wrong_only THEN started+(old_session.deadline_at-old_session.started_at) END,started)
  RETURNING id INTO result_id;
  INSERT INTO session_questions(session_id,question_id,version_id,position)
    SELECT result_id,m.question_id,m.version_id,row_number() OVER (ORDER BY m.position)
    FROM session_questions m JOIN question_results r USING (session_id,version_id,question_id)
    WHERE m.session_id=session_key AND (NOT wrong_only OR r.state='incorrect');
  INSERT INTO idempotency_records(actor_id,operation,request_key,request_hash,response_status,response_ref,expires_at)
    VALUES(owner_id,'exam_repeat',operation_key,fingerprint,201,result_id,started+interval '1 day');
  RETURN result_id;
END
$$;
