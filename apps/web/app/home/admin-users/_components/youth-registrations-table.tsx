'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@kit/ui/alert-dialog';
import { Badge } from '@kit/ui/badge';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

import {
  deleteYouthRegistrationAction,
  updateYouthRegistrationStatusAction,
  type YouthRegistrationRecord,
  type YouthRegistrationStatus,
} from '~/inscripcion-jovenes/_lib/youth-registration.actions';

import { CreateYouthUserDialog } from './create-youth-user-dialog';

interface YouthRegistrationsTableProps {
  registrations: YouthRegistrationRecord[];
}

const STATUS_LABELS: Record<YouthRegistrationStatus, string> = {
  pending: 'Pendiente',
  contacted: 'Contactado',
  enrolled: 'Inscrito',
  archived: 'Archivado',
};

const STATUS_BADGE_CLASSES: Record<YouthRegistrationStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  contacted: 'bg-blue-100 text-blue-800 border-blue-200',
  enrolled: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  archived: 'bg-slate-100 text-slate-700 border-slate-200',
};

function escapeCsvCell(value: string | null | undefined): string {
  const safe = (value ?? '').replace(/\r?\n/g, ' ');
  return `"${safe.replace(/"/g, '""')}"`;
}

export function YouthRegistrationsTable({
  registrations: initialRegistrations,
}: YouthRegistrationsTableProps) {
  const [items, setItems] =
    useState<YouthRegistrationRecord[]>(initialRegistrations);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }

      if (!q) return true;

      const haystack = [
        item.first_name,
        item.last_name,
        item.document_id,
        item.email,
        item.institutional_email,
        item.phone,
        item.church,
        item.city,
        item.pastor_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [items, search, statusFilter]);

  const handleCopyPublicLink = async () => {
    const url = `${window.location.origin}/inscripcion-jovenes`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success('Enlace del formulario copiado al portapapeles.');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast.error(`No se pudo copiar automáticamente. URL: ${url}`);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      toast.info('No hay registros para exportar con los filtros actuales.');
      return;
    }

    const headers = [
      'Fecha Registro',
      'Nombres',
      'Apellidos',
      'Cedula',
      'Fecha Nacimiento',
      'Telefono',
      'Correo Personal',
      'Correo Institucional',
      'Iglesia',
      'Ciudad',
      'Pastor o Lider',
      'Estado',
    ];

    const rows = filtered.map((row) =>
      [
        new Date(row.created_at).toLocaleDateString('es-CO'),
        row.first_name,
        row.last_name,
        row.document_id,
        row.birth_date,
        row.phone,
        row.email,
        row.institutional_email ?? '',
        row.church,
        row.city,
        row.pastor_name ?? '',
        STATUS_LABELS[row.status] || row.status,
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inscritos-jovenes-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleStatusChange = (id: string, nextStatus: YouthRegistrationStatus) => {
    const previous = items;
    setItems((curr) =>
      curr.map((row) => (row.id === id ? { ...row, status: nextStatus } : row)),
    );

    startTransition(async () => {
      const res = await updateYouthRegistrationStatusAction({
        id,
        status: nextStatus,
      });

      if (!res.success) {
        setItems(previous);
        toast.error(res.error || 'No se pudo actualizar el estado.');
        return;
      }

      toast.success('Estado actualizado.');
    });
  };

  const handleUserCreated = (
    registrationId: string,
    result: { userId: string; email: string },
  ) => {
    setItems((curr) =>
      curr.map((row) =>
        row.id === registrationId
          ? {
              ...row,
              user_id: result.userId,
              institutional_email: result.email,
              status: 'enrolled',
            }
          : row,
      ),
    );
  };

  const handleDelete = (id: string) => {
    const previous = items;
    setItems((curr) => curr.filter((row) => row.id !== id));

    startTransition(async () => {
      const res = await deleteYouthRegistrationAction(id);

      if (!res.success) {
        setItems(previous);
        toast.error(res.error || 'No se pudo eliminar el registro.');
        return;
      }

      toast.success('Registro eliminado.');
    });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar: filters + 2 actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, cédula, iglesia..."
              className="pl-9"
            />
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-[170px]">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="pending">Pendiente</SelectItem>
              <SelectItem value="contacted">Contactado</SelectItem>
              <SelectItem value="enrolled">Inscrito</SelectItem>
              <SelectItem value="archived">Archivado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyPublicLink}
            className="gap-1.5"
          >
            {copiedLink ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            Copiar enlace público
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="gap-1.5"
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm font-medium text-foreground">
            {items.length === 0
              ? 'Aún no hay jóvenes inscritos desde el formulario público.'
              : 'No se encontraron registros con esos filtros.'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Comparte el enlace{' '}
            <a
              href="/inscripcion-jovenes"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4"
            >
              /inscripcion-jovenes
              <ExternalLink className="h-3 w-3" />
            </a>{' '}
            con las iglesias participantes.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="space-y-3 rounded-lg border bg-card p-4 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.first_name} {item.last_name}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      CC: {item.document_id}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={STATUS_BADGE_CLASSES[item.status]}
                  >
                    {STATUS_LABELS[item.status]}
                  </Badge>
                </div>

                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>
                    <span className="font-medium text-foreground">
                      Iglesia:
                    </span>{' '}
                    {item.church} · {item.city}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">
                      Contacto:
                    </span>{' '}
                    {item.phone} · {item.email}
                  </p>
                  {item.pastor_name && (
                    <p>
                      <span className="font-medium text-foreground">
                        Pastor/Líder:
                      </span>{' '}
                      {item.pastor_name}
                    </p>
                  )}
                  <p>
                    <span className="font-medium text-foreground">
                      Registrado:
                    </span>{' '}
                    {new Date(item.created_at).toLocaleDateString('es-CO')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <Select
                    value={item.status}
                    onValueChange={(value) =>
                      handleStatusChange(
                        item.id,
                        value as YouthRegistrationStatus,
                      )
                    }
                    disabled={isPending}
                  >
                    <SelectTrigger className="h-8 w-[135px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pendiente</SelectItem>
                      <SelectItem value="contacted">Contactado</SelectItem>
                      <SelectItem value="enrolled">Inscrito</SelectItem>
                      <SelectItem value="archived">Archivado</SelectItem>
                    </SelectContent>
                  </Select>

                  <div className="flex items-center gap-1.5">
                    {item.user_id ? (
                      <Link
                        href={`/home/admin-users/${item.user_id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Usuario creado
                      </Link>
                    ) : (
                      <CreateYouthUserDialog
                        registration={item}
                        onCreated={(res) => handleUserCreated(item.id, res)}
                      />
                    )}

                    <DeleteRegistrationButton
                      fullName={`${item.first_name} ${item.last_name}`}
                      disabled={isPending}
                      onConfirm={() => handleDelete(item.id)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Joven / Cédula</th>
                  <th className="px-4 py-3 font-medium">Contacto</th>
                  <th className="px-4 py-3 font-medium">Iglesia y Ciudad</th>
                  <th className="px-4 py-3 font-medium">Fecha de registro</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 font-medium">Acceso plataforma</th>
                  <th className="px-4 py-3 text-right font-medium">Eliminar</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-foreground">
                        {item.first_name} {item.last_name}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {item.document_id}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Nac: {item.birth_date}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-xs">
                      <div className="font-medium text-foreground">
                        {item.phone}
                      </div>
                      <div className="text-muted-foreground">{item.email}</div>
                    </td>
                    <td className="px-4 py-3 align-top text-xs">
                      <div className="font-medium text-foreground">
                        {item.church}
                      </div>
                      <div className="text-muted-foreground">{item.city}</div>
                      {item.pastor_name && (
                        <div className="text-muted-foreground">
                          Líder: {item.pastor_name}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-muted-foreground">
                      {new Date(item.created_at).toLocaleDateString('es-CO')}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <Select
                        value={item.status}
                        onValueChange={(value) =>
                          handleStatusChange(
                            item.id,
                            value as YouthRegistrationStatus,
                          )
                        }
                        disabled={isPending}
                      >
                        <SelectTrigger className="h-8 w-[130px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pendiente</SelectItem>
                          <SelectItem value="contacted">Contactado</SelectItem>
                          <SelectItem value="enrolled">Inscrito</SelectItem>
                          <SelectItem value="archived">Archivado</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3 align-top">
                      {item.user_id ? (
                        <div className="space-y-1">
                          <Link
                            href={`/home/admin-users/${item.user_id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Usuario creado
                          </Link>
                          {item.institutional_email && (
                            <p className="text-[11px] text-muted-foreground">
                              {item.institutional_email}
                            </p>
                          )}
                        </div>
                      ) : (
                        <CreateYouthUserDialog
                          registration={item}
                          onCreated={(res) => handleUserCreated(item.id, res)}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <DeleteRegistrationButton
                        fullName={`${item.first_name} ${item.last_name}`}
                        disabled={isPending}
                        onConfirm={() => handleDelete(item.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function DeleteRegistrationButton({
  fullName,
  disabled,
  onConfirm,
}: {
  fullName: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-label={`Eliminar inscripción de ${fullName}`}
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar inscripción?</AlertDialogTitle>
          <AlertDialogDescription>
            Se eliminará permanentemente el registro de{' '}
            <strong>{fullName}</strong>. Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
