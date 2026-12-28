'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useGestionate } from '@/hooks/useGestionate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });

/** Enlace con el mensaje ya escrito; null si en Gestionate no hay un celular válido. */
function enlaceWhatsApp(celular: string | null, codigo: string) {
  const numero = celular?.replace(/\D/g, '').slice(-9);
  if (!numero || !/^9\d{8}$/.test(numero)) return null;
  const texto = `Tu código para la app SJL Municipal es ${codigo}. Toca "Crear o recuperar cuenta", luego "Ya tengo un código", pon tu DNI y crea tu contraseña. Vence en 24 horas y no debes compartirlo.`;
  return { numero, href: `https://wa.me/51${numero}?text=${encodeURIComponent(texto)}` };
}

/**
 * Código de un solo uso. Crea la cuenta del trabajador y, si ya tenía, la pasa al celular donde lo use
 * con una contraseña nueva. No necesita usuario de CECOM.
 */
export default function CodigoAppDialog({ dniInicial = '', onClose }: { dniInicial?: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [dni, setDni] = useState(dniInicial);
  const { personal, loading, error, buscarPorDni, limpiar } = useGestionate();
  // El código solo se muestra esta vez
  const generar = useMutation({
    mutationFn: async (d: string) =>
      (await api.post(`/panico-app/personal/${d}/codigo`)).data.data as { codigo: string; expiraEn: string; celular: string | null },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trabajadores-app'] }),
    onError: (e: any) => {
      const msg = e?.response?.data?.message;
      toast.error(typeof msg === 'string' ? msg : 'No se pudo generar el código');
    },
  });

  useEffect(() => { if (dniInicial) buscarPorDni(dniInicial); }, [dniInicial, buscarPorDni]);

  const whatsapp = generar.data && enlaceWhatsApp(generar.data.celular, generar.data.codigo);

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{dniInicial ? 'Código nuevo' : 'Dar acceso a la app del trabajador'}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
          {!generar.data && (
            <form
              className="space-y-1"
              onSubmit={(e) => { e.preventDefault(); if (dni.length === 8) buscarPorDni(dni); }}
            >
              <Label htmlFor="codigo-dni">DNI del trabajador</Label>
              <div className="flex gap-2">
                <Input
                  id="codigo-dni"
                  value={dni}
                  onChange={(e) => { setDni(e.target.value.replace(/\D/g, '')); limpiar(); }}
                  maxLength={8}
                  inputMode="numeric"
                  placeholder="Ingrese 8 dígitos"
                  disabled={!!dniInicial || generar.isPending}
                />
                <Button type="submit" disabled={!!dniInicial || dni.length !== 8 || loading || generar.isPending} className="bg-green-600 hover:bg-green-700 shrink-0">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
                </Button>
              </div>
              {error && <p className="text-xs text-red-500">{error}</p>}
            </form>
          )}
          {personal && (
            <p>
              <strong className="text-gray-800 dark:text-gray-100">{personal.nombres} {personal.apellidos}</strong>
              {' · '}{personal.cargo} · {personal.subgerencia}
            </p>
          )}
          {generar.data ? (
            <>
              <p className="rounded-lg bg-gray-100 dark:bg-gray-800 py-3 text-center font-mono text-2xl font-bold tracking-widest text-gray-900 dark:text-white">
                {generar.data.codigo}
              </p>
              <p>
                Vence el {fecha(generar.data.expiraEn)} y sirve una sola vez. En la app SJL Municipal: Crear o recuperar cuenta → Ya tengo un código. No se volverá a mostrar.
              </p>
              {whatsapp ? (
                <a
                  href={whatsapp.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-md bg-green-600 hover:bg-green-700 px-4 py-2 font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp al {whatsapp.numero}
                </a>
              ) : (
                <p className="text-xs text-amber-600 dark:text-amber-400">En Gestionate no tiene un celular válido: dicta el código en persona.</p>
              )}
            </>
          ) : personal && (
            <p>
              {dniInicial
                ? 'Sirve si cambió de celular u olvidó su contraseña. Cuando lo use, su celular anterior dejará de entrar.'
                : 'Con el código creará su contraseña y la cuenta quedará vinculada a su celular. Dáselo solo a esa persona.'}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{generar.data ? 'Cerrar' : 'Cancelar'}</Button>
          {!generar.data && (
            <Button
              onClick={() => personal && generar.mutate(personal.dni)}
              disabled={!personal || generar.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {generar.isPending ? 'Generando...' : 'Generar código'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
