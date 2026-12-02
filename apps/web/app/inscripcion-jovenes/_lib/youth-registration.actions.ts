'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getSupabaseServerAdminClient } from '@kit/supabase/server-admin-client';
import { requireUserInServerComponent } from '~/lib/server/require-user-in-server-component';
import { normalizeName } from '~/home/admin-users/_lib/student-utils';

export type YouthRegistrationStatus =
  | 'pending'
  | 'contacted'
  | 'enrolled'
  | 'archived';

export interface YouthRegistrationRecord {
  id: string;
  first_name: string;
  last_name: string;
  document_id: string;
  birth_date: string;
  phone: string;
  email: string;
  church: string;
  city: string;
  pastor_name: string | null;
  status: YouthRegistrationStatus;
  user_id: string | null;
  institutional_email: string | null;
  created_at: string;
  updated_at: string;
}

const submitYouthRegistrationSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, 'Ingresa tus nombres (mínimo 2 caracteres).')
    .max(100, 'Los nombres no pueden superar 100 caracteres.'),
  lastName: z
    .string()
    .trim()
    .min(2, 'Ingresa tus apellidos (mínimo 2 caracteres).')
    .max(100, 'Los apellidos no pueden superar 100 caracteres.'),
  documentId: z
    .string()
    .trim()
    .min(4, 'Ingresa un número de documento válido.')
    .max(30, 'El número de documento no puede superar 30 caracteres.')
    .regex(
      /^[0-9A-Za-z.\-]+$/,
      'El número de documento solo puede contener letras, números, puntos o guiones.',
    ),
  birthDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Selecciona una fecha de nacimiento válida.')
    .refine((value) => {
      const parsed = new Date(`${value}T00:00:00Z`);
      if (Number.isNaN(parsed.getTime())) return false;
      const now = new Date();
      return parsed >= new Date('1920-01-01T00:00:00Z') && parsed <= now;
    }, 'La fecha de nacimiento no puede estar en el futuro.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Ingresa un teléfono de contacto válido (mínimo 7 caracteres).')
    .max(30, 'El teléfono no puede superar 30 caracteres.'),
  email: z
    .string()
    .trim()
    .email('Ingresa un correo electrónico válido.')
    .max(160, 'El correo no puede superar 160 caracteres.'),
  church: z
    .string()
    .trim()
    .min(2, 'Ingresa el nombre de tu iglesia.')
    .max(150, 'El nombre de la iglesia no puede superar 150 caracteres.'),
  city: z
    .string()
    .trim()
    .min(2, 'Ingresa tu ciudad o municipio.')
    .max(100, 'La ciudad no puede superar 100 caracteres.'),
  pastorName: z
    .string()
    .trim()
    .max(120, 'El nombre del pastor o líder no puede superar 120 caracteres.')
    .optional()
    .default(''),
  website: z.string().optional().default(''),
});

export type SubmitYouthRegistrationInput = z.input<
  typeof submitYouthRegistrationSchema
>;

export interface SubmitYouthRegistrationResult {
  success: boolean;
  error?: string;
  registration?: {
    firstName: string;
    lastName: string;
    documentId: string;
    church: string;
  };
}

export async function submitYouthRegistrationAction(
  rawInput: SubmitYouthRegistrationInput,
): Promise<SubmitYouthRegistrationResult> {
  const parsed = submitYouthRegistrationSchema.safeParse(rawInput);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      success: false,
      error: firstIssue?.message || 'Revisa los datos ingresados.',
    };
  }

  const data = parsed.data;

  // Honeypot anti-spam trap: silently accept without writing to DB
  if (data.website && data.website.trim().length > 0) {
    return {
      success: true,
      registration: {
        firstName: normalizeName(data.firstName),
        lastName: normalizeName(data.lastName),
        documentId: data.documentId,
        church: data.church,
      },
    };
  }

  const adminClient = getSupabaseServerAdminClient();

  const normalizedFirstName = normalizeName(data.firstName);
  const normalizedLastName = normalizeName(data.lastName);
  const cleanDocumentId = data.documentId.trim();
  const cleanEmail = data.email.trim().toLowerCase();
  const cleanChurch = data.church.trim();
  const cleanCity = normalizeName(data.city);
  const cleanPastorName = data.pastorName.trim()
    ? normalizeName(data.pastorName)
    : null;

  const { error: insertError } = await (adminClient as any)
    .from('youth_course_registrations')
    .insert({
      first_name: normalizedFirstName,
      last_name: normalizedLastName,
      document_id: cleanDocumentId,
      birth_date: data.birthDate,
      phone: data.phone.trim(),
      email: cleanEmail,
      church: cleanChurch,
      city: cleanCity,
      pastor_name: cleanPastorName,
      status: 'pending',
    });

  if (insertError) {
    if (insertError.code === '23505') {
      return {
        success: false,
        error:
          'Ya existe una inscripción registrada con este número de cédula.',
      };
    }

    console.error('Error inserting youth_course_registrations:', insertError);
    return {
      success: false,
      error:
        'No fue posible guardar tu inscripción en este momento. Intenta nuevamente.',
    };
  }

  revalidatePath('/home/admin-users');

  return {
    success: true,
    registration: {
      firstName: normalizedFirstName,
      lastName: normalizedLastName,
      documentId: cleanDocumentId,
      church: cleanChurch,
    },
  };
}

