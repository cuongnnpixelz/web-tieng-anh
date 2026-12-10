SET search_path = reading, pg_catalog;

CREATE FUNCTION reading_catalog(test_key uuid, collection_key uuid, search_text text, part_filter smallint,
  kind_filter text, oldest boolean, page_size integer, cursor_time timestamptz, cursor_id uuid)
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

CREATE FUNCTION exam_actor() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT CASE WHEN coalesce(subject, '') <> '' THEN (
      SELECT id FROM actors WHERE kind IN ('learner','administrator') AND disabled_at IS NULL
        AND auth_user_id = CASE WHEN subject ~ '^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$'
          THEN subject::uuid END
    ) ELSE (
      SELECT id FROM actors WHERE kind = 'guest' AND disabled_at IS NULL AND expires_at > statement_timestamp()
        AND guest_token_hash = CASE WHEN digest ~ '^[a-f0-9]{64}$' THEN decode(digest, 'hex') END
    ) END FROM (SELECT current_setting('reading.auth_subject', true) AS subject,
      current_setting('reading.guest_digest', true) AS digest) identity;
$$;
CREATE FUNCTION exam_start(request jsonb, request_key_value text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE owner_id uuid; guest_hash text; target tests%ROWTYPE; version test_versions%ROWTYPE;
  wanted_mode text; parts_selected smallint[]; duration_value integer; preset_key uuid;
  fingerprint bytea; existing idempotency_records%ROWTYPE; start_time timestamptz; session_key uuid; total integer;
BEGIN
  owner_id := exam_actor();
  IF owner_id IS NULL AND coalesce(current_setting('reading.auth_subject',true), '') = '' THEN
    guest_hash := current_setting('reading.guest_digest',true);
    IF guest_hash ~ '^[a-f0-9]{64}$' THEN
      INSERT INTO actors(kind,guest_token_hash,expires_at)
        VALUES ('guest',decode(guest_hash,'hex'),now()+interval '30 days') ON CONFLICT (guest_token_hash) DO NOTHING;
      owner_id := exam_actor();
    END IF;
  END IF;
  IF owner_id IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = 'P0701'; END IF;
  PERFORM 1 FROM actors WHERE id = owner_id AND disabled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = 'P0701'; END IF;
  fingerprint := sha256(convert_to(request::text,'UTF8'));
  SELECT * INTO existing FROM idempotency_records
    WHERE actor_id = owner_id AND operation = 'exam_start' AND request_key = request_key_value;
  IF FOUND THEN
    IF existing.request_hash <> fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE = 'P0709'; END IF;
    RETURN existing.response_ref;
  END IF;
  IF (SELECT count(*) FROM exam_sessions WHERE actor_id = owner_id AND started_at >= now() - interval '1 minute') >= 12 THEN
    RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE = 'P0729';
  END IF;
  SELECT * INTO target FROM tests WHERE id = (request->>'testId')::uuid AND archived_at IS NULL FOR UPDATE;
  SELECT * INTO version FROM test_versions WHERE test_id = target.id AND status = 'published';
  IF version.id IS NULL OR (version.access_tier = 'account' AND content_actor(false) IS NULL) THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0704';
  END IF;
  IF version.id <> (request->>'versionId')::uuid THEN RAISE EXCEPTION 'VERSION_CHANGED' USING ERRCODE = 'P0709'; END IF;
  wanted_mode := request->>'mode';
  CASE wanted_mode
    WHEN 'full_reading' THEN
      IF version.kind <> 'full_reading' OR version.duration_minutes IS DISTINCT FROM 75
        OR (SELECT count(*) FROM questions WHERE version_id = version.id AND part_no = 5) <> 30
        OR (SELECT count(*) FROM questions WHERE version_id = version.id AND part_no = 6) <> 16
        OR (SELECT count(*) FROM questions WHERE version_id = version.id AND part_no = 7) <> 54 THEN
        RAISE EXCEPTION 'MODE_CONFIGURATION_INVALID' USING ERRCODE = 'P0722';
      END IF;
      parts_selected := ARRAY[5,6,7]; duration_value := 75;
    WHEN 'practice' THEN
      SELECT array_agg(value::smallint ORDER BY value::smallint) INTO parts_selected FROM jsonb_array_elements_text(request->'partNumbers');
      duration_value := (request->>'durationMinutes')::integer;
      IF coalesce(cardinality(parts_selected),0) NOT BETWEEN 1 AND 3 OR
        (SELECT count(DISTINCT n) FROM unnest(parts_selected) n) <> cardinality(parts_selected)
        OR EXISTS (SELECT 1 FROM unnest(parts_selected) n WHERE n NOT IN (5,6,7)
          OR NOT EXISTS (SELECT 1 FROM questions WHERE version_id = version.id AND part_no = n))
        OR (duration_value IS NOT NULL AND duration_value NOT IN (15,30,45,60,90,120)) THEN
        RAISE EXCEPTION 'MODE_CONFIGURATION_INVALID' USING ERRCODE = 'P0722';
      END IF;
    WHEN 'mini_reading' THEN
      SELECT id,duration_minutes INTO preset_key,duration_value FROM mini_presets
        WHERE version_id = version.id AND id = (request->>'presetId')::uuid;
      IF preset_key IS NULL THEN RAISE EXCEPTION 'MODE_CONFIGURATION_INVALID' USING ERRCODE = 'P0722'; END IF;
    ELSE RAISE EXCEPTION 'MODE_CONFIGURATION_INVALID' USING ERRCODE = 'P0722';
  END CASE;
  start_time := clock_timestamp();
  INSERT INTO exam_sessions(actor_id,version_id,mode,preset_id,cursor_position,started_at,deadline_at,active_segment_started_at)
    VALUES (owner_id,version.id,wanted_mode::exam_mode,preset_key,1,start_time,
      start_time + make_interval(mins=>duration_value),start_time) RETURNING id INTO session_key;
  INSERT INTO session_questions(session_id,question_id,version_id,position)
    SELECT session_key,q.id,q.version_id,row_number() OVER (ORDER BY q.ordinal) FROM questions q
    WHERE q.version_id = version.id AND (
      q.part_no = ANY(parts_selected) OR (preset_key IS NOT NULL AND EXISTS (
        SELECT 1 FROM mini_preset_questions m WHERE (m.version_id,m.preset_id,m.question_id) = (q.version_id,preset_key,q.id))));
  GET DIAGNOSTICS total = ROW_COUNT;
  IF total < 1 OR total > 100 THEN RAISE EXCEPTION 'MODE_CONFIGURATION_INVALID' USING ERRCODE = 'P0722'; END IF;
  INSERT INTO idempotency_records(actor_id,operation,request_key,request_hash,response_status,response_ref,expires_at)
    VALUES (owner_id,'exam_start',request_key_value,fingerprint,201,session_key,now() + interval '1 day');
  RETURN session_key;
END
$$;

CREATE FUNCTION exam_session_state(session_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT jsonb_build_object('id',s.id,'testId',v.test_id,'versionId',s.version_id,'title',v.title,'mode',s.mode,
    'status',CASE WHEN s.status='in_progress' AND s.deadline_at <= statement_timestamp() THEN 'locked'::session_status ELSE s.status END,
    'startedAt',s.started_at,'deadlineAt',s.deadline_at,'serverNow',statement_timestamp(),'cursorPosition',s.cursor_position,
    'revision',s.revision,'selectedParts', ARRAY(SELECT DISTINCT q.part_no FROM session_questions m
      JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id) WHERE m.session_id=s.id ORDER BY q.part_no),
    'manifest', (SELECT jsonb_agg(jsonb_build_object('position',m.position,'ordinal',q.ordinal,'part',q.part_no,
      'groupId',q.group_id,'questionId',q.id) ORDER BY m.position) FROM session_questions m
      JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id) WHERE m.session_id=s.id),
    'answers', coalesce((SELECT jsonb_object_agg(m.position,a.option_no) FROM user_answers a
      JOIN session_questions m ON (m.session_id,m.question_id)=(a.session_id,a.question_id) WHERE a.session_id=s.id),'{}'),
    'flags', coalesce((SELECT jsonb_agg(m.position ORDER BY m.position) FROM question_flags f
      JOIN session_questions m ON (m.session_id,m.question_id)=(f.session_id,f.question_id) WHERE f.session_id=s.id),'[]'))
  FROM exam_sessions s JOIN test_versions v ON v.id=s.version_id WHERE s.id=session_key AND s.actor_id=exam_actor();
