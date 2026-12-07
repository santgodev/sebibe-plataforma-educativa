'use client';

import { useEffect, useState, useTransition } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Church,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  User,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import { Label } from '@kit/ui/label';

import { submitYouthRegistrationAction } from '../_lib/youth-registration.actions';

const WHATSAPP_GROUP_NAME = 'Vive tu llamado.';
const WHATSAPP_GROUP_URL =
  'https://chat.whatsapp.com/F6clr132ONDLBytTSoDO0V?s=qt&p=i&iam=2';

interface FormState {
  firstName: string;
  lastName: string;
  documentId: string;
  birthDate: string;
  phone: string;
  email: string;
  church: string;
  city: string;
  pastorName: string;
  website: string;
}

const INITIAL_FORM_STATE: FormState = {
  firstName: '',
  lastName: '',
  documentId: '',
  birthDate: '',
  phone: '',
  email: '',
  church: '',
  city: '',
  pastorName: '',
  website: '',
};

export function YouthRegistrationForm() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM_STATE);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<{
    firstName: string;
    lastName: string;
    documentId: string;
    church: string;
  } | null>(null);
  const [shouldRedirect, setShouldRedirect] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!shouldRedirect) return;
    const timer = setTimeout(() => {
      window.location.assign(WHATSAPP_GROUP_URL);
    }, 400);
    return () => clearTimeout(timer);
  }, [shouldRedirect]);

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errorMessage) setErrorMessage(null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const res = await submitYouthRegistrationAction(form);

      if (!res.success) {
        const message =
          res.error || 'Ocurrió un error al enviar tu inscripción.';
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      if (res.registration) {
        setSubmittedSummary(res.registration);
      }
      if (!form.website.trim()) {
        setShouldRedirect(true);
      }
      toast.success(
        '¡Inscripción recibida! Redirigiendo al grupo de WhatsApp...',
      );
    });
  };

  const handleReset = () => {
    setShouldRedirect(false);
    setForm(INITIAL_FORM_STATE);
    setSubmittedSummary(null);
    setErrorMessage(null);
  };

  if (submittedSummary) {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            ¡Inscripción recibida!
          </h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Hemos registrado tus datos correctamente. Te estamos redirigiendo al
            grupo de WhatsApp &ldquo;{WHATSAPP_GROUP_NAME}&rdquo;. Si no se abre
            automáticamente, haz clic abajo.
          </p>
        </div>

        <div className="mx-auto max-w-md rounded-lg border bg-muted/40 p-4 text-left text-sm">
          <dl className="space-y-2">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Participante</dt>
              <dd className="text-right font-medium text-foreground">
                {submittedSummary.firstName} {submittedSummary.lastName}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Cédula / Documento</dt>
              <dd className="font-mono font-medium text-foreground">
                {submittedSummary.documentId}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Iglesia</dt>
              <dd className="text-right font-medium text-foreground">
                {submittedSummary.church}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            asChild
            size="lg"
            className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <a href={WHATSAPP_GROUP_URL} rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" />
              Unirme al grupo de WhatsApp
            </a>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Registrar otro participante
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Honeypot field to deter automated submissions */}
      <div className="sr-only" aria-hidden="true">
        <Label htmlFor="website">Sitio web</Label>
        <Input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(e) => updateField('website', e.target.value)}
        />
      </div>

      {/* Section 1: Datos Personales */}
      <fieldset className="space-y-4">
        <legend className="flex w-full items-center gap-2 border-b pb-2 text-sm font-semibold text-foreground">
          <User className="h-4 w-4 text-primary" />
          Datos personales del joven
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="firstName">
              Nombres <span className="text-destructive">*</span>
            </Label>
            <Input
              id="firstName"
              name="firstName"
              placeholder="Ej. Andrés Felipe"
              value={form.firstName}
              onChange={(e) => updateField('firstName', e.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="lastName">
              Apellidos <span className="text-destructive">*</span>
            </Label>
            <Input
              id="lastName"
              name="lastName"
              placeholder="Ej. Gómez Pérez"
              value={form.lastName}
              onChange={(e) => updateField('lastName', e.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="documentId">
              Número de cédula o documento{' '}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="documentId"
              name="documentId"
              placeholder="Ej. 1004567890"
              value={form.documentId}
              onChange={(e) => updateField('documentId', e.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="birthDate">
              Fecha de nacimiento <span className="text-destructive">*</span>
            </Label>
            <Input
              id="birthDate"
              name="birthDate"
              type="date"
              value={form.birthDate}
              onChange={(e) => updateField('birthDate', e.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">
              Teléfono / WhatsApp <span className="text-destructive">*</span>
            </Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder="Ej. +57 310 555 0199"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">
              Correo electrónico personal{' '}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="ejemplo@correo.com"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              required
              disabled={isPending}
            />
          </div>
        </div>
      </fieldset>

      {/* Section 2: Iglesia y Ubicación */}
      <fieldset className="space-y-4">
        <legend className="flex w-full items-center gap-2 border-b pb-2 text-sm font-semibold text-foreground">
          <Church className="h-4 w-4 text-primary" />
          Iglesia y ubicación
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="church">
              Iglesia de procedencia <span className="text-destructive">*</span>
            </Label>
            <Input
              id="church"
              name="church"
              placeholder="Nombre completo de tu iglesia local"
              value={form.church}
              onChange={(e) => updateField('church', e.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="city">
              Ciudad / Municipio <span className="text-destructive">*</span>
            </Label>
            <Input
              id="city"
              name="city"
              placeholder="Ej. Bogotá"
              value={form.city}
              onChange={(e) => updateField('city', e.target.value)}
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pastorName">Pastor o líder juvenil (opcional)</Label>
            <Input
              id="pastorName"
              name="pastorName"
              placeholder="Nombre de quien te refiere"
              value={form.pastorName}
              onChange={(e) => updateField('pastorName', e.target.value)}
              disabled={isPending}
            />
          </div>
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Tus datos serán utilizados únicamente para coordinar tu participación
          en los cursos de Sebibe.
        </p>

        <Button
          type="submit"
          size="lg"
          disabled={isPending}
          className="w-full gap-2 sm:w-auto"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Enviando inscripción...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Enviar inscripción
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
