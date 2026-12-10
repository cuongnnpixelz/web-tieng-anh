SET search_path=reading,pg_catalog;

ALTER TABLE saved_questions ADD COLUMN source_result_id uuid,
  ADD FOREIGN KEY (source_result_id,actor_id,version_id) REFERENCES exam_results(session_id,actor_id,version_id);
ALTER TABLE user_vocabulary ADD COLUMN source_result_id uuid, ADD COLUMN studied_at timestamptz,
  ADD FOREIGN KEY (source_result_id,actor_id,version_id) REFERENCES exam_results(session_id,actor_id,version_id);
CREATE INDEX wrong_question_history ON question_results(version_id,question_id,session_id) WHERE state='incorrect';
CREATE INDEX retry_question_history ON session_questions(version_id,question_id,session_id);

CREATE FUNCTION learning_actor() RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,reading AS $$
  SELECT id FROM actors WHERE id=exam_actor() AND kind<>'guest'
$$;

CREATE VIEW learning_attempts AS
SELECT s.id,s.actor_id,s.version_id,s.mode,s.started_at,s.deadline_at,s.last_saved_at,v.title,
  v.version_no,c.title AS collection,c.id AS collection_id,
  CASE WHEN s.status='in_progress' AND s.deadline_at<=statement_timestamp() THEN 'locked'
       ELSE s.status::text END AS status,j.locked_at AS submitted_at,r.completed_at,r.duration_ms,
  r.total,r.correct,r.incorrect,r.unanswered,r.estimated_reading
FROM exam_sessions s JOIN test_versions v ON v.id=s.version_id JOIN tests t ON t.id=v.test_id
JOIN test_collections c ON c.id=t.collection_id LEFT JOIN exam_results r ON r.session_id=s.id
LEFT JOIN exam_submissions j ON j.session_id=s.id;

