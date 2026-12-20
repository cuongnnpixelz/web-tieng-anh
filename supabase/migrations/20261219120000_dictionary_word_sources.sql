CREATE TABLE reading.dictionary_word_sources (
  actor_id uuid NOT NULL,
  word_id uuid NOT NULL,
  test_id uuid NOT NULL REFERENCES reading.tests(id) ON DELETE CASCADE,
  part smallint NOT NULL CHECK (part BETWEEN 1 AND 7),
  test_title text NOT NULL,
  PRIMARY KEY (actor_id, word_id, test_id, part),
  FOREIGN KEY (actor_id, word_id)
    REFERENCES reading.dictionary_words(actor_id, id) ON DELETE CASCADE
);

CREATE INDEX dictionary_word_sources_by_test
  ON reading.dictionary_word_sources(actor_id, test_id, part, word_id);

INSERT INTO reading.dictionary_word_sources (actor_id, word_id, test_id, part, test_title)
SELECT w.actor_id, w.id, v.test_id, (w.source->>'part')::smallint, v.title
FROM reading.dictionary_words w
JOIN reading.test_versions v ON v.id::text = w.source->>'versionId'
WHERE w.source->>'part' IN ('1', '2', '3', '4', '5', '6', '7')
ON CONFLICT DO NOTHING;

REVOKE ALL ON reading.dictionary_word_sources FROM PUBLIC, reading_app;
ALTER TABLE reading.dictionary_word_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY dictionary_owner ON reading.dictionary_word_sources TO reading_author
  USING (actor_id = (SELECT reading.dictionary_assert_allowed()))
  WITH CHECK (actor_id = (SELECT reading.dictionary_assert_allowed()));
GRANT SELECT, INSERT, UPDATE, DELETE ON reading.dictionary_word_sources TO reading_author;
