-- CR10.2 Hybrid Rendering: OCR overlay preservation and table/OCR evidence fields

ALTER TABLE reading.evidence_refs
  ADD COLUMN IF NOT EXISTS field text;

ALTER TABLE reading.evidence_refs
  DROP CONSTRAINT IF EXISTS evidence_refs_version_id_question_id_passage_id_block_key_s_key;

CREATE UNIQUE INDEX IF NOT EXISTS evidence_refs_version_id_question_id_passage_id_block_field_key
  ON reading.evidence_refs (
    version_id,
    question_id,
    passage_id,
    block_key,
    coalesce(field, ''),
    start_cp,
    end_cp
  );

CREATE OR REPLACE FUNCTION reading.exam_blocks(items jsonb, version_key uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'reading'
AS $function$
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
      || CASE WHEN item ? 'ocrOverlay' THEN jsonb_build_object('ocrOverlay', item->'ocrOverlay') ELSE '{}'::jsonb END
    END ORDER BY ordinal), '[]')
  FROM jsonb_array_elements(items) WITH ORDINALITY AS b(item, ordinal)
  WHERE item->>'kind' IN ('text', 'table', 'blank', 'image');
$function$;

CREATE OR REPLACE FUNCTION reading.content_links_valid(target uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'reading'
AS $function$
  SELECT EXISTS (SELECT 1 FROM questions WHERE version_id = target)
    AND NOT EXISTS (
      SELECT 1 FROM questions q WHERE q.version_id = target
        AND ((SELECT count(*) FROM answer_options o WHERE (o.version_id,o.question_id) = (q.version_id,q.id)) <> 4
          OR NOT EXISTS (SELECT 1 FROM answer_keys k WHERE (k.version_id,k.question_id) = (q.version_id,q.id))))
    AND NOT EXISTS (
      SELECT 1 FROM passages p CROSS JOIN LATERAL jsonb_array_elements(p.blocks) b
      WHERE p.version_id = target AND (
        (b->>'kind' = 'image' AND NOT EXISTS (
          SELECT 1 FROM passage_assets a WHERE (a.version_id,a.passage_id) = (p.version_id,p.id)
            AND a.block_key = b->>'id' AND a.asset_id::text = b->>'mediaId'))
        OR (b->>'kind' = 'blank' AND NOT EXISTS (
          SELECT 1 FROM questions q WHERE (q.version_id,q.group_id) = (p.version_id,p.group_id)
            AND q.part_no = 6 AND q.id::text = b->>'questionId'))))
    AND NOT EXISTS (
      SELECT 1 FROM evidence_refs e JOIN passages p ON (p.version_id,p.id) = (e.version_id,e.passage_id)
      WHERE e.version_id = target AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(p.blocks) b
        WHERE b->>'id' = e.block_key AND (
          (b->>'kind' = 'text' AND e.field IS NULL AND e.end_cp <= char_length(b->>'text'))
          OR (b->>'kind' = 'table' AND (
            (e.field = 'table:caption' AND (b->>'caption') IS NOT NULL AND e.end_cp <= char_length(b->>'caption'))
            OR (e.field ~ '^table:header:[0-9]+$'
              AND split_part(e.field, ':', 3)::int < jsonb_array_length(coalesce(b->'headers', '[]'::jsonb))
              AND e.end_cp <= char_length(b->'headers'->>(split_part(e.field, ':', 3)::int)))
            OR (e.field ~ '^table:[0-9]+:[0-9]+$'
              AND split_part(e.field, ':', 2)::int < jsonb_array_length(coalesce(b->'rows', '[]'::jsonb))
              AND split_part(e.field, ':', 3)::int < jsonb_array_length(coalesce(b->'rows'->(split_part(e.field, ':', 2)::int), '[]'::jsonb))
              AND e.end_cp <= char_length(b->'rows'->(split_part(e.field, ':', 2)::int)->>(split_part(e.field, ':', 3)::int)))
          ))
          OR (b->>'kind' = 'image' AND e.field ~ '^ocr:[A-Za-z0-9][A-Za-z0-9_-]{0,63}$' AND EXISTS (
            SELECT 1 FROM jsonb_array_elements(coalesce(b->'ocrOverlay'->'spans', '[]'::jsonb)) s
            WHERE s->>'id' = substr(e.field, 5) AND e.end_cp <= char_length(s->>'text')
          ))
        )));
$function$;