$$;

CREATE FUNCTION exam_content_window(session_key uuid, position_value smallint) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  WITH selected AS (
    SELECT s.id AS session_id, q.version_id, q.group_id, q.id
    FROM exam_sessions s JOIN session_questions m ON m.session_id=s.id AND m.position=position_value
    JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id)
    WHERE s.id=session_key AND s.actor_id=exam_actor()
  )
  SELECT jsonb_build_object('groupId',chosen.group_id,
    'questions', (SELECT jsonb_agg(jsonb_build_object('position',m.position,'id',q.id,'part',q.part_no,
      'ordinal',q.ordinal,'prompt',q.prompt,'completionKind',q.completion_kind,
      'options',(SELECT jsonb_agg(jsonb_build_object('ordinal',o.ordinal,'body',o.body) ORDER BY o.ordinal)
        FROM answer_options o WHERE (o.version_id,o.question_id)=(q.version_id,q.id))) ORDER BY m.position)
      FROM session_questions m JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id)
      WHERE m.session_id=chosen.session_id AND (q.id=chosen.id OR q.group_id=chosen.group_id)),
    'passages', coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'order',p.ordinal,'title',p.title,
      'kind',p.kind,'blocks',(SELECT jsonb_agg(CASE WHEN b->>'kind'='image' THEN jsonb_set(b,'{url}',
        to_jsonb('/api/v1/media/' || (b->>'mediaId') || '?sessionId=' || chosen.session_id))
        ELSE b END ORDER BY block_no) FROM jsonb_array_elements(exam_blocks(p.blocks,p.version_id)) WITH ORDINALITY blocks(b,block_no)))
      ORDER BY p.ordinal) FROM passages p WHERE (p.version_id,p.group_id)=(chosen.version_id,chosen.group_id)),'[]'))
  FROM selected chosen;
