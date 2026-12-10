-- TASK 05R · PostgreSQL 15+ design draft. Do not run as a production migration.
-- Access roles, transactional commands, RLS claims and cleanup jobs belong to 06R–12R.
CREATE SCHEMA reading;
REVOKE ALL ON SCHEMA reading FROM PUBLIC;
SET search_path = reading, pg_catalog;

CREATE TYPE actor_kind AS ENUM ('learner', 'administrator', 'guest');
CREATE TYPE version_status AS ENUM ('draft', 'validating', 'ready', 'published', 'archived');
CREATE TYPE exam_mode AS ENUM ('full_reading', 'practice', 'mini_reading', 'wrong_retry');
CREATE TYPE session_status AS ENUM ('in_progress', 'paused', 'locked', 'completed');
CREATE TYPE score_state AS ENUM ('correct', 'incorrect', 'unanswered');

CREATE TABLE actors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind actor_kind NOT NULL,
  auth_user_id uuid UNIQUE,
  guest_token_hash bytea UNIQUE,
  expires_at timestamptz,
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'guest' AND auth_user_id IS NULL AND guest_token_hash IS NOT NULL AND expires_at IS NOT NULL)
      OR (kind <> 'guest' AND auth_user_id IS NOT NULL AND guest_token_hash IS NULL AND expires_at IS NULL))
);
CREATE TABLE profiles (
  actor_id uuid PRIMARY KEY REFERENCES actors(id),
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  locale text NOT NULL DEFAULT 'vi',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(settings) = 'object'),
  reading_goal smallint CHECK (reading_goal BETWEEN 5 AND 495 AND reading_goal % 5 = 0)
);

CREATE TABLE test_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT ''
);
CREATE TABLE tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL REFERENCES test_collections(id),
  slug text NOT NULL UNIQUE,
  archived_at timestamptz
);
CREATE TABLE test_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES tests(id),
  version_no integer NOT NULL CHECK (version_no >= 1),
  revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  title text NOT NULL,
  status version_status NOT NULL DEFAULT 'draft',
  kind text NOT NULL CHECK (kind IN ('full_reading', 'practice_set')),
  access_tier text NOT NULL DEFAULT 'account' CHECK (access_tier IN ('public', 'account')),
  is_demo boolean NOT NULL DEFAULT false,
  supersedes_id uuid,
  published_at timestamptz,
  UNIQUE (test_id, version_no),
  UNIQUE (test_id, id),
  FOREIGN KEY (test_id, supersedes_id) REFERENCES test_versions(test_id, id),
  CHECK (supersedes_id IS NULL OR supersedes_id <> id),
  CHECK ((status IN ('published', 'archived')) = (published_at IS NOT NULL))
);
CREATE UNIQUE INDEX test_one_published ON test_versions(test_id) WHERE status = 'published';
CREATE INDEX library_published ON test_versions(published_at DESC, id DESC) WHERE status = 'published';

