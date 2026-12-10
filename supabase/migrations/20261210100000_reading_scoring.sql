SET search_path = reading, pg_catalog;

ALTER TABLE exam_submissions ADD COLUMN lease_token uuid,
  ADD CONSTRAINT submission_lease_pair CHECK ((lease_token IS NULL) = (lease_until IS NULL));

-- Approved versions are built before approval. Afterwards only retirement is mutable.
CREATE FUNCTION protect_conversion() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,reading AS $$
BEGIN
  IF TG_TABLE_NAME='conversion_points' THEN
    PERFORM id FROM conversion_versions
    WHERE id IN (CASE WHEN TG_OP<>'INSERT' THEN OLD.conversion_version_id END,
                 CASE WHEN TG_OP<>'DELETE' THEN NEW.conversion_version_id END)
      AND approved_at IS NULL FOR UPDATE;
    IF EXISTS (SELECT 1 FROM conversion_versions WHERE approved_at IS NOT NULL AND
      id IN (CASE WHEN TG_OP<>'INSERT' THEN OLD.conversion_version_id END,
             CASE WHEN TG_OP<>'DELETE' THEN NEW.conversion_version_id END)) THEN
      RAISE EXCEPTION 'APPROVED_CONVERSION_IMMUTABLE';
    END IF;
  ELSIF OLD.approved_at IS NOT NULL THEN
    IF TG_OP='DELETE' OR (to_jsonb(NEW)-'retired_at') IS DISTINCT FROM (to_jsonb(OLD)-'retired_at')
      OR OLD.retired_at IS NOT NULL THEN
      RAISE EXCEPTION 'APPROVED_CONVERSION_IMMUTABLE';
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER protect_conversion_points BEFORE INSERT OR UPDATE OR DELETE ON conversion_points
  FOR EACH ROW EXECUTE FUNCTION protect_conversion();
CREATE TRIGGER protect_conversion_versions BEFORE UPDATE OR DELETE ON conversion_versions
  FOR EACH ROW EXECUTE FUNCTION protect_conversion();

CREATE FUNCTION pick_reading_conversion(session_key uuid, as_of timestamptz) RETURNS uuid
LANGUAGE sql STABLE SET search_path=pg_catalog,reading AS $$
  SELECT cv.id
  FROM exam_sessions s
  JOIN test_versions v ON v.id=s.version_id
  JOIN tests t ON t.id=v.test_id
  JOIN conversion_tables ct ON ct.test_id=t.id OR ct.collection_id=t.collection_id
    OR (ct.test_id IS NULL AND ct.collection_id IS NULL)
  JOIN conversion_versions cv ON cv.table_id=ct.id
  WHERE s.id=session_key AND s.mode='full_reading' AND cv.approved_at<=as_of
    AND (cv.retired_at IS NULL OR cv.retired_at>as_of) AND btrim(cv.source_note)<>''
    AND (SELECT count(*) FROM session_questions WHERE session_id=s.id)=100
    AND (SELECT count(*) FROM conversion_points WHERE conversion_version_id=cv.id)=101
    AND NOT EXISTS (
      SELECT 1 FROM conversion_points p JOIN conversion_points previous
        ON previous.conversion_version_id=p.conversion_version_id AND previous.raw=p.raw-1
      WHERE p.conversion_version_id=cv.id AND p.scaled<previous.scaled
    )
  ORDER BY (ct.test_id IS NOT NULL) DESC,(ct.collection_id IS NOT NULL) DESC,
    cv.approved_at DESC,cv.version_no DESC LIMIT 1
$$;
CREATE FUNCTION pin_reading_conversion() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,reading AS $$
BEGIN
  NEW.conversion_version_id:=pick_reading_conversion(NEW.session_id,NEW.locked_at);
  RETURN NEW;
END
$$;
CREATE TRIGGER pin_reading_conversion BEFORE INSERT ON exam_submissions
  FOR EACH ROW EXECUTE FUNCTION pin_reading_conversion();
