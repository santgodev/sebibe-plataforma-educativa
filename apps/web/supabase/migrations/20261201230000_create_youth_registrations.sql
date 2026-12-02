-- Create dedicated table for church youth course registrations (separate from regular seminary students)
CREATE TABLE IF NOT EXISTS public.youth_course_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  document_id text NOT NULL,
  birth_date date NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  church text NOT NULL,
  city text NOT NULL,
  pastor_name text,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  course_title text NOT NULL,
  modality text NOT NULL DEFAULT 'virtual' CHECK (modality IN ('virtual', 'presencial')),
  notes text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'contacted', 'enrolled', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate registrations for the same document_id + course (using sentinel UUID when course_id IS NULL)
CREATE UNIQUE INDEX IF NOT EXISTS youth_course_registrations_doc_course_uniq
  ON public.youth_course_registrations (
    lower(trim(document_id)),
    COALESCE(course_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

-- Supporting indexes for admin listing, filtering, and FK lookups
CREATE INDEX IF NOT EXISTS youth_course_registrations_created_at_idx
  ON public.youth_course_registrations (created_at DESC);

CREATE INDEX IF NOT EXISTS youth_course_registrations_course_id_idx
  ON public.youth_course_registrations (course_id);

CREATE INDEX IF NOT EXISTS youth_course_registrations_status_idx
  ON public.youth_course_registrations (status);

-- Trigger for updated_at maintenance
DROP TRIGGER IF EXISTS update_youth_course_registrations_updated_at ON public.youth_course_registrations;
CREATE TRIGGER update_youth_course_registrations_updated_at
  BEFORE UPDATE ON public.youth_course_registrations
  FOR EACH ROW
  EXECUTE PROCEDURE public.update_modified_column();

-- Enable Row Level Security (no public/anon SELECT or write policies; public inserts go through Server Actions)
ALTER TABLE public.youth_course_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage youth course registrations" ON public.youth_course_registrations;
CREATE POLICY "Admins can manage youth course registrations"
  ON public.youth_course_registrations
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.id = (select auth.uid())
        AND ur.role IN ('admin', 'administrador')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.id = (select auth.uid())
        AND ur.role IN ('admin', 'administrador')
    )
  );
