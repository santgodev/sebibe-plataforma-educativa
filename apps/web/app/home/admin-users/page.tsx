import { redirect } from 'next/navigation';
import { PageBody, PageHeader } from '@kit/ui/page';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@kit/ui/tabs';
import { requireUserInServerComponent } from '~/lib/server/require-user-in-server-component';
import { getSupabaseServerClient } from '@kit/supabase/server-client';
import { UsersTable } from './_components/users-table';
import { CreateUserDialog } from './_components/create-user-dialog';
import { YouthRegistrationsTable } from './_components/youth-registrations-table';
import { calculateSemester } from './_lib/student-utils';
import type { YouthRegistrationRecord } from '~/inscripcion-jovenes/_lib/youth-registration.actions';

import { getSupabaseServerAdminClient } from '@kit/supabase/server-admin-client';

export const metadata = {
  title: 'Gestión de Usuarios',
};

export default async function AdminUsersPage() {
  const user = await requireUserInServerComponent();
  const client = getSupabaseServerClient();
  const adminClient = getSupabaseServerAdminClient();

  // Verify that the current user is an admin
  const { data: userRole } = await adminClient
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const role = userRole?.role;
  const isAdmin = role === 'administrador' || role === 'admin';
  if (!isAdmin) {
    redirect('/home');
  }

  let accounts: any[] = [];
  let roles: any[] = [];
  let courses: any[] = [];
  let students: any[] = [];
  let youthRegistrations: YouthRegistrationRecord[] = [];
  let pageError: any = null;

  try {
    const [accountsRes, rolesRes, coursesRes, studentsRes, youthRes] =
      await Promise.all([
        adminClient
          .from('accounts')
          .select('id, name, email, created_at')
          .order('created_at', { ascending: false }),
        adminClient.from('user_roles').select('id, role'),
        client.from('courses').select('id, title').eq('status', 'published'),
        adminClient.from('students').select('*'),
        (adminClient as any)
          .from('youth_course_registrations')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

    accounts = accountsRes.data || [];
    roles = rolesRes.data || [];
    courses = coursesRes.data || [];
    students = studentsRes.data || [];

    if (youthRes?.error) {
      console.error(
        'Fetch error for youth_course_registrations:',
        youthRes.error,
      );
    } else {
      youthRegistrations = youthRes?.data || [];
    }

    pageError =
      accountsRes.error ||
      rolesRes.error ||
      coursesRes.error ||
      studentsRes.error;
  } catch (err: any) {
    pageError = err;
    console.error('Fetch error in Admin Users:', err);
  }

  const roleMap = new Map((roles || []).map(r => [r.id, r.role]));
  
  // Create a map for quick student data lookup
  const studentMap = new Map((students || []).map(s => [s.user_id, s]));

  const formattedUsers = (accounts || []).map((account: any) => {
    const studentData = studentMap.get(account.id);
    return {
      id: account.id,
      name: account.name || 'Sin Nombre',
      email: account.email || 'Sin correo',
      role: roleMap.get(account.id) || 'alumno',
      created_at: account.created_at || new Date().toISOString(),
      semester: studentData?.entry_date ? calculateSemester(studentData.entry_date) : null,
      modality: studentData?.modality || null,
      studentProfile: studentData || null,
    };
  });

  return (
    <>
      <PageHeader
        title="Gestión de Usuarios"
        description="Agrega nuevos alumnos o profesores y visualiza el listado de usuarios."
      >
        <CreateUserDialog />
      </PageHeader>

      <PageBody>
        <div className="mb-4 sm:mb-6 rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-900 p-3 sm:p-4 text-xs sm:text-sm text-blue-800 dark:text-blue-300 flex items-start gap-2.5 sm:gap-3">
          <div className="mt-0.5 rounded-full bg-blue-100 p-1">
            <svg className="h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h4 className="font-semibold text-blue-900 mb-1">Guía Rápida para Administradores</h4>
            <p className="leading-relaxed">
              Aquí puedes crear cuentas para <strong>estudiantes</strong>, <strong>profesores</strong> o nuevos <strong>administradores</strong>. 
              Recuerda que luego de crear un estudiante, deberás inscribirlo a un Grupo (Cohorte) desde el módulo de Cohortes para que herede automáticamente sus materias.
            </p>
          </div>
        </div>

        <Tabs defaultValue="users" className="space-y-4">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="users">
              Estudiantes y Equipo ({formattedUsers.length})
            </TabsTrigger>
            <TabsTrigger value="youth">
              Inscritos Jóvenes ({youthRegistrations.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            <div className="bg-background text-foreground rounded-xl border p-3.5 sm:p-6 shadow-xs">
              <div className="mb-4 sm:mb-6 flex items-center justify-between">
                <h2 className="text-xl font-semibold">Listado de Usuarios</h2>
              </div>
              {pageError ? (
                <div className="text-red-500">
                  <p>Error al cargar usuarios. Podría ser un problema de conexión (Timeout).</p>
                  <pre className="text-xs mt-2 overflow-auto max-w-full p-2 bg-red-50 rounded">
                    {JSON.stringify(pageError, null, 2)}
                  </pre>
                </div>
              ) : (
                <UsersTable users={formattedUsers} courses={courses || []} currentUserId={user.id} />
              )}
            </div>
          </TabsContent>

          <TabsContent value="youth">
            <div className="bg-background text-foreground rounded-xl border p-3.5 sm:p-6 shadow-xs">
              <div className="mb-4 sm:mb-6 flex flex-col gap-1">
                <h2 className="text-xl font-semibold">
                  Inscripciones Públicas de Jóvenes
                </h2>
                <p className="text-sm text-muted-foreground">
                  Jóvenes de iglesias registrados para cursos específicos (independiente del listado regular de estudiantes del seminario).
                </p>
              </div>
              <YouthRegistrationsTable registrations={youthRegistrations} />
            </div>
          </TabsContent>
        </Tabs>
      </PageBody>
    </>
  );
}