async function assertAdminCaller() {
  const user = await requireUserInServerComponent();
  const adminClient = getSupabaseServerAdminClient();

  const { data: userRole, error } = await adminClient
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (
    error ||
    !userRole ||
    (userRole.role !== 'admin' && userRole.role !== 'administrador')
  ) {
    throw new Error('No autorizado para gestionar inscripciones de jóvenes.');
  }

  return adminClient;
}

const createYouthUserSchema = z.object({
  registrationId: z.string().uuid('ID de inscripción inválido.'),
  email: z
    .string()
    .trim()
    .email('Ingresa un correo electrónico válido.')
    .max(160, 'El correo no puede superar 160 caracteres.'),
  password: z
    .string()
    .min(6, 'La contraseña debe tener al menos 6 caracteres.')
    .max(128, 'La contraseña no puede superar 128 caracteres.'),
});

export async function createYouthUserAccountAction(input: {
  registrationId: string;
  email: string;
  password: string;
}): Promise<{
  success: boolean;
  error?: string;
  userId?: string;
  email?: string;
}> {
  const parsed = createYouthUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Datos inválidos.',
    };
  }

  const cleanEmail = parsed.data.email.trim().toLowerCase();
  const password = parsed.data.password;

  try {
    const adminClient = await assertAdminCaller();

    const { data: registration, error: regError } = await (adminClient as any)
      .from('youth_course_registrations')
      .select('id, first_name, last_name, user_id')
      .eq('id', parsed.data.registrationId)
      .maybeSingle();

    if (regError || !registration) {
      return {
        success: false,
        error: 'No se encontró la inscripción seleccionada.',
      };
    }

    if (registration.user_id) {
      return {
        success: false,
        error: 'Este joven ya tiene un usuario creado.',
      };
    }

    const { data: existingAccount } = await adminClient
      .from('accounts')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (existingAccount) {
      return {
        success: false,
        error: 'Este correo ya está registrado en la plataforma.',
      };
    }

    const fullName =
      `${registration.first_name} ${registration.last_name}`.trim();

    const { data: authData, error: authError } =
      await adminClient.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: {
          first_name: registration.first_name,
          last_name: registration.last_name,
          name: fullName,
        },
      });

    if (authError || !authData?.user) {
      return {
        success: false,
        error: `Error al crear usuario: ${authError?.message || 'Error desconocido'}`,
      };
    }

    const userId = authData.user.id;

    // Assign 'joven' role ONLY (never insert into public.students)
    const { error: roleError } = await adminClient
      .from('user_roles')
      .insert({ id: userId, role: 'joven' });

    if (roleError) {
      await adminClient.from('accounts').delete().eq('id', userId);
      await adminClient.auth.admin.deleteUser(userId);
      return {
        success: false,
        error: `Error asignando el rol joven: ${roleError.message}`,
      };
    }

    const { error: linkError } = await (adminClient as any)
      .from('youth_course_registrations')
      .update({
        user_id: userId,
        institutional_email: cleanEmail,
        status: 'enrolled',
      })
      .eq('id', registration.id);

    if (linkError) {
      await adminClient.from('user_roles').delete().eq('id', userId);
      await adminClient.from('accounts').delete().eq('id', userId);
      await adminClient.auth.admin.deleteUser(userId);
      return {
        success: false,
        error: `Error vinculando la inscripción: ${linkError.message}`,
      };
    }

    revalidatePath('/home/admin-users');
    return { success: true, userId, email: cleanEmail };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'No autorizado.',
    };
  }
}

const updateStatusSchema = z.object({
  id: z.string().uuid('ID de inscripción inválido.'),
  status: z.enum(['pending', 'contacted', 'enrolled', 'archived']),
});

export async function updateYouthRegistrationStatusAction(input: {
  id: string;
  status: YouthRegistrationStatus;
}) {
  const parsed = updateStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Datos inválidos para actualizar estado.' };
  }

  try {
    const adminClient = await assertAdminCaller();
    const { error } = await (adminClient as any)
      .from('youth_course_registrations')
      .update({ status: parsed.data.status })
      .eq('id', parsed.data.id);

    if (error) {
      return {
        success: false,
        error: `No se pudo actualizar el estado: ${error.message}`,
      };
    }

    revalidatePath('/home/admin-users');
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'No autorizado.',
    };
  }
}

export async function deleteYouthRegistrationAction(id: string) {
  const parsed = z.string().uuid('ID de inscripción inválido.').safeParse(id);
  if (!parsed.success) {
    return { success: false, error: 'ID inválido.' };
  }

  try {
    const adminClient = await assertAdminCaller();
    const { error } = await (adminClient as any)
      .from('youth_course_registrations')
      .delete()
      .eq('id', parsed.data);

    if (error) {
      return {
        success: false,
        error: `No se pudo eliminar la inscripción: ${error.message}`,
      };
    }

    revalidatePath('/home/admin-users');
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'No autorizado.',
    };
  }
}