$$;

CREATE FUNCTION exam_write(session_key uuid, position_value smallint, operation_value text, option_value smallint, flag_value boolean)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE session_row exam_sessions%ROWTYPE; question_row session_questions%ROWTYPE; write_time timestamptz;
BEGIN
  SELECT * INTO session_row FROM exam_sessions WHERE id=session_key AND actor_id=exam_actor() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0704'; END IF;
  write_time := clock_timestamp();
  IF session_row.status <> 'in_progress' THEN RAISE EXCEPTION 'SESSION_LOCKED' USING ERRCODE = 'P0709'; END IF;
  IF session_row.deadline_at <= write_time THEN RAISE EXCEPTION 'SESSION_EXPIRED' USING ERRCODE = 'P0709'; END IF;
  SELECT * INTO question_row FROM session_questions WHERE session_id=session_key AND position=position_value;
  IF NOT FOUND THEN RAISE EXCEPTION 'QUESTION_OUTSIDE_MANIFEST' USING ERRCODE = 'P0722'; END IF;
  CASE operation_value
    WHEN 'answers' THEN
      IF option_value IS NULL THEN
        DELETE FROM user_answers WHERE session_id=session_key AND question_id=question_row.question_id;
      ELSE
        IF NOT EXISTS (SELECT 1 FROM answer_options WHERE (version_id,question_id,ordinal)=
          (question_row.version_id,question_row.question_id,option_value)) THEN
          RAISE EXCEPTION 'INVALID_OPTION' USING ERRCODE = 'P0722';
        END IF;
        INSERT INTO user_answers(session_id,question_id,version_id,option_no,accepted_at)
          VALUES(session_key,question_row.question_id,question_row.version_id,option_value,write_time)
          ON CONFLICT(session_id,question_id) DO UPDATE SET option_no=excluded.option_no,accepted_at=excluded.accepted_at;
      END IF;
    WHEN 'flags' THEN
      IF flag_value THEN
        INSERT INTO question_flags(session_id,question_id) VALUES(session_key,question_row.question_id) ON CONFLICT DO NOTHING;
      ELSE
        DELETE FROM question_flags WHERE session_id=session_key AND question_id=question_row.question_id;
      END IF;
    WHEN 'progress' THEN NULL;
    ELSE RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE = 'P0722';
  END CASE;
  UPDATE exam_sessions SET revision=revision+1,cursor_position=CASE WHEN operation_value='progress'
    THEN position_value ELSE cursor_position END WHERE id=session_key RETURNING revision INTO session_row.revision;
  RETURN session_row.revision;
END
$$;

CREATE FUNCTION exam_media(session_key uuid, asset_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT jsonb_build_object('id', a.id,'objectKey',a.object_key,'sha256',a.sha256,'contentType',a.content_type,'byteSize',a.byte_size)
  FROM exam_sessions s JOIN version_assets va ON va.version_id=s.version_id AND va.asset_id=asset_key
  JOIN media_assets a ON a.id=va.asset_id AND a.scan_state='accepted'
  WHERE s.id=session_key AND s.actor_id=exam_actor() AND EXISTS (
    SELECT 1 FROM passage_assets p JOIN questions q ON (q.version_id,q.group_id)=(p.version_id,p.group_id)
    JOIN session_questions m ON (m.version_id,m.question_id)=(q.version_id,q.id)
    WHERE m.session_id=s.id AND p.asset_id=a.id);
$$;

REVOKE ALL ON FUNCTION reading_catalog(uuid,uuid,text,smallint,text,boolean,integer,timestamptz,uuid),
  exam_actor(), exam_start(jsonb,text), exam_session_state(uuid), exam_content_window(uuid,smallint),
  exam_write(uuid,smallint,text,smallint,boolean), exam_media(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reading_catalog(uuid,uuid,text,smallint,text,boolean,integer,timestamptz,uuid),
  exam_start(jsonb,text), exam_session_state(uuid), exam_content_window(uuid,smallint),
  exam_write(uuid,smallint,text,smallint,boolean), exam_media(uuid,uuid) TO reading_app;
RESET search_path;