CREATE TABLE sections (
  version_id uuid REFERENCES test_versions(id),
  code text CHECK (code IN ('reading', 'listening')),
  ordinal smallint NOT NULL CHECK (ordinal >= 1),
  PRIMARY KEY (version_id, code),
  UNIQUE (version_id, ordinal)
);
CREATE TABLE parts (
  version_id uuid,
  part_no smallint CHECK (part_no BETWEEN 1 AND 7),
  section_code text NOT NULL,
  title text NOT NULL,
  PRIMARY KEY (version_id, part_no),
  FOREIGN KEY (version_id, section_code) REFERENCES sections(version_id, code),
  CHECK ((part_no >= 5 AND section_code = 'reading') OR (part_no < 5 AND section_code = 'listening'))
);
CREATE TABLE question_groups (
  version_id uuid,
  id uuid DEFAULT gen_random_uuid(),
  part_no smallint NOT NULL,
  ordinal smallint NOT NULL CHECK (ordinal >= 1),
  PRIMARY KEY (version_id, id),
  UNIQUE (version_id, part_no, ordinal),
  UNIQUE (version_id, part_no, id),
  FOREIGN KEY (version_id, part_no) REFERENCES parts(version_id, part_no)
);
CREATE TABLE media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_key text NOT NULL UNIQUE,
  media_kind text NOT NULL CHECK (media_kind = 'image'),
  content_type text NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 5242880),
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  scan_state text NOT NULL DEFAULT 'pending' CHECK (scan_state IN ('pending', 'accepted', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE version_assets (
  version_id uuid REFERENCES test_versions(id),
  asset_id uuid REFERENCES media_assets(id),
  PRIMARY KEY (version_id, asset_id)
);
CREATE INDEX version_assets_reverse ON version_assets(asset_id);
CREATE TABLE passages (
  version_id uuid,
  id uuid DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL,
  ordinal smallint NOT NULL CHECK (ordinal BETWEEN 1 AND 3),
  kind text NOT NULL CHECK (kind IN ('text', 'email', 'notice', 'advertisement', 'article', 'schedule', 'form')),
  title text NOT NULL,
  blocks jsonb NOT NULL CHECK (jsonb_typeof(blocks) = 'array' AND jsonb_array_length(blocks) > 0),
  PRIMARY KEY (version_id, id),
  UNIQUE (version_id, group_id, ordinal),
  UNIQUE (version_id, group_id, id),
  FOREIGN KEY (version_id, group_id) REFERENCES question_groups(version_id, id)
);
CREATE TABLE questions (
  version_id uuid,
  id uuid DEFAULT gen_random_uuid(),
  part_no smallint NOT NULL,
  group_id uuid,
  ordinal smallint NOT NULL CHECK (ordinal >= 1),
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 2000),
  PRIMARY KEY (version_id, id),
  UNIQUE (version_id, ordinal),
  UNIQUE (version_id, group_id, id),
  FOREIGN KEY (version_id, part_no) REFERENCES parts(version_id, part_no),
  FOREIGN KEY (version_id, part_no, group_id) REFERENCES question_groups(version_id, part_no, id),
  CHECK ((part_no = 5 AND group_id IS NULL) OR (part_no IN (6, 7) AND group_id IS NOT NULL) OR part_no < 5)
);
CREATE UNIQUE INDEX questions_part_order ON questions(version_id, part_no, ordinal);
CREATE TABLE answer_options (
  version_id uuid,
  question_id uuid,
  ordinal smallint CHECK (ordinal BETWEEN 1 AND 4),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1200),
  PRIMARY KEY (version_id, question_id, ordinal),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id)
);
CREATE TABLE answer_keys (
  version_id uuid,
  question_id uuid,
  correct_option smallint NOT NULL,
  PRIMARY KEY (version_id, question_id),
  FOREIGN KEY (version_id, question_id, correct_option) REFERENCES answer_options(version_id, question_id, ordinal)
);
CREATE TABLE question_explanations (
  version_id uuid,
  question_id uuid,
  explanation text,
  grammar text,
  translation_vi text,
  PRIMARY KEY (version_id, question_id),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id)
);
CREATE TABLE option_explanations (
  version_id uuid,
  question_id uuid,
  option_no smallint,
  explanation text NOT NULL,
  PRIMARY KEY (version_id, question_id, option_no),
  FOREIGN KEY (version_id, question_id, option_no) REFERENCES answer_options(version_id, question_id, ordinal)
);
CREATE TABLE passage_translations (
  version_id uuid,
  passage_id uuid,
  blocks jsonb NOT NULL CHECK (jsonb_typeof(blocks) = 'array'),
  PRIMARY KEY (version_id, passage_id),
  FOREIGN KEY (version_id, passage_id) REFERENCES passages(version_id, id)
);
CREATE TABLE evidence_refs (
  version_id uuid,
  id uuid DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL,
  group_id uuid NOT NULL,
  passage_id uuid NOT NULL,
  block_key text NOT NULL,
  start_cp integer NOT NULL CHECK (start_cp >= 0),
  end_cp integer NOT NULL CHECK (end_cp > start_cp),
  PRIMARY KEY (version_id, id),
  FOREIGN KEY (version_id, group_id, question_id) REFERENCES questions(version_id, group_id, id),
  FOREIGN KEY (version_id, group_id, passage_id) REFERENCES passages(version_id, group_id, id),
  UNIQUE (version_id, question_id, passage_id, block_key, start_cp, end_cp)
);
CREATE TABLE vocabulary_entries (
  version_id uuid,
  id uuid DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL,
  term text NOT NULL,
  meaning_vi text,
  PRIMARY KEY (version_id, id),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id),
  UNIQUE (version_id, question_id, term)
);
CREATE TABLE mini_presets (
  version_id uuid REFERENCES test_versions(id),
  id uuid DEFAULT gen_random_uuid(),
  label text NOT NULL,
  duration_minutes smallint NOT NULL CHECK (duration_minutes BETWEEN 1 AND 75),
  PRIMARY KEY (version_id, id)
);
CREATE TABLE mini_preset_questions (
  version_id uuid,
  preset_id uuid,
  question_id uuid,
  PRIMARY KEY (version_id, preset_id, question_id),
  FOREIGN KEY (version_id, preset_id) REFERENCES mini_presets(version_id, id),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id)
);

