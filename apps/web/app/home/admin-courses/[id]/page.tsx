import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { Presentation } from 'lucide-react';

import { getSupabaseServerClient } from '@kit/supabase/server-client';
import { Button } from '@kit/ui/button';
import { PageBody, PageHeader } from '@kit/ui/page';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@kit/ui/tabs';

import { CourseBuilder } from './_components/course-builder';
import { CoursePublishToggle } from './_components/course-publish-toggle';
import { CourseSettingsForm } from './_components/course-settings-form';
import { CourseEnrollmentsForm } from './_components/course-enrollments-form';
import { CourseGradesView } from './_components/course-grades-view';
import { getSupabaseServerAdminClient } from '@kit/supabase/server-admin-client';
import { calculateSemester } from '~/home/admin-users/_lib/student-utils';
import { requireUserInServerComponent } from '~/lib/server/require-user-in-server-component';

export const metadata = {
  title: 'Editar Materia',
};

interface EditCoursePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditCoursePage({ params }: EditCoursePageProps) {
  const user = await requireUserInServerComponent();
  const { id } = await params;
  const client = getSupabaseServerClient();
  const adminClient = getSupabaseServerAdminClient();

  // Verify role
  const { data: roleData } = await adminClient
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const role = roleData?.role;
  const isAdmin = role === 'administrador' || role === 'admin';
  const isProfesor = role === 'profesor';

  if (!isAdmin && !isProfesor) {
    redirect('/home');
  }

  const { data: course, error: courseError } = await adminClient
    .from('courses')
    .select('*')
    .eq('id', id)
    .single();

  if (courseError || !course) {
    return notFound();
  }

  // If professor (not admin), they can only view and edit their own assigned course
  if (!isAdmin && course.instructor_id !== user.id) {
    redirect('/home/admin-courses');
  }

  // Fetch modules and nested lessons
  const { data: modules, error: modulesError } = await client
    .from('course_modules')
    .select(
      `
      *,
      lessons:lessons(
        *,
        lesson_blocks(type, order_index)
      )
    `,
    )
    .eq('course_id', id)
    .order('order_index', { ascending: true });

  // Sort lessons within modules since Supabase doesn't guarantee nested order
  const sortedModules = (modules || []).map((m) => ({
    ...m,
    lessons: (m.lessons || [])
      .filter((l: any) => !l.deleted_at)
      .sort((a, b) => a.order_index - b.order_index),
  }));

  // Fetch accounts, roles, and student profiles
  const [{ data: accounts }, { data: roles }, { data: studentProfiles }] = await Promise.all([
    adminClient.from('accounts').select('id, name, email').order('name', { ascending: true }),
    adminClient.from('user_roles').select('id, role'),
    adminClient.from('students').select('user_id, entry_date, modality')
  ]);
  
  const roleMap = new Map((roles || []).map(r => [r.id, r.role]));
  const profileMap = new Map((studentProfiles || []).map(s => [s.user_id, s]));

  // Filter accounts to include students and church youth ('alumno', 'joven', or undefined)
  const students = (accounts || []).filter(account => {
    const role = roleMap.get(account.id);
    return !role || role === 'alumno' || role === 'joven';
  }).map(account => {
    const prof = profileMap.get(account.id);
    const role = roleMap.get(account.id);
    return {
      id: account.id,
      name: account.name,
      email: account.email,
      semester: role === 'joven' ? 'Joven' : (prof?.entry_date ? calculateSemester(prof.entry_date) : calculateSemester(null)),
      modality: prof?.modality || null,
    };
  });

  const instructors = (accounts || []).filter(
    (a) =>
      roleMap.get(a.id) === 'profesor' ||
      roleMap.get(a.id) === 'administrador' ||
      roleMap.get(a.id) === 'admin',
  );

  // Fetch current enrollments for this course
  const { data: enrollments } = await adminClient.from('course_enrollments').select('student_id').eq('course_id', id);
  const initialEnrolledIds = (enrollments || []).map(e => e.student_id);

  return (
    <>
      <PageHeader
        title={`Editando: ${course.title}`}
        description="Gestiona las unidades, lecciones y configuración de la materia."
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild className="text-foreground gap-2">
            <Link href={`/home/learn/${course.id}/present?from=admin`}>
              <Presentation className="h-4 w-4" />
              Presentar
            </Link>
          </Button>
          <CoursePublishToggle
            courseId={course.id}
            initialStatus={course.status || 'draft'}
          />
        </div>
      </PageHeader>

      <PageBody>
        <div className="flex flex-col gap-8 pb-20">
          <Tabs defaultValue="curriculum" className="w-full">
            <TabsList className="mb-6">
              <TabsTrigger value="curriculum">Temario</TabsTrigger>
              <TabsTrigger value="settings">Configuración General</TabsTrigger>
              <TabsTrigger value="enrollments">Alumnos Inscritos</TabsTrigger>
              <TabsTrigger value="grades">Notas y Evaluaciones</TabsTrigger>
            </TabsList>

            <TabsContent value="curriculum" className="mt-0">
              <section className="bg-background text-foreground rounded-lg border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-bold">Constructor del Temario</h2>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${course.status === 'published' ? 'border border-green-200 bg-green-100 text-green-800' : 'border border-yellow-200 bg-yellow-100 text-yellow-800'}`}
                  >
                    Estado:{' '}
                    {course.status === 'published'
                      ? 'Publicado (Visible)'
                      : 'Borrador (Oculto)'}
                  </span>
                </div>
                <CourseBuilder
                  courseId={course.id}
                  initialModules={sortedModules}
                />
              </section>
            </TabsContent>

            <TabsContent value="settings" className="mt-0">
              <section className="bg-background text-foreground rounded-lg border p-6">
                <h2 className="mb-6 text-xl font-bold">
                  Configuración de la Materia
                </h2>
                <CourseSettingsForm
                  course={course}
                  instructors={instructors}
                  isAdmin={isAdmin}
                />
              </section>
            </TabsContent>

            <TabsContent value="enrollments" className="mt-0">
              <section className="bg-background text-foreground rounded-lg border p-6">
                <h2 className="mb-6 text-xl font-bold">
                  Gestión de Inscripciones
                </h2>
                <CourseEnrollmentsForm 
                  courseId={course.id} 
                  students={students} 
                  initialEnrolledIds={initialEnrolledIds} 
                />
              </section>
            </TabsContent>

            <TabsContent value="grades" className="mt-0">
              <section className="bg-background text-foreground rounded-lg border p-6">
                <h2 className="mb-6 text-xl font-bold">
                  Notas y Evaluaciones
                </h2>
                <CourseGradesView 
                  courseId={course.id} 
                  students={students} 
                  enrolledIds={initialEnrolledIds} 
                />
              </section>
            </TabsContent>
          </Tabs>
        </div>
      </PageBody>
    </>
  );
}
