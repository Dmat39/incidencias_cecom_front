'use client';

import { Check, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCorreosPorAprobar, useResolverCorreo, type CorreoPorAprobar } from '@/hooks/useCorreosPorAprobar';
import { hace } from '@/lib/date';

/** Pedidos de la app para recibir el código en otro correo. */
export default function CorreosPorAprobar({ onClose }: { onClose: () => void }) {
  const { data: pedidos = [] } = useCorreosPorAprobar();
  const resolver = useResolverCorreo();

  const responder = (p: CorreoPorAprobar, accion: 'aprobar' | 'rechazar') =>
    resolver.mutate({ id: p.id, accion }, {
      onSuccess: (r) => {
        if (accion === 'rechazar') toast.success('Correo rechazado: sigue con el anterior');
        else if (r.enviado) toast.success(`Aprobado. Su código ya salió a ${r.correo}`);
        else toast.error('Correo aprobado, pero el código no se pudo enviar. Dile que lo pida de nuevo en la app.', { duration: 8000 });
      },
      onError: (e: any) => {
        const m = e?.response?.data?.message;
        toast.error(typeof m === 'string' ? m : 'No se pudo completar');
      },
    });

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Correos por aprobar{pedidos.length > 0 && ` (${pedidos.length})`}</DialogTitle></DialogHeader>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {pedidos.length
            ? 'Antes de aprobar, llama a su celular y confirma que hizo el pedido. Al aprobar, su código sale solo al correo nuevo.'
            : 'No queda ningún correo por aprobar.'}
        </p>
        <ul className="max-h-[60vh] divide-y divide-gray-200 overflow-y-auto dark:divide-gray-700">
          {pedidos.map((p) => {
            const enCurso = resolver.isPending && resolver.variables?.id === p.id;
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 pr-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-gray-800 dark:text-gray-100">{p.nombres} {p.apellidos}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    DNI {p.dni} · {p.cargo} · {p.area} · <strong className="text-gray-700 dark:text-gray-200">{p.celular ? `Cel. ${p.celular}` : 'Sin celular en Gestionate'}</strong>
                  </p>
                  <p className="mt-1 break-all text-gray-600 dark:text-gray-300">
                    {p.correoAnterior ?? 'Sin correo'} → <strong className="text-gray-900 dark:text-white">{p.correoNuevo}</strong>
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {hace(p.createdAt)}
                    {p.pedidosHoy > 1 && <span className="font-semibold text-red-600 dark:text-red-400"> · Pidió {p.pedidosHoy} correos distintos hoy</span>}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" size="sm" disabled={resolver.isPending} onClick={() => responder(p, 'rechazar')}>
                    <X className="mr-1 h-4 w-4" /> Rechazar
                  </Button>
                  <Button size="sm" disabled={resolver.isPending} onClick={() => responder(p, 'aprobar')} className="bg-green-600 hover:bg-green-700">
                    {enCurso ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />} Aprobar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
