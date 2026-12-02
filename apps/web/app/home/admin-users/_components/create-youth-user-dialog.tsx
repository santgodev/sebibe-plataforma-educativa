'use client';

import { useEffect, useState, useTransition } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import { Label } from '@kit/ui/label';

import {
  createYouthUserAccountAction,
  type YouthRegistrationRecord,
} from '~/inscripcion-jovenes/_lib/youth-registration.actions';

import { generateAvailableEmailAction } from '../_lib/server/student-actions';

interface CreateYouthUserDialogProps {
  registration: YouthRegistrationRecord;
  onCreated: (result: { userId: string; email: string }) => void;
}

export function CreateYouthUserDialog({
  registration,
  onCreated,
}: CreateYouthUserDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(registration.document_id);
  const [showPassword, setShowPassword] = useState(true);
  const [isGeneratingEmail, setIsGeneratingEmail] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadSuggestedEmail = async () => {
    setIsGeneratingEmail(true);
    try {
      const res = await generateAvailableEmailAction(
        registration.first_name,
        registration.last_name,
      );
      if (res.email) {
        setEmail(res.email);
      } else {
        setEmail(registration.email);
      }
    } catch {
      setEmail(registration.email);
    } finally {
      setIsGeneratingEmail(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setPassword(registration.document_id);
    setShowPassword(true);
    setErrorMessage(null);
    void loadSuggestedEmail();
  }, [open, registration.id]);

  const handleConfirm = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const res = await createYouthUserAccountAction({
        registrationId: registration.id,
        email,
        password,
      });

      if (!res.success || !res.userId || !res.email) {
        const msg = res.error || 'No se pudo crear el usuario.';
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      toast.success(`Usuario ${res.email} creado con rol Joven.`);
      onCreated({ userId: res.userId, email: res.email });
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
          <UserPlus className="h-3.5 w-3.5" />
          Crear usuario
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Crear acceso como Joven</DialogTitle>
          <DialogDescription>
            Verifica o ajusta las credenciales antes de habilitar la cuenta en
            la plataforma. Se asignará el rol <strong>Joven</strong> (separado
            de estudiantes regulares).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
            <p className="font-semibold text-foreground">
              {registration.first_name} {registration.last_name}
            </p>
            <p className="font-mono text-muted-foreground">
              CC: {registration.document_id}
            </p>
            <p className="text-muted-foreground">
              {registration.church} · {registration.city}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor={`youth-email-${registration.id}`}>
                Correo de acceso (@sebibe.org o personalizado)
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void loadSuggestedEmail()}
                disabled={isGeneratingEmail || isPending}
                className="h-6 px-2 text-[11px] gap-1"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isGeneratingEmail ? 'animate-spin' : ''}`}
                />
                Regenerar
              </Button>
            </div>
            <Input
              id={`youth-email-${registration.id}`}
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nombreapellido@sebibe.org"
              required
              disabled={isPending || isGeneratingEmail}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`youth-password-${registration.id}`}>
              Contraseña inicial (por defecto número de cédula)
            </Label>
            <div className="relative">
              <Input
                id={`youth-password-${registration.id}`}
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
                disabled={isPending}
                className="pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Mínimo 6 caracteres. Puedes dejar la cédula o escribir otra
              contraseña.
            </p>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || isGeneratingEmail}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creando...
                </>
              ) : (
                'Confirmar y crear usuario'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
