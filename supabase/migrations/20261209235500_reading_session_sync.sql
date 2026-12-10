SET search_path = reading, pg_catalog;

ALTER TABLE exam_sessions
  ADD COLUMN last_saved_at timestamptz,
  ADD COLUMN writer_id uuid,
  ADD COLUMN writer_expires_at timestamptz,
  ADD COLUMN writer_epoch bigint NOT NULL DEFAULT 0,
  ADD CHECK ((writer_id IS NULL) = (writer_expires_at IS NULL));

-- All runtime writes now use exam_sync. The earlier function remains for migration history.
REVOKE EXECUTE ON FUNCTION exam_write(uuid,smallint,text,smallint,boolean) FROM reading_app;

CREATE FUNCTION exam_expire(session_key uuid) RETURNS boolean
LANGUAGE plpgsql SET search_path = pg_catalog, reading AS $$
DECLARE frozen exam_sessions%ROWTYPE;
BEGIN
  UPDATE exam_sessions SET status='locked', locked_at=deadline_at, revision=revision+1,
    accrued_active_ms=accrued_active_ms+greatest(0,coalesce(floor(extract(epoch FROM
      (deadline_at-active_segment_started_at))*1000)::bigint,0)),
    active_segment_started_at=NULL, writer_id=NULL, writer_expires_at=NULL
  WHERE id=session_key AND status='in_progress' AND deadline_at<=clock_timestamp()
  RETURNING * INTO frozen;
  IF NOT FOUND THEN RETURN false; END IF;
  -- The write path is closed in this transaction. session_questions/user_answers
  -- on the pinned version are the immutable submission snapshot for 09R.
  INSERT INTO exam_submissions(session_id,revision,cause,locked_at)
    VALUES(frozen.id,frozen.revision,'deadline',frozen.locked_at) ON CONFLICT(session_id) DO NOTHING;
  RETURN true;
END
$$;

CREATE FUNCTION exam_timing(s exam_sessions, at_time timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,reading AS $$
  SELECT jsonb_build_object('status',s.status,'deadlineAt',s.deadline_at,'serverNow',at_time,
    'lastSavedAt',s.last_saved_at,'revision',s.revision,
    'elapsedMs',s.accrued_active_ms+CASE WHEN s.status='in_progress' AND s.active_segment_started_at IS NOT NULL
      THEN greatest(0,floor(extract(epoch FROM (least(at_time,coalesce(s.deadline_at,at_time))
        - s.active_segment_started_at))*1000)::bigint) ELSE 0 END,
    'submission',(SELECT jsonb_build_object('id',session_id,'cause',cause,'lockedAt',locked_at,
      'state',CASE WHEN processed_at IS NULL THEN 'queued' ELSE 'processed' END)
      FROM exam_submissions WHERE session_id=s.id))
$$;

CREATE OR REPLACE FUNCTION exam_session_state(session_key uuid) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE owner_id uuid:=exam_actor(); result jsonb;
BEGIN
  IF owner_id IS NULL THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM exam_sessions WHERE id=session_key AND actor_id=owner_id
    AND status='in_progress' AND deadline_at<=clock_timestamp()) THEN
    PERFORM exam_expire(session_key);
  END IF;
  SELECT exam_timing(s,clock_timestamp()) || jsonb_build_object(
    'id',s.id,'actorId',s.actor_id,'testId',v.test_id,'versionId',s.version_id,'title',v.title,'mode',s.mode,
    'startedAt',s.started_at,'cursorPosition',s.cursor_position,
    'selectedParts',ARRAY(SELECT DISTINCT q.part_no FROM session_questions m
      JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id) WHERE m.session_id=s.id ORDER BY q.part_no),
    'manifest',(SELECT jsonb_agg(jsonb_build_object('position',m.position,'ordinal',q.ordinal,'part',q.part_no,
      'groupId',q.group_id,'questionId',q.id) ORDER BY m.position) FROM session_questions m
      JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id) WHERE m.session_id=s.id),
    'answers',coalesce((SELECT jsonb_object_agg(m.position,a.option_no) FROM user_answers a
      JOIN session_questions m ON (m.session_id,m.question_id)=(a.session_id,a.question_id) WHERE a.session_id=s.id),'{}'),
    'flags',coalesce((SELECT jsonb_agg(m.position ORDER BY m.position) FROM question_flags f
      JOIN session_questions m ON (m.session_id,m.question_id)=(f.session_id,f.question_id) WHERE f.session_id=s.id),'[]'))
  INTO result FROM exam_sessions s JOIN test_versions v ON v.id=s.version_id
  WHERE s.id=session_key AND s.actor_id=owner_id;
  RETURN result;
