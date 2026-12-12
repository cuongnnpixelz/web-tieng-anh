SET search_path = reading, pg_catalog;

-- Assistance policy is independent of browser scope and of the selected test.
CREATE FUNCTION dictionary_mock_active() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
  SELECT EXISTS (
    SELECT 1 FROM exam_sessions
    WHERE actor_id = exam_actor() AND mode IN ('full_reading','mini_reading')
      AND status IN ('in_progress','paused')
      AND (deadline_at IS NULL OR deadline_at > statement_timestamp())
  )
$$;

CREATE FUNCTION dictionary_assert_allowed() RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, reading AS $$
DECLARE owner_id uuid := exam_actor();
BEGIN
  IF owner_id IS NULL THEN
    RAISE EXCEPTION 'DICTIONARY_IDENTITY_UNAVAILABLE' USING ERRCODE = 'P0901';
  END IF;
  -- All existing session creation functions lock this same actor row first.
  PERFORM 1 FROM actors WHERE id = owner_id AND disabled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'DICTIONARY_IDENTITY_UNAVAILABLE' USING ERRCODE = 'P0901';
  END IF;
  -- Fresh statement after lock acquisition: a concurrent mock start cannot be
  -- hidden by an earlier snapshot. Expired sessions cannot accept answers.
  IF EXISTS (SELECT 1 FROM exam_sessions WHERE actor_id = owner_id
    AND mode IN ('full_reading','mini_reading') AND status IN ('in_progress','paused')
    AND (deadline_at IS NULL OR deadline_at > statement_timestamp())) THEN
    RAISE EXCEPTION 'DICTIONARY_BLOCKED_DURING_MOCK' USING ERRCODE = 'P0903';
  END IF;
  RETURN owner_id;
END
$$;
REVOKE ALL ON FUNCTION dictionary_mock_active(),dictionary_assert_allowed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dictionary_mock_active(),dictionary_assert_allowed() TO reading_app,reading_author;

CREATE TABLE dict_lexical_cache (
  cache_key text PRIMARY KEY CHECK (cache_key ~ '^[a-f0-9]{64}$'),
  payload jsonb CHECK (payload IS NULL OR jsonb_typeof(payload) = 'object'),
  claim_id uuid,
  claimed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  CHECK ((claim_id IS NULL) = (claimed_at IS NULL))
);
CREATE TABLE dict_context_cache (LIKE dict_lexical_cache INCLUDING ALL);
CREATE TABLE dict_translation_cache (LIKE dict_lexical_cache INCLUDING ALL);

CREATE TABLE dictionary_words (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES actors(id),
  term text NOT NULL CHECK (char_length(term) BETWEEN 1 AND 2000),
  normalized text NOT NULL CHECK (char_length(normalized) BETWEEN 1 AND 2000),
  meaning_vi text NOT NULL DEFAULT '' CHECK (char_length(meaning_vi) <= 4000),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
  entry jsonb CHECK (entry IS NULL OR jsonb_typeof(entry) = 'object'),
  source jsonb CHECK (source IS NULL OR jsonb_typeof(source) = 'object'),
  saved_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NOT NULL DEFAULT now(),
  interval_days integer NOT NULL DEFAULT 0 CHECK (interval_days BETWEEN 0 AND 3650),
  repetitions integer NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  lapses integer NOT NULL DEFAULT 0 CHECK (lapses >= 0),
  ease numeric NOT NULL DEFAULT 2.5 CHECK (ease BETWEEN 1.3 AND 3),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  studied boolean NOT NULL DEFAULT false,
  UNIQUE (actor_id,normalized),
  UNIQUE (actor_id,id)
);
CREATE INDEX dictionary_words_due ON dictionary_words(actor_id,due_at,id);
CREATE INDEX dictionary_words_saved ON dictionary_words(actor_id,saved_at DESC,id DESC);

CREATE TABLE dictionary_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES actors(id),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_id,name),
  UNIQUE (actor_id,id)
);
CREATE TABLE dictionary_memberships (
  actor_id uuid NOT NULL REFERENCES actors(id),
  word_id uuid NOT NULL,
  collection_id uuid NOT NULL,
  PRIMARY KEY (word_id,collection_id),
  FOREIGN KEY (actor_id,word_id) REFERENCES dictionary_words(actor_id,id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id,collection_id) REFERENCES dictionary_collections(actor_id,id) ON DELETE CASCADE
);
CREATE INDEX dictionary_memberships_collection ON dictionary_memberships(actor_id,collection_id,word_id);

