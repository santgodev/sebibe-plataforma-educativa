import Link from 'next/link';

import { Badge } from '@kit/ui/badge';
import { AppLogo } from '~/components/app-logo';

import { YouthRegistrationForm } from './_components/youth-registration-form';

export const metadata = {
  title: 'Inscripción de Jóvenes | Sebibe',
  description:
    'Formulario público de inscripción para jóvenes de iglesias interesados en participar en cursos específicos de Sebibe.',
};

export default function YouthRegistrationPage() {
  return (
    <div className="min-h-screen bg-muted/30 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-col items-center space-y-4 text-center">
          <AppLogo href={null} />

          <Badge variant="secondary" className="px-3 py-1 text-xs font-medium">
            Inscripción abierta · Jóvenes de Iglesias
          </Badge>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Formulario de Inscripción a Cursos
            </h1>
            <p className="mx-auto max-w-xl text-sm text-muted-foreground sm:text-base">
              Si perteneces a una iglesia y deseas participar en un curso
              específico del seminario (sin ser estudiante regular de pensum),
              completa tus datos para reservar tu cupo.
            </p>
          </div>
        </div>

        <div className="rounded-xl border bg-background p-5 shadow-xs sm:p-8">
          <YouthRegistrationForm />
        </div>

        <div className="text-center text-xs text-muted-foreground">
          ¿Ya eres estudiante matriculado del seminario?{' '}
          <Link
            href="/auth/sign-in"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
          >
            Inicia sesión en la plataforma
          </Link>
        </div>
      </div>
    </div>
  );
}