END
$$;

CREATE FUNCTION exam_writer(session_key uuid, candidate uuid, operation_value text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE s exam_sessions%ROWTYPE; checked_at timestamptz; owned boolean:=false;
BEGIN
  IF candidate IS NULL OR operation_value IS NULL OR operation_value NOT IN ('claim','takeover','release') THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
  END IF;
  SELECT * INTO s FROM exam_sessions WHERE id=session_key AND actor_id=exam_actor() FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  checked_at:=clock_timestamp();
  IF s.status='in_progress' AND s.deadline_at<=checked_at THEN
    PERFORM exam_expire(session_key);
    SELECT * INTO s FROM exam_sessions WHERE id=session_key;
  END IF;
  IF operation_value='release' AND s.writer_id=candidate THEN
    UPDATE exam_sessions SET writer_id=NULL,writer_expires_at=NULL WHERE id=session_key RETURNING * INTO s;
  ELSIF operation_value<>'release' AND s.status IN ('in_progress','paused')
    AND (s.writer_id IS NULL OR s.writer_id=candidate OR s.writer_expires_at<=checked_at OR operation_value='takeover') THEN
    UPDATE exam_sessions SET writer_id=candidate,writer_expires_at=checked_at+interval '20 seconds',
      writer_epoch=writer_epoch+CASE WHEN writer_id IS DISTINCT FROM candidate THEN 1 ELSE 0 END
      WHERE id=session_key RETURNING * INTO s;
    owned:=true;
  END IF;
  RETURN exam_timing(s,checked_at) || jsonb_build_object('owned',owned,'epoch',s.writer_epoch);
END
$$;

CREATE FUNCTION exam_sync(session_key uuid, candidate uuid, base_revision bigint, operation_key text, patch jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE s exam_sessions%ROWTYPE; checked_at timestamptz; cached idempotency_records%ROWTYPE;
  operation_name text:='exam_sync:' || session_key; fingerprint bytea; changes jsonb; cursor_value smallint;
  transition_value text; change jsonb; position_value smallint; chosen smallint; q session_questions%ROWTYPE; ack jsonb;
BEGIN
  SELECT * INTO s FROM exam_sessions WHERE id=session_key AND actor_id=exam_actor() FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF candidate IS NULL OR base_revision IS NULL OR base_revision<0 OR operation_key IS NULL
    OR operation_key !~ '^[a-f0-9-]{36}$' OR jsonb_typeof(patch) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
  END IF;
  fingerprint:=sha256(convert_to(jsonb_build_array(base_revision,patch)::text,'UTF8'));
  SELECT * INTO cached FROM idempotency_records r
    WHERE r.actor_id=s.actor_id AND r.operation=operation_name AND r.request_key=operation_key;
  IF FOUND THEN
    IF cached.request_hash<>fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE='P0709'; END IF;
    RETURN cached.result_meta;
  END IF;
  checked_at:=clock_timestamp();
  IF s.status='in_progress' AND s.deadline_at<=checked_at THEN
    PERFORM exam_expire(session_key);
    RETURN jsonb_build_object('error','SESSION_EXPIRED');
  END IF;
  IF s.status NOT IN ('in_progress','paused') THEN RETURN jsonb_build_object('error','SESSION_LOCKED'); END IF;
  IF s.writer_id IS DISTINCT FROM candidate OR s.writer_expires_at<=checked_at THEN
    RETURN jsonb_build_object('error','WRITER_CONFLICT');
  END IF;
  IF s.revision<>base_revision THEN RETURN jsonb_build_object('error','REVISION_CONFLICT','revision',s.revision); END IF;
  changes:=coalesce(patch->'changes','[]');
  transition_value:=patch->>'transition';
  IF jsonb_typeof(changes) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722'; END IF;
  IF jsonb_array_length(changes)>100 OR EXISTS(SELECT 1 FROM jsonb_object_keys(patch) p(name)
    WHERE p.name NOT IN ('changes','cursor','transition')) OR
    (jsonb_array_length(changes)=0 AND NOT patch?'cursor' AND transition_value IS NULL) OR
    (patch?'transition' AND (transition_value IS NULL OR transition_value NOT IN ('pause','resume'))) THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
  END IF;
  IF transition_value IS NOT NULL AND (s.deadline_at IS NOT NULL
    OR (transition_value='pause' AND s.status<>'in_progress')
    OR (transition_value='resume' AND s.status<>'paused')) THEN
    RETURN jsonb_build_object('error','INVALID_TRANSITION');
  END IF;
  IF s.status='paused' AND (transition_value IS DISTINCT FROM 'resume'
    OR jsonb_array_length(changes)>0 OR patch?'cursor') THEN
    RETURN jsonb_build_object('error','SESSION_PAUSED');
  END IF;
  IF patch?'cursor' THEN
    IF jsonb_typeof(patch->'cursor')<>'number' OR (patch->>'cursor') !~ '^([1-9][0-9]?|100)$' THEN
      RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
    END IF;
    cursor_value:=(patch->>'cursor')::smallint;
    IF NOT EXISTS(SELECT 1 FROM session_questions WHERE session_id=session_key AND position=cursor_value) THEN
      RAISE EXCEPTION 'QUESTION_OUTSIDE_MANIFEST' USING ERRCODE='P0722';
    END IF;
  END IF;
  IF (SELECT count(DISTINCT elem->>'position') FROM jsonb_array_elements(changes) elem)<>jsonb_array_length(changes) THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
  END IF;
  FOR change IN SELECT value FROM jsonb_array_elements(changes) LOOP
    IF jsonb_typeof(change)<>'object' OR coalesce(jsonb_typeof(change->'position'),'')<>'number'
      OR (change->>'position') !~ '^([1-9][0-9]?|100)$' OR NOT(change?'option' OR change?'flagged') THEN
      RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
    END IF;
    IF EXISTS(SELECT 1 FROM jsonb_object_keys(change) c(name) WHERE c.name NOT IN ('position','option','flagged')) THEN
      RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
    END IF;
    position_value:=(change->>'position')::smallint;
    SELECT * INTO q FROM session_questions WHERE session_id=session_key AND position=position_value;
    IF NOT FOUND THEN RAISE EXCEPTION 'QUESTION_OUTSIDE_MANIFEST' USING ERRCODE='P0722'; END IF;
    IF change?'option' THEN
      IF jsonb_typeof(change->'option')='null' THEN
        DELETE FROM user_answers WHERE session_id=session_key AND question_id=q.question_id;
      ELSE
        IF jsonb_typeof(change->'option')<>'number' OR (change->>'option') !~ '^[1-4]$' THEN
          RAISE EXCEPTION 'INVALID_OPTION' USING ERRCODE='P0722';
        END IF;
        chosen:=(change->>'option')::smallint;
        IF NOT EXISTS(SELECT 1 FROM answer_options WHERE (version_id,question_id,ordinal)=(q.version_id,q.question_id,chosen)) THEN
          RAISE EXCEPTION 'INVALID_OPTION' USING ERRCODE='P0722';
        END IF;
        INSERT INTO user_answers(session_id,question_id,version_id,option_no,accepted_at)
          VALUES(session_key,q.question_id,q.version_id,chosen,checked_at)
          ON CONFLICT(session_id,question_id) DO UPDATE SET option_no=excluded.option_no,accepted_at=excluded.accepted_at;
      END IF;
    END IF;
    IF change?'flagged' THEN
      IF jsonb_typeof(change->'flagged')<>'boolean' THEN RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722'; END IF;
      IF (change->>'flagged')::boolean THEN
        INSERT INTO question_flags(session_id,question_id) VALUES(session_key,q.question_id) ON CONFLICT DO NOTHING;
      ELSE
        DELETE FROM question_flags WHERE session_id=session_key AND question_id=q.question_id;
      END IF;
    END IF;
  END LOOP;
  UPDATE exam_sessions SET revision=revision+1,last_saved_at=checked_at,
    writer_expires_at=checked_at+interval '20 seconds',cursor_position=coalesce(cursor_value,cursor_position),
    status=CASE transition_value WHEN 'pause' THEN 'paused'::session_status WHEN 'resume' THEN 'in_progress'::session_status ELSE status END,
    accrued_active_ms=accrued_active_ms+CASE WHEN transition_value='pause' THEN greatest(0,coalesce(floor(
      extract(epoch FROM(checked_at-active_segment_started_at))*1000)::bigint,0)) ELSE 0 END,
    active_segment_started_at=CASE transition_value WHEN 'pause' THEN NULL WHEN 'resume' THEN checked_at ELSE active_segment_started_at END
  WHERE id=session_key RETURNING * INTO s;
  ack:=exam_timing(s,checked_at) || jsonb_build_object('acceptedAt',checked_at);
  INSERT INTO idempotency_records(actor_id,operation,request_key,request_hash,response_status,response_ref,result_meta,expires_at)
    VALUES(s.actor_id,operation_name,operation_key,fingerprint,200,session_key,ack,checked_at+interval '1 day');
  RETURN ack;
END
$$;

CREATE FUNCTION exam_resumable(test_key uuid) RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT jsonb_build_object('id',s.id,'testId',v.test_id,'title',v.title,'mode',s.mode,
    'parts',ARRAY(SELECT DISTINCT q.part_no FROM session_questions m JOIN questions q
      ON (q.version_id,q.id)=(m.version_id,m.question_id) WHERE m.session_id=s.id ORDER BY q.part_no),
    'answered',(SELECT count(*) FROM user_answers WHERE session_id=s.id),
    'total',(SELECT count(*) FROM session_questions WHERE session_id=s.id),
    'deadlineAt',s.deadline_at,'lastSavedAt',s.last_saved_at,
    'status',CASE WHEN s.deadline_at<=statement_timestamp() THEN 'locked'::session_status ELSE s.status END)
  FROM exam_sessions s JOIN test_versions v ON v.id=s.version_id
  WHERE s.actor_id=exam_actor() AND s.status IN ('in_progress','paused','locked')
    AND (test_key IS NULL OR v.test_id=test_key)
  ORDER BY (s.status IN ('in_progress','paused') AND (s.deadline_at IS NULL OR s.deadline_at>statement_timestamp())) DESC,
    s.last_saved_at DESC NULLS LAST, s.started_at DESC, s.id DESC LIMIT 8
$$;

DO $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='reading_session_worker') THEN
    CREATE ROLE reading_session_worker NOLOGIN;
  END IF;
END
$$;
CREATE FUNCTION exam_expire_due(batch_limit integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE item record; total integer:=0;
BEGIN
  FOR item IN SELECT id FROM exam_sessions WHERE status='in_progress' AND deadline_at<=statement_timestamp()
    ORDER BY deadline_at,id LIMIT least(greatest(batch_limit,1),100) FOR UPDATE SKIP LOCKED LOOP
    IF exam_expire(item.id) THEN total:=total+1; END IF;
  END LOOP;
  RETURN total;
END
$$;
REVOKE ALL ON FUNCTION exam_expire(uuid),exam_timing(exam_sessions,timestamptz),exam_writer(uuid,uuid,text),
  exam_sync(uuid,uuid,bigint,text,jsonb),exam_resumable(uuid),exam_expire_due(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION exam_writer(uuid,uuid,text),exam_sync(uuid,uuid,bigint,text,jsonb),exam_resumable(uuid) TO reading_app;
GRANT USAGE ON SCHEMA reading TO reading_session_worker;
GRANT EXECUTE ON FUNCTION exam_expire_due(integer) TO reading_session_worker;
RESET search_path;