CREATE TABLE conversion_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid REFERENCES tests(id),
  collection_id uuid REFERENCES test_collections(id),
  label text NOT NULL,
  CHECK (num_nonnulls(test_id, collection_id) <= 1)
);
CREATE UNIQUE INDEX conversion_scope ON conversion_tables(test_id, collection_id) NULLS NOT DISTINCT;
CREATE TABLE conversion_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id uuid NOT NULL REFERENCES conversion_tables(id),
  version_no integer NOT NULL CHECK (version_no >= 1),
  source_note text NOT NULL CHECK (char_length(source_note) > 0),
  approved_at timestamptz,
  retired_at timestamptz,
  UNIQUE (table_id, version_no),
  CHECK (retired_at IS NULL OR (approved_at IS NOT NULL AND retired_at >= approved_at))
);
CREATE UNIQUE INDEX conversion_one_active ON conversion_versions(table_id) WHERE approved_at IS NOT NULL AND retired_at IS NULL;
CREATE TABLE conversion_points (
  conversion_version_id uuid REFERENCES conversion_versions(id),
  raw smallint CHECK (raw BETWEEN 0 AND 100),
  scaled smallint NOT NULL CHECK (scaled BETWEEN 5 AND 495 AND scaled % 5 = 0),
  PRIMARY KEY (conversion_version_id, raw)
);

CREATE TABLE exam_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES actors(id),
  version_id uuid NOT NULL REFERENCES test_versions(id),
  mode exam_mode NOT NULL,
  status session_status NOT NULL DEFAULT 'in_progress',
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  preset_id uuid,
  source_result_id uuid,
  cursor_position smallint CHECK (cursor_position >= 1),
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz,
  locked_at timestamptz,
  active_segment_started_at timestamptz,
  accrued_active_ms bigint NOT NULL DEFAULT 0 CHECK (accrued_active_ms >= 0),
  UNIQUE (id, version_id),
  UNIQUE (id, actor_id, version_id),
  FOREIGN KEY (version_id, preset_id) REFERENCES mini_presets(version_id, id),
  CHECK ((mode = 'mini_reading') = (preset_id IS NOT NULL)),
  CHECK ((mode = 'wrong_retry') = (source_result_id IS NOT NULL)),
  CHECK (mode NOT IN ('full_reading','mini_reading') OR deadline_at IS NOT NULL),
  CHECK (mode <> 'full_reading' OR deadline_at = started_at + interval '75 minutes'),
  CHECK (mode <> 'wrong_retry' OR deadline_at IS NULL),
  CHECK (deadline_at IS NULL OR deadline_at > started_at),
  CHECK (status <> 'paused' OR deadline_at IS NULL),
  CHECK ((status IN ('locked', 'completed')) = (locked_at IS NOT NULL))
);
CREATE INDEX exam_history ON exam_sessions(actor_id, started_at DESC, id DESC);
CREATE INDEX exam_due ON exam_sessions(deadline_at, id) WHERE status = 'in_progress' AND deadline_at IS NOT NULL;
CREATE TABLE session_questions (
  session_id uuid,
  question_id uuid,
  version_id uuid NOT NULL,
  position smallint NOT NULL CHECK (position >= 1),
  PRIMARY KEY (session_id, question_id),
  UNIQUE (session_id, position),
  UNIQUE (session_id, version_id, question_id),
  FOREIGN KEY (session_id, version_id) REFERENCES exam_sessions(id, version_id),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id)
);
ALTER TABLE exam_sessions ADD FOREIGN KEY (id, cursor_position)
  REFERENCES session_questions(session_id, position) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE user_answers (
  session_id uuid,
  question_id uuid,
  version_id uuid NOT NULL,
  option_no smallint NOT NULL,
  accepted_at timestamptz NOT NULL,
  PRIMARY KEY (session_id, question_id),
  FOREIGN KEY (session_id, version_id, question_id) REFERENCES session_questions(session_id, version_id, question_id),
  FOREIGN KEY (version_id, question_id, option_no) REFERENCES answer_options(version_id, question_id, ordinal)
);
CREATE TABLE question_flags (
  session_id uuid,
  question_id uuid,
  PRIMARY KEY (session_id, question_id),
  FOREIGN KEY (session_id, question_id) REFERENCES session_questions(session_id, question_id)
);
CREATE TABLE exam_submissions (
  session_id uuid PRIMARY KEY REFERENCES exam_sessions(id),
  revision bigint NOT NULL CHECK (revision >= 0),
  cause text NOT NULL CHECK (cause IN ('manual', 'deadline')),
  locked_at timestamptz NOT NULL,
  conversion_version_id uuid REFERENCES conversion_versions(id),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  processed_at timestamptz
);
CREATE INDEX scoring_due ON exam_submissions(next_attempt_at, session_id) WHERE processed_at IS NULL;
CREATE TABLE exam_results (
  session_id uuid PRIMARY KEY REFERENCES exam_submissions(session_id),
  actor_id uuid NOT NULL,
  version_id uuid NOT NULL,
  total smallint NOT NULL CHECK (total >= 1),
  correct smallint NOT NULL CHECK (correct >= 0),
  incorrect smallint NOT NULL CHECK (incorrect >= 0),
  unanswered smallint NOT NULL CHECK (unanswered >= 0),
  duration_ms bigint NOT NULL CHECK (duration_ms >= 0),
  estimated_reading smallint CHECK (estimated_reading BETWEEN 5 AND 495 AND estimated_reading % 5 = 0),
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, actor_id, version_id),
  UNIQUE (session_id, version_id),
  FOREIGN KEY (session_id, actor_id, version_id) REFERENCES exam_sessions(id, actor_id, version_id),
  CHECK (total = correct + incorrect + unanswered)
);
ALTER TABLE exam_sessions ADD FOREIGN KEY (source_result_id, actor_id, version_id)
  REFERENCES exam_results(session_id, actor_id, version_id);
