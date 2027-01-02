'use client';

import { Link2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePorVincular, useVincular, type CuentaPorVincular } from '@/hooks/usePorVincular';
import { hace } from '@/lib/date';

/** Cuentas de personas nuevas: se vinculan cuando ya figuran en Gestionate. */
export default function PorVincular({ onClose }: { onClose: () => void }) {
  const { data: cuentas = [] } = usePorVincular();
  const vincular = useVincular();

  const unir = (c: CuentaPorVincular) => vincular.mutate(c, {
    onSuccess: () => toast.success(`${c.username} quedó vinculado con Gestionate`),
    onError: (e: any) => {
      const m = e?.response?.data?.message;
      toast.error(typeof m === 'string' ? m : 'No se pudo vincular');
    },
  });

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Personas sin vincular{cuentas.length > 0 && ` (${cuentas.length})`}</DialogTitle></DialogHeader>
        {!cuentas.length && <p className="text-sm text-gray-600 dark:text-gray-300">No queda nadie por vincular.</p>}
        <ul className="max-h-[60vh] divide-y divide-gray-200 overflow-y-auto dark:divide-gray-700">
          {cuentas.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 pr-2 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-gray-800 dark:text-gray-100">{c.nombres} {c.apellidos}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{c.username} · DNI {c.dni} · Creado {hace(c.createdAt)}</p>
                {c.persona ? (
                  <p className="mt-1 text-xs text-green-700 dark:text-green-400">
                    En Gestionate: <strong>{c.persona.nombres} {c.persona.apellidos}</strong> · {c.persona.cargo}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">Aún no está en Gestionate</p>
                )}
              </div>
              {c.persona && (
                <Button size="sm" disabled={vincular.isPending} onClick={() => unir(c)} className="bg-green-600 hover:bg-green-700">
                  {vincular.isPending && vincular.variables?.id === c.id
                    ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Link2 className="mr-1 h-4 w-4" />} Vincular
                </Button>
              )}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
