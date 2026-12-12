SET search_path = reading, pg_catalog;

CREATE TABLE ai_explanations (
  cache_key text PRIMARY KEY CHECK (length(cache_key) = 64),
  version_id uuid NOT NULL,
  question_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('running','pending_review','needs_review','approved','failed')),
  draft jsonb,
  approved jsonb,
  issues text[] NOT NULL DEFAULT '{}',
  claim_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id)
);

CREATE TABLE ai_explanation_usage (
  id uuid PRIMARY KEY,
  cache_key text NOT NULL REFERENCES ai_explanations(cache_key),
  provider text NOT NULL,
  model text NOT NULL,
  state text NOT NULL CHECK (state IN ('running','completed','failed','cache_hit')),
  input_tokens integer,
  output_tokens integer,
  cached_tokens integer,
  reserved_cost numeric(20,9) NOT NULL DEFAULT 0,
  estimated_cost numeric(20,9),
  actual_cost numeric(20,9),
  retry_count integer NOT NULL DEFAULT 0,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_explanation_usage_recent ON ai_explanation_usage(created_at,provider);

CREATE TABLE ai_explanation_batches (
  id uuid PRIMARY KEY,
  targets jsonb NOT NULL,
  provider text NOT NULL,
  model text,
  sections jsonb,
  cursor integer NOT NULL DEFAULT 0,
  paused boolean NOT NULL DEFAULT false,
  claim_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON ai_explanations, ai_explanation_usage, ai_explanation_batches FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON ai_explanations, ai_explanation_usage, ai_explanation_batches TO reading_author;
RESET search_path;