UPDATE exam_submissions SET conversion_version_id=pick_reading_conversion(session_id,locked_at)
  WHERE processed_at IS NULL AND conversion_version_id IS NULL;

CREATE FUNCTION exam_submission_status(session_key uuid) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE value jsonb; owner_id uuid:=exam_actor();
BEGIN
  IF EXISTS (SELECT 1 FROM exam_sessions WHERE id=session_key AND actor_id=owner_id
    AND status='in_progress' AND deadline_at<=clock_timestamp()) THEN
    PERFORM exam_expire(session_key);
  END IF;
  SELECT jsonb_build_object('sessionId',s.id,'lockedAt',j.locked_at,'cause',j.cause,'revision',s.revision,
    'status',CASE WHEN j.processed_at IS NOT NULL THEN 'completed'
      WHEN j.lease_until>statement_timestamp() THEN 'scoring'
      WHEN j.attempts>=5 THEN 'scoring_failed'
      ELSE s.status::text END,
    'resultId',CASE WHEN j.processed_at IS NOT NULL THEN s.id END,
    'accepted',CASE WHEN j.session_id IS NOT NULL THEN
      (SELECT count(*) FROM user_answers WHERE session_id=s.id) END) INTO value
  FROM exam_sessions s LEFT JOIN exam_submissions j ON j.session_id=s.id
  WHERE s.id=session_key AND s.actor_id=owner_id;
  RETURN value;
END
$$;

