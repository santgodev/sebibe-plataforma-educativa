-- Allow 'joven' role in user_roles and link created platform accounts back to youth_course_registrations
ALTER TABLE public.user_roles
  DROP CONSTRAINT IF EXISTS user_roles_role_check;

ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_role_check
  CHECK (role IN ('administrador', 'profesor', 'alumno', 'joven'));

ALTER TABLE public.youth_course_registrations
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS institutional_email text;

CREATE INDEX IF NOT EXISTS youth_course_registrations_user_id_idx
  ON public.youth_course_registrations (user_id);