CREATE OR REPLACE FUNCTION reading.exam_question_explanation(version_key uuid, question_key uuid, chosen_option smallint, correct_option smallint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'reading'
AS $function$
  SELECT jsonb_build_object(
    'questionId', q.id,
    'correctOption', correct_option,
    'selectedOption', chosen_option,
    'state', CASE WHEN chosen_option = correct_option THEN 'correct' ELSE 'incorrect' END,
    'explanation', x.explanation,
    'grammar', x.grammar,
    'translationVi', x.translation_vi,
    'explanationTranslationVi', x.explanation_translation_vi,
    'optionExplanations', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'ordinal', o.option_no,
          'text', o.explanation,
          'translationVi', o.translation_vi
        ) ORDER BY o.option_no
      )
      FROM option_explanations o
      WHERE (o.version_id, o.question_id) = (q.version_id, q.id)
    ), '[]'),
    'evidence', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'versionId', e.version_id,
          'passageId', e.passage_id,
          'blockId', e.block_key,
          'start', e.start_cp,
          'end', e.end_cp,
          'needsReview', e.needs_review
        ) || CASE WHEN e.field IS NOT NULL THEN jsonb_build_object('field', e.field) ELSE '{}'::jsonb END
        ORDER BY e.passage_id, e.block_key, e.field NULLS FIRST, e.start_cp, e.id
      )
      FROM evidence_refs e
      WHERE (e.version_id, e.question_id) = (q.version_id, q.id)
    ), '[]'),
    'vocabulary', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', w.id,
          'term', w.term,
          'meaningVi', w.meaning_vi,
          'partOfSpeech', w.part_of_speech,
          'example', w.example,
          'context', w.context
        ) ORDER BY w.term
      )
      FROM vocabulary_entries w
      WHERE (w.version_id, w.question_id) = (q.version_id, q.id)
    ), '[]')
  )
  FROM questions q
  LEFT JOIN question_explanations x ON (x.version_id, x.question_id) = (q.version_id, q.id)
  WHERE q.version_id = version_key AND q.id = question_key
$function$;

CREATE OR REPLACE FUNCTION reading.exam_review_window(session_key uuid, position_value smallint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'reading'
AS $function$
  WITH allowed AS (
    SELECT r.version_id,r.session_id,q.group_id,exam_content_window(session_key,position_value) AS content
    FROM exam_results r JOIN exam_sessions s ON s.id=r.session_id AND s.status='completed'
    JOIN session_questions m ON m.session_id=r.session_id AND m.position=position_value
    JOIN questions q ON (q.version_id,q.id)=(m.version_id,m.question_id)
    WHERE r.session_id=session_key AND r.actor_id=exam_actor()
  )
  SELECT jsonb_build_object('resultId',a.session_id,'content',a.content,
    'items',(SELECT jsonb_agg(jsonb_build_object('questionId',q.id,'correctOption',k.correct_option,
      'selectedOption',d.option_no,'state',d.state,'explanation',x.explanation,'grammar',x.grammar,
      'translationVi',x.translation_vi,'explanationTranslationVi',x.explanation_translation_vi,
      'optionExplanations',coalesce((SELECT jsonb_agg(jsonb_build_object('ordinal',o.option_no,
        'text',o.explanation,'translationVi',o.translation_vi) ORDER BY o.option_no)
        FROM option_explanations o WHERE (o.version_id,o.question_id)=(q.version_id,q.id)),'[]'),
      'evidence',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'versionId',e.version_id,
        'passageId',e.passage_id,'blockId',e.block_key,'start',e.start_cp,'end',e.end_cp,'needsReview',e.needs_review)
        || CASE WHEN e.field IS NOT NULL THEN jsonb_build_object('field', e.field) ELSE '{}'::jsonb END
        ORDER BY e.passage_id,e.block_key,e.field NULLS FIRST,e.start_cp,e.id)
        FROM evidence_refs e WHERE (e.version_id,e.question_id)=(q.version_id,q.id)),'[]'),
      'vocabulary',coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'term',w.term,'meaningVi',w.meaning_vi,
        'partOfSpeech',w.part_of_speech,'example',w.example,'context',w.context) ORDER BY w.term)
        FROM vocabulary_entries w WHERE (w.version_id,w.question_id)=(q.version_id,q.id)),'[]')
      ) ORDER BY (entry->>'position')::smallint)
      FROM jsonb_array_elements(a.content->'questions') entry
      JOIN questions q ON q.version_id=a.version_id AND q.id=(entry->>'id')::uuid
      JOIN question_results d ON (d.session_id,d.version_id,d.question_id)=(a.session_id,q.version_id,q.id)
      JOIN answer_keys k ON (k.version_id,k.question_id)=(q.version_id,q.id)
      LEFT JOIN question_explanations x ON (x.version_id,x.question_id)=(q.version_id,q.id)),
    'passageTranslations',coalesce((SELECT jsonb_agg(jsonb_build_object('passageId',p.id,'blocks',x.blocks)
      ORDER BY p.ordinal) FROM passages p JOIN passage_translations x
      ON (x.version_id,x.passage_id)=(p.version_id,p.id)
      WHERE (p.version_id,p.group_id)=(a.version_id,a.group_id)),'[]'),
    'nextCursor',(SELECT min(position)::text FROM session_questions WHERE session_id=a.session_id
      AND position>(SELECT max((entry->>'position')::smallint) FROM jsonb_array_elements(a.content->'questions') entry)))
  FROM allowed a
$function$;