CREATE INDEX result_history ON exam_results(actor_id, completed_at DESC, session_id DESC);
CREATE TABLE part_results (
  session_id uuid REFERENCES exam_results(session_id),
  part_no smallint CHECK (part_no BETWEEN 1 AND 7),
  correct smallint NOT NULL CHECK (correct >= 0),
  incorrect smallint NOT NULL CHECK (incorrect >= 0),
  unanswered smallint NOT NULL CHECK (unanswered >= 0),
  PRIMARY KEY (session_id, part_no)
);
CREATE TABLE question_results (
  session_id uuid REFERENCES exam_results(session_id),
  question_id uuid,
  version_id uuid NOT NULL,
  option_no smallint,
  state score_state NOT NULL,
  PRIMARY KEY (session_id, question_id),
  FOREIGN KEY (session_id, version_id, question_id) REFERENCES session_questions(session_id, version_id, question_id),
  FOREIGN KEY (version_id, question_id, option_no) REFERENCES answer_options(version_id, question_id, ordinal),
  CHECK ((state = 'unanswered') = (option_no IS NULL))
);

CREATE TABLE wrong_answer_records (
  actor_id uuid REFERENCES actors(id),
  version_id uuid,
  question_id uuid,
  last_result_id uuid NOT NULL,
  occurrence_count integer NOT NULL DEFAULT 1 CHECK (occurrence_count >= 1),
  mastered_at timestamptz,
  PRIMARY KEY (actor_id, version_id, question_id),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id),
  FOREIGN KEY (last_result_id, actor_id, version_id) REFERENCES exam_results(session_id, actor_id, version_id)
);
CREATE TABLE saved_questions (
  actor_id uuid REFERENCES actors(id),
  version_id uuid,
  question_id uuid,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, version_id, question_id),
  FOREIGN KEY (version_id, question_id) REFERENCES questions(version_id, id)
);
CREATE TABLE user_vocabulary (
  actor_id uuid REFERENCES actors(id),
  version_id uuid,
  entry_id uuid,
  note text CHECK (char_length(note) <= 2000),
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, version_id, entry_id),
  FOREIGN KEY (version_id, entry_id) REFERENCES vocabulary_entries(version_id, id)
);
CREATE TABLE question_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES actors(id),
  session_id uuid NOT NULL,
  version_id uuid NOT NULL,
  question_id uuid NOT NULL,
  category text NOT NULL CHECK (category IN ('question', 'passage', 'answer', 'translation', 'media', 'other')),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 2000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'rejected')),
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (session_id, actor_id, version_id) REFERENCES exam_results(session_id, actor_id, version_id),
  FOREIGN KEY (session_id, version_id, question_id) REFERENCES session_questions(session_id, version_id, question_id)
);
CREATE INDEX report_queue ON question_reports(status, created_at, id);

