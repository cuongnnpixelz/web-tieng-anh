CREATE OR REPLACE FUNCTION reading.exam_blocks(items jsonb, version_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, reading AS $$
  SELECT coalesce(jsonb_agg(CASE item->>'kind'
    WHEN 'text' THEN jsonb_build_object('id', item->'id', 'kind', 'text', 'text', item->'text')
    WHEN 'table' THEN jsonb_build_object('id', item->'id', 'kind', 'table', 'caption', item->'caption',
      'headers', item->'headers', 'rows', item->'rows')
    WHEN 'blank' THEN jsonb_build_object('id', item->'id', 'kind', 'blank', 'questionId', item->'questionId')
      || CASE WHEN item ? 'inlineLabel' THEN jsonb_build_object('inlineLabel', item->'inlineLabel') ELSE '{}'::jsonb END
    WHEN 'image' THEN jsonb_build_object('id', item->'id', 'kind', 'image', 'mediaId', item->'mediaId',
      'alt', item->'alt', 'url', '/api/v1/media/' || (item->>'mediaId') || '?versionId=' || version_key)
    END ORDER BY ordinal), '[]') FROM jsonb_array_elements(items) WITH ORDINALITY AS b(item,ordinal)
  WHERE item->>'kind' IN ('text','table','blank','image');
$$;
