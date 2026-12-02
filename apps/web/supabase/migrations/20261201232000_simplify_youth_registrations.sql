-- Simplify youth_course_registrations by removing course_id, course_title, modality, and notes
DROP INDEX IF EXISTS public.youth_course_registrations_doc_course_uniq;
DROP INDEX IF EXISTS public.youth_course_registrations_course_id_idx;

ALTER TABLE public.youth_course_registrations
  DROP COLUMN IF EXISTS course_id,
  DROP COLUMN IF EXISTS course_title,
  DROP COLUMN IF EXISTS modality,
  DROP COLUMN IF EXISTS notes;

-- Prevent duplicate registrations per document_id
CREATE UNIQUE INDEX IF NOT EXISTS youth_course_registrations_doc_uniq
  ON public.youth_course_registrations (lower(trim(document_id)));