CREATE TABLE import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES actors(id),
  source_format text NOT NULL CHECK (source_format IN ('xlsx', 'json')),
  source_sha256 text NOT NULL CHECK (source_sha256 ~ '^[a-f0-9]{64}$'),
  package_fingerprint text CHECK (package_fingerprint ~ '^[a-f0-9]{64}$'),
  object_key text NOT NULL,
  normalized_object_key text,
  target_test_id uuid NOT NULL REFERENCES tests(id),
  base_version_id uuid,
  base_revision integer CHECK (base_revision >= 1),
  draft_version_id uuid,
  status text NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded','parsing','invalid','preview_ready','draft_saved','canceled','failed')),
  lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (target_test_id, base_version_id) REFERENCES test_versions(test_id, id),
  FOREIGN KEY (target_test_id, draft_version_id) REFERENCES test_versions(test_id, id),
  CHECK ((base_version_id IS NULL) = (base_revision IS NULL)),
  CHECK (status <> 'draft_saved' OR (draft_version_id IS NOT NULL AND package_fingerprint IS NOT NULL))
);
CREATE UNIQUE INDEX import_saved_fingerprint ON import_jobs(target_test_id, package_fingerprint) WHERE status='draft_saved';
CREATE INDEX import_work ON import_jobs(status, created_at, id);
CREATE TABLE import_issues (
  job_id uuid REFERENCES import_jobs(id) ON DELETE CASCADE,
  ordinal integer CHECK (ordinal > 0),
  severity text NOT NULL CHECK (severity IN ('error','warning')),
  code text NOT NULL,
  worksheet text,
  row_no integer CHECK (row_no >= 1),
  field_path text NOT NULL,
  message text NOT NULL,
  PRIMARY KEY (job_id, ordinal)
);
CREATE TABLE validation_reports (
  version_id uuid REFERENCES test_versions(id),
  revision integer CHECK (revision >= 1),
  error_count integer NOT NULL CHECK (error_count >= 0),
  warning_count integer NOT NULL CHECK (warning_count >= 0),
  checked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (version_id, revision)
);
CREATE TABLE validation_issues (
  version_id uuid,
  revision integer,
  ordinal integer CHECK (ordinal > 0),
  severity text NOT NULL CHECK (severity IN ('error','warning')),
  code text NOT NULL,
  field_path text NOT NULL,
  message text NOT NULL,
  PRIMARY KEY (version_id, revision, ordinal),
  FOREIGN KEY (version_id, revision) REFERENCES validation_reports(version_id, revision) ON DELETE CASCADE
);
CREATE TABLE publishing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL,
  validated_revision integer NOT NULL,
  actor_id uuid NOT NULL REFERENCES actors(id),
  action text NOT NULL CHECK (action IN ('publish','archive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (version_id, validated_revision) REFERENCES validation_reports(version_id, revision)
);
CREATE INDEX publishing_events_version ON publishing_events(version_id, created_at DESC);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES actors(id),
  action text NOT NULL,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  request_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_target ON audit_events(target_type, target_id, created_at DESC);
CREATE TABLE idempotency_records (
  actor_id uuid REFERENCES actors(id),
  operation text,
  request_key text CHECK (char_length(request_key) BETWEEN 1 AND 128),
  request_hash bytea NOT NULL,
  response_status smallint NOT NULL CHECK (response_status BETWEEN 200 AND 499),
  response_ref uuid,
  result_meta jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(result_meta) = 'object'),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (actor_id, operation, request_key)
);
CREATE INDEX idempotency_expiry ON idempotency_records(expires_at);

-- Default: no direct end-user read/write path. Explicit access grants are a later task.
REVOKE ALL ON ALL TABLES IN SCHEMA reading FROM PUBLIC;
RESET search_path;
