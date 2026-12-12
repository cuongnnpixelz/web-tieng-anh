SET search_path = reading, pg_catalog;

DO $$
DECLARE
  constraint_name text;
BEGIN
  SELECT conname INTO constraint_name
  FROM pg_constraint
  WHERE conrelid = 'reading.passages'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%advertisement%';
  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE reading.passages DROP CONSTRAINT %I', constraint_name);
  END IF;
END
$$;

ALTER TABLE reading.passages
  ADD CONSTRAINT passages_kind_check
  CHECK (kind IN (
    'text', 'email', 'notice', 'advertisement', 'article', 'schedule', 'form',
    'letter', 'memo', 'chat', 'receipt', 'webpage'
  ));

CREATE OR REPLACE FUNCTION reading.exam_blocks(items jsonb, version_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, reading AS $$
  SELECT coalesce(jsonb_agg(CASE item->>'kind'
    WHEN 'text' THEN
      jsonb_build_object('id', item->'id', 'kind', 'text', 'text', item->'text')
      || CASE WHEN item ? 'role' THEN jsonb_build_object('role', item->'role') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'align' THEN jsonb_build_object('align', item->'align') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'bold' THEN jsonb_build_object('bold', item->'bold') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'italic' THEN jsonb_build_object('italic', item->'italic') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'underline' THEN jsonb_build_object('underline', item->'underline') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'dividerBefore' THEN jsonb_build_object('dividerBefore', item->'dividerBefore') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'spans' THEN jsonb_build_object('spans', item->'spans') ELSE '{}'::jsonb END
    WHEN 'table' THEN
      jsonb_build_object('id', item->'id', 'kind', 'table', 'caption', item->'caption',
        'headers', item->'headers', 'rows', item->'rows')
      || CASE WHEN item ? 'hideHeaders' THEN jsonb_build_object('hideHeaders', item->'hideHeaders') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'variant' THEN jsonb_build_object('variant', item->'variant') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'columnAlign' THEN jsonb_build_object('columnAlign', item->'columnAlign') ELSE '{}'::jsonb END
      || CASE WHEN item ? 'dividerBefore' THEN jsonb_build_object('dividerBefore', item->'dividerBefore') ELSE '{}'::jsonb END
    WHEN 'blank' THEN
      jsonb_build_object('id', item->'id', 'kind', 'blank', 'questionId', item->'questionId')
      || CASE WHEN item ? 'inlineLabel' THEN jsonb_build_object('inlineLabel', item->'inlineLabel') ELSE '{}'::jsonb END
    WHEN 'image' THEN
      jsonb_build_object('id', item->'id', 'kind', 'image', 'mediaId', item->'mediaId',
        'alt', item->'alt', 'url', '/api/v1/media/' || (item->>'mediaId') || '?versionId=' || version_key)
    END ORDER BY ordinal), '[]')
  FROM jsonb_array_elements(items) WITH ORDINALITY AS b(item, ordinal)
  WHERE item->>'kind' IN ('text', 'table', 'blank', 'image');
$$;

REVOKE ALL ON FUNCTION reading.exam_blocks(jsonb, uuid) FROM PUBLIC;
RESET search_path;
