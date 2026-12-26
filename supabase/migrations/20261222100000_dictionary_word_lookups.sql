CREATE TABLE reading.dictionary_word_lookups (
  actor_id uuid NOT NULL REFERENCES reading.actors(id),
  normalized text NOT NULL CHECK (char_length(normalized) BETWEEN 1 AND 2000),
  term text NOT NULL CHECK (char_length(term) BETWEEN 1 AND 2000),
  entry jsonb CHECK (entry IS NULL OR jsonb_typeof(entry) = 'object'),
  provider text,
  model text,
  claim_id uuid,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, normalized),
  CHECK ((claim_id IS NULL) = (claimed_at IS NULL))
);

INSERT INTO reading.dictionary_word_lookups (
  actor_id,
  normalized,
  term,
  entry,
  provider,
  model,
  created_at,
  updated_at
)
SELECT DISTINCT ON (candidate.actor_id, candidate.normalized)
  candidate.actor_id,
  candidate.normalized,
  candidate.term,
  candidate.entry,
  candidate.provider,
  candidate.model,
  candidate.created_at,
  candidate.updated_at
FROM (
  SELECT
    u.actor_id,
    lower(btrim(regexp_replace(normalize(c.payload->>'term', NFC), '\s+', ' ', 'g'))) AS normalized,
    btrim(regexp_replace(normalize(c.payload->>'term', NFC), '\s+', ' ', 'g')) AS term,
    c.payload AS entry,
    u.provider,
    u.model,
    u.created_at,
    c.updated_at,
    u.id AS usage_id
  FROM (
    SELECT cache_key, payload, updated_at FROM reading.dict_lexical_cache
    UNION ALL
    SELECT cache_key, payload, updated_at FROM reading.dict_context_cache
  ) c
  JOIN reading.dictionary_usage u
    ON u.cache_key = c.cache_key
   AND u.state = 'completed'
  WHERE c.payload IS NOT NULL
    AND jsonb_typeof(c.payload) = 'object'
    AND nullif(btrim(c.payload->>'term'), '') IS NOT NULL
    AND nullif(btrim(c.payload->>'meaningVi'), '') IS NOT NULL
) candidate
WHERE char_length(candidate.normalized) BETWEEN 1 AND 2000
  AND candidate.term !~ '\s'
  AND candidate.term !~ '[.!?]$'
ORDER BY
  candidate.actor_id,
  candidate.normalized,
  candidate.created_at ASC,
  candidate.updated_at ASC,
  candidate.usage_id ASC
ON CONFLICT (actor_id, normalized) DO NOTHING;

REVOKE ALL ON reading.dictionary_word_lookups FROM PUBLIC, reading_app;
ALTER TABLE reading.dictionary_word_lookups ENABLE ROW LEVEL SECURITY;
CREATE POLICY dictionary_owner ON reading.dictionary_word_lookups TO reading_author
  USING (actor_id = (SELECT reading.dictionary_assert_allowed()))
  WITH CHECK (actor_id = (SELECT reading.dictionary_assert_allowed()));
GRANT SELECT, INSERT, UPDATE, DELETE ON reading.dictionary_word_lookups TO reading_author;
RESET search_path;