CREATE FUNCTION learning_history(filters jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  WITH selected AS (
    SELECT a.*, ARRAY(SELECT DISTINCT q.part_no FROM session_questions m JOIN questions q
      ON (m.version_id,m.question_id)=(q.version_id,q.id) WHERE m.session_id=a.id ORDER BY q.part_no) AS parts
    FROM learning_attempts a WHERE a.actor_id=learning_actor()
      AND (filters->>'q' IS NULL OR strpos(lower(a.title), lower(filters->>'q'))>0)
      AND (filters->>'mode' IS NULL OR a.mode::text=filters->>'mode')
      AND (filters->>'status' IS NULL OR a.status=filters->>'status')
      AND (filters->>'collectionId' IS NULL OR a.collection_id=(filters->>'collectionId')::uuid)
      AND (filters->>'from' IS NULL OR a.started_at >= ((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'to' IS NULL OR a.started_at < (((filters->>'to')::date+1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'part' IS NULL OR EXISTS (SELECT 1 FROM session_questions m JOIN questions q
        ON (m.version_id,m.question_id)=(q.version_id,q.id) WHERE m.session_id=a.id AND q.part_no=(filters->>'part')::smallint))
      AND (filters->>'cursorAt' IS NULL OR CASE WHEN filters->>'sort'='oldest'
        THEN (a.started_at,a.id)>((filters->>'cursorAt')::timestamptz,(filters->>'cursorId')::uuid)
        ELSE (a.started_at,a.id)<((filters->>'cursorAt')::timestamptz,(filters->>'cursorId')::uuid) END)
    ORDER BY CASE WHEN filters->>'sort'='oldest' THEN a.started_at END ASC,
      CASE WHEN filters->>'sort'='oldest' THEN a.id END ASC,a.started_at DESC,a.id DESC LIMIT 21
  )
  SELECT CASE WHEN learning_actor() IS NOT NULL THEN jsonb_build_object(
    'items',coalesce((SELECT jsonb_agg(to_jsonb(a)-'actor_id' ORDER BY
      CASE WHEN filters->>'sort'='oldest' THEN a.started_at END ASC,
      CASE WHEN filters->>'sort'='oldest' THEN a.id END ASC,a.started_at DESC,a.id DESC) FROM selected a),'[]'),
    'collections',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'title',c.title) ORDER BY c.title)
      FROM test_collections c WHERE EXISTS(SELECT 1 FROM learning_attempts a WHERE a.actor_id=learning_actor() AND a.collection_id=c.id)),'[]')) END
$$;

CREATE VIEW learning_wrong_questions AS
SELECT w.actor_id,w.version_id,w.question_id AS id,missed.source_result_id,
  w.occurrence_count,w.mastered_at,q.part_no AS part,q.group_id,q.prompt,v.title,v.version_no,
  c.title AS collection,c.id AS collection_id,
  missed.first_at,missed.last_at,missed.flagged,missed.chosen AS selected_option,
  CASE WHEN retry.started_at>missed.last_at AND retry.status IN ('in_progress','paused','locked') THEN 'reviewing'
       WHEN retry.completed_at>missed.last_at AND retry.state='correct' THEN 'corrected'
       WHEN retry.completed_at>missed.last_at AND retry.state='unanswered' THEN 'more'
       WHEN w.occurrence_count>1 THEN 'more' ELSE 'new' END AS review_status
FROM wrong_answer_records w JOIN questions q ON (q.version_id,q.id)=(w.version_id,w.question_id)
JOIN test_versions v ON v.id=w.version_id JOIN tests t ON t.id=v.test_id JOIN test_collections c ON c.id=t.collection_id
JOIN LATERAL (
  SELECT min(r.completed_at) AS first_at,max(r.completed_at) AS last_at,
    (array_agg(r.session_id ORDER BY r.completed_at DESC,r.session_id DESC))[1] AS source_result_id,
    bool_or(f.question_id IS NOT NULL) AS flagged,
    (array_agg(d.option_no ORDER BY r.completed_at DESC,r.session_id DESC))[1] AS chosen
  FROM question_results d JOIN exam_results r ON r.session_id=d.session_id
  LEFT JOIN question_flags f ON (f.session_id,f.question_id)=(d.session_id,d.question_id)
  WHERE r.actor_id=w.actor_id AND (d.version_id,d.question_id)=(w.version_id,w.question_id) AND d.state='incorrect'
) missed ON true
LEFT JOIN LATERAL (
  SELECT s.started_at,s.status,d.state,r.completed_at FROM exam_sessions s JOIN session_questions m ON m.session_id=s.id
  LEFT JOIN exam_results r ON r.session_id=s.id
  LEFT JOIN question_results d ON (d.session_id,d.question_id)=(m.session_id,m.question_id)
  WHERE s.actor_id=w.actor_id AND s.mode='wrong_retry' AND (m.version_id,m.question_id)=(w.version_id,w.question_id)
  ORDER BY coalesce(r.completed_at,s.started_at) DESC,s.id DESC LIMIT 1
) retry ON true;

CREATE FUNCTION learning_analytics(filters jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  WITH mine AS MATERIALIZED (
    SELECT a.*, (a.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
    FROM learning_attempts a WHERE a.actor_id=learning_actor() AND a.status='completed' AND a.completed_at IS NOT NULL
      AND CASE WHEN filters->>'mode' IS NULL THEN a.mode<>'wrong_retry' ELSE a.mode::text=filters->>'mode' END
      AND (filters->>'from' IS NULL OR a.completed_at >= ((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'to' IS NULL OR a.completed_at < (((filters->>'to')::date+1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
  ), part_stats AS (
    SELECT p.part_no AS part,count(*) AS attempts,
      result_counts(sum(p.correct)::int,sum(p.incorrect)::int,sum(p.unanswered)::int) AS counts,
      (array_agg(100.0*p.correct/(p.correct+p.incorrect+p.unanswered) ORDER BY m.completed_at DESC,m.id DESC))[1] AS latest
    FROM mine m JOIN part_results p ON p.session_id=m.id GROUP BY p.part_no
  ), bucketed AS (
    SELECT *, date_trunc(coalesce(filters->>'bucket','week'),day::timestamp)::date AS bucket FROM mine
  ), activity AS (
    SELECT bucket, count(*) AS attempts,sum(duration_ms) AS duration_ms,
      result_counts(sum(correct)::int,sum(incorrect)::int,sum(unanswered)::int) AS counts,
      avg(estimated_reading) FILTER (WHERE mode='full_reading') AS estimate
    FROM bucketed GROUP BY bucket ORDER BY bucket DESC LIMIT 366
  ), trends AS (
    SELECT m.bucket,p.part_no AS part,
      100.0*sum(p.correct)/nullif(sum(p.correct+p.incorrect+p.unanswered),0) AS accuracy
    FROM bucketed m JOIN activity a USING(bucket) JOIN part_results p ON p.session_id=m.id
    GROUP BY m.bucket,p.part_no
  ), totals AS (
    SELECT count(*) AS attempts, coalesce(sum(duration_ms),0) AS duration_ms,
      result_counts(coalesce(sum(correct),0)::int,coalesce(sum(incorrect),0)::int,coalesce(sum(unanswered),0)::int) AS counts,
      coalesce(sum(correct+incorrect),0) AS answered, avg(100.0*correct/total) AS average,
      max(100.0*correct/total) AS best, count(*) FILTER (WHERE mode='full_reading') AS full_attempts
    FROM mine
  ), scores AS (
    SELECT estimated_reading,completed_at,id FROM mine WHERE mode='full_reading' AND estimated_reading IS NOT NULL
  ), pending AS (
    SELECT count(*) FILTER (WHERE w.review_status<>'corrected') AS pending_wrong,
      count(*) FILTER (WHERE w.review_status<>'corrected' AND w.occurrence_count>1) AS repeated_wrong
    FROM learning_wrong_questions w WHERE w.actor_id=learning_actor()
  )
  SELECT CASE WHEN learning_actor() IS NOT NULL THEN to_jsonb(totals)||to_jsonb(pending)||jsonb_build_object(
    'goal',(SELECT reading_goal FROM profiles WHERE actor_id=learning_actor()),
    'latest_score',(SELECT estimated_reading FROM scores ORDER BY completed_at DESC,id DESC LIMIT 1),
    'best_score',(SELECT max(estimated_reading) FROM scores),
    'score_points',(SELECT count(*) FROM scores),
    'parts',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.part) FROM part_stats p),'[]'),
    'activity',coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('parts',
      coalesce((SELECT jsonb_agg(to_jsonb(t)-'bucket' ORDER BY t.part) FROM trends t WHERE t.bucket=a.bucket),'[]'))
      ORDER BY bucket) FROM activity a),'[]')) END FROM totals CROSS JOIN pending
$$;

CREATE FUNCTION learning_notebook(notebook_kind text,filters jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  WITH items AS (
    SELECT id,version_id,part,collection_id,prompt AS label,last_at AS saved_at,to_jsonb(w)-'actor_id' AS value
    FROM learning_wrong_questions w WHERE notebook_kind='wrong-answers' AND w.actor_id=learning_actor()
      AND (filters->>'minWrong' IS NULL OR occurrence_count >= (filters->>'minWrong')::int)
      AND (filters->>'review' IS NULL OR review_status=filters->>'review')
      AND (filters->>'flagged' IS NULL OR flagged)
    UNION ALL
    SELECT b.question_id,b.version_id,q.part_no,c.id,q.prompt,b.saved_at,
      jsonb_build_object('id',q.id,'version_id',q.version_id,'part',q.part_no,'prompt',q.prompt,
        'source_result_id',b.source_result_id,'title',v.title,'version_no',v.version_no,'collection',c.title,'saved_at',b.saved_at)
    FROM saved_questions b JOIN questions q ON (q.version_id,q.id)=(b.version_id,b.question_id)
    JOIN test_versions v ON v.id=b.version_id JOIN tests t ON t.id=v.test_id JOIN test_collections c ON c.id=t.collection_id
    WHERE notebook_kind='saved-questions' AND b.actor_id=learning_actor()
    UNION ALL
    SELECT e.id,e.version_id,q.part_no,c.id,concat_ws(' ',e.term,e.meaning_vi),b.saved_at,
      jsonb_build_object('id',e.id,'version_id',e.version_id,'part',q.part_no,'prompt',q.prompt,'question_id',q.id,
        'term',e.term,'meaning',e.meaning_vi,'part_of_speech',e.part_of_speech,'example',e.example,
        'context',e.context,'title',v.title,'version_no',v.version_no,'collection',c.title,
        'source_result_id',b.source_result_id,'saved_at',b.saved_at,'note',b.note,'studied',b.studied_at IS NOT NULL)
    FROM user_vocabulary b JOIN vocabulary_entries e ON (e.version_id,e.id)=(b.version_id,b.entry_id)
    JOIN questions q ON (q.version_id,q.id)=(e.version_id,e.question_id)
    JOIN test_versions v ON v.id=b.version_id JOIN tests t ON t.id=v.test_id JOIN test_collections c ON c.id=t.collection_id
    WHERE notebook_kind='vocabulary' AND b.actor_id=learning_actor()
      AND (filters->>'studied' IS NULL OR (b.studied_at IS NOT NULL)=(filters->>'studied')::boolean)
  ), page AS (
    SELECT * FROM items WHERE (filters->>'q' IS NULL OR strpos(lower(label),lower(filters->>'q'))>0)
      AND (filters->>'part' IS NULL OR part=(filters->>'part')::smallint)
      AND (filters->>'collectionId' IS NULL OR collection_id=(filters->>'collectionId')::uuid)
      AND (filters->>'from' IS NULL OR saved_at>=((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (filters->>'to' IS NULL OR saved_at<(((filters->>'to')::date+1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
    ORDER BY CASE WHEN filters->>'sort'='oldest' THEN saved_at END ASC,
      CASE WHEN filters->>'sort'='frequency' THEN (value->>'occurrence_count')::int END DESC NULLS LAST,
      saved_at DESC,id DESC,version_id DESC LIMIT 21 OFFSET coalesce((filters->>'offset')::int,0)
  )
  SELECT CASE WHEN learning_actor() IS NOT NULL THEN jsonb_build_object('items',
    coalesce((SELECT jsonb_agg(value ORDER BY CASE WHEN filters->>'sort'='oldest' THEN saved_at END ASC,
      CASE WHEN filters->>'sort'='frequency' THEN (value->>'occurrence_count')::int END DESC NULLS LAST,
      saved_at DESC,id DESC,version_id DESC) FROM page),'[]'),
    'collections',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'title',c.title) ORDER BY c.title)
      FROM test_collections c WHERE EXISTS(SELECT 1 FROM learning_attempts a WHERE a.actor_id=learning_actor() AND a.collection_id=c.id)),'[]')) END
$$;

CREATE FUNCTION learning_bookmark(result_key uuid,entry_key uuid,kind text,operation text,payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE owner_id uuid:=learning_actor(); version_key uuid; question_key uuid; saved_value boolean;
BEGIN
  SELECT version_id INTO version_key FROM exam_results WHERE session_id=result_key AND actor_id=owner_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF kind='vocabulary' THEN
    SELECT question_id INTO question_key FROM vocabulary_entries WHERE (version_id,id)=(version_key,entry_key);
  ELSIF kind='saved-questions' THEN question_key:=entry_key;
  ELSE RETURN NULL;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM question_results WHERE (session_id,question_id)=(result_key,question_key)) THEN RETURN NULL; END IF;
  IF kind='saved-questions' THEN
    IF operation='save' THEN
      INSERT INTO saved_questions(actor_id,version_id,question_id,source_result_id)
      VALUES(owner_id,version_key,entry_key,result_key) ON CONFLICT(actor_id,version_id,question_id)
      DO UPDATE SET source_result_id=coalesce(saved_questions.source_result_id,excluded.source_result_id);
    ELSIF operation='remove' THEN
      DELETE FROM saved_questions WHERE (actor_id,version_id,question_id)=(owner_id,version_key,entry_key);
    END IF;
    SELECT EXISTS(SELECT 1 FROM saved_questions WHERE (actor_id,version_id,question_id)=(owner_id,version_key,entry_key)) INTO saved_value;
  ELSE
    IF operation='save' THEN
      INSERT INTO user_vocabulary(actor_id,version_id,entry_id,note,source_result_id)
      VALUES(owner_id,version_key,entry_key,payload->>'note',result_key) ON CONFLICT(actor_id,version_id,entry_id)
      DO UPDATE SET source_result_id=coalesce(user_vocabulary.source_result_id,excluded.source_result_id),
        note=CASE WHEN payload?'note' THEN excluded.note ELSE user_vocabulary.note END;
    ELSIF operation='remove' THEN
      DELETE FROM user_vocabulary WHERE (actor_id,version_id,entry_id)=(owner_id,version_key,entry_key);
    ELSIF operation='update' THEN
      UPDATE user_vocabulary SET note=CASE WHEN payload?'note' THEN payload->>'note' ELSE note END,
        studied_at=CASE WHEN NOT payload?'studied' THEN studied_at WHEN (payload->>'studied')::boolean
          THEN coalesce(studied_at,clock_timestamp()) END
      WHERE (actor_id,version_id,entry_id)=(owner_id,version_key,entry_key);
      IF NOT FOUND THEN RETURN NULL; END IF;
    END IF;
    SELECT EXISTS(SELECT 1 FROM user_vocabulary WHERE (actor_id,version_id,entry_id)=(owner_id,version_key,entry_key)) INTO saved_value;
  END IF;
  RETURN jsonb_build_object('saved',saved_value);
END
$$;

CREATE FUNCTION learning_retry(version_key uuid,question_keys uuid[],filters jsonb,operation_key text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE owner_id uuid:=learning_actor(); anchor uuid; fresh uuid; chosen uuid[]; existing idempotency_records%ROWTYPE;
  fingerprint bytea:=sha256(convert_to(jsonb_build_array(version_key,question_keys,filters)::text,'UTF8'));
BEGIN
  IF operation_key IS NULL OR operation_key !~ '^[A-Za-z0-9._:-]{1,128}$'
    OR cardinality(question_keys)>100 THEN RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722'; END IF;
  PERFORM 1 FROM actors WHERE id=owner_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO existing FROM idempotency_records WHERE actor_id=owner_id AND operation='learning_retry' AND request_key=operation_key;
  IF FOUND THEN
    IF existing.request_hash<>fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE='P0709'; END IF;
    RETURN existing.response_ref;
  END IF;
  SELECT array_agg(id ORDER BY id),(array_agg(source_result_id ORDER BY last_at DESC,id))[1]
  INTO chosen,anchor FROM learning_wrong_questions w
  WHERE w.actor_id=owner_id AND w.version_id=version_key
    AND (question_keys IS NULL OR w.id=ANY(question_keys))
    AND (filters->>'part' IS NULL OR part=(filters->>'part')::smallint)
    AND (filters->>'review' IS NULL OR review_status=filters->>'review')
    AND (filters->>'minWrong' IS NULL OR occurrence_count >= (filters->>'minWrong')::int)
    AND (filters->>'q' IS NULL OR strpos(lower(prompt),lower(filters->>'q'))>0)
    AND (filters->>'collectionId' IS NULL OR collection_id=(filters->>'collectionId')::uuid)
    AND (filters->>'flagged' IS NULL OR flagged)
    AND (filters->>'from' IS NULL OR last_at>=((filters->>'from')::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
    AND (filters->>'to' IS NULL OR last_at<(((filters->>'to')::date+1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'));
  IF coalesce(cardinality(chosen),0)=0 OR (question_keys IS NOT NULL AND cardinality(question_keys)<>cardinality(chosen))
    THEN RETURN NULL; END IF;
  IF (SELECT count(*) FROM exam_sessions WHERE actor_id=owner_id AND started_at>now()-interval '1 minute')>=12
    THEN RAISE EXCEPTION 'RATE_LIMITED' USING ERRCODE='P0729'; END IF;
  INSERT INTO exam_sessions(actor_id,version_id,mode,source_result_id,cursor_position,active_segment_started_at)
    VALUES(owner_id,version_key,'wrong_retry',anchor,1,now()) RETURNING id INTO fresh;
  INSERT INTO session_questions(session_id,question_id,version_id,position)
    SELECT fresh,q.id,q.version_id,row_number() OVER(ORDER BY q.ordinal)
    FROM questions q WHERE q.version_id=version_key AND q.id=ANY(chosen);
  INSERT INTO idempotency_records(actor_id,operation,request_key,request_hash,response_status,response_ref,expires_at)
    VALUES(owner_id,'learning_retry',operation_key,fingerprint,201,fresh,now()+interval '1 day');
  RETURN fresh;
END
$$;
CREATE FUNCTION learning_review_marks(result_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT jsonb_build_object('questions',coalesce((SELECT jsonb_agg(question_id) FROM saved_questions
    WHERE (actor_id,version_id)=(r.actor_id,r.version_id)),'[]'),
    'vocabulary',coalesce((SELECT jsonb_agg(entry_id) FROM user_vocabulary
    WHERE (actor_id,version_id)=(r.actor_id,r.version_id)),'[]'))
  FROM exam_results r WHERE session_id=result_key AND actor_id=learning_actor()
$$;

REVOKE ALL ON learning_attempts,learning_wrong_questions FROM PUBLIC;
REVOKE ALL ON FUNCTION learning_actor(),learning_history(jsonb),learning_analytics(jsonb),learning_notebook(text,jsonb),
 learning_bookmark(uuid,uuid,text,text,jsonb),learning_retry(uuid,uuid[],jsonb,text),learning_review_marks(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION learning_history(jsonb),learning_analytics(jsonb),learning_notebook(text,jsonb),
 learning_bookmark(uuid,uuid,text,text,jsonb),learning_retry(uuid,uuid[],jsonb,text),learning_review_marks(uuid) TO reading_app;
RESET search_path;