CREATE FUNCTION exam_submit(session_key uuid, candidate uuid, base_revision bigint, operation_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE s exam_sessions%ROWTYPE; locked_time timestamptz; cached bytea;
  fingerprint bytea:=sha256(convert_to(jsonb_build_array(candidate,base_revision)::text,'UTF8'));
  operation_name text:='exam_submit:' || session_key;
BEGIN
  IF candidate IS NULL OR base_revision IS NULL OR base_revision<0 OR operation_key IS NULL
    OR operation_key !~ '^[A-Za-z0-9._:-]{1,128}$' THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0722';
  END IF;
  SELECT * INTO s FROM exam_sessions WHERE id=session_key AND actor_id=exam_actor() FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT request_hash INTO cached FROM idempotency_records r
    WHERE r.actor_id=s.actor_id AND r.operation=operation_name AND r.request_key=operation_key;
  IF FOUND THEN
    IF cached<>fingerprint THEN RAISE EXCEPTION 'IDEMPOTENCY_MISMATCH' USING ERRCODE='P0709'; END IF;
    RETURN exam_submission_status(session_key);
  END IF;
  locked_time:=clock_timestamp();
  IF s.status IN ('in_progress','paused') THEN
    IF s.deadline_at<=locked_time THEN
      PERFORM exam_expire(session_key);
    ELSE
      IF s.writer_id IS DISTINCT FROM candidate OR s.writer_expires_at<=locked_time THEN
        RAISE EXCEPTION 'WRITER_CONFLICT' USING ERRCODE='P0709';
      END IF;
      IF s.revision<>base_revision THEN RAISE EXCEPTION 'REVISION_CONFLICT' USING ERRCODE='P0709'; END IF;
      UPDATE exam_sessions SET status='locked',locked_at=locked_time,revision=revision+1,
        accrued_active_ms=accrued_active_ms+greatest(0,coalesce(floor(extract(epoch FROM
          (locked_time-active_segment_started_at))*1000)::bigint,0)),
        active_segment_started_at=NULL,writer_id=NULL,writer_expires_at=NULL
        WHERE id=s.id RETURNING * INTO s;
      INSERT INTO exam_submissions(session_id,revision,cause,locked_at)
        VALUES(s.id,s.revision,'manual',locked_time);
    END IF;
    INSERT INTO idempotency_records(actor_id,operation,request_key,request_hash,response_status,response_ref,expires_at)
      VALUES(s.actor_id,operation_name,operation_key,fingerprint,202,s.id,locked_time+interval '1 day');
  END IF;
  RETURN exam_submission_status(session_key);
END
$$;

-- Commit the claim separately so another process can recover an expired lease.
CREATE FUNCTION claim_reading_score(session_key uuid, allow_retry boolean, worker boolean)
RETURNS TABLE(id uuid, token uuid) LANGUAGE sql VOLATILE SET search_path=pg_catalog,reading AS $$
  WITH next_job AS (
    SELECT j.session_id FROM exam_submissions j JOIN exam_sessions s ON s.id=j.session_id
    WHERE j.processed_at IS NULL AND s.status='locked'
      AND (j.lease_until IS NULL OR j.lease_until<=statement_timestamp())
      AND ((j.attempts<5 AND j.next_attempt_at<=statement_timestamp()) OR (allow_retry AND j.attempts>=5))
      AND (session_key IS NULL OR j.session_id=session_key)
      AND (worker OR (session_key IS NOT NULL AND s.actor_id=exam_actor()))
    ORDER BY j.next_attempt_at,j.session_id LIMIT 1 FOR UPDATE OF j SKIP LOCKED
  )
  UPDATE exam_submissions j SET lease_until=clock_timestamp()+interval '30 seconds',
    lease_token=gen_random_uuid(),attempts=CASE WHEN j.attempts>=5 THEN 1 ELSE j.attempts+1 END
  FROM next_job WHERE j.session_id=next_job.session_id RETURNING j.session_id,j.lease_token
$$;
CREATE FUNCTION exam_claim_score(session_key uuid, allow_retry boolean) RETURNS TABLE(id uuid, token uuid)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT * FROM claim_reading_score(session_key,allow_retry,false) WHERE session_key IS NOT NULL
$$;
CREATE FUNCTION worker_claim_score() RETURNS TABLE(id uuid, token uuid)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT * FROM claim_reading_score(NULL,false,true)
$$;

CREATE FUNCTION score_reading_submission(session_key uuid, claim_token uuid, worker boolean) RETURNS text
LANGUAGE plpgsql SET search_path=pg_catalog,reading AS $$
DECLARE j exam_submissions%ROWTYPE; s exam_sessions%ROWTYPE; database_code text;
BEGIN
  SELECT * INTO s FROM exam_sessions WHERE id=session_key AND (worker OR actor_id=exam_actor());
  IF NOT FOUND THEN RETURN 'skipped'; END IF;
  SELECT * INTO j FROM exam_submissions WHERE session_id=session_key AND lease_token=claim_token
    AND processed_at IS NULL AND lease_until>clock_timestamp() FOR UPDATE;
  IF NOT FOUND THEN RETURN 'skipped'; END IF;
  BEGIN
    IF s.status<>'locked' OR s.revision<>j.revision OR s.locked_at<>j.locked_at
      OR NOT EXISTS (SELECT 1 FROM session_questions WHERE session_id=s.id)
      OR EXISTS (SELECT 1 FROM session_questions m LEFT JOIN answer_keys k
        ON (k.version_id,k.question_id)=(m.version_id,m.question_id)
        WHERE m.session_id=s.id AND k.question_id IS NULL) THEN
      RAISE EXCEPTION 'INVALID_SCORING_SNAPSHOT';
    END IF;
    WITH scored AS MATERIALIZED (
      SELECT m.question_id, q.part_no, a.option_no, (CASE
        WHEN a.option_no IS NULL THEN 'unanswered' WHEN a.option_no=k.correct_option THEN 'correct'
        ELSE 'incorrect' END)::score_state AS state
      FROM session_questions m JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id)
      JOIN answer_keys k ON (k.version_id,k.question_id)=(m.version_id,m.question_id)
      LEFT JOIN user_answers a ON (a.session_id,a.question_id)=(m.session_id,m.question_id)
      WHERE m.session_id=s.id
    ), totals AS (
      SELECT part_no,count(*) AS total,count(*) FILTER (WHERE state='correct') AS correct,
        count(*) FILTER (WHERE state='incorrect') AS incorrect,count(*) FILTER (WHERE state='unanswered') AS unanswered
      FROM scored GROUP BY GROUPING SETS ((part_no),())
    ), result AS (
      INSERT INTO exam_results(session_id,actor_id,version_id,total,correct,incorrect,unanswered,duration_ms,
        estimated_reading,completed_at)
      SELECT s.id,s.actor_id,s.version_id,t.total,t.correct,t.incorrect,t.unanswered,s.accrued_active_ms,
        p.scaled,clock_timestamp() FROM totals t
      LEFT JOIN conversion_points p ON p.conversion_version_id=j.conversion_version_id AND p.raw=t.correct
      WHERE t.part_no IS NULL RETURNING *
    ), parts_written AS (
      INSERT INTO part_results(session_id,part_no,correct,incorrect,unanswered)
      SELECT r.session_id,t.part_no,t.correct,t.incorrect,t.unanswered FROM totals t CROSS JOIN result r
        WHERE t.part_no IS NOT NULL
    ), details AS (
      INSERT INTO question_results(session_id,question_id,version_id,option_no,state)
      SELECT r.session_id,q.question_id,r.version_id,q.option_no,q.state FROM scored q CROSS JOIN result r
      RETURNING question_id,state
    )
    INSERT INTO wrong_answer_records(actor_id,version_id,question_id,last_result_id)
      SELECT s.actor_id,s.version_id,d.question_id,s.id FROM details d
      WHERE d.state='incorrect' AND EXISTS (SELECT 1 FROM actors WHERE id=s.actor_id AND kind<>'guest')
      ORDER BY d.question_id
      ON CONFLICT (actor_id,version_id,question_id) DO UPDATE SET
        occurrence_count=wrong_answer_records.occurrence_count+1,mastered_at=NULL,
        last_result_id=excluded.last_result_id;
    UPDATE exam_sessions SET status='completed' WHERE id=s.id;
    UPDATE exam_submissions SET processed_at=clock_timestamp(),lease_until=NULL,lease_token=NULL
      WHERE session_id=s.id;
    RETURN 'completed';
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS database_code=RETURNED_SQLSTATE;
    RAISE LOG 'Reading scoring failed for session %, SQLSTATE %', s.id, database_code;
    UPDATE exam_submissions SET lease_until=NULL,lease_token=NULL,
      next_attempt_at=clock_timestamp()+make_interval(secs=>power(2,j.attempts))
      WHERE session_id=s.id;
    RETURN 'retry_scheduled';
  END;
END
$$;
CREATE FUNCTION exam_score_claim(session_key uuid, claim_token uuid) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT score_reading_submission(session_key,claim_token,false)
$$;
CREATE FUNCTION worker_score_claim(session_key uuid, claim_token uuid) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
  SELECT score_reading_submission(session_key,claim_token,true)
$$;

REVOKE ALL ON FUNCTION protect_conversion(),pick_reading_conversion(uuid,timestamptz),pin_reading_conversion(),
  exam_submission_status(uuid),exam_submit(uuid,uuid,bigint,text),claim_reading_score(uuid,boolean,boolean),
  exam_claim_score(uuid,boolean),worker_claim_score(),score_reading_submission(uuid,uuid,boolean),
  exam_score_claim(uuid,uuid),worker_score_claim(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION exam_submission_status(uuid),exam_submit(uuid,uuid,bigint,text),
  exam_claim_score(uuid,boolean),exam_score_claim(uuid,uuid) TO reading_app;
GRANT EXECUTE ON FUNCTION worker_claim_score(),worker_score_claim(uuid,uuid) TO reading_session_worker;
RESET search_path;