CREATE TABLE dictionary_highlights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES actors(id),
  term text NOT NULL CHECK (char_length(term) BETWEEN 1 AND 2000),
  color text NOT NULL DEFAULT 'yellow' CHECK (color IN ('yellow','green','blue','pink')),
  source jsonb NOT NULL CHECK (jsonb_typeof(source) = 'object' AND octet_length(source::text) <= 16000),
  word_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_id,term,source),
  FOREIGN KEY (actor_id,word_id) REFERENCES dictionary_words(actor_id,id) ON DELETE CASCADE
);
CREATE INDEX dictionary_highlights_owner ON dictionary_highlights(actor_id,created_at DESC,id DESC);

CREATE TABLE dictionary_review_log (
  actor_id uuid NOT NULL REFERENCES actors(id),
  word_id uuid NOT NULL,
  request_key text NOT NULL CHECK (char_length(request_key) BETWEEN 1 AND 128),
  payload_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id,request_key),
  FOREIGN KEY (actor_id,word_id) REFERENCES dictionary_words(actor_id,id) ON DELETE CASCADE
);
CREATE TABLE dictionary_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES actors(id),
  cache_key text NOT NULL CHECK (cache_key ~ '^[a-f0-9]{64}$'),
  provider text NOT NULL,
  model text NOT NULL,
  state text NOT NULL CHECK (state IN ('running','completed','failed','cache_hit')),
  input_tokens bigint CHECK (input_tokens >= 0),
  output_tokens bigint CHECK (output_tokens >= 0),
  reserved_tokens bigint NOT NULL DEFAULT 0 CHECK (reserved_tokens >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dictionary_usage_recent ON dictionary_usage(provider,created_at DESC);

-- The app role has no direct table access. The server's restricted author
-- connection may access only its actor's private rows. Neither role receives
-- any additional grant on answer keys or existing vocabulary/content tables.
DO $$
DECLARE target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['dictionary_words','dictionary_collections','dictionary_memberships',
    'dictionary_highlights','dictionary_review_log','dictionary_usage'] LOOP
    EXECUTE format('REVOKE ALL ON %I FROM PUBLIC,reading_app',target);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',target);
    EXECUTE format('CREATE POLICY dictionary_owner ON %I TO reading_author USING (actor_id = (SELECT reading.dictionary_assert_allowed())) WITH CHECK (actor_id = (SELECT reading.dictionary_assert_allowed()))',target);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON %I TO reading_author',target);
  END LOOP;
  FOREACH target IN ARRAY ARRAY['dict_lexical_cache','dict_context_cache','dict_translation_cache'] LOOP
    EXECUTE format('REVOKE ALL ON %I FROM PUBLIC,reading_app',target);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',target);
    EXECUTE format('CREATE POLICY dictionary_cache_access ON %I TO reading_author USING ((SELECT reading.dictionary_assert_allowed()) IS NOT NULL) WITH CHECK ((SELECT reading.dictionary_assert_allowed()) IS NOT NULL)',target);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON %I TO reading_author',target);
  END LOOP;
END
$$;

-- Minimal app-side cache RPC retained for dictionary-cache.ts compatibility.
-- Canonical keys include actor/source fingerprints for private context payloads.
CREATE FUNCTION dictionary_cache(operation text,kind text,key_value text,token uuid,
  data jsonb,provider_value text,model_value text,rate_limit integer) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,reading AS $$
DECLARE owner_id uuid; target text; row_value record; claimed boolean; usage_id uuid;
BEGIN
  owner_id := dictionary_assert_allowed();
  target := CASE kind WHEN 'lexical' THEN 'dict_lexical_cache'
    WHEN 'contextual' THEN 'dict_context_cache' WHEN 'translation' THEN 'dict_translation_cache' END;
  IF target IS NULL OR key_value IS NULL OR key_value !~ '^[a-f0-9]{64}$'
    OR operation IS NULL OR operation NOT IN ('get','claim','complete','fail') THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0922';
  END IF;
  IF operation='get' THEN
    EXECUTE format('SELECT payload,claim_id,claimed_at,expires_at FROM reading.%I WHERE cache_key=$1',target) INTO row_value USING key_value;
    IF row_value.payload IS NOT NULL AND (row_value.expires_at IS NULL OR row_value.expires_at>clock_timestamp()) THEN
      RETURN jsonb_build_object('status','ready','payload',row_value.payload);
    END IF;
    RETURN NULL;
  END IF;
  IF token IS NULL THEN RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0922'; END IF;
  IF operation='claim' THEN
    -- Match the explanation reservation mutex, but never consume paid budget.
    PERFORM pg_advisory_xact_lock(1842830771);
    IF (SELECT count(*) FROM dictionary_usage WHERE provider=provider_value
      AND state<>'cache_hit' AND created_at>clock_timestamp()-interval '1 minute') +
      (SELECT count(*) FROM ai_explanation_usage WHERE provider=provider_value
      AND state<>'cache_hit' AND created_at>clock_timestamp()-interval '1 minute')
      >= greatest(1,least(coalesce(rate_limit,5),120)) THEN
      RAISE EXCEPTION 'DICTIONARY_RATE_LIMITED' USING ERRCODE='P0929';
    END IF;
    EXECUTE format('INSERT INTO reading.%I(cache_key,claim_id,claimed_at,updated_at) VALUES($1,$2,clock_timestamp(),clock_timestamp())
      ON CONFLICT(cache_key) DO UPDATE SET claim_id=$2,claimed_at=clock_timestamp(),updated_at=clock_timestamp(),payload=NULL
      WHERE (%I.claim_id IS NULL OR %I.claimed_at<clock_timestamp()-interval ''20 seconds'')
        AND (%I.payload IS NULL OR %I.expires_at<=clock_timestamp()) RETURNING true',target,target,target,target,target)
      INTO claimed USING key_value,token;
    IF claimed IS DISTINCT FROM true THEN RETURN jsonb_build_object('status','busy'); END IF;
    INSERT INTO dictionary_usage(actor_id,cache_key,provider,model,state,reserved_tokens)
      VALUES(owner_id,key_value,provider_value,model_value,'running',8192);
    RETURN jsonb_build_object('status','claimed');
  END IF;
  IF operation='complete' AND (data IS NULL OR jsonb_typeof(data)<>'object' OR octet_length(data::text)>65536) THEN
    RAISE EXCEPTION 'INVALID_REQUEST' USING ERRCODE='P0922';
  END IF;
  EXECUTE format('UPDATE reading.%I SET payload=$3,claim_id=NULL,claimed_at=NULL,updated_at=clock_timestamp(),expires_at=clock_timestamp()+interval ''30 days''
    WHERE cache_key=$1 AND claim_id=$2 AND claimed_at>clock_timestamp()-interval ''20 seconds'' RETURNING true',target)
    INTO claimed USING key_value,token,CASE WHEN operation='complete' THEN data ELSE NULL END;
  IF claimed IS DISTINCT FROM true THEN RETURN jsonb_build_object('status','stale'); END IF;
  SELECT id INTO usage_id FROM dictionary_usage WHERE actor_id=owner_id AND cache_key=key_value AND state='running' ORDER BY created_at DESC LIMIT 1;
  UPDATE dictionary_usage SET state=CASE WHEN operation='complete' THEN 'completed' ELSE 'failed' END,reserved_tokens=0 WHERE id=usage_id;
  RETURN jsonb_build_object('status',CASE WHEN operation='complete' THEN 'ready' ELSE 'failed' END);
END
$$;
REVOKE ALL ON FUNCTION dictionary_cache(text,text,text,uuid,jsonb,text,text,integer) FROM PUBLIC;
-- Runtime routes use guarded author queries. Never give the app a raw
-- cache-key read/write capability independent of verified source extraction.
REVOKE ALL ON FUNCTION dictionary_cache(text,text,text,uuid,jsonb,text,text,integer) FROM reading_app;
GRANT EXECUTE ON FUNCTION dictionary_cache(text,text,text,uuid,jsonb,text,text,integer) TO reading_author;
RESET search_path;
