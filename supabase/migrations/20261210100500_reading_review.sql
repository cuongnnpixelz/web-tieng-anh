SET search_path = reading, pg_catalog;

ALTER TABLE question_explanations ADD COLUMN explanation_translation_vi text;
ALTER TABLE option_explanations ALTER COLUMN explanation DROP NOT NULL,
  ADD COLUMN translation_vi text;
ALTER TABLE vocabulary_entries ADD COLUMN part_of_speech text,
  ADD COLUMN example text, ADD COLUMN context text;

CREATE FUNCTION result_counts(correct_count integer,incorrect_count integer,unanswered_count integer)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object('correct',correct_count,'incorrect',incorrect_count,'unanswered',unanswered_count,
    'total',correct_count+incorrect_count+unanswered_count,
    'accuracyPct',100.0*correct_count/nullif(correct_count+incorrect_count+unanswered_count,0))
$$;
CREATE FUNCTION exam_result(session_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT jsonb_build_object('id',r.session_id,'testId',v.test_id,'versionId',r.version_id,'mode',s.mode,
    'counts',result_counts(r.correct,r.incorrect,r.unanswered),'durationMs',r.duration_ms,
    'estimatedReading',r.estimated_reading,'conversionVersionId',j.conversion_version_id,
    'conversionSource',cv.source_note,'startedAt',s.started_at,'submittedAt',j.locked_at,
    'completedAt',r.completed_at,'testTitle',v.title,'isDemo',v.is_demo,'canRetryWrong',a.kind<>'guest' AND r.incorrect>0)
  FROM exam_results r JOIN exam_sessions s ON s.id=r.session_id AND s.status='completed'
  JOIN exam_submissions j ON j.session_id=r.session_id JOIN actors a ON a.id=r.actor_id
  JOIN test_versions v ON v.id=r.version_id LEFT JOIN conversion_versions cv ON cv.id=j.conversion_version_id
  WHERE r.session_id=session_key AND r.actor_id=exam_actor()
$$;
CREATE FUNCTION exam_result_parts(session_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT (SELECT jsonb_agg(jsonb_build_object('part',p.part_no,'counts',result_counts(p.correct,p.incorrect,p.unanswered))
    ORDER BY p.part_no) FROM part_results p WHERE p.session_id=r.session_id)
  FROM exam_results r JOIN exam_sessions s ON s.id=r.session_id AND s.status='completed'
  WHERE r.session_id=session_key AND r.actor_id=exam_actor()
$$;
CREATE FUNCTION exam_result_questions(session_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT (SELECT jsonb_agg(jsonb_build_object('position',m.position,'ordinal',q.ordinal,'part',q.part_no,
    'groupId',q.group_id,'questionId',q.id,'state',d.state,'selectedOption',d.option_no,
    'flagged',f.question_id IS NOT NULL) ORDER BY m.position)
    FROM question_results d JOIN session_questions m USING (session_id,version_id,question_id)
    JOIN questions q ON (q.version_id,q.id)=(d.version_id,d.question_id)
    LEFT JOIN question_flags f USING (session_id,question_id)
    WHERE d.session_id=r.session_id)
  FROM exam_results r JOIN exam_sessions s ON s.id=r.session_id AND s.status='completed'
  WHERE r.session_id=session_key AND r.actor_id=exam_actor()
$$;
CREATE FUNCTION exam_review_window(session_key uuid,position_value smallint) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  WITH allowed AS (
    SELECT r.version_id,r.session_id,q.group_id,exam_content_window(session_key,position_value) AS content
    FROM exam_results r JOIN exam_sessions s ON s.id=r.session_id AND s.status='completed'
    JOIN session_questions m ON m.session_id=r.session_id AND m.position=position_value
    JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id)
    WHERE r.session_id=session_key AND r.actor_id=exam_actor()
  )
  SELECT jsonb_build_object('resultId',a.session_id,'content',a.content,
    'items',(SELECT jsonb_agg(jsonb_build_object('questionId',q.id,'correctOption',k.correct_option,
      'selectedOption',d.option_no,'state',d.state,'explanation',x.explanation,'grammar',x.grammar,
      'translationVi',x.translation_vi,'explanationTranslationVi',x.explanation_translation_vi,
      'optionExplanations',coalesce((SELECT jsonb_agg(jsonb_build_object('ordinal',o.option_no,
        'text',o.explanation,'translationVi',o.translation_vi) ORDER BY o.option_no)
        FROM option_explanations o WHERE (o.version_id,o.question_id)=(q.version_id,q.id)),'[]'),
      'evidence',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'versionId',e.version_id,
        'passageId',e.passage_id,'blockId',e.block_key,'start',e.start_cp,'end',e.end_cp,'needsReview',e.needs_review)
        ORDER BY e.passage_id,e.block_key,e.start_cp,e.id)
        FROM evidence_refs e WHERE (e.version_id,e.question_id)=(q.version_id,q.id)),'[]'),
      'vocabulary',coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'term',w.term,'meaningVi',w.meaning_vi,
        'partOfSpeech',w.part_of_speech,'example',w.example,'context',w.context) ORDER BY w.term)
        FROM vocabulary_entries w WHERE (w.version_id,w.question_id)=(q.version_id,q.id)),'[]')
      ) ORDER BY (entry->>'position')::smallint)
      FROM jsonb_array_elements(a.content->'questions') entry
      JOIN questions q ON q.version_id=a.version_id AND q.id=(entry->>'id')::uuid
      JOIN question_results d ON (d.session_id,d.version_id,d.question_id)=(a.session_id,q.version_id,q.id)
      JOIN answer_keys k ON (k.version_id,k.question_id)=(q.version_id,q.id)
      LEFT JOIN question_explanations x ON (x.version_id,x.question_id)=(q.version_id,q.id)),
    'passageTranslations',coalesce((SELECT jsonb_agg(jsonb_build_object('passageId',p.id,'blocks',x.blocks)
      ORDER BY p.ordinal) FROM passages p JOIN passage_translations x
      ON (x.version_id,x.passage_id)=(p.version_id,p.id)
      WHERE (p.version_id,p.group_id)=(a.version_id,a.group_id)),'[]'),
    'nextCursor',(SELECT min(position)::text FROM session_questions WHERE session_id=a.session_id
      AND position>(SELECT max((entry->>'position')::smallint) FROM jsonb_array_elements(a.content->'questions') entry)))
  FROM allowed a
$$;

CREATE FUNCTION exam_repeat(session_key uuid, wrong_only boolean, operation_key text) RETURNS uuid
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

REVOKE ALL ON FUNCTION result_counts(integer,integer,integer),exam_result(uuid),exam_result_parts(uuid),
  exam_result_questions(uuid),exam_review_window(uuid,smallint),exam_repeat(uuid,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION exam_result(uuid),exam_result_parts(uuid),exam_result_questions(uuid),
  exam_review_window(uuid,smallint),exam_repeat(uuid,boolean,text) TO reading_app;
RESET search_path;
