SET search_path = reading, pg_catalog;

CREATE TABLE ai_passage_translations (
  cache_key text PRIMARY KEY CHECK (length(cache_key) = 64),
  version_id uuid NOT NULL,
  passage_id uuid NOT NULL,
  translation_vi text NOT NULL,
  provider text,
  model text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (version_id, passage_id) REFERENCES passages(version_id, id)
);

CREATE INDEX ai_passage_translations_passage_idx
  ON ai_passage_translations(version_id, passage_id);

REVOKE ALL ON ai_passage_translations FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON ai_passage_translations TO reading_author;
RESET search_path;
